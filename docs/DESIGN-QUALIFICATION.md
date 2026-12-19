# Task Manager design qualification

## Acceptance evidence

Run `npm run evidence` from the root using the locked project environment. Open the advanced HTML report under the run's reports directory. These tests use synthetic data and a new API for each case.

| Risk | Evidence to inspect |
| --- | --- |
| Drawer stops above the viewport bottom | Inspect the 320×480 and 320×800 viewport attachments. The drawer spans the viewport height and the backdrop spans its width and height. Wheel input over the backdrop must not scroll the underlying page. Escape restores scrolling. |
| Layout breaks near a threshold | At 895 and 896 CSS pixels check the drawer/sidebar transition. At 1119 and 1120 check stacking versus side-by-side placement. These boundaries assume Chromium's default 16px initial font size. |
| Navigation loses context | Confirm exactly one current location after hash navigation, Back and mobile selection. The marker tracks the linked destination, not arbitrary scrolling. |
| Motion or contrast preferences hide information | Check the first keyboard focus outline, underlined current location in forced colors and static spinner under reduced motion. |
| Empty search mistaken for empty data | Inspect the separate first-task and filter guidance. Review axe violations and incomplete findings for the filtered dark view. |

For a fixed drawer, evaluate the viewport capture. A full-document screenshot can extend past the viewport. Physical touch scrolling, screen reader behavior and native high contrast still require manual review.

## Local screenshot comparisons

Use the repository root and the locked Chromium installation. The four isolated cases cover empty workspaces at 320×800 and 1280×800 in both light and dark modes. Use the same host, browser build, fonts and display scale for each baseline set. The advanced report also contains the four corresponding captures.

```bash
npm run build --workspace @sparkcubelabs/frontend &&
node_modules/.bin/playwright test --config tests/e2e/advanced/visual.config.ts --update-snapshots=missing
```

Inspect all four PNG files in `test-results/visual/baselines/` before using them as references. Inspect typography, wrapping, spacing, focus visibility where applicable, and layout. Creating references alone does not demonstrate a regression pass. Retain the approved files and commit SHA outside the disposable results folder. For subsequent changes restore those same files and run the comparison without update flags.

```bash
npm run build --workspace @sparkcubelabs/frontend &&
node_modules/.bin/playwright test --config tests/e2e/advanced/visual.config.ts
```

The comparison requires zero differing pixels. Missing references fail comparison. Check expected, actual and diff images in `test-results/visual/report/` on failure. Review changes before replacing references. These four comparisons are excluded from normal gate counts.

## Cross-host decision

Compare the four local advanced attachments with their counterparts in the hosted advanced report for the same revision. Record the commit, OS, Chromium version, installed fonts, image dimensions and differences. If a render varies, inspect font substitution, rasterization, scrollbars and viewport size before changing application CSS. Keep baselines separate until reproducibility is established. To qualify a shared baseline, repeat comparisons against the same reviewed PNGs on both hosts. Ordinary CI collects images and runs layout and accessibility assertions without updating references.

After a clean commit, run `npm run test:reliability` for the separate 198-execution sample. Record any missing evidence explicitly.
