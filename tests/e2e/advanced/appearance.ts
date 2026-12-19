import type { Page } from '@playwright/test';

export const views = [
  { width: 320, height: 800, colorScheme: 'light' },
  { width: 320, height: 800, colorScheme: 'dark' },
  { width: 1280, height: 800, colorScheme: 'light' },
  { width: 1280, height: 800, colorScheme: 'dark' },
] as const;

export const captureOptions = {
  animations: 'disabled',
  caret: 'hide',
  fullPage: true,
  scale: 'css',
} as const;

export async function prepareView(page: Page, view: (typeof views)[number]) {
  const { width, height, colorScheme } = view;
  await page.setViewportSize({ width, height });
  await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
  return 'workspace-' + width + '-' + colorScheme + '.png';
}
