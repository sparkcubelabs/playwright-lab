import { expect, test } from '../fixtures.js';
import { captureOptions, prepareView, views } from './appearance.js';

for (const view of views) {
  test('workspace ' + view.width + ' ' + view.colorScheme, async ({ page, taskPage }) => {
    await taskPage.open();
    await expect(taskPage.empty).toBeVisible();
    const name = await prepareView(page, view);
    await expect(page).toHaveScreenshot(name, {
      ...captureOptions,
      threshold: 0,
      maxDiffPixels: 0,
    });
  });
}
