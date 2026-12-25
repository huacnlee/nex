//! What the command line asks a new window to open, so Nex can stand in as
//! the system's terminal: `xdg-terminal-exec` (Omarchy's Super+Return and
//! every TUI it opens) runs it with the arguments its desktop entry names.
//!
//! - `-e PROGRAM [ARGS...]` (or `--command`): run the program instead of the
//!   shell; everything after it is the program's;
//! - `--working-directory=DIR` (or `--dir`): start there;
//! - `--title=TITLE`: names the session;
//! - `--app-id=ID` / `--class=ID`: accepted and ignored.
//!
//! Anything else is left alone, so options the app itself reads still work.

use serde::Serialize;

#[derive(Clone, Debug, Default, PartialEq, Eq, Serialize)]
pub struct Launch {
    pub command: Option<Vec<String>>,
    pub cwd: Option<String>,
    pub title: Option<String>,
}

impl Launch {
    pub fn is_empty(&self) -> bool {
        self.command.is_none() && self.cwd.is_none() && self.title.is_none()
    }
}

/// This process's launch. Read once, as the app starts: Nex then leaves the
/// folder it was started in, which Windows would not delete while it runs.
pub fn take() -> Launch {
    static LAUNCH: std::sync::OnceLock<Launch> = std::sync::OnceLock::new();
    LAUNCH
        .get_or_init(|| {
            let mut launch = parse(std::env::args().skip(1));
            // Relative to the folder Nex was started in, which the server
            // does not know.
            if let Some(dir) = &mut launch.cwd
                && let Ok(full) = std::path::absolute(&*dir)
            {
                *dir = full.to_string_lossy().into_owned();
            }
            nex_core::paths::leave_start_folder();
            launch
        })
        .clone()
}

/// Reads the arguments after the program's name.
pub fn parse<I: IntoIterator<Item = String>>(args: I) -> Launch {
    let mut out = Launch::default();
    let mut args = args.into_iter();
    while let Some(arg) = args.next() {
        if arg == "-e" || arg == "--command" {
            let rest: Vec<String> = args.collect();
            if !rest.is_empty() {
                out.command = Some(rest);
            }
            break;
        }
        let (key, inline) = match arg.split_once('=') {
            Some((k, v)) if k.starts_with("--") => (k.to_owned(), Some(v.to_owned())),
            _ => (arg.clone(), None),
        };
        let slot = match key.as_str() {
            "--working-directory" | "--dir" => &mut out.cwd,
            "--title" => &mut out.title,
            "--app-id" | "--class" => &mut None,
            _ => continue,
        };
        let value = inline.or_else(|| args.next()).filter(|v| !v.is_empty());
        *slot = value;
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    fn p(args: &[&str]) -> Launch {
        parse(args.iter().map(|s| s.to_string()))
    }

    #[test]
    fn nothing_opens_the_usual_window() {
        assert!(p(&[]).is_empty());
        assert!(p(&["--some-app-flag"]).is_empty());
    }

    #[test]
    fn exec_takes_the_rest() {
        let l = p(&["--app-id=org.omarchy.btop", "--title=Btop", "-e", "btop", "--title=x"]);
        assert_eq!(l.command, Some(vec!["btop".into(), "--title=x".into()]));
        assert_eq!(l.title.as_deref(), Some("Btop"));
    }

    #[test]
    fn working_directory_both_forms() {
        assert_eq!(p(&["--working-directory=/tmp"]).cwd.as_deref(), Some("/tmp"));
        assert_eq!(p(&["--dir", "/a b"]).cwd.as_deref(), Some("/a b"));
        assert_eq!(p(&["--working-directory="]).cwd, None);
    }

    #[test]
    fn a_dev_host_separator_is_skipped() {
        let l = p(&["--dev-server", "ws://x", "--app-id", "com.huacnlee.nex", "--", "--working-directory=/tmp", "-e", "top"]);
        assert_eq!(l.cwd.as_deref(), Some("/tmp"));
        assert_eq!(l.command, Some(vec!["top".into()]));
    }

    #[test]
    fn empty_exec_is_a_shell() {
        assert_eq!(p(&["-e"]).command, None);
    }
}
