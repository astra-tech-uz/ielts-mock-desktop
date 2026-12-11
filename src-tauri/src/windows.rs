//! What protected mode asks of Windows.

use std::ffi::OsStr;
use std::os::windows::ffi::OsStrExt;
use std::ptr::{null, null_mut};
use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::time::Duration;

use windows_sys::Win32::Foundation::*;
use windows_sys::Win32::Security::Authorization::ConvertSidToStringSidW;
use windows_sys::Win32::Security::*;
use windows_sys::Win32::System::Threading::*;
use windows_sys::Win32::UI::Input::KeyboardAndMouse::*;
use windows_sys::Win32::UI::Shell::*;
use windows_sys::Win32::UI::WindowsAndMessaging::*;
use winreg::enums::{HKEY_CURRENT_USER, HKEY_USERS};
use winreg::RegKey;

/// Windows lets only administrators change what is under `Policies`.
const SETUP: &str = r"Software\Policies\Astra Tech\Mockito";
const SYSTEM: &str = r"Software\Microsoft\Windows\CurrentVersion\Policies\System";
const STARTUP: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
/// Buttons taken off the Ctrl+Alt+Del screen.
const REMOVED: [&str; 3] = ["DisableTaskMgr", "DisableLockWorkstation", "DisableChangePassword"];

/// A key code that no keyboard or program uses.
const NO_KEY: VIRTUAL_KEY = 0xE8;

const CANCELLED: &str = "Windows did not get an administrator's permission.";

static LOCKED: AtomicBool = AtomicBool::new(false);
/// Windows is asking for an administrator: its window must stay in front.
static ASKING: AtomicBool = AtomicBool::new(false);

pub fn pin_hash() -> Option<String> {
    RegKey::predef(HKEY_CURRENT_USER)
        .open_subkey(SETUP)
        .and_then(|key| key.get_value("PinHash"))
        .ok()
}

// ---- Turning protection on and off ----

/// Saves the PIN for this Windows account, or removes protection from it.
/// Windows shows its own permission prompt.
pub fn save_protection(hash: Option<&str>) -> Result<(), String> {
    let sid = account_sid().ok_or("Could not read this Windows account.")?;
    let args = match hash {
        Some(hash) => format!("--protect {sid} {hash}"),
        None => format!("--unprotect {sid}"),
    };
    ASKING.store(true, SeqCst);
    let code = run_elevated(&args);
    ASKING.store(false, SeqCst);
    match code {
        Some(0) => Ok(()),
        Some(2) => Err("Install Mockito for all users of this computer first.".into()),
        Some(_) => Err("Windows could not save the change.".into()),
        None => Err(CANCELLED.into()),
    }
}

/// The part that runs with administrator rights. `None` is a normal start.
pub fn run_as_admin() -> Option<i32> {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let args: Vec<&str> = args.iter().map(String::as_str).collect();
    let result = match args[..] {
        ["--protect", sid, hash] if is_account(sid) => {
            if !in_program_files() {
                return Some(2);
            }
            write_protection(sid, hash)
        }
        ["--unprotect", sid] if is_account(sid) => remove_protection(sid),
        ["--protect" | "--unprotect", ..] => return Some(1),
        _ => return None,
    };
    Some(if result.is_ok() { 0 } else { 1 })
}

fn is_account(sid: &str) -> bool {
    sid.strip_prefix("S-1-")
        .is_some_and(|rest| rest.bytes().all(|b| b.is_ascii_digit() || b == b'-'))
}

/// Anywhere else, a candidate could replace the app with another program.
fn in_program_files() -> bool {
    match (std::env::current_exe(), std::env::var_os("ProgramFiles")) {
        (Ok(exe), Some(dir)) => exe.starts_with(dir),
        _ => false,
    }
}

fn write_protection(sid: &str, hash: &str) -> std::io::Result<()> {
    let account = RegKey::predef(HKEY_USERS).open_subkey(sid)?;
    let system = account.create_subkey(SYSTEM)?.0;
    for name in REMOVED {
        system.set_value(name, &1u32)?;
    }
    let start = format!("\"{}\"", std::env::current_exe()?.display());
    account.create_subkey(STARTUP)?.0.set_value("Mockito", &start)?;
    // Last: the app counts as protected once this is there.
    account.create_subkey(SETUP)?.0.set_value("PinHash", &hash)
}

fn remove_protection(sid: &str) -> std::io::Result<()> {
    let account = RegKey::predef(HKEY_USERS).open_subkey(sid)?;
    let values = [(SETUP, "PinHash"), (STARTUP, "Mockito")];
    for (path, name) in values.into_iter().chain(REMOVED.map(|name| (SYSTEM, name))) {
        let removed = account
            .open_subkey_with_flags(path, winreg::enums::KEY_SET_VALUE)
            .and_then(|key| key.delete_value(name));
        match removed {
            Err(e) if e.kind() != std::io::ErrorKind::NotFound => return Err(e),
            _ => {}
        }
    }
    Ok(())
}

fn wide(text: impl AsRef<OsStr>) -> Vec<u16> {
    text.as_ref().encode_wide().chain([0]).collect()
}

/// Starts this app as an administrator and waits for its exit code.
fn run_elevated(args: &str) -> Option<u32> {
    let exe = wide(std::env::current_exe().ok()?);
    let (verb, args) = (wide("runas"), wide(args));
    unsafe {
        let mut info: SHELLEXECUTEINFOW = std::mem::zeroed();
        info.cbSize = size_of::<SHELLEXECUTEINFOW>() as u32;
        info.fMask = SEE_MASK_NOCLOSEPROCESS;
        info.lpVerb = verb.as_ptr();
        info.lpFile = exe.as_ptr();
        info.lpParameters = args.as_ptr();
        info.nShow = SW_HIDE;
        if ShellExecuteExW(&mut info) == 0 || info.hProcess.is_null() {
            return None;
        }
        let mut code = 1;
        WaitForSingleObject(info.hProcess, INFINITE);
        GetExitCodeProcess(info.hProcess, &mut code);
        CloseHandle(info.hProcess);
        Some(code)
    }
}

// ---- This Windows account ----

fn token_info(class: TOKEN_INFORMATION_CLASS) -> Option<Vec<usize>> {
    unsafe {
        let mut token = null_mut();
        if OpenProcessToken(GetCurrentProcess(), TOKEN_QUERY, &mut token) == 0 {
            return None;
        }
        // `usize` keeps the buffer aligned for the structures read from it.
        let mut buffer = vec![0usize; 64];
        let mut length = 0;
        let size = (buffer.len() * size_of::<usize>()) as u32;
        let ok = GetTokenInformation(token, class, buffer.as_mut_ptr().cast(), size, &mut length);
        CloseHandle(token);
        (ok != 0).then_some(buffer)
    }
}

fn account_sid() -> Option<String> {
    let buffer = token_info(TokenUser)?;
    unsafe {
        let user = &*buffer.as_ptr().cast::<TOKEN_USER>();
        let mut text = null_mut();
        if ConvertSidToStringSidW(user.User.Sid, &mut text) == 0 {
            return None;
        }
        let length = (0..).take_while(|&i| *text.add(i) != 0).count();
        let sid = String::from_utf16(std::slice::from_raw_parts(text, length)).ok();
        LocalFree(text.cast());
        sid
    }
}

/// True if this account can approve administrator prompts itself.
pub fn admin_account() -> bool {
    let first = |class| token_info(class).map(|buffer| buffer[0] as i32);
    first(TokenElevationType) != Some(TokenElevationTypeDefault)
        || first(TokenElevation) != Some(0)
}

// ---- Keeping the app in front ----

pub fn set_locked(locked: bool) {
    LOCKED.store(locked, SeqCst);
}

pub fn start_guard(window: isize) {
    std::thread::spawn(move || keep_in_front(window as HWND));
    std::thread::spawn(block_keys);
}

fn keep_in_front(window: HWND) {
    let mut confined = false;
    loop {
        std::thread::sleep(Duration::from_millis(250));
        let active = LOCKED.load(SeqCst) && !ASKING.load(SeqCst);
        unsafe {
            if active {
                let front = GetForegroundWindow();
                if front != window && !front.is_null() {
                    // Windows lets a program come forward only right after it
                    // had input, so press a key. Escape closes Start and
                    // search; any other window gets a key that does nothing.
                    press(if is_shell(front) { VK_ESCAPE } else { NO_KEY });
                    if IsIconic(window) != 0 {
                        ShowWindow(window, SW_RESTORE);
                    }
                    let flags = SWP_NOMOVE | SWP_NOSIZE;
                    SetWindowPos(window, HWND_TOPMOST, 0, 0, 0, 0, flags);
                    SetForegroundWindow(window);
                }
                // Keeps the mouse off a second screen.
                let mut area: RECT = std::mem::zeroed();
                GetWindowRect(window, &mut area);
                ClipCursor(&area);
            } else if confined {
                ClipCursor(null());
            }
        }
        confined = active;
    }
}

/// True for the Start menu, search and the other panels of the taskbar.
unsafe fn is_shell(window: HWND) -> bool {
    let mut name = [0u16; 64];
    let length = unsafe { GetClassNameW(window, name.as_mut_ptr(), name.len() as i32) };
    String::from_utf16_lossy(&name[..length as usize]) == "Windows.UI.Core.CoreWindow"
}

unsafe fn press(key: VIRTUAL_KEY) {
    unsafe {
        let mut inputs: [INPUT; 2] = std::mem::zeroed();
        for (input, flags) in inputs.iter_mut().zip([0, KEYEVENTF_KEYUP]) {
            input.r#type = INPUT_KEYBOARD;
            input.Anonymous.ki.wVk = key;
            input.Anonymous.ki.dwFlags = flags;
        }
        SendInput(2, inputs.as_ptr(), size_of::<INPUT>() as i32);
    }
}

fn block_keys() {
    unsafe {
        SetWindowsHookExW(WH_KEYBOARD_LL, Some(on_key), null_mut(), 0);
        // Windows calls `on_key` while this thread waits for messages.
        let mut message: MSG = std::mem::zeroed();
        while GetMessageW(&mut message, null_mut(), 0, 0) > 0 {}
    }
}

unsafe extern "system" fn on_key(code: i32, wparam: WPARAM, lparam: LPARAM) -> LRESULT {
    if code >= 0 && LOCKED.load(SeqCst) && !ASKING.load(SeqCst) {
        let key = unsafe { &*(lparam as *const KBDLLHOOKSTRUCT) };
        let alt = key.flags & LLKHF_ALTDOWN != 0;
        let ctrl = unsafe { GetAsyncKeyState(VK_CONTROL as i32) } < 0;
        if is_blocked(key.vkCode as u16, alt, ctrl) {
            return 1;
        }
    }
    unsafe { CallNextHookEx(null_mut(), code, wparam, lparam) }
}

/// Keys that leave the app. Volume keys and Alt+Shift (language) still work.
fn is_blocked(key: u16, alt: bool, ctrl: bool) -> bool {
    match key {
        VK_LWIN | VK_RWIN | VK_APPS | VK_SNAPSHOT => true,
        VK_BROWSER_BACK..=VK_BROWSER_HOME | VK_MEDIA_NEXT_TRACK..=VK_LAUNCH_APP2 => true,
        VK_ESCAPE => alt || ctrl,
        VK_TAB | VK_F4 | VK_SPACE | VK_LEFT | VK_RIGHT | VK_HOME => alt,
        _ => false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn blocks_the_ways_out_and_nothing_else() {
        assert!(is_blocked(VK_LWIN, false, false));
        assert!(is_blocked(VK_TAB, true, false));
        assert!(is_blocked(VK_ESCAPE, false, true));
        assert!(is_blocked(VK_F4, true, false));
        assert!(is_blocked(VK_MEDIA_PLAY_PAUSE, false, false));
        for typing in [VK_TAB, VK_SPACE, VK_LEFT, VK_ESCAPE, VK_SHIFT, VK_VOLUME_UP] {
            assert!(!is_blocked(typing, false, false), "{typing}");
        }
    }

    #[test]
    fn reads_this_account() {
        assert!(is_account(&account_sid().unwrap()));
        assert!(!is_account(r"S-1-5\Software"));
        assert!(!is_account("S-1-5-21 --protect"));
    }
}
