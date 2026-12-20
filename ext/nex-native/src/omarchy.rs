//! The Omarchy system theme, as a terminal theme.
//!
//! Omarchy's current theme is a directory (often a symlink), not an OS flag:
//! `~/.local/state/omarchy/current/theme/colors.toml` holds the palette and
//! `~/.local/state/omarchy/current/theme.name` its name. Older installations
//! keep it in `~/.config/omarchy/current`, read only when the state
//! directory is absent. `omarchy theme set` swaps the directory, so it is
//! followed by reading it again every second and telling the app when what
//! it reads changed (a stat and two small reads: no watcher to re-arm when
//! the symlink moves).
//!
//! `colors.toml` comes in two formats, mixed at will: the terminal one
//! (`color0` … `color15`) and the semantic one (`red`, `bright_red`,
//! `muted`, …). The semantic one maps to the sixteen colours as Omarchy's
//! own terminal configs do: black, red … cyan, foreground; muted, bright
//! red … bright cyan, bright foreground.

use std::path::{Path, PathBuf};
use std::sync::Arc;
use std::sync::atomic::{AtomicBool, Ordering};
use std::time::Duration;

use serde_json::{Value as Json, json};

/// The `current` directory under `home`: the state one, or the legacy one
/// when the state one does not exist at all.
fn current_dir(home: &Path) -> PathBuf {
    let current = home.join(".local/state/omarchy/current");
    match std::fs::symlink_metadata(&current) {
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => home.join(".config/omarchy/current"),
        _ => current,
    }
}

/// What a theme is read from: `colors.toml`'s text and `theme.name`'s.
fn read_files(home: &Path) -> Option<(String, String)> {
    let dir = current_dir(home);
    let colors = std::fs::read_to_string(dir.join("theme/colors.toml")).ok()?;
    let name = std::fs::read_to_string(dir.join("theme.name")).unwrap_or_default();
    Some((colors, name))
}

/// `key = "#rrggbb"` lines (or single-quoted); anything else (tables, numbers, comments) is
/// skipped. Omarchy's files are this flat.
fn colors(text: &str) -> Vec<(String, String)> {
    let mut out = Vec::new();
    for line in text.lines() {
        let line = line.trim();
        if line.starts_with('#') || line.starts_with('[') {
            continue;
        }
        let Some((key, value)) = line.split_once('=') else {
            continue;
        };
        let value = value.trim();
        let Some(quote) = value.chars().next().filter(|c| *c == '"' || *c == '\'') else {
            continue;
        };
        let Some((value, _)) = value[1..].split_once(quote) else {
            continue;
        };
        out.push((key.trim().to_owned(), value.to_owned()));
    }
    out
}

/// `#RRGGBB` in lower case, or `None`.
fn hex(value: &str) -> Option<String> {
    let h = value.strip_prefix('#')?;
    (h.len() == 6 && h.bytes().all(|b| b.is_ascii_hexdigit()))
        .then(|| format!("#{}", h.to_ascii_lowercase()))
}

fn luminance(c: &str) -> f64 {
    let v = u32::from_str_radix(&c[1..], 16).unwrap_or(0);
    let ch = |s: u32| {
        let s = (s & 255) as f64 / 255.0;
        if s <= 0.03928 {
            s / 12.92
        } else {
            ((s + 0.055) / 1.055).powf(2.4)
        }
    };
    0.2126 * ch(v >> 16) + 0.7152 * ch(v >> 8) + 0.0722 * ch(v)
}

/// The theme `colors.toml` describes, named `name` ("Omarchy" when empty),
/// as the app's terminal theme: `{ name, appearance, background,
/// foreground, cursor, cursorText, selection, selectionText, ansi }`.
/// `None` without a background, a foreground or all sixteen colours.
pub fn parse(text: &str, name: &str) -> Option<Json> {
    let values = colors(text);
    let get = |keys: &[&str]| {
        keys.iter().find_map(|k| {
            values
                .iter()
                .find(|(key, _)| key == k)
                .and_then(|(_, v)| hex(v))
        })
    };
    let background = get(&["background"])?;
    let foreground = get(&["foreground"])?;
    let bright_fg = get(&["bright_foreground"]).unwrap_or_else(|| foreground.clone());
    const STANDARD: [&str; 6] = ["red", "green", "yellow", "blue", "magenta", "cyan"];
    let mut ansi = Vec::with_capacity(16);
    for i in 0..16 {
        let numbered = format!("color{i}");
        let semantic = match i {
            0 => get(&["black"]).or_else(|| Some(background.clone())),
            1..=6 => get(&[STANDARD[i - 1]]),
            7 => get(&["white"]).or_else(|| Some(foreground.clone())),
            8 => get(&["bright_black", "muted"]),
            9..=14 => {
                get(&[&format!("bright_{}", STANDARD[i - 9])]).or_else(|| get(&[STANDARD[i - 9]]))
            }
            _ => get(&["bright_white"]).or_else(|| Some(bright_fg.clone())),
        };
        ansi.push(get(&[&numbered]).or(semantic)?);
    }
    let appearance = match values
        .iter()
        .find(|(k, _)| k == "mode")
        .map(|(_, v)| v.as_str())
    {
        Some("light") => "light",
        Some("dark") => "dark",
        _ if luminance(&background) > luminance(&foreground) => "light",
        _ => "dark",
    };
    let cursor = get(&["cursor", "bright_foreground"]).unwrap_or_else(|| foreground.clone());
    let selection = get(&["selection_background", "selection"]);
    let selection_text = get(&["selection_foreground"]).unwrap_or_else(|| bright_fg.clone());
    let name = name.trim();
    Some(json!({
        "name": if name.is_empty() { "Omarchy".to_owned() } else { title(name) },
        "appearance": appearance,
        "background": background,
        "foreground": foreground,
        "cursor": cursor,
        "cursorText": background,
        "selection": selection,
        "selectionText": selection_text,
        "ansi": ansi,
    }))
}

/// `tokyo-night` → `Tokyo Night`, as Omarchy's theme menu shows it.
fn title(slug: &str) -> String {
    slug.split(['-', '_', ' '])
        .filter(|w| !w.is_empty())
        .map(|w| {
            let mut c = w.chars();
            c.next()
                .map(|f| f.to_uppercase().collect::<String>() + c.as_str())
                .unwrap_or_default()
        })
        .collect::<Vec<_>>()
        .join(" ")
}

/// The system theme under `home`, or `None` where there is none (another
/// OS, no Omarchy, a broken `colors.toml`).
pub fn load_from(home: &Path) -> Option<Json> {
    let (colors, name) = read_files(home)?;
    parse(&colors, &name)
}

fn home() -> Option<PathBuf> {
    std::env::var_os("HOME")
        .filter(|h| !h.is_empty())
        .map(PathBuf::from)
}

/// Calls `send` with the theme now (or null), then each time the files say
/// something else, until `stop` is set or `send` says the app is gone.
pub fn watch(stop: Arc<AtomicBool>, send: impl Fn(Json) -> bool + Send + 'static) {
    match home() {
        Some(home) => watch_in(home, stop, send, Duration::from_secs(1)),
        None => {
            send(Json::Null);
        }
    }
}

fn watch_in(
    home: PathBuf,
    stop: Arc<AtomicBool>,
    send: impl Fn(Json) -> bool + Send + 'static,
    every: Duration,
) {
    let spawned = std::thread::Builder::new()
        .name("nex-omarchy-theme".into())
        .spawn(move || {
            let mut seen: Option<Option<(String, String)>> = None;
            while !stop.load(Ordering::Relaxed) {
                let now = read_files(&home);
                if seen.as_ref() != Some(&now) {
                    let theme = now
                        .as_ref()
                        .and_then(|(c, n)| parse(c, n))
                        .unwrap_or(Json::Null);
                    if !send(theme) {
                        return;
                    }
                    seen = Some(now);
                }
                std::thread::sleep(every);
            }
        });
    // Without the thread the app has no system theme, as off Omarchy.
    if let Err(e) = spawned {
        log::warn!("omarchy theme: {e}");
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SEMANTIC: &str = r##"mode = "dark"
accent = "#407e70"
selection = "#333333"
muted = "#1e1e1e"
background = "#000000"
foreground = "#EFEFEF"
bright_foreground = "#ffffff"
red = "#D35F5F"
yellow = "#FFC107"
green = "#8A9A7B"
cyan = "#88AABB"
blue = "#8A9FBE"
magenta = "#C1A1C1"
bright_red = "#B91C1C"
bright_yellow = "#F59E0B"
bright_green = "#A5B799"
bright_cyan = "#A2C4D3"
bright_blue = "#A4BBDD"
bright_magenta = "#D9B9D9"
"##;

    #[test]
    fn semantic_maps_as_omarchys_terminal_configs() {
        // Midnight's ghostty.conf, as Omarchy generates it.
        let t = parse(SEMANTIC, "midnight\n").unwrap();
        assert_eq!(t["name"], "Midnight");
        assert_eq!(t["appearance"], "dark");
        let want = [
            "#000000", "#d35f5f", "#8a9a7b", "#ffc107", "#8a9fbe", "#c1a1c1", "#88aabb", "#efefef",
            "#1e1e1e", "#b91c1c", "#a5b799", "#f59e0b", "#a4bbdd", "#d9b9d9", "#a2c4d3", "#ffffff",
        ];
        assert_eq!(t["ansi"], json!(want));
        assert_eq!(t["selection"], "#333333");
        assert_eq!(t["selectionText"], "#ffffff");
        assert_eq!(t["cursor"], "#ffffff");
    }

    #[test]
    fn terminal_format_and_appearance_from_luminance() {
        let mut text = String::from(
            "background = \"#fafafa\"\nforeground = \"#202020\"\ncursor = \"#0050f4\"\n",
        );
        for i in 0..16 {
            text += &format!("color{i} = \"#0{:x}0000\" # c\n", i);
        }
        let t = parse(
            &text.replace("background = \"#fafafa\"", "background = '#fafafa'"),
            "",
        )
        .unwrap();
        assert_eq!(t["name"], "Omarchy");
        assert_eq!(t["appearance"], "light");
        assert_eq!(t["ansi"][15], "#0f0000");
        assert_eq!(t["cursor"], "#0050f4");
        assert_eq!(t["selection"], Json::Null);
    }

    #[test]
    fn incomplete_or_bad_palettes_are_none() {
        assert!(parse("foreground = \"#ffffff\"", "x").is_none());
        assert!(parse(&SEMANTIC.replace("#D35F5F", "red"), "x").is_none());
        assert!(
            parse(
                &SEMANTIC
                    .replace("red = ", "rouge = ")
                    .replace("bright_rouge", "bright_red"),
                "x"
            )
            .is_none()
        );
    }

    #[test]
    fn state_dir_wins_and_legacy_is_read_only_without_it() {
        let home = std::env::temp_dir().join(format!("nex-omarchy-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&home);
        let legacy = home.join(".config/omarchy/current/theme");
        std::fs::create_dir_all(&legacy).unwrap();
        std::fs::write(legacy.join("colors.toml"), SEMANTIC).unwrap();
        assert_eq!(load_from(&home).unwrap()["name"], "Omarchy");
        // A state directory without a theme hides the legacy one.
        std::fs::create_dir_all(home.join(".local/state/omarchy/current")).unwrap();
        assert!(load_from(&home).is_none());
        let _ = std::fs::remove_dir_all(&home);
    }

    #[test]
    fn watch_reports_now_and_each_change() {
        let home = std::env::temp_dir().join(format!("nex-omarchy-watch-{}", std::process::id()));
        let _ = std::fs::remove_dir_all(&home);
        let dir = home.join(".local/state/omarchy/current/theme");
        std::fs::create_dir_all(&dir).unwrap();
        let (tx, rx) = std::sync::mpsc::channel();
        let stop = Arc::new(AtomicBool::new(false));
        watch_in(
            home.clone(),
            stop.clone(),
            move |t| tx.send(t).is_ok(),
            Duration::from_millis(10),
        );
        let next = || rx.recv_timeout(Duration::from_secs(5)).unwrap();
        assert_eq!(next(), Json::Null);
        // Written whole, as `omarchy theme set` swaps the directory.
        std::fs::write(home.join("colors.tmp"), SEMANTIC).unwrap();
        std::fs::rename(home.join("colors.tmp"), dir.join("colors.toml")).unwrap();
        assert_eq!(next()["appearance"], "dark");
        std::fs::write(
            home.join(".local/state/omarchy/current/theme.name"),
            "rose-pine",
        )
        .unwrap();
        assert_eq!(next()["name"], "Rose Pine");
        stop.store(true, Ordering::Relaxed);
        let _ = std::fs::remove_dir_all(&home);
    }
}
