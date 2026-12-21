# Security policy

Use synthetic data on trusted local machines. Keep the services on loopback and avoid public tunnels, port forwarding and production credentials.

- **Task Manager.** Anyone who can reach the API can read or change tasks. Restarting the process clears its in-memory store.
- **Release Readiness Board.** The application uses PostgreSQL, project roles, session cookies and CSRF checks. Restarting the service does not erase the database. Manual setup has no default account. See [board setup](docs/BOARD.md) for deployment limits.
- **Local fixtures.** Swagger examples and seeded rehearsals use synthetic identities. Keep database sockets private. Run the WebKit and k6 containers only on a trusted host because they share its network. Never forward the browser control port.
- **Evidence.** Treat screenshots, logs, traces, API reports and database backups as private until reviewed. Remove session cookies, CSRF values, passwords, local paths and identifying data before disclosure.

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
