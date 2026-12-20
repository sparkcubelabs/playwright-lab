// @vitest-environment jsdom
import { createElement } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, test, expect, vi } from 'vitest';
import { Board } from '../../apps/frontend/src/board/Board.js';
vi.mock('../../apps/frontend/src/ThemePicker.js', () => ({ ThemePicker: () => null }));
const member = { id: 1, login: 'anna', csrfToken: 'proof' };
let role: string,
  state: string,
  approved: boolean,
  failAt: string,
  code: number,
  logged: boolean,
  empty: boolean;
const calls: string[] = [];
let noChecks = false,
  blockers = 0,
  owner = 1,
  nonBlocking = false,
  changed = false;
const row = { id: 2, title: 'Orchid', build: 'A' };
function response(path: string, options: RequestInit = {}) {
  const op = (options.method ?? 'GET') + ' ' + path.replace('/api/v2', '');
  calls.push(op);
  if (failAt === op) {
    if (code === 0) throw Error('offline');
    return new Response(null, { status: code });
  }
  if (op === 'GET /auth/me')
    return logged ? Response.json(member) : new Response(null, { status: 401 });
  if (op === 'POST /auth/login') return Response.json(member);
  if (op === 'POST /auth/logout') return new Response(null, { status: 204 });
  if (op === 'GET /projects')
    return Response.json(
      role
        ? [
            { id: 1, name: 'Alpha', role },
            { id: 2, name: 'Beta', role: 'viewer' },
          ]
        : [],
    );
  const snapshot = {
    status: noChecks || blockers ? 'blocked' : approved ? 'approved' : 'readyForReview',
    revision: 1,
    version: 0,
    empty: noChecks,
    blockers,
    outstanding: [],
  };
  if (changed && op === 'GET /projects/1/releases/2') snapshot.revision = 2;
  const item = {
    ...row,
    decision: snapshot,
    checks: noChecks
      ? []
      : [
          { key: 'unit', mandatory: true, result: 'passed' },
          { key: 'optional', mandatory: false, result: 'pending' },
        ],
  };
  if (op.endsWith('/decision'))
    return Response.json(snapshot, {
      headers: { ETag: op.includes('/projects/2/') ? '"p2-r2-e1-v0"' : '"p1-r2-e1-v0"' },
    });
  if (op === 'POST /projects/1/releases') return Response.json(item, { status: 201 });
  if (op.endsWith('/releases')) return Response.json(empty ? [] : [item]);
  if (op.endsWith('/audit'))
    return Response.json([
      { id: '9', action: 'Created', actor: 1, revision: 1, at: '2026-01-01T00:00:00Z' },
    ]);
  if (op.endsWith('/defects'))
    return Response.json(
      state
        ? [
            {
              id: 4,
              title: 'Focus',
              severity: 'High',
              blocking: !nonBlocking,
              state,
              claimant: owner,
              fix: nonBlocking ? null : 'link',
            },
          ]
        : [],
    );
  return Response.json(item);
}
beforeEach(() => {
  history.replaceState(null, '', '/');
  noChecks = false;
  blockers = 0;
  owner = 1;
  nonBlocking = false;
  changed = false;
  role = 'qa';
  state = '';
  approved = false;
  logged = true;
  failAt = '';
  code = 500;
  empty = false;
  calls.length = 0;
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => response(path, init));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const change = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
async function mount() {
  render(createElement(Board));
  await screen.findByText('Orchid', { selector: 'h2' });
  await waitFor(() =>
    expect((screen.getByRole('button', { name: 'Refresh' }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
}
async function saved(op: string) {
  await screen.findByText('Saved.');
  expect(calls).toContain(op);
}
const base = '/projects/1/releases/2';
test('sign in and sign out', async () => {
  logged = false;
  render(createElement(Board));
  await screen.findByLabelText('Login');
  change('Login', 'anna');
  change('Password', 'example');
  click('Sign in');
  await screen.findByText('Orchid', { selector: 'h2' });
  click('Sign out · anna');
  await screen.findByLabelText('Login');
  expect(calls).toContain('POST /auth/logout');
});
for (const [status, message] of [
  [401, 'Invalid login or password.'],
  [429, 'Too many sign-in attempts. Try again later.'],
  [500, 'Service unavailable.'],
  [0, 'Connection interrupted. Refresh to retry.'],
] as const)
  test('login failure ' + status, async () => {
    logged = false;
    failAt = 'POST /auth/login';
    code = status;
    render(createElement(Board));
    await screen.findByLabelText('Login');
    change('Login', 'anna');
    change('Password', 'example');
    click('Sign in');
    expect(calls.filter((v) => v === 'POST /auth/login')).toHaveLength(1);
    expect((await screen.findByRole('alert')).textContent).toBe(message);
  });
test('failed logout stays visible', async () => {
  await mount();
  failAt = 'POST /auth/logout';
  click('Sign out · anna');
  await screen.findByText('Service unavailable.');
});
test('failed profile request', async () => {
  failAt = 'GET /auth/me';
  render(createElement(Board));
  await screen.findByText('Service unavailable.');
});
test('no projects', async () => {
  role = '';
  render(createElement(Board));
  await screen.findByText('No projects assigned.');
});
for (const path of ['/projects', '/projects/1/releases'])
  for (const status of [401, 503])
    test('load error ' + path + status, async () => {
      failAt = 'GET ' + path;
      code = status;
      render(createElement(Board));
      await screen.findByText(
        status === 401 ? 'Session expired. Sign in again.' : 'Service unavailable.',
      );
    });
test('no releases', async () => {
  empty = true;
  render(createElement(Board));
  await screen.findByText('No matching releases.');
});
test('filters and project switching', async () => {
  await mount();
  change('Search titles', 'orchid');
  change('Status', 'blocked');
  await screen.findByText('No matching releases.');
  expect(location.search).toContain('q=orchid');
  change('Project', '2');
  await screen.findByText('Orchid', { selector: 'h2' });
  expect(location.search).toBe('?project=2');
  expect(screen.queryByText('Create release')).toBeNull();
});
test('select and refresh', async () => {
  await mount();
  fireEvent.click(screen.getByRole('button', { name: /Orchid/ }));
  await waitFor(() => expect(calls.filter((v) => v === 'GET ' + base + '/audit')).toHaveLength(2));
  await waitFor(() =>
    expect((screen.getByRole('button', { name: 'Refresh' }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  click('Refresh');
  await waitFor(() => expect(calls.filter((v) => v === 'GET ' + base + '/audit')).toHaveLength(3));
});
test('create release', async () => {
  await mount();
  change('Title', 'Orchid');
  change('Build', 'A');
  click('Create release');
  await saved('POST /projects/1/releases');
});
test('report blocker', async () => {
  await mount();
  change('Defect title', 'Focus');
  fireEvent.click(screen.getByLabelText('Blocks approval'));
  click('Report defect');
  await saved('POST ' + base + '/defects');
});
test('record result', async () => {
  await mount();
  change('Result for unit', 'failed');
  await saved('PUT ' + base + '/checks/unit');
});
for (const [initial, action] of [
  ['open', 'Claim defect'],
  ['inProgress', 'Submit fix'],
  ['readyForQa', 'Verify fix'],
  ['readyForQa', 'Reject fix'],
  ['verified', 'Reopen defect'],
] as const)
  test(action, async () => {
    state = initial;
    role = initial === 'open' || initial === 'inProgress' ? 'developer' : 'qa';
    await mount();
    if (initial === 'inProgress') change('Fix reference', 'fix-9');
    click(action);
    await saved('PATCH ' + base + '/defects/4');
  });
for (const revoke of [true, false])
  test(revoke ? 'revocation' : 'approval', async () => {
    role = 'reviewer';
    approved = revoke;
    await mount();
    if (revoke) change('Reason for revocation', 'New issue');
    click(revoke ? 'Revoke approval' : 'Approve release');
    await saved('PUT ' + base + '/decision');
  });
for (const [status, message] of [
  [401, 'Session expired. Sign in again.'],
  [403, 'Permission denied.'],
  [409, 'Release is no longer eligible.'],
  [412, 'Evidence changed. Review the refreshed reasons before deciding again.'],
  [503, 'Decision outcome unknown. Review history.'],
] as const)
  test('decision failure ' + status, async () => {
    role = 'reviewer';
    await mount();
    failAt = 'PUT ' + base + '/decision';
    code = status;
    click('Approve release');
    await screen.findByText(message);
    expect(calls.filter((v) => v === failAt)).toHaveLength(1);
  });
for (const status of [400, 503])
  test('write failure ' + status, async () => {
    await mount();
    failAt = 'PUT ' + base + '/checks/unit';
    code = status;
    change('Result for unit', 'failed');
    await screen.findByText(
      status === 400
        ? 'Check the entered values.'
        : 'Write outcome unknown. Check the refreshed history before retrying.',
    );
  });
for (const field of ['Login', 'Password']) {
  test('required field prevents request without ' + field, async () => {
    logged = false;
    render(createElement(Board));
    await screen.findByLabelText('Login');
    change(field === 'Login' ? 'Password' : 'Login', 'example');
    click('Sign in');
    expect((screen.getByLabelText(field) as HTMLInputElement).validity.valueMissing).toBe(true);
    expect(calls).not.toContain('POST /auth/login');
  });
}
test('session expired during logout', async () => {
  await mount();
  failAt = 'POST /auth/logout';
  code = 401;
  click('Sign out · anna');
  await screen.findByText('Session ended.');
  await screen.findByLabelText('Login');
});
test('failed login recovers on an explicit second submission', async () => {
  logged = false;
  failAt = 'POST /auth/login';
  code = 401;
  render(createElement(Board));
  await screen.findByLabelText('Login');
  change('Login', 'anna');
  change('Password', 'bad');
  click('Sign in');
  await screen.findByText('Invalid login or password.');
  failAt = '';
  change('Password', 'example');
  click('Sign in');
  await screen.findByText('Orchid', { selector: 'h2' });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(calls.filter((op) => op === 'POST /auth/login')).toHaveLength(2);
});
test('empty check configuration blocks approval', async () => {
  role = 'reviewer';
  noChecks = true;
  await mount();
  await screen.findByText('No mandatory checks configured.');
  expect(
    (screen.getByRole('button', { name: 'Approve release' }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(screen.getByText('0 of 0')).toBeTruthy();
});
for (const n of [1, 2])
  test('show blocker count ' + n, async () => {
    blockers = n;
    await mount();
    expect(screen.getByText(n === 1 ? '1 blocking defect' : '2 blocking defects')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Blocked' })).toBeTruthy();
  });
test('developer cannot submit another claimant’s fix', async () => {
  role = 'developer';
  owner = 2;
  state = 'inProgress';
  await mount();
  expect(screen.getByText('Focus')).toBeTruthy();
  expect(screen.queryByText('Submit fix')).toBeNull();
});
test('nonblocking defect without a fix', async () => {
  state = 'open';
  nonBlocking = true;
  await mount();
  expect(screen.getByText('High · Non-blocking · Open')).toBeTruthy();
  expect(screen.queryByText(/Fix reference/)).toBeNull();
});
test('viewer sees an unfamiliar defect state as data', async () => {
  state = 'paused';
  role = 'viewer';
  await mount();
  expect(screen.getByText('High · Blocking · paused')).toBeTruthy();
  expect(screen.queryByText('Report defect')).toBeNull();
});
test('inconsistent revision blocks details until refresh', async () => {
  changed = true;
  render(createElement(Board));
  await screen.findByText('Connection interrupted. Refresh to retry.');
  expect(screen.queryByText('Orchid', { selector: 'h2' })).toBeNull();
  changed = false;
  click('Refresh');
  await screen.findByText('Orchid', { selector: 'h2' });
  expect(screen.queryByRole('alert')).toBeNull();
});
test('reject unexpected empty response while loading projects', async () => {
  failAt = 'GET /projects';
  code = 204;
  render(createElement(Board));
  await screen.findByText('Service unavailable.');
  expect(calls).not.toContain('GET /projects/1/releases');
});
test('show unavailable record after a missing check', async () => {
  await mount();
  failAt = 'PUT ' + base + '/checks/unit';
  code = 404;
  change('Result for unit', 'failed');
  await screen.findByText('Record unavailable.');
  expect(calls.filter((op) => op === failAt)).toHaveLength(1);
});
test('restore project and query from deep link', async () => {
  history.replaceState(null, '', '?project=2&q=Orchid&status=readyForReview');
  await mount();
  expect((screen.getByLabelText('Project') as HTMLSelectElement).value).toBe('2');
  expect((screen.getByLabelText('Search titles') as HTMLInputElement).value).toBe('Orchid');
  expect(calls).toContain('GET /projects/2/releases/2/decision');
  expect(screen.queryByText('Create release')).toBeNull();
});
