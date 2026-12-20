//! Which canvas shows which row.
//!
//! Drawing a row is the costly part of a terminal's frame: the platform
//! lays its text out and rasterizes it on the main thread. When the
//! terminal scrolls, nearly every row only moves, so a row keeps the canvas
//! it was drawn on and the canvas moves: one scrolled line draws one row,
//! not the whole screen.
//!
//! Canvases lie on a strip as long as the terminal ever scrolled. Scrolling
//! moves the strip ([`Placement::shift`]) and leaves the canvases where they
//! are on it.

use std::collections::HashMap;
use std::hash::{Hash, Hasher};
use std::rc::Rc;

use crate::paint::RowPaint;

/// A row's paint and what finds an equal one quickly.
#[derive(Debug, Clone)]
pub struct Drawn {
    pub paint: Rc<RowPaint>,
    key: u64,
}

impl Drawn {
    pub fn new(paint: Rc<RowPaint>) -> Self {
        let mut h = std::collections::hash_map::DefaultHasher::new();
        for t in &paint.texts {
            (t.col, &t.text).hash(&mut h);
        }
        for (col, cells, c) in &paint.bgs {
            (col, cells, c.r, c.g, c.b).hash(&mut h);
        }
        for b in &paint.boxes {
            (b.col, b.c).hash(&mut h);
        }
        Drawn {
            key: h.finish(),
            paint,
        }
    }

    /// Whether both draw the same.
    pub fn same(&self, other: &Drawn) -> bool {
        self.key == other.key
            && (Rc::ptr_eq(&self.paint, &other.paint) || self.paint.draws_as(&other.paint))
    }

    fn blank(&self) -> bool {
        self.paint.texts.is_empty() && self.paint.bgs.is_empty() && self.paint.boxes.is_empty()
    }
}

/// Where the rows of a new frame come from.
#[derive(Debug, PartialEq)]
pub struct Placement {
    /// How many rows the screen moved down its contents (negative: up).
    pub shift: i64,
    /// For each new row, the old row whose canvas it takes; `None` needs a
    /// new one.
    pub from: Vec<Option<usize>>,
}

/// Gives each row of `new` the canvas of an equal row of `old`, then hands
/// the canvases left over to the rows that have to be drawn.
pub fn place(old: &[Drawn], new: &[Drawn]) -> Placement {
    let shift = shift(old, new);
    let mut from = vec![None; new.len()];
    let mut taken = vec![false; old.len()];
    let mut take = |slot: &mut Option<usize>, i: usize| {
        taken[i] = true;
        *slot = Some(i);
    };
    // Rows that moved with the screen, so their canvases need nothing.
    let mut rest = Vec::new();
    for (y, row) in new.iter().enumerate() {
        match usize::try_from(y as i64 + shift) {
            Ok(i) if i < old.len() && old[i].same(row) => take(&mut from[y], i),
            _ => rest.push(y),
        }
    }
    if rest.is_empty() {
        return Placement { shift, from };
    }
    // Rows that moved on their own (a program scrolling part of the screen,
    // a status line staying put).
    let mut equal: HashMap<u64, Vec<usize>> = HashMap::new();
    for (i, row) in old.iter().enumerate().rev() {
        if !taken[i] {
            equal.entry(row.key).or_default().push(i);
        }
    }
    rest.retain(|&y| {
        let Some(list) = equal.get_mut(&new[y].key) else {
            return true;
        };
        let Some(at) = list.iter().rposition(|&i| old[i].same(&new[y])) else {
            return true;
        };
        let i = list.remove(at);
        taken[i] = true;
        from[y] = Some(i);
        false
    });
    // The others are drawn, on the canvas already in their place if it is
    // free.
    rest.retain(|&y| match usize::try_from(y as i64 + shift) {
        Ok(i) if i < old.len() && !taken[i] => {
            taken[i] = true;
            from[y] = Some(i);
            false
        }
        _ => true,
    });
    let mut free = (0..old.len()).filter(|&i| !taken[i]);
    for y in rest {
        from[y] = free.next();
    }
    Placement { shift, from }
}

/// How far most rows moved: the offset the most rows agree on, staying put
/// when in doubt.
fn shift(old: &[Drawn], new: &[Drawn]) -> i64 {
    if old.iter().zip(new).all(|(a, b)| a.same(b)) {
        return 0;
    }
    // Only rows unlike any other say where they went.
    let mut at: HashMap<u64, Option<usize>> = HashMap::new();
    for (i, row) in old.iter().enumerate().filter(|(_, r)| !r.blank()) {
        at.entry(row.key)
            .and_modify(|e| *e = None)
            .or_insert(Some(i));
    }
    let mut votes: HashMap<i64, usize> = HashMap::new();
    for (y, row) in new.iter().enumerate() {
        if let Some(Some(i)) = at.get(&row.key) {
            *votes.entry(*i as i64 - y as i64).or_default() += 1;
        }
    }
    votes
        .into_iter()
        .max_by_key(|&(d, n)| (n, -d.abs(), d))
        .map_or(0, |(d, _)| d)
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::paint::{Renderer, Theme};
    use nex_core::emu::{Emulator, ghostty_vt::terminal::ScrollViewport};

    /// The screen of `emu` as drawn rows.
    fn screen(emu: &Emulator) -> Vec<Drawn> {
        let frame = Renderer::new().frame(emu.terminal(), &Theme::default(), &Vec::new(), true);
        frame
            .changed
            .into_iter()
            .map(|(_, p)| Drawn::new(Rc::new(p)))
            .collect()
    }

    /// How many rows of `new` have to be drawn.
    fn drawn(old: &[Drawn], new: &[Drawn], p: &Placement) -> usize {
        // Every canvas goes to one row at most.
        let mut used: Vec<usize> = p.from.iter().flatten().copied().collect();
        used.sort_unstable();
        used.dedup();
        assert_eq!(used.len(), p.from.iter().flatten().count());
        (0..new.len())
            .filter(|&y| !p.from[y].is_some_and(|i| old[i].same(&new[y])))
            .count()
    }

    fn numbered(rows: u16, lines: usize) -> Emulator {
        let mut emu = Emulator::new(80, rows, 1000);
        for i in 0..lines {
            emu.feed(format!("line {i}\r\n").as_bytes());
        }
        emu
    }

    #[test]
    fn scrolling_draws_only_the_rows_that_come_in() {
        let mut emu = numbered(24, 200);
        for (delta, rows) in [(-1isize, 1), (-3, 3), (2, 2)] {
            let old = screen(&emu);
            emu.scroll(ScrollViewport::Delta(delta));
            let new = screen(&emu);
            let p = place(&old, &new);
            assert_eq!(p.shift, delta as i64);
            assert_eq!(drawn(&old, &new, &p), rows, "{delta}");
        }
    }

    #[test]
    fn output_moves_the_rows_above_it() {
        let mut emu = numbered(24, 200);
        let old = screen(&emu);
        emu.feed(b"more\r\nand more\r\n");
        let new = screen(&emu);
        let p = place(&old, &new);
        assert_eq!((p.shift, drawn(&old, &new, &p)), (2, 2));
    }

    #[test]
    fn a_status_line_stays_while_the_rest_scrolls() {
        let mut emu = numbered(24, 10);
        emu.feed(b"\x1b[24;1Hstatus\x1b[1;23r\x1b[1;1H");
        for i in 0..40 {
            emu.feed(format!("row {i}\r\n").as_bytes());
        }
        let old = screen(&emu);
        emu.feed(b"next\r\n");
        let new = screen(&emu);
        let p = place(&old, &new);
        assert_eq!(p.shift, 1);
        assert_eq!(p.from[23], Some(23));
        assert_eq!(drawn(&old, &new, &p), 1);
    }

    #[test]
    fn typing_moves_nothing() {
        let mut emu = numbered(24, 10);
        let old = screen(&emu);
        emu.feed(b"x");
        let new = screen(&emu);
        let p = place(&old, &new);
        assert_eq!(p.shift, 0);
        assert_eq!(p.from, (0..24).map(Some).collect::<Vec<_>>());
        assert_eq!(drawn(&old, &new, &p), 1);
    }

    #[test]
    fn repeated_lines_still_get_a_canvas_each() {
        let mut emu = Emulator::new(80, 24, 1000);
        emu.feed(&b"y\r\n".repeat(100));
        let old = screen(&emu);
        emu.feed(b"y\r\ny\r\n");
        let new = screen(&emu);
        assert_eq!(drawn(&old, &new, &place(&old, &new)), 0);
    }

    #[test]
    fn other_screen_sizes() {
        let (short, tall) = (screen(&numbered(10, 200)), screen(&numbered(24, 200)));
        // Grown at the top: the rows it had are kept, the others new.
        let p = place(&short, &tall);
        assert_eq!(p.from.iter().flatten().count(), 10);
        assert_eq!(drawn(&short, &tall, &p), 14);
        let p = place(&tall, &short);
        assert_eq!(drawn(&tall, &short, &p), 0);
        assert_eq!(place(&[], &short).from, vec![None; 10]);
        assert!(place(&tall, &[]).from.is_empty());
    }

    /// The same text in another colour is another drawing.
    #[test]
    fn colours_are_compared() {
        let (mut a, mut b) = (Emulator::new(20, 2, 10), Emulator::new(20, 2, 10));
        a.feed(b"\x1b[31mtext");
        b.feed(b"\x1b[32mtext");
        let (a, b) = (screen(&a), screen(&b));
        assert!(!a[0].same(&b[0]));
        assert!(a[1].same(&b[1]));
    }
}
