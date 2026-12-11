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

`VITE_API_URL` in `.env` is the backend address.

## Build an installer

```bash
npm run build
```

The installer is written to `src-tauri/target/release/bundle`: an `.exe` on Windows, a `.dmg` on macOS. Each system builds its own.

To get both from GitHub:

1. Set the repository variable `VITE_API_URL` to the public backend address.
2. Run **Actions → Build**, or push a tag such as `v0.1.0`.

The installers are not signed with a paid certificate yet, so Windows and macOS warn when they are first opened.

## Project layout

| Path          | What it holds                                             |
| ------------- | --------------------------------------------------------- |
| `src/`        | The candidate screens                                     |
| `src-tauri/`  | The native app: window, exam lock, saving files           |
| `.github/`    | The Windows and macOS builds                              |

## How it differs from the website

- **Exam lock.** During a timed exam the window is full screen, stays on top, is hidden from screenshots, and asks before closing. Practices are not locked.
- **Requests go through Rust**, which keeps the sign-in cookies. macOS blocks them in the page.
- **Google sign-in is left out**, because Google does not allow it inside apps.
- **Candidates only.** Other accounts are signed out with a message.
