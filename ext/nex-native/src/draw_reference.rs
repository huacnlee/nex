//! `draw.rs` as it was before fill-style tracking and the font cache, kept
//! (tests only) as the reference the optimized drawing must match.

#![allow(dead_code)]

use nsh_core::canvas::{CanvasTextAlign, CanvasTextBaseline};
use nsh_core::prelude::*;

use crate::draw::Metrics;
use crate::paint::{Rgb, RowPaint, UnderlineKind};

pub fn hsla(c: Rgb, alpha: f32) -> Hsla {
    let rgba: Rgba = nsh_core::color::rgb(((c.r as u32) << 16) | ((c.g as u32) << 8) | c.b as u32);
    let mut h: Hsla = rgba.into();
    h.a *= alpha;
    h
}

/// Draws `paint` with `m`.
pub fn draw(paint: &RowPaint, m: &Metrics) -> Painter {
    let mut p = Painter::new();
    let (cw, lh) = (m.cell_w, m.line_h);
    for (col, n, color) in &paint.bgs {
        // Snap to whole points so neighbouring cells meet without seams.
        let x0 = (*col as f32 * cw).floor();
        let x1 = ((*col + *n) as f32 * cw).ceil();
        p = p
            .fill_color(hsla(*color, 1.0))
            .fill_rect(px(x0), px(0.0), px(x1 - x0), px(lh));
    }
    p = p.text_baseline(CanvasTextBaseline::Alphabetic);
    let mut current_font = "";
    let mut current_align = None;
    for r in &paint.texts {
        let font = m.font_for(r.bold, r.italic);
        if font != current_font {
            p = p.font(font);
            current_font = font;
        }
        let align = if r.centred {
            CanvasTextAlign::Center
        } else {
            CanvasTextAlign::Left
        };
        if current_align != Some(align) {
            p = p.text_align(align);
            current_align = Some(align);
        }
        p = p.fill_color(hsla(r.fg, r.alpha));
        if r.centred {
            let x = r.col as f32 * cw + r.cells as f32 * cw / 2.0;
            p = p.fill_text(&r.text, px(x), px(m.baseline));
        } else if r.text.is_ascii() && r.text.len() == r.cells as usize {
            p = p.fill_text(&r.text, px(r.col as f32 * cw), px(m.baseline));
        } else {
            p = p.fill_text(&r.text, px(r.col as f32 * cw), px(m.baseline));
        }
    }
    let thin = (m.font_size / 12.0).max(1.0).round();
    for d in &paint.decorations {
        let x = d.col as f32 * cw;
        let w = d.cells as f32 * cw;
        p = p.fill_color(hsla(d.color, 1.0));
        match d.underline {
            None if d.overline => {
                p = p.fill_rect(px(x), px(1.0), px(w), px(thin));
            }
            None => {
                let y = (m.baseline - m.font_size * 0.3).round();
                p = p.fill_rect(px(x), px(y), px(w), px(thin));
            }
            Some(kind) => {
                let y = (m.baseline + (lh - m.baseline) * 0.45)
                    .round()
                    .min(lh - thin);
                match kind {
                    UnderlineKind::Single => p = p.fill_rect(px(x), px(y), px(w), px(thin)),
                    UnderlineKind::Double => {
                        p = p.fill_rect(px(x), px(y - thin), px(w), px(thin)).fill_rect(
                            px(x),
                            px(y + thin),
                            px(w),
                            px(thin),
                        )
                    }
                    UnderlineKind::Dotted => {
                        let mut xx = x;
                        while xx < x + w {
                            p = p.fill_rect(px(xx), px(y), px(thin), px(thin));
                            xx += thin * 2.0;
                        }
                    }
                    UnderlineKind::Dashed => {
                        let dash = (cw * 0.5).max(2.0);
                        let mut xx = x;
                        while xx < x + w {
                            p = p.fill_rect(px(xx), px(y), px(dash.min(x + w - xx)), px(thin));
                            xx += dash * 2.0;
                        }
                    }
                    UnderlineKind::Curl => {
                        let amp = thin * 1.2;
                        let period = cw.max(4.0);
                        let mut path = p.begin_path().move_to(px(x), px(y));
                        let mut xx = x;
                        let mut up = true;
                        while xx < x + w {
                            let next = (xx + period / 2.0).min(x + w);
                            let cy = if up { y - amp * 2.0 } else { y + amp * 2.0 };
                            path = path.quadratic_curve_to(
                                point(px((xx + next) / 2.0), px(cy)),
                                point(px(next), px(y)),
                            );
                            xx = next;
                            up = !up;
                        }
                        p = path
                            .stroke_color(hsla(d.color, 1.0))
                            .line_width(px(thin))
                            .stroke();
                    }
                }
            }
        }
    }
    for b in &paint.boxes {
        p = draw_box(p, b.c, b.col as f32 * cw, cw, lh, hsla(b.color, 1.0), thin);
    }
    p
}

/// Line weights of a box-drawing character's four arms: up, right, down,
/// left. 1 light, 2 heavy, 3 double.
fn arms(c: char) -> Option<[u8; 4]> {
    Some(match c {
        '─' => [0, 1, 0, 1],
        '━' => [0, 2, 0, 2],
        '│' => [1, 0, 1, 0],
        '┃' => [2, 0, 2, 0],
        '┌' => [0, 1, 1, 0],
        '┍' => [0, 2, 1, 0],
        '┎' => [0, 1, 2, 0],
        '┏' => [0, 2, 2, 0],
        '┐' => [0, 0, 1, 1],
        '┑' => [0, 0, 1, 2],
        '┒' => [0, 0, 2, 1],
        '┓' => [0, 0, 2, 2],
        '└' => [1, 1, 0, 0],
        '┕' => [1, 2, 0, 0],
        '┖' => [2, 1, 0, 0],
        '┗' => [2, 2, 0, 0],
        '┘' => [1, 0, 0, 1],
        '┙' => [1, 0, 0, 2],
        '┚' => [2, 0, 0, 1],
        '┛' => [2, 0, 0, 2],
        '├' => [1, 1, 1, 0],
        '┝' => [1, 2, 1, 0],
        '┠' => [2, 1, 2, 0],
        '┣' => [2, 2, 2, 0],
        '┤' => [1, 0, 1, 1],
        '┥' => [1, 0, 1, 2],
        '┨' => [2, 0, 2, 1],
        '┫' => [2, 0, 2, 2],
        '┬' => [0, 1, 1, 1],
        '┯' => [0, 2, 1, 2],
        '┰' => [0, 1, 2, 1],
        '┳' => [0, 2, 2, 2],
        '┴' => [1, 1, 0, 1],
        '┷' => [1, 2, 0, 2],
        '┸' => [2, 1, 0, 1],
        '┻' => [2, 2, 0, 2],
        '┼' => [1, 1, 1, 1],
        '┿' => [1, 2, 1, 2],
        '╂' => [2, 1, 2, 1],
        '╋' => [2, 2, 2, 2],
        '╴' => [0, 0, 0, 1],
        '╵' => [1, 0, 0, 0],
        '╶' => [0, 1, 0, 0],
        '╷' => [0, 0, 1, 0],
        '╸' => [0, 0, 0, 2],
        '╹' => [2, 0, 0, 0],
        '╺' => [0, 2, 0, 0],
        '╻' => [0, 0, 2, 0],
        '╼' => [0, 2, 0, 1],
        '╽' => [1, 0, 2, 0],
        '╾' => [0, 1, 0, 2],
        '╿' => [2, 0, 1, 0],
        '═' => [0, 3, 0, 3],
        '║' => [3, 0, 3, 0],
        '╔' => [0, 3, 3, 0],
        '╗' => [0, 0, 3, 3],
        '╚' => [3, 3, 0, 0],
        '╝' => [3, 0, 0, 3],
        '╠' => [3, 3, 3, 0],
        '╣' => [3, 0, 3, 3],
        '╦' => [0, 3, 3, 3],
        '╩' => [3, 3, 0, 3],
        '╬' => [3, 3, 3, 3],
        '╒' => [0, 3, 1, 0],
        '╓' => [0, 1, 3, 0],
        '╕' => [0, 0, 1, 3],
        '╖' => [0, 0, 3, 1],
        '╘' => [1, 3, 0, 0],
        '╙' => [3, 1, 0, 0],
        '╛' => [1, 0, 0, 3],
        '╜' => [3, 0, 0, 1],
        '╞' => [1, 3, 1, 0],
        '╟' => [3, 1, 3, 0],
        '╡' => [1, 0, 1, 3],
        '╢' => [3, 0, 3, 1],
        '╤' => [0, 3, 1, 3],
        '╥' => [0, 1, 3, 1],
        '╧' => [1, 3, 0, 3],
        '╨' => [3, 1, 0, 1],
        '╪' => [1, 3, 1, 3],
        '╫' => [3, 1, 3, 1],
        _ => return None,
    })
}

fn draw_box(mut p: Painter, c: char, x: f32, cw: f32, lh: f32, color: Hsla, thin: f32) -> Painter {
    p = p.fill_color(color);
    let r = |p: Painter, x0: f32, y0: f32, w: f32, h: f32| {
        p.fill_rect(px(x0), px(y0), px(w.max(0.0)), px(h.max(0.0)))
    };
    // Block elements.
    let full = |p: Painter, fx0: f32, fy0: f32, fx1: f32, fy1: f32| {
        let x0 = (x + cw * fx0).floor();
        let x1 = (x + cw * fx1).ceil();
        let y0 = (lh * fy0).floor();
        let y1 = (lh * fy1).ceil();
        p.fill_rect(px(x0), px(y0), px(x1 - x0), px(y1 - y0))
    };
    match c {
        '▀' => return full(p, 0.0, 0.0, 1.0, 0.5),
        '▁' => return full(p, 0.0, 7.0 / 8.0, 1.0, 1.0),
        '▂' => return full(p, 0.0, 6.0 / 8.0, 1.0, 1.0),
        '▃' => return full(p, 0.0, 5.0 / 8.0, 1.0, 1.0),
        '▄' => return full(p, 0.0, 0.5, 1.0, 1.0),
        '▅' => return full(p, 0.0, 3.0 / 8.0, 1.0, 1.0),
        '▆' => return full(p, 0.0, 2.0 / 8.0, 1.0, 1.0),
        '▇' => return full(p, 0.0, 1.0 / 8.0, 1.0, 1.0),
        '█' => return full(p, 0.0, 0.0, 1.0, 1.0),
        '▉' => return full(p, 0.0, 0.0, 7.0 / 8.0, 1.0),
        '▊' => return full(p, 0.0, 0.0, 6.0 / 8.0, 1.0),
        '▋' => return full(p, 0.0, 0.0, 5.0 / 8.0, 1.0),
        '▌' => return full(p, 0.0, 0.0, 0.5, 1.0),
        '▍' => return full(p, 0.0, 0.0, 3.0 / 8.0, 1.0),
        '▎' => return full(p, 0.0, 0.0, 2.0 / 8.0, 1.0),
        '▏' => return full(p, 0.0, 0.0, 1.0 / 8.0, 1.0),
        '▐' => return full(p, 0.5, 0.0, 1.0, 1.0),
        '▔' => return full(p, 0.0, 0.0, 1.0, 1.0 / 8.0),
        '▕' => return full(p, 7.0 / 8.0, 0.0, 1.0, 1.0),
        '░' | '▒' | '▓' => {
            let a = match c {
                '░' => 0.25,
                '▒' => 0.5,
                _ => 0.75,
            };
            let mut faded = color;
            faded.a *= a;
            return p
                .fill_color(faded)
                .fill_rect(px(x), px(0.0), px(cw), px(lh));
        }
        '▖' | '▗' | '▘' | '▙' | '▚' | '▛' | '▜' | '▝' | '▞' | '▟' => {
            // Quadrants: upper-left, upper-right, lower-left, lower-right.
            let q: [bool; 4] = match c {
                '▖' => [false, false, true, false],
                '▗' => [false, false, false, true],
                '▘' => [true, false, false, false],
                '▙' => [true, false, true, true],
                '▚' => [true, false, false, true],
                '▛' => [true, true, true, false],
                '▜' => [true, true, false, true],
                '▝' => [false, true, false, false],
                '▞' => [false, true, true, false],
                _ => [false, true, true, true],
            };
            let mut p = p;
            for (i, on) in q.iter().enumerate() {
                if *on {
                    let (fx, fy) = ((i % 2) as f32 * 0.5, (i / 2) as f32 * 0.5);
                    p = full(p, fx, fy, fx + 0.5, fy + 0.5);
                }
            }
            return p;
        }
        _ => {}
    }
    // Rounded corners: two arms meeting in an arc.
    if matches!(c, '╭' | '╮' | '╯' | '╰') {
        let cx = (x + cw / 2.0).floor() + thin / 2.0;
        let cy = (lh / 2.0).floor() + thin / 2.0;
        let rad = (cw / 2.0).min(lh / 2.0);
        let (ex, ey) = match c {
            '╭' => (x + cw, lh),
            '╮' => (x, lh),
            '╯' => (x, 0.0),
            _ => (x + cw, 0.0),
        };
        // From the vertical edge to the centre, around, to the horizontal edge.
        let sx = if ex > cx { 1.0 } else { -1.0 };
        let sy = if ey > cy { 1.0 } else { -1.0 };
        return p
            .begin_path()
            .move_to(px(cx), px(ey))
            .line_to(px(cx), px(cy + sy * rad))
            .quadratic_curve_to(point(px(cx), px(cy)), point(px(cx + sx * rad), px(cy)))
            .line_to(px(ex), px(cy))
            .stroke_color(color)
            .line_width(px(thin))
            .stroke();
    }
    let Some([up, right, down, left]) = arms(c) else {
        // Dashed and diagonal lines: the font's glyph.
        return p.text_align(CanvasTextAlign::Center).fill_text(
            &c.to_string(),
            px(x + cw / 2.0),
            px(lh * 0.75),
        );
    };
    let heavy = thin * 2.0;
    let w = |k: u8| if k == 2 { heavy } else { thin };
    let cx = (x + cw / 2.0).floor();
    let cy = (lh / 2.0).floor();
    let gap = thin * 2.0; // between the strokes of a double line
    // Horizontal arms.
    for (k, from, to) in [
        (left, x, cx + w(up.max(down)).max(thin)),
        (right, cx, x + cw),
    ] {
        if k == 0 {
            continue;
        }
        if k == 3 {
            p = r(p, from, cy - gap / 2.0 - thin / 2.0, to - from, thin);
            p = r(
                p,
                from,
                cy + gap / 2.0 - thin / 2.0 + thin / 2.0,
                to - from,
                thin,
            );
        } else {
            let t = w(k);
            p = r(p, from, cy - (t / 2.0).floor(), to - from, t);
        }
    }
    for (k, from, to) in [(up, 0.0, cy + w(left.max(right)).max(thin)), (down, cy, lh)] {
        if k == 0 {
            continue;
        }
        if k == 3 {
            p = r(p, cx - gap / 2.0 - thin / 2.0, from, thin, to - from);
            p = r(p, cx + gap / 2.0, from, thin, to - from);
        } else {
            let t = w(k);
            p = r(p, cx - (t / 2.0).floor(), from, t, to - from);
        }
    }
    p
}
