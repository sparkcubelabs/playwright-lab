// @vitest-environment jsdom
import { isValidElement } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const { createRoot, render } = vi.hoisted(() => ({ createRoot: vi.fn(), render: vi.fn() }));
vi.mock('react-dom/client', () => ({ createRoot }));

beforeEach(() => {
  vi.resetModules();
  createRoot.mockReset().mockReturnValue({ render });
  render.mockReset();
});
afterEach(() => {
  document.body.replaceChildren();
});

it('mounts the App element once into the designated container', async () => {
  const root = document.createElement('div');
  root.id = 'root';
  document.body.append(document.createElement('aside'), root);
  const { App } = await import('../../apps/frontend/src/App.js');
  await import('../../apps/frontend/src/main.js');
  expect(createRoot).toHaveBeenCalledExactlyOnceWith(root);
  expect(render).toHaveBeenCalledTimes(1);
  const element: unknown = render.mock.calls[0]?.[0];
  if (!isValidElement(element)) throw new Error('Expected a React element');
  expect(element.type).toBe(App);
});

it('fails explicitly without the root container and leaves unrelated content intact', async () => {
  document.body.textContent = 'Existing content';
  await expect(import('../../apps/frontend/src/main.js')).rejects.toThrow('Missing root element.');
  expect(document.body.textContent).toBe('Existing content');
  expect(createRoot).not.toHaveBeenCalled();
  expect(render).not.toHaveBeenCalled();
});
