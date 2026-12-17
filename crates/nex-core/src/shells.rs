//! Shells beyond the ones found on PATH: the WSL distributions registered
//! for this user (one choice each, as Windows Terminal makes one profile
//! each), and splitting a command line the user typed into its arguments.

use crate::server::ShellChoice;

/// A command line's arguments, split as Windows does for a program's
/// command line: spaces and tabs separate arguments, double quotes group
/// (and are dropped), `\"` is a literal quote and other backslashes are
/// kept, so `"C:\Program Files\Git\bin\bash.exe" --login -i` is three.
pub fn split_command_line(line: &str) -> Vec<String> {
    let mut out = Vec::new();
    let mut cur = String::new();
    let mut started = false;
    let mut quoted = false;
    let mut chars = line.chars().peekable();
    while let Some(c) = chars.next() {
        match c {
            '\\' if chars.peek() == Some(&'"') => {
                chars.next();
                cur.push('"');
                started = true;
            }
            '"' => {
                quoted = !quoted;
                started = true;
            }
            ' ' | '\t' | '\n' | '\r' if !quoted => {
                if started {
                    out.push(std::mem::take(&mut cur));
                    started = false;
                }
            }
            _ => {
                cur.push(c);
                started = true;
            }
        }
    }
    if started {
        out.push(cur);
    }
    out
}

/// One choice per WSL distribution, given `wsl.exe`'s path, the registered
/// distributions (their key, a GUID, and name) and the default one's key:
/// the default first, then the rest in registry order. Docker Desktop's
/// own distributions are left out, as Windows Terminal leaves them out.
pub fn wsl_choices(wsl: &str, distros: &[(String, String)], default: Option<&str>) -> Vec<ShellChoice> {
    let is_default = |key: &str| default.is_some_and(|d| d.eq_ignore_ascii_case(key));
    let mut list: Vec<&(String, String)> = distros
        .iter()
        .filter(|(_, name)| !name.trim().is_empty() && !name.starts_with("docker-desktop"))
        .collect();
    list.sort_by_key(|(key, _)| !is_default(key));
    list.into_iter()
        .map(|(_, name)| ShellChoice {
            id: format!("wsl:{name}"),
            name: name.clone(),
            command: vec![wsl.to_owned(), "-d".into(), name.clone(), "--cd".into(), "~".into()],
        })
        .collect()
}

/// The WSL distributions registered for this user, read from the registry
/// (`HKCU\…\Lxss`): nothing runs, so it costs no start-up time. None when
/// `wsl.exe` is missing or no distribution is installed.
#[cfg(windows)]
pub fn wsl_shells() -> Vec<ShellChoice> {
    let Some(wsl) = crate::server::which("wsl.exe").or_else(|| {
        let root = std::env::var_os("SystemRoot")?;
        let p = std::path::Path::new(&root).join("System32").join("wsl.exe");
        p.is_file().then_some(p)
    }) else {
        return Vec::new();
    };
    let (distros, default) = registry::lxss();
    wsl_choices(&wsl.to_string_lossy(), &distros, default.as_deref())
}

#[cfg(windows)]
mod registry {
    use windows_sys::Win32::Foundation::ERROR_SUCCESS;
    use windows_sys::Win32::System::Registry::{
        HKEY, HKEY_CURRENT_USER, KEY_READ, RRF_RT_REG_SZ, RegCloseKey, RegEnumKeyExW, RegGetValueW, RegOpenKeyExW,
    };

    const LXSS: &str = r"Software\Microsoft\Windows\CurrentVersion\Lxss";

    fn wide(s: &str) -> Vec<u16> {
        s.encode_utf16().chain(std::iter::once(0)).collect()
    }

    /// A string value of `key\sub` (`sub` empty for `key` itself).
    fn string(key: HKEY, sub: &str, value: &str) -> Option<String> {
        let (sub, value) = (wide(sub), wide(value));
        let mut buf = vec![0u16; 256];
        loop {
            let mut bytes = (buf.len() * 2) as u32;
            let err = unsafe {
                RegGetValueW(key, sub.as_ptr(), value.as_ptr(), RRF_RT_REG_SZ, std::ptr::null_mut(), buf.as_mut_ptr().cast(), &mut bytes)
            };
            if err == windows_sys::Win32::Foundation::ERROR_MORE_DATA && buf.len() < 32 * 1024 {
                buf.resize(bytes as usize / 2 + 1, 0);
                continue;
            }
            if err != ERROR_SUCCESS {
                return None;
            }
            let len = (bytes as usize / 2).min(buf.len());
            let s = &buf[..len];
            let end = s.iter().position(|&c| c == 0).unwrap_or(len);
            return Some(String::from_utf16_lossy(&s[..end]));
        }
    }

    /// The distributions under `Lxss` (subkey name, `DistributionName`)
    /// and its `DefaultDistribution`.
    pub fn lxss() -> (Vec<(String, String)>, Option<String>) {
        let mut key: HKEY = std::ptr::null_mut();
        let path = wide(LXSS);
        if unsafe { RegOpenKeyExW(HKEY_CURRENT_USER, path.as_ptr(), 0, KEY_READ, &mut key) } != ERROR_SUCCESS {
            return (Vec::new(), None);
        }
        let mut distros = Vec::new();
        let mut name = [0u16; 256];
        for index in 0.. {
            let mut len = name.len() as u32;
            let err = unsafe {
                RegEnumKeyExW(
                    key,
                    index,
                    name.as_mut_ptr(),
                    &mut len,
                    std::ptr::null(),
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                    std::ptr::null_mut(),
                )
            };
            if err != ERROR_SUCCESS {
                break;
            }
            let sub = String::from_utf16_lossy(&name[..len as usize]);
            if let Some(distro) = string(key, &sub, "DistributionName") {
                distros.push((sub, distro));
            }
        }
        let default = string(key, "", "DefaultDistribution");
        unsafe { RegCloseKey(key) };
        (distros, default)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn split(s: &str) -> Vec<String> {
        split_command_line(s)
    }

    #[test]
    fn splits_plain_and_quoted_arguments() {
        assert_eq!(split("nu"), ["nu"]);
        assert_eq!(split("  bash  --login\t-i "), ["bash", "--login", "-i"]);
        assert_eq!(split(r#""C:\Program Files\Git\bin\bash.exe" --login -i"#), [r"C:\Program Files\Git\bin\bash.exe", "--login", "-i"]);
        assert_eq!(split(r#"ssh -t host "tmux new -A""#), ["ssh", "-t", "host", "tmux new -A"]);
        assert_eq!(split(r#"a"b c"d"#), ["ab cd"]);
        assert_eq!(split(r#"echo "" x"#), ["echo", "", "x"]);
        assert_eq!(split(r#"say \"hi\""#), ["say", "\"hi\""]);
        assert_eq!(split(r"C:\tools\x.exe"), [r"C:\tools\x.exe"]);
        assert!(split("   ").is_empty());
        // An unclosed quote runs to the end.
        assert_eq!(split(r#"a "b c"#), ["a", "b c"]);
    }

    #[test]
    fn wsl_choices_put_the_default_first_and_skip_docker() {
        let d = |k: &str, n: &str| (k.to_owned(), n.to_owned());
        let distros = [
            d("{a}", "Debian"),
            d("{b}", "docker-desktop"),
            d("{c}", "Ubuntu-22.04"),
            d("{d}", "docker-desktop-data"),
            d("{e}", "  "),
        ];
        let got = wsl_choices(r"C:\Windows\System32\wsl.exe", &distros, Some("{C}"));
        let names: Vec<_> = got.iter().map(|c| c.name.as_str()).collect();
        assert_eq!(names, ["Ubuntu-22.04", "Debian"]);
        assert_eq!(got[0].id, "wsl:Ubuntu-22.04");
        assert_eq!(got[0].command, [r"C:\Windows\System32\wsl.exe", "-d", "Ubuntu-22.04", "--cd", "~"]);
        // No default (or an unknown one) keeps the registry's order.
        let names: Vec<_> = wsl_choices("wsl.exe", &distros, None).into_iter().map(|c| c.name).collect();
        assert_eq!(names, ["Debian", "Ubuntu-22.04"]);
        assert!(wsl_choices("wsl.exe", &[], Some("{a}")).is_empty());
    }
}
