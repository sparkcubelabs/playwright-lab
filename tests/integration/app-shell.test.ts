// @vitest-environment jsdom
import { createElement as h } from 'react';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AppShell } from '../../apps/frontend/src/AppShell.js';
import { Card } from '../../apps/frontend/src/ui.js';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function mount() {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  render(
    h(AppShell, {
      children: [
        h(Card, { key: 'form', headingId: 'form-heading', title: 'Create task', children: null }),
        h(Card, { key: 'list', headingId: 'tasks-heading', title: 'Tasks', children: null }),
      ],
    }),
  );
  return media;
}

function openDrawer() {
  fireEvent.click(screen.getByRole('button', { name: 'Open navigation' }));
  return screen.getByRole('dialog', { name: 'Navigation' });
}

it('links the workspace navigation to focusable destinations', () => {
  mount();
  const links = within(screen.getByRole('navigation', { name: 'Workspace' })).getAllByRole('link');
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '#workspace',
    '#form-heading',
    '#tasks-heading',
  ]);
  for (const link of links) {
    const id = link.getAttribute('href')?.slice(1) ?? '';
    expect(document.getElementById(id)?.getAttribute('tabindex')).toBe('-1');
  }
  fireEvent.click(screen.getByRole('link', { name: 'Overview' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('moves focus into the selected section after the drawer closes', async () => {
  mount();
  const drawer = openDrawer();
  fireEvent.click(within(drawer).getByRole('link', { name: 'Task list' }));
  await waitFor(() =>
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Tasks' })),
  );
});

it('restores focus to the trigger when navigation is cancelled', async () => {
  mount();
  const trigger = screen.getByRole('button', { name: 'Open navigation' });
  const drawer = openDrawer();
  fireEvent.click(within(drawer).getByRole('button', { name: 'Close navigation' }));
  await waitFor(() => expect(document.activeElement).toBe(trigger));
});

it('releases modal focus and the media listener when the sidebar appears', async () => {
  const media = mount();
  const remove = vi.spyOn(media, 'removeEventListener');
  openDrawer();
  act(() => {
    media.matches = true;
    media.dispatchEvent(new Event('change'));
  });
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')));
  expect(remove).toHaveBeenCalledWith('change', expect.any(Function));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('marks a direct fragment link and falls back to Overview for an unknown fragment', () => {
  const original = window.location.href;
  try {
    window.history.replaceState(null, '', '#form-heading');
    mount();
    const current = () => screen.getByRole('link', { current: 'location' });
    expect(current().textContent).toBe('Task form');
    act(() => {
      window.history.replaceState(null, '', '#unknown');
      window.dispatchEvent(new Event('hashchange'));
    });
    expect(current().textContent).toBe('Overview');
  } finally {
    window.history.replaceState(null, '', original);
  }
});

it('retains the open drawer when the viewport remains below the desktop breakpoint', () => {
  const media = mount();
  const drawer = openDrawer();
  act(() => {
    media.matches = false;
    media.dispatchEvent(new Event('change'));
  });
  expect(screen.getByRole('dialog', { name: 'Navigation' })).toBe(drawer);
});

it('returns focus to the trigger if the selected destination disappeared', async () => {
  const media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal('matchMedia', () => media);
  render(h(AppShell, { children: null }));
  const trigger = screen.getByRole('button', { name: 'Open navigation' });
  const drawer = openDrawer();
  fireEvent.click(within(drawer).getByRole('link', { name: 'Task form' }));
  await waitFor(() => expect(document.activeElement).toBe(trigger));
  expect(screen.queryByRole('dialog')).toBeNull();
});
