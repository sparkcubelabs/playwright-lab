import express, { type Request, type Response, type NextFunction } from 'express';
import { Pool } from 'pg';
import { STATUS_CODES } from 'node:http';
import { once } from 'node:events';
import { openBoard, BoardError } from '../storage/board.js';
import { sessions, Throttled } from './auth.js';
import * as schema from './validation.js';
import { ZodError } from 'zod';

type Board = ReturnType<typeof openBoard>;
type View = Awaited<ReturnType<Board['read']>>;
const decision = ({ status, revision, version, empty, blockers, outstanding }: View) => ({
  status,
  revision,
  version,
  empty,
  blockers,
  outstanding,
});
const summary = (view: View) => ({
  id: view.id,
  build: view.build,
  title: view.title,
  checks: view.checks,
  decision: decision(view),
});
function defect({ id, title, severity, blocking, state, claimant, fix }: View['defects'][number]) {
  return {
    id,
    title,
    severity,
    blocking,
    state,
    claimant: claimant === null ? null : Number(claimant),
    fix,
  };
}
class Problem extends Error {
  readonly status: number;
  constructor(status: number) {
    super();
    this.status = status;
  }
}
const fail = (res: Response, status: number) =>
  res
    .status(status)
    .type('application/problem+json')
    .json({ type: 'about:blank', status, title: STATUS_CODES[status] });
const errors = new Map(
  Object.entries({
    forbidden: 403,
    hidden: 404,
    duplicate: 409,
    conflict: 409,
    invalidReference: 400,
    invalidReason: 400,
    stale: 412,
    required: 428,
  }),
);
function id(value: unknown) {
  if (typeof value !== 'string' || !/^[1-9]\d{0,9}$/.test(value) || Number(value) > 2147483647)
    throw new Problem(400);
  return Number(value);
}
async function body(req: Request, res: Response): Promise<unknown> {
  if (!req.is('application/json')) throw new Problem(415);
  await new Promise<void>((resolve, reject) =>
    express.json({ limit: 16384, inflate: false })(req, res, (error?: { status?: number }) => {
      if (!error) resolve();
      else reject(new Problem(error.status === 413 || error.status === 415 ? error.status : 400));
    }),
  );
  return req.body;
}
export async function launch(
  socket: string,
  database: string,
  web: string,
  port: number,
  publicOrigin?: string,
) {
  const secure = publicOrigin !== undefined;
  if (
    publicOrigin !== undefined &&
    (!publicOrigin.startsWith('https://') || new URL(publicOrigin).origin !== publicOrigin)
  )
    throw Error('Invalid public origin');
  const idle = () => console.error('Database pool connection lost');
  const board = openBoard(socket, database, idle);
  const db = new Pool({
    host: socket,
    database,
    user: 'lab_app',
    port: 5432,
    ssl: false,
    max: 4,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
  });
  db.on('error', idle);
  try {
    const result = await db.query(`SELECT current_user AS account,current_database() AS database,
   inet_server_addr() IS NULL AS local,rolsuper OR rolcreatedb OR rolcreaterole AS elevated,
   to_regclass('public.board_sessions') IS NOT NULL AS ready
   FROM pg_roles WHERE rolname=current_user`);
    const r = result.rows[0];
    if (
      !r ||
      r.account !== 'lab_app' ||
      r.database !== database ||
      !r.local ||
      r.elevated ||
      !r.ready
    )
      throw Error('Unexpected database');
  } catch (error) {
    await Promise.all([db.end(), board.close()]);
    throw error;
  }
  const auth = sessions(db);
  const app = express();
  app.disable('etag');
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    const origin = publicOrigin ?? 'http://127.0.0.1:' + req.socket.localPort;
    if (
      req.headers.host !== new URL(origin).host ||
      (req.headers.origin && req.headers.origin !== origin)
    )
      return fail(res, 403);
    res.set({
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy':
        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; img-src 'self' data:; style-src 'self' 'unsafe-inline'",
    });
    next();
  });
  const scope = '/api/v2/projects/:projectId/releases',
    release = scope + '/:releaseId';
  const paths = [
    ['login', 'POST', '/api/v2/auth/login'],
    ['me', 'GET', '/api/v2/auth/me'],
    ['logout', 'POST', '/api/v2/auth/logout'],
    ['projects', 'GET', '/api/v2/projects'],
    ['list', 'GET', scope],
    ['create', 'POST', scope],
    ['read', 'GET', release],
    ['defects', 'GET', release + '/defects'],
    ['report', 'POST', release + '/defects'],
    ['change', 'PATCH', release + '/defects/:defectId'],
    ['record', 'PUT', release + '/checks/:checkId'],
    ['getDecision', 'GET', release + '/decision'],
    ['decide', 'PUT', release + '/decision'],
    ['history', 'GET', release + '/audit'],
  ] as const;
  const cookie = secure ? '__Host-lab_session' : 'lab_session';
  const cookieOptions = { httpOnly: true, sameSite: 'strict', secure, path: '/' } as const;
  for (const [op, method, path] of paths) {
    app.all(path, async (req: Request, res: Response, next: NextFunction) => {
      if (req.method !== method) return next();
      const sid =
        req.headers.cookie
          ?.split(';')
          .map((v) => v.trim())
          .find((v) => v.startsWith(cookie + '='))
          ?.slice(cookie.length + 1) ?? '';
      if (op === 'login') {
        const data = schema.login.parse(await body(req, res));
        const result = await auth.login(data.login, data.password, sid);
        if (!result) return fail(res, 401);
        return res.cookie(cookie, result.sid, cookieOptions).json(result.profile);
      }
      const user = await auth.current(sid);
      if (!user) return fail(res, 401);
      if (method !== 'GET' && req.get('X-CSRF-Token') !== user.csrfToken) return fail(res, 403);
      if (op === 'me') return res.json(user);
      if (op === 'logout') {
        await auth.logout(sid);
        return res.clearCookie(cookie, cookieOptions).status(204).end();
      }
      if (op === 'projects')
        return res.json(
          (
            await db.query(
              'SELECT p.id,p.name,m.role FROM projects p JOIN memberships m ON m.project_id=p.id WHERE m.user_id=$1 ORDER BY p.id',
              [user.id],
            )
          ).rows,
        );
      const project = id(req.params.projectId),
        actor = user.id;
      const membership = (
        await db.query<{ role: string }>(
          'SELECT role FROM memberships WHERE project_id=$1 AND user_id=$2',
          [project, actor],
        )
      ).rows[0];
      if (!membership) return fail(res, 404);
      const role = membership.role;
      if (op === 'list') {
        const filter = schema.filters.parse(req.query);
        const rows = await db.query<{ id: number }>(
          'SELECT id FROM candidates WHERE project_id=$1 AND strpos(lower(title),lower($2::text))>0 ORDER BY id DESC',
          [project, filter.q ?? ''],
        );
        const items = [];
        for (const row of rows.rows) {
          const current = await board.read({ project, actor, candidate: row.id });
          if (!filter.status || current.status === filter.status) items.push(summary(current));
        }
        return res.json(items);
      }
      if (op === 'create') {
        if (role !== 'qa') return fail(res, 403);
        const data = schema.create.parse(await body(req, res));
        const candidate = await board.create({ project, actor }, data.build, data.title);
        return res
          .location(req.path + '/' + candidate)
          .status(201)
          .json(summary(await board.read({ project, actor, candidate })));
      }
      const ref = { project, actor, candidate: id(req.params.releaseId) };
      const view = await board.read(ref);
      if (op === 'read') return res.json(summary(view));
      if (op === 'history')
        return res.json(
          (await board.history(ref)).map((e) => ({
            id: String(e.id),
            actor: e.actor_id,
            projectId: project,
            releaseId: ref.candidate,
            revision: e.revision,
            version: e.decision_version,
            action: e.action,
            at: e.occurred_at.toISOString(),
          })),
        );
      if (op === 'defects') return res.json(view.defects.map(defect));
      if (op === 'report' || op === 'change') {
        const key = op === 'change' ? id(req.params.defectId) : null;
        if (key !== null && !view.defects.some((d) => d.id === key)) return fail(res, 404);
        if (role !== 'qa' && (op === 'report' || role !== 'developer')) return fail(res, 403);
        const input = await body(req, res);
        const target = key ?? (await board.report(ref, schema.report.parse(input)));
        if (key === null) res.location(req.path + '/' + target).status(201);
        else await board.change(ref, key, schema.change.parse(input));
        const found = (await board.read(ref)).defects.find((d) => d.id === target);
        if (!found) throw new Problem(500);
        return res.json(defect(found));
      }
      if (op === 'record') {
        const item = view.checks.find((c) => c.key === req.params.checkId);
        if (!item) return fail(res, 404);
        if (role !== 'qa') return fail(res, 403);
        const { result } = schema.check.parse(await body(req, res));
        await board.record(ref, item.key, result);
        return res.json({ ...item, result });
      }
      const tag = (v: View) =>
        '"p' + project + '-r' + ref.candidate + '-e' + v.revision + '-v' + v.version + '"';
      let current = view;
      if (op === 'decide') {
        if (role !== 'reviewer') return fail(res, 403);
        const action = schema.decide.parse(await body(req, res));
        const expected = req.get('If-Match');
        if (expected === undefined) return fail(res, 428);
        if (!/^"p\d+-r\d+-e\d+-v\d+"$/.test(expected)) return fail(res, 400);
        if (expected !== tag(view)) return fail(res, 412);
        await board.decide(ref, action, { revision: view.revision, version: view.version });
        current = await board.read(ref);
      }
      return res.set('ETag', tag(current)).json(decision(current));
    });
  }
  app.use('/api', (_, res) => fail(res, 404));
  app.use(express.static(web, { etag: false, cacheControl: false }));
  app.use((e: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(e);
    return fail(
      res,
      e instanceof Problem
        ? e.status
        : e instanceof Throttled
          ? 429
          : e instanceof ZodError
            ? 400
            : e instanceof BoardError
              ? (errors.get(e.message) ?? 500)
              : 500,
    );
  });
  const server = app.listen(port, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Missing listener');
  return {
    base: 'http://127.0.0.1:' + address.port,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await Promise.all([db.end(), board.close()]);
    },
  };
}
