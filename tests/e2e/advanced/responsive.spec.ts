import type { Page } from '@playwright/test';
import { expect, test } from '../fixtures.js';

const viewports = [
  { name: 'narrow-mobile', width: 320, height: 800 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1280, height: 720 },
];

async function expectNoPageOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    )
    .toBeLessThanOrEqual(1);
}

for (const { name, width, height } of viewports) {
  test(`TC-E2E-NFR005-02 ${name} ${width}x${height} supports a task journey without horizontal overflow`, async ({
    page,
    taskPage,
  }) => {
    await page.setViewportSize({ width, height });
    await taskPage.open();
    await expect(taskPage.empty).toBeVisible();
    await expectNoPageOverflow(page);

    const title = 'T'.repeat(100);
    const description = 'D'.repeat(500);
    await taskPage.create({ title, description });
    const item = taskPage.task(title);
    await expect(item).toBeVisible();
    await expect(item.getByText(description, { exact: true })).toBeVisible();
    await expectNoPageOverflow(page);

    await taskPage.requestDelete(title);
    await expect(taskPage.deleteDialog).toBeVisible();
    await expect(taskPage.deleteDialog.getByText(title, { exact: true })).toBeVisible();
    await expect
      .poll(() => taskPage.deleteDialog.evaluate((el) => el.scrollWidth - el.clientWidth))
      .toBeLessThanOrEqual(1);
    await expectNoPageOverflow(page);
    await taskPage.deleteDialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(taskPage.deleteDialog).toBeHidden();
    await expect(item).toBeVisible();

    await taskPage.edit(title);
    await taskPage.title.fill('Updated task');
    await taskPage.save();
    await expect(taskPage.task('Updated task')).toBeVisible();
    await expect(item).toHaveCount(0);
    await expectNoPageOverflow(page);

    await taskPage.requestDelete('Updated task');
    await taskPage.deleteDialog.getByRole('button', { name: 'Confirm delete' }).click();
    await expect(taskPage.empty).toBeVisible();
    await expectNoPageOverflow(page);
  });
}
