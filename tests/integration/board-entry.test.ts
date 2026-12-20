// @vitest-environment jsdom
import { test, vi, expect } from 'vitest';
const draw = vi.hoisted(() => vi.fn());
vi.mock('react-dom/client', () => ({ createRoot: () => ({ render: draw }) }));
test('board requires a mount point', async () => {
  document.body.innerHTML = '';
  await expect(import('../../apps/frontend/src/board/entry.js')).rejects.toThrow('Missing root');
});
test('board renders into its own entry', async () => {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
  await import('../../apps/frontend/src/board/entry.js');
  expect(draw).toHaveBeenCalledOnce();
});
