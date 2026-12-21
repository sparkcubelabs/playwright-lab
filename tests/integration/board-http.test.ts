import { beforeEach, afterEach, test, expect, vi } from 'vitest';
import { launch } from '../../apps/backend/src/board/server.js';
import { BoardError } from '../../apps/backend/src/storage/board.js';
import { Throttled } from '../../apps/backend/src/board/auth.js';
const fake = vi.hoisted(() => ({
  query: vi.fn(),
  end: vi.fn(),
  on: vi.fn(),
  login: vi.fn(),
  current: vi.fn(),
  logout: vi.fn(),
  read: vi.fn(),
  create: vi.fn(),
  report: vi.fn(),
  change: vi.fn(),
  history: vi.fn(),
  record: vi.fn(),
  decide: vi.fn(),
  close: vi.fn(),
}));
vi.mock('pg', () => ({
  Pool: class {
    query = fake.query;
    end = fake.end;
    on = fake.on;
  },
}));
vi.mock('../../apps/backend/src/storage/board.js', () => ({
  openBoard: () => fake,
  BoardError: class extends Error {},
}));
vi.mock('../../apps/backend/src/board/auth.js', () => ({
  sessions: () => fake,
  Throttled: class extends Error {},
}));
const profile = { id: 1, login: 'anna', csrfToken: 'proof' };
const row = {
  id: 2,
  build: 'B',
  title: 'One',
  revision: 3,
  version: 4,
  status: 'readyForReview',
  empty: false,
  blockers: 0,
  outstanding: [],
  checks: [{ key: 'unit', result: 'passed' }],
  defects: [
    { id: 1, claimant: null },
    { id: 2, claimant: '7' },
  ],
};
const identity = {
  account: 'lab_app',
  database: 'lab_demo',
  local: true,
  elevated: false,
  ready: true,
};
const list = '/projects/1/releases',
  item = list + '/2',
  decision = item + '/decision';
const tag = '"p1-r2-e3-v4"';
let server: Awaited<ReturnType<typeof launch>> | undefined;
let role: string;
beforeEach(() => {
  vi.resetAllMocks();
  role = 'qa';
  fake.query.mockImplementation(async (sql: string) => ({
    rows: sql.includes('pg_roles')
      ? [identity]
      : sql.includes('FROM candidates')
        ? [{ id: 2 }]
        : role
          ? [{ role }]
          : [],
  }));
  fake.login.mockResolvedValue({ profile, sid: 'random' });
  fake.current.mockResolvedValue(profile);
  fake.read.mockResolvedValue(row);
  fake.create.mockResolvedValue(2);
  fake.report.mockResolvedValue(1);
  fake.history.mockResolvedValue([{ id: 9, occurred_at: new Date(0) }]);
});
afterEach(async () => {
  await server?.close();
  server = undefined;
  vi.restoreAllMocks();
});
async function send(
  path: string,
  method = 'GET',
  body?: unknown,
  headers: Record<string, string> = {},
) {
  server ??= await launch('/unused', 'lab_demo', '.', 0);
  const res = await fetch(server.base + '/api/v2' + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'proof',
      Cookie: 'x=1; lab_session=token',
      ...headers,
    },
    ...(body === undefined ? {} : { body: typeof body === 'string' ? body : JSON.stringify(body) }),
  });
  const data = res.status === 204 ? null : await res.json();
  if (res.status >= 400) expect(data).toMatchObject({ status: res.status, type: 'about:blank' });
  return { status: res.status, headers: res.headers, data };
}
for (const bad of [
  undefined,
  { account: 'root' },
  { database: 'other' },
  { local: false },
  { elevated: true },
  { ready: false },
]) {
  test('reject database ' + JSON.stringify(bad), async () => {
    fake.query.mockResolvedValueOnce({ rows: bad ? [{ ...identity, ...bad }] : [] });
    await expect(launch('/unused', 'lab_demo', '.', 0)).rejects.toThrow('Unexpected database');
    expect(fake.end).toHaveBeenCalledOnce();
    expect(fake.close).toHaveBeenCalledOnce();
  });
}
for (const origin of ['http://example.test', 'https://example.test/path'])
  test('reject origin ' + origin, async () => {
    await expect(launch('/unused', 'lab_demo', '.', 0, origin)).rejects.toThrow(
      'Invalid public origin',
    );
  });
test('reject mismatched public host', async () => {
  server = await launch('/unused', 'lab_demo', '.', 0, 'https://example.test');
  expect((await send('/auth/me')).status).toBe(403);
});
test('pool errors emit a generic message', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {});
  await send('/auth/me');
  fake.on.mock.calls[0]?.[1](Error('private'));
  expect(log).toHaveBeenCalledWith('Database pool connection lost');
});
test('session cookie and profile', async () => {
  const login = await send('/auth/login', 'POST', { login: 'anna', password: 'example' });
  expect(login.headers.get('set-cookie')).toContain('HttpOnly');
  expect(login.headers.get('set-cookie')).toContain('SameSite=Strict');
  expect((await send('/auth/me')).data).toEqual(profile);
  expect(fake.current).toHaveBeenCalledWith('token');
  expect((await send('/auth/logout', 'POST')).status).toBe(204);
  expect(fake.logout).toHaveBeenCalledWith('token');
});
test('reject unauthenticated requests', async () => {
  fake.login.mockResolvedValue(null);
  fake.current.mockResolvedValue(null);
  expect((await send('/auth/login', 'POST', { login: 'anna', password: 'example' })).status).toBe(
    401,
  );
  expect((await send('/projects')).status).toBe(401);
});
test('throttle sign in', async () => {
  fake.login.mockRejectedValue(new Throttled());
  expect((await send('/auth/login', 'POST', { login: 'anna', password: 'example' })).status).toBe(
    429,
  );
});
test('origin and CSRF before mutation', async () => {
  expect((await send(list, 'POST', {}, { Origin: 'https://other.test' })).status).toBe(403);
  expect((await send(list, 'POST', {}, { 'X-CSRF-Token': '' })).status).toBe(403);
  expect(fake.create).not.toHaveBeenCalled();
});
test('hide foreign projects', async () => {
  expect((await send('/projects')).data).toEqual([{ role: 'qa' }]);
  role = '';
  expect((await send(list)).status).toBe(404);
  expect(fake.read).not.toHaveBeenCalled();
});
for (const [path, status] of [
  ['/missing', 404],
  [list + '/0', 400],
  [list + '/2147483648', 400],
  [list + '?extra=1', 400],
] as const)
  test('reject ' + path, async () => expect((await send(path)).status).toBe(status));
test('search and filter', async () => {
  expect((await send(list)).data).toHaveLength(1);
  expect((await send(list + '?q=One&status=blocked')).data).toEqual([]);
  expect((await send(list + '?status=readyForReview')).data).toHaveLength(1);
  expect((await send(item)).data.title).toBe('One');
});
for (const [input, code] of [
  ['{', 400],
  ['x'.repeat(16500), 413],
  [{ extra: true }, 400],
] as const)
  test('body rejected ' + code + ' ' + typeof input, async () =>
    expect((await send(list, 'POST', input)).status).toBe(code),
  );
test('content type and encoding', async () => {
  expect((await send(list, 'POST', {}, { 'Content-Type': 'text/plain' })).status).toBe(415);
  expect((await send(list, 'POST', {}, { 'Content-Encoding': 'br' })).status).toBe(415);
});
test('creation and audit', async () => {
  const result = await send(list, 'POST', { title: 'One', build: 'B' });
  expect(result.status).toBe(201);
  expect(result.headers.get('location')).toBe('/api/v2' + item);
  expect((await send(item + '/audit')).data[0].at).toBe(new Date(0).toISOString());
});
test('defect mapping and transition', async () => {
  const url = item + '/defects';
  expect((await send(url)).data).toEqual([
    { id: 1, claimant: null },
    { id: 2, claimant: 7 },
  ]);
  expect(
    (await send(url, 'POST', { title: 'Issue', severity: 'High', blocking: true })).status,
  ).toBe(201);
  role = 'developer';
  expect((await send(url + '/1', 'PATCH', { kind: 'claim' })).status).toBe(200);
  expect((await send(url + '/9', 'PATCH', { kind: 'claim' })).status).toBe(404);
  fake.read.mockResolvedValueOnce(row).mockResolvedValueOnce({ ...row, defects: [] });
  expect((await send(url + '/1', 'PATCH', { kind: 'claim' })).status).toBe(500);
});
test('record existing check', async () => {
  expect((await send(item + '/checks/unit', 'PUT', { result: 'failed' })).data.result).toBe(
    'failed',
  );
  expect((await send(item + '/checks/unknown', 'PUT', {})).status).toBe(404);
});
for (const [path, method] of [
  [list, 'POST'],
  [item + '/defects', 'POST'],
  [item + '/defects/1', 'PATCH'],
  [item + '/checks/unit', 'PUT'],
  [decision, 'PUT'],
] as const)
  test('viewer denied ' + path, async () => {
    role = 'viewer';
    expect((await send(path, method, {})).status).toBe(403);
  });
test('strong preconditions', async () => {
  role = 'reviewer';
  expect((await send(decision)).headers.get('etag')).toBe(tag);
  for (const [value, status] of [
    ['', 428],
    ['weak', 400],
    ['"p1-r2-e3-v2"', 412],
    [tag, 200],
  ] as const)
    expect(
      (await send(decision, 'PUT', { kind: 'approve' }, value ? { 'If-Match': value } : {})).status,
    ).toBe(status);
  expect(fake.decide).toHaveBeenCalledOnce();
});
for (const [error, code] of [
  [new BoardError('duplicate'), 409],
  [new BoardError('hidden'), 404],
  [new BoardError('other'), 500],
  [Error('private'), 500],
] as const)
  test('map ' + error.message, async () => {
    fake.read.mockRejectedValue(error);
    expect((await send(item)).status).toBe(code);
  });
