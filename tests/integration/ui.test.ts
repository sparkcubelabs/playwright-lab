// @vitest-environment jsdom
import { createElement as h } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import {
  Button,
  TextField,
  TextArea,
  Select,
  Spinner,
  Card,
  Badge,
  StatCard,
  Alert,
  EmptyState,
} from '../../apps/frontend/src/ui.js';

afterEach(cleanup);

it('prevents a loading action and defaults to a non-submitting button', () => {
  const onClick = vi.fn();
  const view = render(h(Button, { loading: true, onClick }, 'Save'));
  const button = screen.getByRole<HTMLButtonElement>('button', { name: 'Save' });
  expect(button.type).toBe('button');
  expect(button.disabled).toBe(true);
  expect(button.getAttribute('aria-busy')).toBe('true');
  fireEvent.click(button);
  expect(onClick).not.toHaveBeenCalled();
  view.rerender(h(Button, { onClick }, 'Save'));
  fireEvent.click(button);
  expect(onClick).toHaveBeenCalledTimes(1);
});

it('links help and error text and clears invalid state after correction', () => {
  const props = { id: 'name', label: 'Name', hint: 'Use letters.' };
  const view = render(h(TextField, { ...props, error: 'Required.' }));
  const field = screen.getByRole('textbox', {
    name: 'Name',
    description: 'Use letters. Required.',
  });
  expect(field.getAttribute('aria-invalid')).toBe('true');
  view.rerender(h(TextField, props));
  expect(field.hasAttribute('aria-invalid')).toBe(false);
  expect(field.getAttribute('aria-describedby')).toBe('name-help');
  expect(screen.queryByRole('alert')).toBeNull();
});

it('exposes a labelled multiline field and native select options', () => {
  render(h(TextArea, { id: 'notes', label: 'Notes', error: 'Too long.' }));
  render(h(Select, { id: 'mode', label: 'Mode' }, h('option', null, 'Manual')));
  expect(screen.getByRole('textbox', { name: 'Notes', description: 'Too long.' }).tagName).toBe(
    'TEXTAREA',
  );
  expect(screen.getByRole<HTMLSelectElement>('combobox', { name: 'Mode' }).value).toBe('Manual');
});

it('keeps task metadata and zero counts readable without colour', () => {
  render(
    h(Card, {
      headingId: 'summary',
      title: 'Summary',
      children: h(Badge, { status: 'TODO', children: 'TODO · HIGH' }),
    }),
  );
  render(h('dl', null, h(StatCard, { label: 'Done', value: 0 })));
  expect(screen.getByRole('region', { name: 'Summary' }).textContent).toContain('TODO · HIGH');
  expect(screen.getByRole('term').textContent).toBe('Done');
  expect(screen.getByRole('definition').textContent).toBe('0');
});

it('distinguishes loading, empty and failure messages', () => {
  const view = render(h(Spinner, { label: 'Loading' }));
  expect(screen.getByRole('status').textContent).toBe('Loading');
  view.rerender(h(EmptyState, { children: 'No results' }));
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.getByText('No results')).toBeTruthy();
  view.rerender(h(Alert, { children: 'Failed' }));
  expect(screen.getByRole('alert').textContent).toBe('Failed');
});
