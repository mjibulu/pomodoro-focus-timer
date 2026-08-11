# Pomodoro & Focus Timer

Plan focus and break cycles with configurable durations, resilient deadlines, task labels, daily goals, and bounded local history.

[Features](#features) · [Usage](#usage) · [Run locally](#run-locally) · [Contributing](./.github/CONTRIBUTING.md) · [Licence](./LICENSE)

## Features

- Configurable focus, short-break, and long-break durations
- Ready-made schedules plus custom session counts before each long break
- Manual phase selection, automatic cycles, skip controls, and cycle-progress indicators
- Start, pause, resume, reset, and keyboard shortcuts for common timer actions
- Optional task labels, completion sounds, and configurable daily focus goals
- Elapsed-time correction for background tabs plus timer recovery after a page reload
- Daily and weekly summaries with bounded local history, copy, clear, and CSV export

## Screenshot

![Pomodoro & Focus Timer screenshot](./public/tool-preview.webp)

## Usage

1. Choose a schedule preset or set the focus, short-break, long-break, cycle, and daily-goal values.
2. Add an optional task or study label and select whether cycles and sounds should run automatically.
3. Select a phase and start the timer; use pause, resume, reset, skip, or the displayed keyboard shortcuts as needed.
4. Follow the cycle indicators and daily-goal progress while completed focus sessions are recorded.
5. Review the daily and weekly summary, then copy, export, or clear the saved history.

## Browser support

Works with current versions of Chrome/Chromium, Firefox, and Safari.

- Sound notifications may remain silent until the page receives its first user interaction.
- Browsers can throttle background tabs; the timer corrects itself from elapsed time when the page resumes.

## Run locally

You’ll need Git, Corepack, and Node.js 22.13.x or 24.x.

```bash
git clone https://github.com/mjibulu/pomodoro-focus-timer.git
cd pomodoro-focus-timer
corepack enable
pnpm install --frozen-lockfile
pnpm run dev
```

Open the local URL shown in the terminal.

## Checks

```bash
pnpm run check
pnpm run verify
```

## Build

```bash
pnpm run build
```

The production files are created in `dist/` and can be hosted on GitHub Pages, Netlify, Cloudflare Pages, Vercel, or any static host.

## Privacy

The app runs in your browser and does not include analytics, ads, or telemetry.

This tool may store the following tool-specific keys locally: `pomodoro-focus-timer:history:v1`, `pomodoro-focus-timer:settings:v2`, `pomodoro-focus-timer:timer:v2`.

This tool uses: AudioContext, localStorage, Blob downloads. Availability may vary by browser.

## Contributing

Issues and pull requests are welcome. See the [contribution guide](./.github/CONTRIBUTING.md) before submitting changes.

## Credits

Created by Mujeeb for [eBURP](https://eburp.com/).

## Licence

Licensed under the [MIT Licence](./LICENSE). Third-party dependencies keep their respective licences.
