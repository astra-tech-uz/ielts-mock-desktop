//! Protected mode: on a computer its center has set up, the app fills the
//! screen and only an administrator's PIN gets out of it.

use std::sync::atomic::{AtomicBool, Ordering::SeqCst};
use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::{AppHandle, State, WebviewWindow};

/// How long an accepted PIN opens the admin menu.
const ADMIN_TIME: Duration = Duration::from_secs(180);
/// Wrong PINs allowed before each further one means a wait.
const FREE_TRIES: u32 = 5;

#[derive(Default)]
pub struct Protection {
    /// A candidate is sitting a timed exam.
    exam: AtomicBool,
    /// The center set this computer up.
    protected: AtomicBool,
    /// An administrator turned protection off until the app closes.
    paused: AtomicBool,
    admin_until: Mutex<Option<Instant>>,
    tries: Mutex<Tries>,
}

#[derive(Default)]
struct Tries {
    wrong: u32,
    wait_until: Option<Instant>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Status {
    supported: bool,
    protected: bool,
    locked: bool,
    /// Candidates signed in as a computer administrator could undo protection.
    admin_account: bool,
}

#[derive(Serialize)]
pub struct WrongPin {
    /// Seconds before the next try.
    wait: u64,
}

impl Protection {
    pub fn is_locked(&self) -> bool {
        self.protected.load(SeqCst) && !self.paused.load(SeqCst)
    }

    pub fn in_exam(&self) -> bool {
        self.exam.load(SeqCst)
    }

    /// Reads the computer's setup again and puts the window in its state.
    pub fn refresh(&self, window: &WebviewWindow) -> tauri::Result<()> {
        self.protected.store(pin_hash().is_some(), SeqCst);
        self.apply(window)
    }

    fn apply(&self, window: &WebviewWindow) -> tauri::Result<()> {
        let locked = self.is_locked();
        let full = locked || self.in_exam();
        #[cfg(windows)]
        crate::windows::set_locked(locked);
        // A normal macOS full screen opens its own space, which a swipe leaves.
        window.set_simple_fullscreen(full)?;
        window.set_always_on_top(full)?;
        // Keeps the paper out of screenshots and screen recordings.
        window.set_content_protected(self.in_exam())
    }

    fn is_admin(&self) -> bool {
        !self.protected.load(SeqCst)
            || matches!(*self.admin_until.lock().unwrap(), Some(t) if Instant::now() < t)
    }

    fn require_admin(&self) -> Result<(), String> {
        match self.is_admin() {
            true => Ok(()),
            false => Err("Enter the PIN again.".into()),
        }
    }
}

impl Tries {
    fn waiting(&self) -> u64 {
        self.wait_until
            .map(|t| t.saturating_duration_since(Instant::now()))
            .map_or(0, |left| left.as_secs_f64().ceil() as u64)
    }

    fn fail(&mut self) -> u64 {
        self.wrong += 1;
        if self.wrong >= FREE_TRIES {
            // 30 s, 1 min, 2 min, 4 min, then 5 min each time.
            let wait = (30 << (self.wrong - FREE_TRIES).min(4)).min(300);
            self.wait_until = Some(Instant::now() + Duration::from_secs(wait));
        }
        self.waiting()
    }
}

#[tauri::command]
pub fn set_exam_lock(
    locked: bool,
    window: WebviewWindow,
    state: State<Protection>,
) -> tauri::Result<()> {
    if state.exam.swap(locked, SeqCst) == locked {
        return Ok(());
    }
    state.apply(&window)
}

#[tauri::command]
pub fn protection_status(state: State<Protection>) -> Status {
    Status {
        supported: cfg!(windows),
        protected: state.protected.load(SeqCst),
        locked: state.is_locked(),
        admin_account: admin_account(),
    }
}

/// `async` keeps the slow PIN check off the window's thread.
#[tauri::command(async)]
pub fn verify_pin(pin: String, state: State<Protection>) -> Result<(), WrongPin> {
    let mut tries = state.tries.lock().unwrap();
    let wait = tries.waiting();
    if wait > 0 {
        return Err(WrongPin { wait });
    }
    if !pin_hash().is_some_and(|hash| matches(&pin, &hash)) {
        return Err(WrongPin { wait: tries.fail() });
    }
    *tries = Tries::default();
    *state.admin_until.lock().unwrap() = Some(Instant::now() + ADMIN_TIME);
    Ok(())
}

#[tauri::command]
pub fn end_admin(state: State<Protection>) {
    *state.admin_until.lock().unwrap() = None;
}

/// Off until the app closes, so nobody can forget to turn it back on.
#[tauri::command]
pub fn pause_protection(
    paused: bool,
    window: WebviewWindow,
    state: State<Protection>,
) -> Result<(), String> {
    if paused {
        state.require_admin()?;
    }
    state.paused.store(paused, SeqCst);
    state.apply(&window).map_err(|e| e.to_string())
}

/// Sets this computer up, or changes its PIN.
#[tauri::command(async)]
pub fn protect(
    pin: String,
    window: WebviewWindow,
    state: State<Protection>,
) -> Result<(), String> {
    state.require_admin()?;
    if !valid_pin(&pin) {
        return Err("Use 6 to 12 digits.".into());
    }
    save_protection(Some(&hash(&pin)))?;
    state.paused.store(false, SeqCst);
    state.refresh(&window).map_err(|e| e.to_string())
}

/// Removes protection. Without the PIN, Windows must ask for an
/// administrator's password, which it does only in a standard account.
#[tauri::command(async)]
pub fn unprotect(window: WebviewWindow, state: State<Protection>) -> Result<(), String> {
    if admin_account() {
        state.require_admin()?;
    }
    save_protection(None)?;
    state.refresh(&window).map_err(|e| e.to_string())
}

#[tauri::command]
pub fn quit_app(app: AppHandle, state: State<Protection>) -> Result<(), String> {
    if state.is_locked() {
        state.require_admin()?;
    }
    app.exit(0);
    Ok(())
}

fn valid_pin(pin: &str) -> bool {
    (6..=12).contains(&pin.len()) && pin.bytes().all(|b| b.is_ascii_digit())
}

fn hash(pin: &str) -> String {
    use argon2::password_hash::{rand_core::OsRng, PasswordHasher, SaltString};
    argon2::Argon2::default()
        .hash_password(pin.as_bytes(), &SaltString::generate(&mut OsRng))
        .expect("the default settings are valid")
        .to_string()
}

fn matches(pin: &str, hash: &str) -> bool {
    use argon2::password_hash::{PasswordHash, PasswordVerifier};
    PasswordHash::new(hash).is_ok_and(|hash| {
        argon2::Argon2::default()
            .verify_password(pin.as_bytes(), &hash)
            .is_ok()
    })
}

fn pin_hash() -> Option<String> {
    // Lets a development build try protected mode without changing Windows.
    #[cfg(debug_assertions)]
    if let Ok(pin) = std::env::var("MOCKITO_TEST_PIN") {
        return Some(hash(&pin));
    }
    #[cfg(windows)]
    return crate::windows::pin_hash();
    #[cfg(not(windows))]
    None
}

#[cfg(windows)]
use crate::windows::{admin_account, save_protection};

#[cfg(not(windows))]
fn admin_account() -> bool {
    false
}

#[cfg(not(windows))]
fn save_protection(_: Option<&str>) -> Result<(), String> {
    Err("Protected mode is only available on Windows for now.".into())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn pins_are_digits_only() {
        assert!(valid_pin("123456"));
        for bad in ["12345", "1234567890123", "12345a", "١٢٣٤٥٦"] {
            assert!(!valid_pin(bad), "{bad}");
        }
    }

    #[test]
    fn only_the_right_pin_matches() {
        let hash = hash("482913");
        assert!(matches("482913", &hash));
        assert!(!matches("482914", &hash));
        assert!(!matches("482913", "broken"));
    }

    #[test]
    fn wrong_pins_wait_longer_each_time() {
        let mut tries = Tries::default();
        let waits: Vec<u64> = (0..11).map(|_| tries.fail()).collect();
        assert_eq!(waits, [0, 0, 0, 0, 30, 60, 120, 240, 300, 300, 300]);
    }
}
