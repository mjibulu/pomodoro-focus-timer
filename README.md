# Pomodoro & Focus Timer

Plan focus and break cycles with configurable durations, resilient deadlines, task labels, daily goals, and bounded local history.

## Features

- Configurable focus, short-break, and long-break durations
- Ready-made schedules plus custom session counts before each long break
- Manual phase selection, automatic cycles, skip controls, and cycle-progress indicators
- Start, pause, resume, reset, and keyboard shortcuts for common timer actions
- Optional task labels, completion sounds, and configurable daily focus goals
- Elapsed-time correction for background tabs plus timer recovery after a page reload
- Daily and weekly summaries with bounded local history, copy, clear, and CSV export

## Screenshot

![Pomodoro & Focus Timer interface](./public/tool-preview.webp)

## How to use

1. Choose a schedule preset or set the focus, short-break, long-break, cycle, and daily-goal values.
2. Add an optional task or study label and select whether cycles and sounds should run automatically.
3. Select a phase and start the timer; use pause, resume, reset, skip, or the displayed keyboard shortcuts as needed.
4. Follow the cycle indicators and daily-goal progress while completed focus sessions are recorded.
5. Review the daily and weekly summary, then copy, export, or clear the saved history.

## Browser support and limitations

The current stable releases of Chromium, Firefox, and Safari are supported.

- Sound notifications may remain silent until the page receives its first user interaction.
- Browsers can throttle background tabs; the timer corrects itself from elapsed time when the page resumes.

## Clone and run locally

Requirements:

- Git
- Node.js 22.13.x or Node.js 24.x (recommended)
- Corepack

```bash
git clone https://github.com/mjibulu/pomodoro-focus-timer.git
cd pomodoro-focus-timer
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

The development server prints the local URL to open in your browser.

## Verify

Fast checks:

```bash
pnpm run check
```

Complete browser verification:

```bash
pnpm run verify
```

## Build and host

```bash
pnpm run build
```

Upload the contents of `dist/` to a static host. The application supports both
root and subdirectory hosting and needs no environment variables.

The same output can be deployed with GitHub Pages, Netlify, Cloudflare Pages,
Vercel static hosting, or an ordinary file upload.

## Data and network behaviour

The application ships without analytics or telemetry. Tool processing occurs
in the browser, and the primary browser tests fail unexpected external
requests. See [PRIVACY.md](./PRIVACY.md) for the storage and browser API
inventory.

## Contributing

Issues and pull requests are welcome. Read
[CONTRIBUTING.md](./CONTRIBUTING.md) before submitting a change.

## Credits

Created by M. Jibulu for [eBURP](https://eburp.com/).

## Licence

Original code is available under the [MIT Licence](./LICENSE). Dependencies and
assets retain their own licences; see
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).
