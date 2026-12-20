//! Files dropped on a terminal, or copied in a file manager and pasted: the
//! program gets their paths, escaped for its shell, as Terminal.app and
//! Windows Terminal give them. Claude Code and the like read such a path as
//! the file itself (an image is attached).

use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU32, Ordering};

use nsh_core::picker::PickedFile;

/// The text for the files at `uris` (`file:` URLs), separated by spaces;
/// empty when none is a local path.
pub fn text_of(uris: &[String]) -> String {
    let paths: Vec<String> = uris
        .iter()
        .filter_map(|u| url::Url::parse(u).ok()?.to_file_path().ok())
        .map(|p| escape(&p.to_string_lossy(), cfg!(windows)))
        .collect();
    paths.join(" ")
}

/// `path` as one word of a shell's command line. A backslash before each
/// special character, as macOS writes it; on Windows, double quotes.
fn escape(path: &str, windows: bool) -> String {
    if windows {
        let plain = path
            .chars()
            .all(|c| c.is_alphanumeric() || "\\/:._-~".contains(c));
        return if plain {
            path.to_owned()
        } else {
            format!("\"{path}\"")
        };
    }
    // A backslash does not keep a line break: quotes do.
    if path.chars().any(char::is_control) {
        return format!("'{}'", path.replace('\'', r"'\''"));
    }
    let mut out = String::with_capacity(path.len());
    for c in path.chars() {
        if c.is_ascii() && !c.is_ascii_alphanumeric() && !"/._-+,:@%".contains(c) {
            out.push('\\');
        }
        out.push(c);
    }
    out
}

/// Writes files a drag gave as contents alone (an image out of a web page)
/// to a temporary folder of their own, and returns their `file:` URLs.
pub fn keep(files: &[PickedFile]) -> std::io::Result<Vec<String>> {
    static NEXT: AtomicU32 = AtomicU32::new(0);
    let mut uris = Vec::new();
    for f in files {
        let dir: PathBuf = std::env::temp_dir().join(format!(
            "nex-drop-{}-{}",
            std::process::id(),
            NEXT.fetch_add(1, Ordering::Relaxed)
        ));
        std::fs::create_dir_all(&dir)?;
        // Its name only: never a path out of the folder.
        let name = Path::new(&f.name).file_name().unwrap_or("file".as_ref());
        let path = dir.join(name);
        std::fs::write(&path, &*f.data)?;
        uris.extend(url::Url::from_file_path(&path).ok().map(String::from));
    }
    Ok(uris)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn paths_are_one_word_each() {
        assert_eq!(escape("/a/b-1.png", false), "/a/b-1.png");
        assert_eq!(
            escape("/a/My Shot (1).png", false),
            r"/a/My\ Shot\ \(1\).png"
        );
        assert_eq!(
            escape("/a/$(id)'`;&.txt", false),
            r"/a/\$\(id\)\'\`\;\&.txt"
        );
        assert_eq!(escape("/a/截图 1.png", false), r"/a/截图\ 1.png");
        assert_eq!(escape("/a/x\ny'.txt", false), "'/a/x\ny'\\''.txt'");
        assert_eq!(escape(r"C:\a\b.png", true), r"C:\a\b.png");
        assert_eq!(
            escape(r"C:\My Files\b.png", true),
            "\"C:\\My Files\\b.png\""
        );
    }

    #[cfg(unix)]
    #[test]
    fn urls_become_paths() {
        let uris = [
            "file:///a/My%20Shot.png".to_owned(),
            "https://x.y/z".to_owned(),
            "file:///b".to_owned(),
        ];
        assert_eq!(text_of(&uris), r"/a/My\ Shot.png /b");
    }

    #[cfg(unix)]
    #[test]
    fn contents_are_kept_in_a_file_of_their_name() {
        let file = PickedFile::new("../up one.png", "image/png", vec![1u8, 2, 3].into());
        let uris = keep(&[file]).unwrap();
        let path = url::Url::parse(&uris[0]).unwrap().to_file_path().unwrap();
        assert_eq!(path.file_name().unwrap(), "up one.png");
        assert!(path.starts_with(std::env::temp_dir()));
        assert_eq!(std::fs::read(&path).unwrap(), [1, 2, 3]);
        std::fs::remove_dir_all(path.parent().unwrap()).unwrap();
    }
}
