# Security policy

This lab runs on loopback with synthetic tasks. Anyone who can reach the API can
read and change tasks. Keep the frontend and API on a trusted local machine.
Avoid public tunnels, port forwarding and production data. Restarting the API
clears the in-memory store. Browser reports and traces can persist on disk.

## Report privately

Open [Report a vulnerability](https://github.com/sparkcubelabs/playwright-lab/security/advisories/new)
when available. Include the commit, affected component, impact and minimal steps
using synthetic data. Remove tokens, cookies, personal information and raw traces.
If the form is unavailable, ask the maintainer to enable private reporting without
posting any details of the vulnerability. Never disclose a suspected secret in an issue.

The maintainer reviews reports against main and the latest stable release.
No response time or backport schedule is guaranteed. If a credential was exposed,
revoke or rotate it immediately, then review Git history, CI logs, artifacts and
copies. Coordinate any history rewrite before changing shared refs.

See [maintainer checks](docs/SECURITY-REVIEW.md) for the release procedure.
