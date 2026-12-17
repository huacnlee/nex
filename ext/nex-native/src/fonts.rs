//! The font families installed here, for Settings' fallback font picker:
//! CoreText's on macOS, GDI's on Windows and fontconfig's (`fc-list`) on
//! Linux.

/// The installed families, sorted and deduplicated, without hidden ones
/// (macOS's `.`-prefixed system faces, Windows' `@`-prefixed vertical
/// ones). Empty when they cannot be read.
pub fn installed_families() -> Vec<String> {
    tidy(platform_families())
}

/// `names` sorted case-insensitively and deduplicated, blank and hidden
/// names dropped.
fn tidy(names: Vec<String>) -> Vec<String> {
    let mut names: Vec<String> = names
        .into_iter()
        .map(|n| n.trim().to_owned())
        .filter(|n| !n.is_empty() && !n.starts_with('.') && !n.starts_with('@'))
        .collect();
    names.sort_by(|a, b| a.to_lowercase().cmp(&b.to_lowercase()).then_with(|| a.cmp(b)));
    names.dedup();
    names
}

#[cfg(target_os = "macos")]
fn platform_families() -> Vec<String> {
    use std::ffi::{c_char, c_void};
    type CFIndex = isize;
    #[link(name = "CoreFoundation", kind = "framework")]
    unsafe extern "C" {
        fn CFArrayGetCount(array: *const c_void) -> CFIndex;
        fn CFArrayGetValueAtIndex(array: *const c_void, index: CFIndex) -> *const c_void;
        fn CFStringGetLength(string: *const c_void) -> CFIndex;
        fn CFStringGetMaximumSizeForEncoding(length: CFIndex, encoding: u32) -> CFIndex;
        fn CFStringGetCString(string: *const c_void, buffer: *mut c_char, size: CFIndex, encoding: u32) -> u8;
        fn CFRelease(cf: *const c_void);
    }
    #[link(name = "CoreText", kind = "framework")]
    unsafe extern "C" {
        fn CTFontManagerCopyAvailableFontFamilyNames() -> *const c_void;
    }
    const UTF8: u32 = 0x0800_0100;
    let mut out = Vec::new();
    // SAFETY: CoreText returns a retained CFArray of CFStrings (or null),
    // released here once read; each string is read within its array's
    // lifetime into a buffer of the size CoreFoundation asks for.
    unsafe {
        let array = CTFontManagerCopyAvailableFontFamilyNames();
        if array.is_null() {
            return out;
        }
        for i in 0..CFArrayGetCount(array) {
            let s = CFArrayGetValueAtIndex(array, i);
            if s.is_null() {
                continue;
            }
            let size = CFStringGetMaximumSizeForEncoding(CFStringGetLength(s), UTF8) + 1;
            let mut buf = vec![0u8; size.max(1) as usize];
            if CFStringGetCString(s, buf.as_mut_ptr().cast(), size, UTF8) != 0 {
                let end = buf.iter().position(|&b| b == 0).unwrap_or(buf.len());
                out.push(String::from_utf8_lossy(&buf[..end]).into_owned());
            }
        }
        CFRelease(array);
    }
    out
}

#[cfg(windows)]
fn platform_families() -> Vec<String> {
    use windows_sys::Win32::Foundation::LPARAM;
    use windows_sys::Win32::Graphics::Gdi::{DEFAULT_CHARSET, EnumFontFamiliesExW, GetDC, LOGFONTW, ReleaseDC, TEXTMETRICW};

    unsafe extern "system" fn each(font: *const LOGFONTW, _: *const TEXTMETRICW, _: u32, names: LPARAM) -> i32 {
        // SAFETY: GDI passes a valid LOGFONTW; `names` is the Vec below,
        // alive for the whole enumeration.
        unsafe {
            let face = &(*font).lfFaceName;
            let len = face.iter().position(|&c| c == 0).unwrap_or(face.len());
            (*(names as *mut Vec<String>)).push(String::from_utf16_lossy(&face[..len]));
        }
        1
    }

    let mut names: Vec<String> = Vec::new();
    // SAFETY: the screen DC is released after use; a zeroed LOGFONTW with
    // DEFAULT_CHARSET and no face name enumerates every family; the
    // callback only writes into `names`, which outlives the call.
    unsafe {
        let dc = GetDC(std::ptr::null_mut());
        if dc.is_null() {
            return names;
        }
        let mut font: LOGFONTW = std::mem::zeroed();
        font.lfCharSet = DEFAULT_CHARSET as _;
        EnumFontFamiliesExW(dc, &font, Some(each), &mut names as *mut Vec<String> as LPARAM, 0);
        ReleaseDC(std::ptr::null_mut(), dc);
    }
    names
}

#[cfg(all(unix, not(target_os = "macos")))]
fn platform_families() -> Vec<String> {
    let Ok(out) = std::process::Command::new("fc-list").args([":", "family"]).output() else {
        return Vec::new();
    };
    fc_list_names(&String::from_utf8_lossy(&out.stdout))
}

/// The family names of `fc-list : family` output: one font per line, its
/// family names (localized ones too) separated by commas, `-` and `,`
/// escaped with a backslash.
#[cfg_attr(not(all(unix, not(target_os = "macos"))), allow(dead_code))]
fn fc_list_names(output: &str) -> Vec<String> {
    let mut names = Vec::new();
    for line in output.lines() {
        let mut name = String::new();
        let mut chars = line.chars();
        while let Some(c) = chars.next() {
            match c {
                '\\' => name.extend(chars.next()),
                ',' => names.push(std::mem::take(&mut name)),
                c => name.push(c),
            }
        }
        names.push(name);
    }
    names
}

#[cfg(not(any(unix, windows)))]
fn platform_families() -> Vec<String> {
    Vec::new()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn tidy_sorts_dedupes_and_drops_hidden() {
        let names = ["Menlo", ".SF NS", "", "PingFang SC", "menlo", "@MS Gothic", "Menlo", " Hiragino Sans "];
        assert_eq!(tidy(names.map(String::from).to_vec()), ["Hiragino Sans", "Menlo", "menlo", "PingFang SC"]);
    }

    #[test]
    fn fc_list_splits_names_and_unescapes() {
        let out = "DejaVu Sans,DejaVu Sans Light\nNoto Sans CJK SC,Noto Sans CJK SC Regular\nFoo\\-Bar\n";
        assert_eq!(
            tidy(fc_list_names(out)),
            ["DejaVu Sans", "DejaVu Sans Light", "Foo-Bar", "Noto Sans CJK SC", "Noto Sans CJK SC Regular"]
        );
    }
}
