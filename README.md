# KineticType — 109-Key Hardware Tester & Typing Benchmark

KineticType is a precision typing speed benchmark, blind typing arena, and full 109-key mechanical keyboard diagnostic tester built with React, TypeScript, Vite, and Tailwind CSS.

## Features

- **Three Workspace Modes**
  - **Benchmark Test**: Real-time WPM, CPM, Accuracy %, and consistency tracking with selectable durations (`30s` to `10 mins`) and difficulty banks (`Easy`, `Medium`, `Hard`).
  - **109-Key Hardware Tester**: Full alphanumeric, navigation/arrow, numpad, and multimedia matrix with live NKRO rollover tracking, key-code readout, Windows / macOS modifier remapping, and click-to-test virtual keycaps.
  - **Blind Typing**: Masked typing viewport with synthesized acoustic feedback for touch-typing training.
- **Web Audio Switch Synthesizer**: Cycle between `Blue Switch`, `Brown Switch`, `Red Switch`, and `SFX Muted` acoustic profiles generated in-browser via the Web Audio API.
- **Performance Diagnostics & Certificate**: Post-run WPM cadence velocity chart, tricky-keys latency and error analysis, local leaderboard persistence, and a print-ready official proficiency certificate.
- **Dual Theme Support**: Instant dark and light mode toggle with high-contrast styling.

## Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `Tab` + `Enter` | Restart current benchmark and reset timer |
| `Shift` + `Enter` | Instant quick-restart without leaving the keyboard |
| `Backspace` | Correct the current or previous character |
| `Esc` | Close open diagnostics, leaderboard, or shortcuts modals |

## Local Development

### Prerequisites

- Node.js 20+
- npm

### Setup & Run

```bash
# Install dependencies
npm install --legacy-peer-deps

# Start the development server on http://localhost:3000
npm run dev
```

### Build & Verify

```bash
# Type-check with TypeScript
npm run lint

# Create production bundle in ./dist
npm run build

# Preview the production build locally
npm run preview
```

## Deploying to GitHub Pages

This repository includes an automated GitHub Actions workflow at `.github/workflows/deploy.yml` that builds the Vite bundle (`npm install --legacy-peer-deps` + `npm run build`) and deploys `./dist` to GitHub Pages.

### One-Time Repository Setup

1. Push this repository to GitHub with `main` as your default branch.
2. Open your repository on GitHub and go to **Settings → Pages**.
3. Under **Build and deployment → Source**, select **GitHub Actions**.
4. Push a commit to `main` (or run the **Build and Deploy to GitHub Pages** workflow manually from the **Actions** tab).

Once the workflow completes, your site will be live at:

```text
https://<your-username>.github.io/<your-repository-name>/
```

Vite is configured with `base: './'` so all scripts, stylesheets, icons, and images resolve cleanly on both repository subpaths and custom domains.

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 8**
- **Tailwind CSS v4**
- **Web Audio API** for real-time switch sound synthesis
