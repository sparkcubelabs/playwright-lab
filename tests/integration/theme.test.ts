// @vitest-environment jsdom
import { createElement } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ThemePicker } from '../../apps/frontend/src/ThemePicker.js';

const key = 'sparkcube.playwright-lab.theme';
const mount = () => render(createElement(ThemePicker));
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('defaults to System and ignores invalid stored preferences', () => {
  localStorage.setItem(key, 'purple');
  mount();
  expect(radio('System').checked).toBe(true);
});

it('restores a saved choice and removes it when returning to System', () => {
  const view = mount();
  fireEvent.click(radio('Dark'));
  expect(localStorage.getItem(key)).toBe('dark');
  view.unmount();
  mount();
  expect(radio('Dark').checked).toBe(true);
  fireEvent.click(radio('System'));
  expect(localStorage.getItem(key)).toBeNull();
  expect(radio('System').checked).toBe(true);
});

it('uses System if storage access is denied', () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Denied');
  });
  mount();
  expect(radio('System').checked).toBe(true);
});

it('keeps the active choice when saving fails', () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw new DOMException('Full');
  });
  mount();
  fireEvent.click(radio('Light'));
  expect(radio('Light').checked).toBe(true);
});

it('syncs relevant changes and clears from other tabs only while mounted', () => {
  const view = mount();
  const notify = (changed: string | null) =>
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: changed }));
    });
  localStorage.setItem(key, 'light');
  notify('unrelated');
  expect(radio('System').checked).toBe(true);
  notify(key);
  expect(radio('Light').checked).toBe(true);
  localStorage.clear();
  notify(null);
  expect(radio('System').checked).toBe(true);
  view.unmount();
  const read = vi.spyOn(Storage.prototype, 'getItem');
  notify(key);
  expect(read).not.toHaveBeenCalled();
});
