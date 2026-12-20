//! Super (Windows key) shortcuts on Windows, while a window of ours is in
//! front.
//!
//! Explorer takes most Win+key combinations before any window sees them
//! (Win+W, Win+arrows, Win+1…9, Win+Tab, Win+Space…), so a keymap binding
//! of `super+w` never fires there. Omarchy's keys live on them, so a
//! low-level keyboard hook takes the combinations the app binds, and only
//! those, only while the Windows key is held and one of our windows is the
//! foreground one: everywhere else, and for every other combination, the
//! shell keeps its keys. Win+L and Ctrl+Alt+Del cannot be taken by anyone.
//!
//! A taken key is swallowed and reported to the app (on its engine thread);
//! its release is swallowed too. Swallowing a key leaves the shell seeing
//! the Windows key go down and up alone, which opens Start: an unassigned
//! key (0xE8) is injected while it is held, as AutoHotkey and PowerToys do.
//! Injected input (ours or another program's) is never taken.

use std::sync::Mutex;

/// A taken combination: its virtual key and modifiers besides Win.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Combo {
    pub vk: u16,
    pub shift: bool,
    pub ctrl: bool,
    pub alt: bool,
}

/// Parses a keymap keystroke with Super (`super+shift+left`); `None` for
/// one without Super or a key this does not know.
pub fn parse(keystroke: &str) -> Option<Combo> {
    let lower = keystroke.to_ascii_lowercase();
    let parts: Vec<&str> = lower.split('+').collect();
    let (key, mods) = parts.split_last()?;
    let mut combo = Combo {
        vk: 0,
        shift: false,
        ctrl: false,
        alt: false,
    };
    let mut sup = false;
    for m in mods {
        match *m {
            "super" | "win" | "cmd" | "command" | "meta" => sup = true,
            "shift" => combo.shift = true,
            "ctrl" | "control" => combo.ctrl = true,
            "alt" | "option" | "opt" => combo.alt = true,
            _ => return None,
        }
    }
    if !sup {
        return None;
    }
    combo.vk = vk_of(if key.is_empty() { "plus" } else { key })?;
    Some(combo)
}

fn vk_of(key: &str) -> Option<u16> {
    let k = match key {
        "enter" | "return" => 0x0D,
        "tab" => 0x09,
        "space" => 0x20,
        "backspace" => 0x08,
        "escape" | "esc" => 0x1B,
        "delete" => 0x2E,
        "insert" => 0x2D,
        "home" => 0x24,
        "end" => 0x23,
        "pageup" => 0x21,
        "pagedown" => 0x22,
        "left" => 0x25,
        "up" => 0x26,
        "right" => 0x27,
        "down" => 0x28,
        "-" | "minus" => 0xBD,
        "=" | "plus" => 0xBB,
        "," => 0xBC,
        "." => 0xBE,
        "/" => 0xBF,
        "`" => 0xC0,
        "[" => 0xDB,
        "\\" => 0xDC,
        "]" => 0xDD,
        ";" => 0xBA,
        "'" => 0xDE,
        _ => {
            let mut chars = key.chars();
            match (chars.next(), chars.next()) {
                (Some(c), None) if c.is_ascii_lowercase() => c.to_ascii_uppercase() as u16,
                (Some(c), None) if c.is_ascii_digit() => c as u16,
                _ => {
                    let n: u16 = key.strip_prefix('f')?.parse().ok()?;
                    if (1..=24).contains(&n) {
                        0x70 + n - 1
                    } else {
                        return None;
                    }
                }
            }
        }
    };
    Some(k)
}

/// The combinations taken now, each with the keystroke the app bound.
static TAKEN: Mutex<Vec<(Combo, String)>> = Mutex::new(Vec::new());

/// Sets the combinations to take; an empty list takes none.
pub fn set_taken(keystrokes: &[String]) {
    let list = keystrokes
        .iter()
        .filter_map(|k| parse(k).map(|c| (c, k.clone())))
        .collect();
    *TAKEN.lock().unwrap_or_else(|e| e.into_inner()) = list;
}

fn taken(c: Combo) -> Option<String> {
    TAKEN
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .iter()
        .find(|(t, _)| *t == c)
        .map(|(_, k)| k.clone())
}

#[cfg(windows)]
pub use imp::start;

#[cfg(windows)]
mod imp {
    use super::{Combo, taken};
    use futures_channel::mpsc::UnboundedSender;
    use std::sync::atomic::{AtomicU8, Ordering};
    use std::sync::{Mutex, OnceLock};
    use windows_sys::Win32::Foundation::{LPARAM, LRESULT, WPARAM};
    use windows_sys::Win32::System::Threading::GetCurrentProcessId;
    use windows_sys::Win32::UI::Input::KeyboardAndMouse::{
        INPUT, INPUT_0, INPUT_KEYBOARD, KEYBDINPUT, KEYEVENTF_KEYUP, SendInput, VK_CONTROL,
        VK_LCONTROL, VK_LMENU, VK_LSHIFT, VK_LWIN, VK_MENU, VK_RCONTROL, VK_RMENU, VK_RSHIFT,
        VK_RWIN, VK_SHIFT,
    };
    use windows_sys::Win32::UI::WindowsAndMessaging::{
        CallNextHookEx, GetForegroundWindow, GetMessageW, GetWindowThreadProcessId,
        KBDLLHOOKSTRUCT, LLKHF_INJECTED, MSG, SetWindowsHookExW, WH_KEYBOARD_LL, WM_KEYDOWN,
        WM_KEYUP, WM_SYSKEYDOWN, WM_SYSKEYUP,
    };

    /// Where taken keystrokes go (the app's engine thread reads them).
    static SINK: Mutex<Option<UnboundedSender<String>>> = Mutex::new(None);
    /// Keys swallowed on their way down, whose release is swallowed too.
    static HELD: Mutex<Vec<u32>> = Mutex::new(Vec::new());
    static STARTED: OnceLock<()> = OnceLock::new();
    /// The modifiers held, as the hook has seen them: the async key state
    /// is not yet updated while a low-level hook runs, so it keeps its own.
    static MODS: AtomicU8 = AtomicU8::new(0);
    const WIN: u8 = 1;
    const SHIFT: u8 = 2;
    const CTRL: u8 = 4;
    const ALT: u8 = 8;

    fn modifier(vk: u32) -> u8 {
        match vk as u16 {
            VK_LWIN | VK_RWIN => WIN,
            VK_SHIFT | VK_LSHIFT | VK_RSHIFT => SHIFT,
            VK_CONTROL | VK_LCONTROL | VK_RCONTROL => CTRL,
            VK_MENU | VK_LMENU | VK_RMENU => ALT,
            _ => 0,
        }
    }

    /// Starts the hook (once) and sends taken keystrokes to `sink`.
    pub fn start(sink: UnboundedSender<String>) {
        *SINK.lock().unwrap_or_else(|e| e.into_inner()) = Some(sink);
        STARTED.get_or_init(|| {
            // A thread of its own with a message loop: a low-level hook runs
            // on the thread that set it, which must keep pumping messages,
            // and the app's main thread must never delay it.
            let _ = std::thread::Builder::new()
                .name("nex-superkeys".into())
                .spawn(|| unsafe {
                    let hook =
                        SetWindowsHookExW(WH_KEYBOARD_LL, Some(proc_), std::ptr::null_mut(), 0);
                    if hook.is_null() {
                        log::warn!("superkeys: no keyboard hook");
                        return;
                    }
                    let mut msg: MSG = std::mem::zeroed();
                    while GetMessageW(&mut msg, std::ptr::null_mut(), 0, 0) > 0 {}
                });
        });
    }

    fn ours_in_front() -> bool {
        // SAFETY: plain Win32 queries with a local out value.
        unsafe {
            let w = GetForegroundWindow();
            if w.is_null() {
                return false;
            }
            let mut pid = 0u32;
            GetWindowThreadProcessId(w, &mut pid);
            pid == GetCurrentProcessId()
        }
    }

    /// Injects an unassigned key so the shell does not open Start when the
    /// Windows key is released after a swallowed one.
    fn mask_start() {
        let key = |flags| INPUT {
            r#type: INPUT_KEYBOARD,
            Anonymous: INPUT_0 {
                ki: KEYBDINPUT {
                    wVk: 0xE8,
                    wScan: 0,
                    dwFlags: flags,
                    time: 0,
                    dwExtraInfo: 0,
                },
            },
        };
        let inputs = [key(0), key(KEYEVENTF_KEYUP)];
        // SAFETY: two well-formed keyboard inputs.
        unsafe { SendInput(2, inputs.as_ptr(), std::mem::size_of::<INPUT>() as i32) };
    }

    unsafe extern "system" fn proc_(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
        if code >= 0 {
            // SAFETY: for WH_KEYBOARD_LL, lparam points at a KBDLLHOOKSTRUCT.
            let k = unsafe { &*(lparam as *const KBDLLHOOKSTRUCT) };
            let msg = wparam as u32;
            let injected = k.flags & LLKHF_INJECTED != 0;
            if !injected && take(msg, k.vkCode) {
                return 1;
            }
        }
        // SAFETY: passes the event on.
        unsafe { CallNextHookEx(std::ptr::null_mut(), code, wparam, lparam) }
    }

    /// Whether to swallow this key event (and report it when it is a press).
    fn take(msg: u32, vk: u32) -> bool {
        let is_down = msg == WM_KEYDOWN || msg == WM_SYSKEYDOWN;
        let is_up = msg == WM_KEYUP || msg == WM_SYSKEYUP;
        if !(is_down || is_up) {
            return false;
        }
        // Modifiers are tracked and always passed on: the Windows key's own
        // events stay the shell's, so every other Win shortcut still works.
        let m = modifier(vk);
        if m != 0 {
            if is_down {
                MODS.fetch_or(m, Ordering::Relaxed);
            } else {
                MODS.fetch_and(!m, Ordering::Relaxed);
            }
            return false;
        }
        let mut held = HELD.lock().unwrap_or_else(|e| e.into_inner());
        if is_up {
            if let Some(i) = held.iter().position(|&h| h == vk) {
                held.swap_remove(i);
                return true;
            }
            return false;
        }
        let mods = MODS.load(Ordering::Relaxed);
        if mods & WIN == 0 || !ours_in_front() {
            return false;
        }
        let combo = Combo {
            vk: vk as u16,
            shift: mods & SHIFT != 0,
            ctrl: mods & CTRL != 0,
            alt: mods & ALT != 0,
        };
        let Some(keystroke) = taken(combo) else {
            return false;
        };
        if !held.contains(&vk) {
            held.push(vk);
        }
        drop(held);
        mask_start();
        if let Some(sink) = SINK.lock().unwrap_or_else(|e| e.into_inner()).as_ref() {
            let _ = sink.unbounded_send(keystroke);
        }
        true
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_the_omarchy_keys() {
        let c = |vk, shift| {
            Some(Combo {
                vk,
                shift,
                ctrl: false,
                alt: false,
            })
        };
        assert_eq!(parse("super+enter"), c(0x0D, false));
        assert_eq!(parse("super+w"), c(0x57, false));
        assert_eq!(parse("super+shift+left"), c(0x25, true));
        assert_eq!(parse("super+3"), c(0x33, false));
        assert_eq!(parse("super+-"), c(0xBD, false));
        assert_eq!(parse("super+shift+="), c(0xBB, true));
        assert_eq!(parse("super+ctrl+f").map(|c| c.ctrl), Some(true));
        assert_eq!(parse("Win+Space"), c(0x20, false));
        // Without Super, or an unknown key: not taken.
        assert_eq!(parse("ctrl+shift+p"), None);
        assert_eq!(parse("super+nosuchkey"), None);
    }
}

#[cfg(target_os = "linux")]
pub use wayland::{apply_inhibited, want_inhibited};

/// Super shortcuts on Linux (Omarchy's Hyprland and other Wayland
/// compositors), while a window of ours has the keyboard.
///
/// The compositor keeps its Super bindings: on Omarchy, Super+W, Super+arrows,
/// Super+1…9 and Super+Enter are its window and workspace keys, the very keys
/// Omarchy's keymap gives the panes and tabs, so they never reach the app.
/// GTK asks the compositor to pass its shortcuts on to a focused window
/// (`gdk_toplevel_inhibit_system_shortcuts`, the Wayland protocol
/// keyboard-shortcuts-inhibit, which Hyprland and Sway grant): every key
/// then reaches Nex while one of its windows is focused, and the system has
/// them back as soon as another window is. It is all or nothing: Omarchy's
/// own Super keys (the launcher, workspaces) wait until focus leaves Nex.
///
/// GTK is the one NSH already runs; its C functions are called directly,
/// on its main thread. A window that has no surface yet, or opens later, is
/// caught by a check once a second.
#[cfg(target_os = "linux")]
mod wayland {
    use std::ffi::c_void;
    use std::sync::atomic::{AtomicBool, Ordering};

    #[link(name = "gtk-4")]
    unsafe extern "C" {
        fn gtk_window_get_toplevels() -> *mut c_void;
        fn gtk_native_get_surface(native: *mut c_void) -> *mut c_void;
        fn gdk_toplevel_get_type() -> usize;
        fn gdk_toplevel_inhibit_system_shortcuts(toplevel: *mut c_void, event: *mut c_void);
        fn gdk_toplevel_restore_system_shortcuts(toplevel: *mut c_void);
    }

    #[link(name = "gio-2.0")]
    unsafe extern "C" {
        fn g_list_model_get_n_items(list: *mut c_void) -> u32;
        fn g_list_model_get_item(list: *mut c_void, position: u32) -> *mut c_void;
    }

    #[link(name = "gobject-2.0")]
    unsafe extern "C" {
        fn g_object_unref(object: *mut c_void);
        fn g_type_check_instance_is_a(instance: *mut c_void, iface_type: usize) -> i32;
    }

    #[link(name = "glib-2.0")]
    unsafe extern "C" {
        fn g_timeout_add_seconds(
            interval: u32,
            function: extern "C" fn(*mut c_void) -> i32,
            data: *mut c_void,
        ) -> u32;
    }

    /// Whether the app wants the shortcuts now.
    static WANTED: AtomicBool = AtomicBool::new(false);
    /// Whether the once-a-second check runs (it runs from the first want on).
    static CHECKING: AtomicBool = AtomicBool::new(false);

    /// Records whether the app wants the system shortcuts; any thread. The
    /// last call wins, whatever order the main thread then applies them in.
    pub fn want_inhibited(on: bool) {
        WANTED.store(on, Ordering::SeqCst);
    }

    /// Asks for (or gives back) the system shortcuts on every window, as
    /// last wanted. Call on GTK's main thread.
    pub fn apply_inhibited() {
        apply();
        if WANTED.load(Ordering::SeqCst) && !CHECKING.swap(true, Ordering::SeqCst) {
            // SAFETY: a plain GLib timeout on the main context; `tick` takes no data.
            unsafe { g_timeout_add_seconds(1, tick, std::ptr::null_mut()) };
        }
    }

    extern "C" fn tick(_: *mut c_void) -> i32 {
        apply();
        1 // G_SOURCE_CONTINUE
    }

    fn apply() {
        let on = WANTED.load(Ordering::SeqCst);
        // SAFETY: GTK calls on its main thread; the list and its items are
        // GObjects owned by GTK (items come with a reference, dropped here).
        // Inhibiting twice, or restoring what is not inhibited, does nothing.
        unsafe {
            let list = gtk_window_get_toplevels();
            if list.is_null() {
                return;
            }
            for i in 0..g_list_model_get_n_items(list) {
                let window = g_list_model_get_item(list, i);
                if window.is_null() {
                    continue;
                }
                let surface = gtk_native_get_surface(window);
                if !surface.is_null()
                    && g_type_check_instance_is_a(surface, gdk_toplevel_get_type()) != 0
                {
                    if on {
                        gdk_toplevel_inhibit_system_shortcuts(surface, std::ptr::null_mut());
                    } else {
                        gdk_toplevel_restore_system_shortcuts(surface);
                    }
                }
                g_object_unref(window);
            }
        }
    }
}
