//! API keys for plugins, in the macOS Keychain, where they look for them
//! (`security find-generic-password -s linear-api-key`). Saved with the
//! same `security` tool, so it may read them back without asking.

use std::io::Write;
use std::process::{Command, Stdio};

const TOOL: &str = "/usr/bin/security";

pub fn exists(service: &str) -> bool {
    // Without -w it looks the item up and leaves the key alone.
    Command::new(TOOL)
        .args(["find-generic-password", "-s", service])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|s| s.success())
}

/// `keychain` is a keychain file, the person's own when `None`.
pub fn save(service: &str, secret: &str, keychain: Option<&str>) -> Result<(), String> {
    if secret.chars().any(char::is_control) {
        return Err("the key has a line break in it".into());
    }
    let account = std::env::var("USER").unwrap_or_else(|_| "nex".into());
    // Given on standard input: on a command line any program could read it.
    let command = format!(
        "add-generic-password -U -a {} -s {} -w {} {}\n",
        quoted(&account),
        quoted(service),
        quoted(secret),
        keychain.map(quoted).unwrap_or_default()
    );
    let failed = |e: std::io::Error| format!("the Keychain could not be opened: {e}");
    let mut child = Command::new(TOOL)
        .arg("-i")
        .stdin(Stdio::piped())
        .stdout(Stdio::null())
        .stderr(Stdio::piped())
        .spawn()
        .map_err(failed)?;
    child
        .stdin
        .take()
        .expect("piped")
        .write_all(command.as_bytes())
        .map_err(failed)?;
    let out = child.wait_with_output().map_err(failed)?;
    let said = String::from_utf8_lossy(&out.stderr);
    // `security -i` ends well even when the command in it failed.
    if out.status.success() && said.trim().is_empty() {
        Ok(())
    } else {
        Err(format!("the Keychain refused the key: {}", said.trim()))
    }
}

fn quoted(s: &str) -> String {
    format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
}

#[cfg(all(test, target_os = "macos"))]
mod tests {
    use super::*;

    #[test]
    fn keeps_a_key_exactly() {
        let file =
            std::env::temp_dir().join(format!("nex-secret-{}.keychain-db", std::process::id()));
        let path = file.to_str().unwrap();
        let tool = |args: &[&str]| Command::new(TOOL).args(args).output().unwrap();
        tool(&["create-keychain", "-p", "test", path]);
        let key = r#"lin_a"b\c $HOME 'd' `e`"#;
        let saved =
            save("nex-test", "first", Some(path)).and_then(|()| save("nex-test", key, Some(path)));
        let read = tool(&["find-generic-password", "-s", "nex-test", "-w", path]);
        tool(&["delete-keychain", path]);
        saved.unwrap();
        assert_eq!(
            String::from_utf8_lossy(&read.stdout).trim_end_matches('\n'),
            key
        );
    }
}
