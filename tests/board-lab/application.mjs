import { randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { copyFileSync } from 'node:fs';
import { migrate } from './scripts/migrate.mjs';
import assert from 'node:assert/strict';
import { Client } from 'pg';
import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { derive } from './dist/board/auth.js';
import { launch } from './dist/board/server.js';
import { operations } from './reference.mjs';
import { valid } from './preview.mjs';

const [host, started, out] = process.argv.slice(2);
assert.match(host, /^\/tmp\/lab405c3-[\w-]+\/socket$/);
const config = {
  host,
  database: 'lab_smoke',
  port: 5432,
  ssl: false,
  statement_timeout: 10000,
  connectionTimeoutMillis: 5000,
};
const owner = new Client({ ...config, user: 'lab_owner' });
let service, browser;
const start = () => launch(host, 'lab_smoke', join(import.meta.dirname, 'web'), 0);
const accounts = new Map(
  ['qa', 'dev', 'review', 'second', 'outsider'].map((login, index) => [
    login,
    { id: index + 1, password: randomBytes(24).toString('hex') },
  ]),
);
const checks = [],
  seen = new Set();
Error.stackTraceLimit = 20;
let stage = 'setup';
async function run(label, fn) {
  stage = label;
  await fn();
  checks.push(label);
}

const auth = '/api/v2/auth',
  projects = '/api/v2/projects',
  list = projects + '/1/releases';
async function call(actor, method, path, code, body, extra = {}) {
  const headers = {};
  if (actor) {
    headers.Cookie = actor.cookie;
    headers['X-CSRF-Token'] = actor.csrf;
  }
  if (body) headers['Content-Type'] = 'application/json';
  const response = await fetch(service.base + path, {
    method,
    headers: { ...headers, ...extra },
    body: JSON.stringify(body),
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
  });
  assert.equal(response.status, code);
  const op = operations.find(
    (o) =>
      o.method.toUpperCase() === method &&
      new RegExp('^' + o.path.replace(/\{\w+\}/g, '[^/]+') + '$').test(path.split('?')[0]),
  );
  assert.ok(op);
  const expected = op.responses[code];
  assert.ok(expected);
  const data = code === 204 ? null : await response.json();
  if (data) {
    const media = code >= 400 ? 'application/problem+json' : 'application/json';
    assert.ok(response.headers.get('content-type').startsWith(media));
    assert.ok(valid(expected.content[media].schema, data));
    if (code >= 400) assert.equal(data.status, code);
  }
  if (code < 400) seen.add(op.operationId);
  return {
    data,
    etag: response.headers.get('etag'),
    location: response.headers.get('location'),
    cookie: response.headers.get('set-cookie'),
  };
}
async function login(login, old) {
  const result = await call(old, 'POST', auth + '/login', 200, {
    login,
    password: accounts.get(login).password,
  });
  assert.match(result.cookie, /HttpOnly/i);
  assert.match(result.cookie, /SameSite=Strict/i);
  return { cookie: result.cookie.split(';')[0], csrf: result.data.csrfToken };
}
const get = (actor, path) => call(actor, 'GET', path, 200);
try {
  await owner.connect();
  assert.equal(
    (await owner.query('SELECT extract(epoch from pg_postmaster_start_time())::text AS started'))
      .rows[0].started,
    started,
  );
  const dir = join(import.meta.dirname, 'migrations');
  const file = '1797760002000-sessions.js';
  copyFileSync(join(import.meta.dirname, file), join(dir, file));
  const move = (direction, count) =>
    migrate({ socket: host, database: 'lab_smoke', dir, direction, count });
  await run('upgrade', async () => assert.equal((await move('up')).length, 1));
  await run('rollback', async () => assert.equal((await move('down', 1)).length, 1));
  await run('reapply', async () => {
    assert.equal((await move('up')).length, 1);
    assert.equal((await move('up')).length, 0);
  });
  await run('seed', async () => {
    for (const { id, password } of accounts.values()) {
      const salt = randomBytes(16);
      await owner.query('INSERT INTO board_credentials(user_id,salt,verifier) VALUES($1,$2,$3)', [
        id,
        salt,
        await derive(password, salt),
      ]);
    }
  });
  await run('guard', () => assert.rejects(move('down', 1), { code: 'P0001' }));
  service = await start();
  let qa, dev, review, other, outsider, r, d, tag;
  const input = { build: 'lab-417', title: 'Review 100%_ready' };
  await run('anonymous', () => call(null, 'GET', projects, 401));
  await run('bad-login', () =>
    call(null, 'POST', auth + '/login', 401, { login: 'qa', password: 'incorrect' }),
  );
  await run('expiry', async () => {
    const old = await login('qa');
    await owner.query("UPDATE board_sessions SET last_seen=now()-interval '16 minutes'");
    await call(old, 'GET', auth + '/me', 401);
  });
  await run('rotation', async () => {
    const old = await login('qa');
    qa = await login('qa', old);
    assert.notEqual(old.cookie, qa.cookie);
    await call(old, 'GET', auth + '/me', 401);
    assert.equal((await get(qa, auth + '/me')).data.id, 1);
  });
  await run('restart', async () => {
    await service.close();
    service = await start();
    assert.equal((await get(qa, auth + '/me')).data.id, 1);
  });
  await run('roles', async () => {
    dev = await login('dev');
    review = await login('review');
    other = await login('second');
    outsider = await login('outsider');
    assert.deepEqual(
      (await get(qa, projects)).data.map((p) => p.role),
      ['qa', 'viewer'],
    );
    assert.deepEqual(
      (await get(outsider, projects)).data.map((p) => p.id),
      [2],
    );
  });
  await run('csrf', () => call(qa, 'POST', list, 403, input, { 'X-CSRF-Token': 'wrong' }));
  await run('hidden', () => call(outsider, 'POST', list, 404, input));
  await run('viewer', () => call(qa, 'POST', projects + '/2/releases', 403, input));
  await run('invalid-body', () => call(qa, 'POST', list, 400, { ...input, actor: 1 }));
  await run('create', async () => {
    const result = await call(qa, 'POST', list, 201, input);
    r = list + '/' + result.data.id;
    assert.equal(result.location, r);
    assert.equal(result.data.decision.status, 'blocked');
  });
  await run('duplicate', () => call(qa, 'POST', list, 409, input));
  await run('search', async () =>
    assert.deepEqual(
      (await get(qa, list + '?q=%25_READY&status=blocked')).data.map((row) => row.build),
      [input.build],
    ),
  );
  const approve = { kind: 'approve' };
  const decide = (actor, body, code, etag) =>
    call(actor, 'PUT', r + '/decision', code, body, etag ? { 'If-Match': etag } : {});
  await run('precondition', () => decide(review, approve, 428));
  await run('blocked', async () => {
    tag = (await get(review, r + '/decision')).etag;
    await decide(review, approve, 409, tag);
  });
  await run('passed', () => call(qa, 'PUT', r + '/checks/unit', 200, { result: 'passed' }));
  await run('stale', async () => {
    await decide(review, approve, 412, tag);
    tag = (await get(review, r + '/decision')).etag;
  });
  await run('approve', async () => {
    const result = await decide(review, approve, 200, tag);
    assert.equal(result.data.status, 'approved');
    tag = result.etag;
  });
  await run('revoke', () => decide(other, { kind: 'revoke', reason: 'new evidence' }, 200, tag));
  await run('report', async () => {
    const result = await call(qa, 'POST', r + '/defects', 201, {
      title: 'Mobile layout',
      blocking: true,
      severity: 'low',
    });
    d = r + '/defects/' + result.data.id;
    assert.equal(result.location, d);
    assert.equal((await get(dev, r + '/defects')).data.length, 1);
  });
  await run('claim', () => call(dev, 'PATCH', d, 200, { kind: 'claim' }));
  await run('submit', () => call(dev, 'PATCH', d, 200, { kind: 'submit', reference: 'fixture-1' }));
  await run('verify', async () => {
    await call(qa, 'PATCH', d, 200, { kind: 'verify' });
    tag = (await get(review, r + '/decision')).etag;
  });
  await run('reopen', async () => {
    await call(qa, 'PATCH', d, 200, { kind: 'reopen' });
    await decide(review, approve, 412, tag);
    assert.equal((await get(review, r)).data.decision.blockers, 1);
  });
  await run('audit', async () =>
    assert.deepEqual(
      (await get(qa, r + '/audit')).data.map((e) => e.action),
      [
        'createCandidate',
        'recordCheck',
        'approve',
        'revoke',
        'report',
        'claim',
        'submit',
        'verify',
        'reopen',
      ],
    ),
  );
  await run('logout', async () => {
    await call(other, 'POST', auth + '/logout', 204);
    await call(other, 'GET', auth + '/me', 401);
  });
  await run('inventory', () => assert.equal(seen.size, 14));
  stage = 'chromium';
  browser = await chromium.launch();
  const issues = [];
  async function pageFor(loginName, width = 1280) {
    const mobile = width < 500;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 800 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      colorScheme: mobile ? 'dark' : 'light',
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', (e) => issues.push(e.name));
    await page.goto(service.base);
    await page.getByLabel('Login', { exact: true }).fill(loginName);
    await page.getByLabel('Password', { exact: true }).fill(accounts.get(loginName).password);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(
      page.getByRole('heading', { name: loginName === 'qa' ? input.title : 'Orchid' }),
    ).toBeVisible();
    return page;
  }
  const button = (page, name) => page.getByRole('button', { name, exact: true });
  const saved = (page) => expect(page.getByRole('status')).toHaveText('Saved.');
  let mobile, developer, reviewer;
  await run('react-create', async () => {
    mobile = await pageFor('qa', 360);
    await mobile.getByLabel('Title', { exact: true }).fill('Orchid');
    await mobile.getByLabel('Build', { exact: true }).fill('demo-205');
    await button(mobile, 'Create release').tap();
    await expect(mobile.getByRole('heading', { name: 'Orchid' })).toBeVisible();
    await mobile.getByLabel('Result for unit').selectOption('passed');
    await expect(mobile.getByRole('heading', { name: 'Ready for review' })).toBeVisible();
  });
  await run('react-report', async () => {
    await mobile.getByLabel('Defect title').fill('Missing focus indicator');
    await mobile.getByLabel('Blocks approval').check();
    await button(mobile, 'Report defect').tap();
    await expect(mobile.getByRole('heading', { name: 'Missing focus indicator' })).toBeVisible();
    await expect(mobile.getByRole('heading', { name: 'Blocked' })).toBeVisible();
  });
  await run('react-developer', async () => {
    developer = await pageFor('dev');
    await button(developer, 'Claim defect').click();
    await developer.getByLabel('Fix reference').fill('demo-fix-1');
    await button(developer, 'Submit fix').click();
    await expect(developer.getByText('Low · Blocking · Ready for QA')).toBeVisible();
  });
  await run('react-verify', async () => {
    await button(mobile, 'Refresh').tap();
    await button(mobile, 'Verify fix').tap();
    await expect(button(mobile, 'Reopen defect')).toBeVisible();
    reviewer = await pageFor('review');
    await expect(button(reviewer, 'Approve release')).toBeEnabled();
  });
  await run('react-stale', async () => {
    await button(mobile, 'Reopen defect').tap();
    await expect(mobile.getByRole('heading', { name: 'Blocked' })).toBeVisible();
    const puts = [];
    reviewer.on('request', (req) => {
      if (req.method() === 'PUT') puts.push(req.url());
    });
    await button(reviewer, 'Approve release').click();
    await expect(reviewer.getByRole('status')).toContainText('Evidence changed');
    await expect(button(reviewer, 'Approve release')).toBeDisabled();
    assert.equal(puts.length, 1);
  });
  await run('react-recover', async () => {
    await button(developer, 'Refresh').click();
    await button(developer, 'Claim defect').click();
    await developer.getByLabel('Fix reference').fill('demo-fix-2');
    await button(developer, 'Submit fix').click();
    await expect(developer.getByText('Low · Blocking · Ready for QA')).toBeVisible();
    await button(mobile, 'Refresh').tap();
    await button(mobile, 'Verify fix').tap();
    await expect(button(mobile, 'Reopen defect')).toBeVisible();
    await button(reviewer, 'Refresh').click();
    await button(reviewer, 'Approve release').click();
    await expect(button(reviewer, 'Revoke approval')).toBeVisible();
  });
  for (const [width, page] of [
    [360, mobile],
    [1280, reviewer],
  ]) {
    await run('react-' + width, async () => {
      await button(page, 'Refresh').click();
      await expect(page.getByRole('heading', { name: 'Approved', exact: true })).toBeVisible();
      await expect(button(page, 'Refresh')).toBeEnabled();
      const layout = await page.locator('main').evaluate((main) => {
        const bounds = (selector) => main.querySelector(selector).getBoundingClientRect();
        const list = bounds('.columns > aside');
        const detail = bounds('.columns > .detail');
        return {
          available: main.getBoundingClientRect().width,
          columns: bounds('.columns').width,
          summary: bounds('.stats').width,
          list: list.width,
          detail: detail.width,
          stacked: detail.top >= list.bottom,
          beside: detail.left >= list.right && Math.abs(detail.top - list.top) < 2,
        };
      });
      const diagnostic = JSON.stringify({ width, ...layout });
      assert.ok(layout.available >= width * 0.75, diagnostic);
      assert.ok(layout.columns >= layout.available - 2, diagnostic);
      assert.ok(layout.summary >= layout.available - 2, diagnostic);
      if (width === 1280) {
        assert.ok(layout.beside && layout.detail >= layout.available * 0.55, diagnostic);
      } else {
        assert.ok(layout.stacked && layout.detail >= layout.available - 2, diagnostic);
      }
      const scan = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze();
      writeFileSync(
        out + '/axe-' + width + '.json',
        JSON.stringify({
          violations: scan.violations.map((v) => v.id),
          incomplete: scan.incomplete.map((v) => v.id),
          passes: scan.passes.length,
        }),
      );
      await page.screenshot({
        path: out + '/dashboard-' + width + '.png',
        fullPage: true,
        animations: 'disabled',
      });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      assert.deepEqual(
        scan.violations.map((v) => v.id),
        [],
      );
    });
  }
  await run('react-revoke', async () => {
    await reviewer.getByLabel('Reason for revocation').fill('Check deployment');
    await button(reviewer, 'Revoke approval').click();
    await expect(button(reviewer, 'Approve release')).toBeEnabled();
    await saved(reviewer);
  });
  const searchBox = mobile.getByRole('searchbox', { name: 'Search titles', exact: true });
  const projectBox = mobile.getByRole('combobox', { name: 'Project', exact: true });
  const statusBox = mobile.getByRole('combobox', { name: 'Status', exact: true });
  const releases = mobile.locator('.release');
  await run('react-filter', async () => {
    await searchBox.fill('orchid');
    await expect(releases).toHaveCount(1);
    await expect(releases).toContainText('Orchid');
    await expect(mobile).toHaveURL((url) => url.searchParams.get('q') === 'orchid');
  });
  await run('react-reload', async () => {
    await mobile.reload();
    await expect(searchBox).toHaveValue('orchid');
    await expect(releases).toHaveCount(1);
    await expect(releases).toContainText('Orchid');
  });
  await run('react-status', async () => {
    await statusBox.selectOption('approved');
    await expect(mobile.getByText('No matching releases.', { exact: true })).toBeVisible();
    await expect(releases).toHaveCount(0);
    await expect(mobile).toHaveURL((url) => url.searchParams.get('status') === 'approved');
  });
  await run('react-project-control', async () => {
    await expect(projectBox).toHaveValue('1');
    await expect(mobile.getByLabel('Project', { exact: true })).toHaveValue('1');
    await expect(projectBox.locator('option')).toHaveText(['Alpha · QA', 'Beta · Viewer']);
  });
  await run('react-switch', async () => {
    await projectBox.selectOption({ value: '2' });
    await expect(projectBox).toHaveValue('2');
    await expect(mobile).toHaveURL((url) => url.search === '?project=2');
    await expect(searchBox).toHaveValue('');
    await expect(statusBox).toHaveValue('');
    await expect(mobile.getByRole('heading', { name: 'Beta', exact: true })).toBeVisible();
  });
  await run('react-viewer', async () => {
    await expect(releases).toHaveCount(1);
    await expect(releases).toContainText('Beta');
    for (const name of ['Create release', 'Report defect', 'Approve release', 'Revoke approval'])
      await expect(button(mobile, name)).toHaveCount(0);
  });
  await run('react-viewer-reload', async () => {
    await mobile.reload();
    await expect(projectBox).toHaveValue('2');
    await expect(mobile.getByRole('heading', { name: 'Beta', exact: true })).toBeVisible();
    await expect(button(mobile, 'Create release')).toHaveCount(0);
  });
  await run('react-logout', async () => {
    await button(mobile, 'Sign out · qa').click();
    await expect(button(mobile, 'Sign in')).toBeVisible();
    assert.deepEqual(issues, []);
  });
  console.log(JSON.stringify({ checks }));
} catch (error) {
  console.log(
    JSON.stringify({
      stage,
      code: error.code ?? error.name,
      completed: checks,
      line: Number(error.stack?.match(/exercise[.]mjs:(\d+)/)?.[1] ?? 0),
      frames: [...String(error.stack).matchAll(/exercise[.]mjs:(\d+)/g)].map((m) => Number(m[1])),
    }),
  );
  process.exitCode = 1;
} finally {
  await browser?.close();
  await service?.close();
  await owner.end();
}
