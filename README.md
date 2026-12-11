# Mockito Desktop

The candidate app for Mockito mock exams, for Windows and macOS. Built with [Tauri 2](https://tauri.app), React and TypeScript.

Candidates sign in, take exams and practices, and see their results. Staff use the website.

## Requirements

- Node.js 20 or newer
- [Rust and the Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system
- A running Mockito backend

## Run it

```bash
npm install
cp .env.example .env     # Windows: copy .env.example .env
npm run dev
```

`VITE_API_URL` in `.env` is the default server address. Leave it empty and the app asks for one on first start.

## Build an installer

```bash
npm run build
```

The installer is written to `src-tauri/target/release/bundle`: an `.exe` on Windows, a `.dmg` on macOS. Each system builds its own.

To publish both on GitHub, set the new version in `src-tauri/tauri.conf.json`, push, and run **Actions → Release**. The installers appear under **Releases**. To give the installers a default server address, set the repository variable `VITE_API_URL` first.

The installers are not signed with a paid certificate yet, so Windows and macOS warn when they are first opened.

## Set up a center's computer

One installer works for every center. On each computer:

1. Create a standard Windows account for candidates, without administrator rights.
2. Run the installer and choose to install **for all users**.
3. Sign in to the candidates' account, open Mockito and enter the center's server address, such as `exam.yourcenter.uz`.
4. Choose **Center settings → Protect this computer** and set a PIN. Windows asks for an administrator's password.

From then on Mockito opens when that account signs in, fills the screen and blocks the keys that leave it. Task Manager is turned off for that account. The small lock tab on the left edge opens the administrator menu: leave an exam, turn protection off until the app closes, change the server or PIN, or close Mockito.

- **Forgot the PIN?** In a standard account, the PIN box can remove protection with the computer administrator's password.
- **Before uninstalling**, remove protection from the same menu. Otherwise Task Manager stays turned off.
- **Limits.** Nothing can stop someone turning the power off. Ctrl+Alt+Del still opens its screen, with sign out on it. Protected mode is for Windows only so far.

To try it in a debug build without changing Windows, set the environment variable `MOCKITO_TEST_PIN` to a PIN.

## Project layout

| Path          | What it holds                                             |
| ------------- | --------------------------------------------------------- |
| `src/`        | The candidate screens                                     |
| `src-tauri/`  | The native app: window, exam lock, protected mode         |
| `.github/`    | The Windows and macOS builds                              |

## How it differs from the website

- **Exam lock.** During a timed exam the window is full screen, stays on top, is hidden from screenshots, and asks before closing. Practices are not locked.
- **Requests go through Rust**, which keeps the sign-in cookies. macOS blocks them in the page.
- **Google sign-in is left out**, because Google does not allow it inside apps.
- **Candidates only.** Other accounts are signed out with a message.
