//! The app's icon while it runs, as Settings ▸ General ▸ App Icon picks
//! it: a PNG made the icon of every window of the process (Windows: the
//! title bar, the taskbar and Alt+Tab) or the Dock's (macOS). A packaged
//! app starts with its bundled icon; the app calls this again as it opens
//! and as new windows open. Elsewhere it does nothing.
//!
//! Runs on the platform's main thread.

#[cfg(windows)]
pub fn set(png: &[u8]) -> Result<(), String> {
    use std::cell::RefCell;
    use windows_sys::Win32::Foundation::{HWND, LPARAM};
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::HiDpi::{GetDpiForWindow, GetSystemMetricsForDpi};
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CreateIconFromResourceEx, DestroyIcon, EnumWindows, GetWindowThreadProcessId, HICON,
        ICON_BIG, ICON_SMALL, LR_DEFAULTCOLOR, SM_CXICON, SM_CXSMICON, SendMessageW, WM_SETICON,
    };

    thread_local! {
        /// The icons made from the last PNG, kept alive while windows show
        /// them: (size in pixels, icon).
        static MADE: RefCell<Vec<(i32, HICON)>> = const { RefCell::new(Vec::new()) };
    }

    if png.len() < 8 || &png[1..4] != b"PNG" {
        return Err("not a PNG".into());
    }
    let old: Vec<(i32, HICON)> = MADE.with(|m| std::mem::take(&mut *m.borrow_mut()));

    let mut windows: Vec<HWND> = Vec::new();
    unsafe extern "system" fn each(hwnd: HWND, lparam: LPARAM) -> i32 {
        let mut pid = 0u32;
        unsafe {
            GetWindowThreadProcessId(hwnd, &mut pid);
            if pid == GetCurrentProcessId() {
                (*(lparam as *mut Vec<HWND>)).push(hwnd);
            }
        }
        1
    }
    unsafe { EnumWindows(Some(each), &mut windows as *mut Vec<HWND> as LPARAM) };

    let icon_of = |size: i32| -> HICON {
        MADE.with(|m| {
            let mut m = m.borrow_mut();
            if let Some(&(_, h)) = m.iter().find(|(s, _)| *s == size) {
                return h;
            }
            // A PNG is a valid icon resource since Vista; it is scaled to `size`.
            let h = unsafe {
                CreateIconFromResourceEx(
                    png.as_ptr(),
                    png.len() as u32,
                    1,
                    0x0003_0000,
                    size,
                    size,
                    LR_DEFAULTCOLOR,
                )
            };
            if !h.is_null() {
                m.push((size, h));
            }
            h
        })
    };
    let mut set_any = false;
    for hwnd in windows {
        let dpi = unsafe { GetDpiForWindow(hwnd) }.max(96);
        let big = icon_of(unsafe { GetSystemMetricsForDpi(SM_CXICON, dpi) });
        let small = icon_of(unsafe { GetSystemMetricsForDpi(SM_CXSMICON, dpi) });
        if big.is_null() || small.is_null() {
            continue;
        }
        unsafe {
            SendMessageW(hwnd, WM_SETICON, ICON_BIG as usize, big as isize);
            SendMessageW(hwnd, WM_SETICON, ICON_SMALL as usize, small as isize);
        }
        set_any = true;
    }
    // The windows show the new icons now: the old ones can go.
    for (_, h) in old {
        unsafe { DestroyIcon(h) };
    }
    if set_any {
        Ok(())
    } else {
        Err("no window took the icon".into())
    }
}

#[cfg(target_os = "macos")]
pub fn set(png: &[u8]) -> Result<(), String> {
    use std::ffi::{c_char, c_void};
    type Id = *mut c_void;
    #[link(name = "objc")]
    unsafe extern "C" {
        fn objc_getClass(name: *const c_char) -> Id;
        fn sel_registerName(name: *const c_char) -> Id;
        fn objc_msgSend();
    }
    unsafe {
        let send0: unsafe extern "C" fn(Id, Id) -> Id =
            std::mem::transmute(objc_msgSend as unsafe extern "C" fn());
        let send1: unsafe extern "C" fn(Id, Id, Id) -> Id =
            std::mem::transmute(objc_msgSend as unsafe extern "C" fn());
        let send_bytes: unsafe extern "C" fn(Id, Id, *const c_void, usize) -> Id =
            std::mem::transmute(objc_msgSend as unsafe extern "C" fn());
        let class = |n: &[u8]| objc_getClass(n.as_ptr() as *const c_char);
        let sel = |n: &[u8]| sel_registerName(n.as_ptr() as *const c_char);

        let data = send_bytes(
            class(b"NSData\0"),
            sel(b"dataWithBytes:length:\0"),
            png.as_ptr() as *const c_void,
            png.len(),
        );
        if data.is_null() {
            return Err("no data".into());
        }
        let image = send1(
            send0(class(b"NSImage\0"), sel(b"alloc\0")),
            sel(b"initWithData:\0"),
            data,
        );
        if image.is_null() {
            return Err("not an image".into());
        }
        let app = send0(class(b"NSApplication\0"), sel(b"sharedApplication\0"));
        send1(app, sel(b"setApplicationIconImage:\0"), image);
        send0(image, sel(b"release\0"));
    }
    Ok(())
}

#[cfg(not(any(windows, target_os = "macos")))]
pub fn set(_png: &[u8]) -> Result<(), String> {
    Ok(())
}
