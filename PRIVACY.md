# Privacy

Pomodoro & Focus Timer processes tool input locally in the browser.

The upstream repository:

- Does not include analytics, advertising, or telemetry.
- Does not upload tool input or output.
- Does not require an account.
- Does not require an eBURP endpoint or other remote API.
- Tests primary workflows for unexpected external requests.

## Browser storage

This tool may store the following tool-specific keys locally: `pomodoro-focus-timer:history:v1`, `pomodoro-focus-timer:settings:v2`, `pomodoro-focus-timer:timer:v2`.

## Browser capabilities

This tool uses: AudioContext, localStorage, Blob downloads. Availability may vary by browser.

Forks and third-party deployments may be modified by their operators. Review
the source and the deployed site's policies when using a build that is not
published from this repository.
