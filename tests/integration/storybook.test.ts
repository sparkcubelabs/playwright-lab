// @vitest-environment jsdom
import { createElement as h } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import * as stories from '../../apps/frontend/src/Workspace.stories.js';

afterEach(cleanup);

const Card = stories.default.component;

it('announces the pending state while tasks load', () => {
  render(h(Card, stories.Pending.args));
  expect(screen.getByRole('status').textContent).toBe('Loading tasks');
});

it('shows an empty result without a loading or error announcement', () => {
  render(h(Card, stories.Empty.args));
  expect(screen.getByText('No tasks found.')).toBeTruthy();
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});

it('blocks task creation in the read-only example', () => {
  render(h(Card, stories.Blocked.args));
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Create task' });
  expect(button.disabled).toBe(true);
});

it('connects the validation message to the failed title input', () => {
  render(h(Card, stories.Failed.args));
  const input = screen.getByRole('textbox', { name: 'Title', description: 'Enter a title.' });
  expect(input.getAttribute('aria-describedby')).toBe(screen.getByRole('alert').id);
  expect(input.getAttribute('aria-invalid')).toBe('true');
});

it('announces stale data without marking it as a validation error', () => {
  render(h(Card, stories.Stale.args));
  expect(screen.getByRole('status').textContent).toBe('Tasks may be out of date.');
  expect(screen.queryByRole('alert')).toBeNull();
});
