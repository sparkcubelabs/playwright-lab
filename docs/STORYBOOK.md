# Storybook workspace states

The workspace uses Storybook 11.0.7 with React, Vite, Tailwind and the documentation and accessibility add-ons. Stories use real UI components and synthetic props. They require no API or accounts.

From the root after the locked installation and Chromium setup described in the [README](../README.md), run any of the following commands.

| Command | Purpose |
| --- | --- |
| `npm run storybook` | Start the server and open [Storybook](http://127.0.0.1:6006/) manually. Stop with Ctrl+C. |
| `npm run storybook:build` | Generate the site in test-results/storybook/site |
| `npm run test:storybook` | Build and run the Chromium suite with one worker and zero retries |

The [stories](../apps/frontend/src/Workspace.stories.tsx) show pending, empty, blocked, failed and stale states. A validation error is fixed fixture data. Typing demonstrates focus and input behavior only.

The [browser suite](../tests/storybook/workspace.spec.mjs) checks each state for rendering, behavior, axe findings, widths of 320 and 1280 pixels, and light and dark color preferences. One manager test opens generated docs. These 36 cases run separately from the evidence runner and its application totals. The suite rejects unexpected external requests, page errors, console errors and unsuccessful HTTP responses. The loopback server uses an ephemeral port. The CI job saves the JSON report and axe scans. Review incomplete axe rules manually. Automated checks cover the story root and cannot certify WCAG conformance.

The pinned build and dev commands use the local dispatcher. Top-level version and help switches requested @storybook/cli during offline qualification and remain deferred. Keep lifecycle scripts disabled during installation. No CLI fallback dependency is included.

## Reproducible builds

Keep the generated `apps/frontend/.storybook/storybook.lock` with the project. It records the initial Storybook version. The dependency graph remains pinned by the root npm lockfile. CI requires the Storybook file to be tracked and checks for checkout changes after the build.

## Preview size checks

The initial Storybook 11.0.7 build emitted three large tooling files. The preview uses a 1,200 kB Vite warning threshold and a separate build check with hard limits. The application Vite configuration remains unchanged. Limits use decimal kB and gzip level 6.

| Preview JavaScript | Raw kB | Gzip kB |
| --- | ---: | ---: |
| axe | 690 | 196 |
| DocsRenderer | 720 | 230 |
| iframe | 1,200 | 350 |
| Other chunks | 500 | 180 |
| Combined assets and root scripts | 3,050 | 925 |

Only one hashed file per tooling name may exceed 500 kB. Manager subdirectories are outside this preview budget. Review `test-results/storybook/preview-sizes.json` before changing limits. Run `python3 -m unittest discover -s tests/storybook` for the artifact and budget checks. The browser report checker also requires one nonempty axe scan per state and lists incomplete rules for manual review.
