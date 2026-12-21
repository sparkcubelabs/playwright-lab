import { defectStateLabel } from './defect-state.js';
import { boardQuery, readFilters } from './filters.js';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ThemePicker } from '../ThemePicker.js';
import {
  decisionClient,
  type View,
  type Snapshot,
  type DecisionAction,
} from './decision-client.js';
import './board.css';

type User = { id: number; login: string; csrfToken: string };
type Project = { id: number; name: string; role: 'viewer' | 'qa' | 'developer' | 'reviewer' };
type Release = {
  id: number;
  title: string;
  build: string;
  decision: Snapshot;
  checks: { key: string; result: string; mandatory: boolean }[];
};
type Bug = {
  id: number;
  title: string;
  severity: string;
  blocking: boolean;
  state: string;
  claimant: number | null;
  fix: string | null;
};
type EventRow = {
  id: string;
  action: string;
  at: string;
  actor: number;
  revision: number;
  version: number;
};
const label = { readyForReview: 'Ready for review', blocked: 'Blocked', approved: 'Approved' };
const roles = { qa: 'QA', developer: 'Developer', reviewer: 'Reviewer', viewer: 'Viewer' };
const api = '/api/v2';
class Failure extends Error {
  code: number;
  constructor(code: number) {
    super(
      (
        {
          400: 'Check the entered values.',
          401: 'Sign in again.',
          403: 'Permission denied.',
          404: 'Record unavailable.',
          409: 'This action conflicts with the latest release.',
          429: 'Too many sign-in attempts. Try again later.',
        } as Record<number, string>
      )[code] ?? 'Service unavailable.',
    );
    this.code = code;
  }
}
async function request<T>(path: string, method = 'GET', user?: User, input?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  if (user) headers['X-CSRF-Token'] = user.csrfToken;
  const options: RequestInit = {
    method,
    headers,
    cache: 'no-store',
    redirect: 'error',
    credentials: 'same-origin',
  };
  if (input !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(input);
  }
  const result = await fetch(api + path, options);
  if (!result.ok) throw new Failure(result.status);
  if (result.status === 204) throw new Failure(500);
  return result.json();
}
function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return new FormData(e.currentTarget);
}
function errorMessage(e: unknown) {
  return e instanceof Failure ? e.message : 'Connection interrupted. Refresh to retry.';
}
export function Board() {
  const [user, setUser] = useState<User | null>(),
    [notice, say] = useState(''),
    [busy, wait] = useState(false);
  useEffect(() => {
    let active = true;
    request<User>('/auth/me')
      .then((u) => {
        if (active) setUser(u);
      })
      .catch((e) => {
        if (active) {
          setUser(null);
          if (!(e instanceof Failure && e.code === 401)) say(errorMessage(e));
        }
      });
    return () => {
      active = false;
    };
  }, []);
  async function authenticate(e?: FormEvent<HTMLFormElement>) {
    const form = e ? values(e) : null;
    if (busy) return;
    wait(true);
    say('');
    try {
      if (form)
        setUser(
          await request<User>('/auth/login', 'POST', undefined, {
            login: form.get('login'),
            password: form.get('password'),
          }),
        );
      else if (user) {
        const loggedOut = await fetch(api + '/auth/logout', {
          method: 'POST',
          credentials: 'same-origin',
          redirect: 'error',
          headers: { 'X-CSRF-Token': user.csrfToken },
        });
        if (loggedOut.status !== 204) throw new Failure(loggedOut.status);
        setUser(null);
      }
    } catch (e) {
      if (e instanceof Failure && e.code === 401) {
        setUser(null);
        say(form ? 'Invalid login or password.' : 'Session ended.');
      } else say(errorMessage(e));
    } finally {
      wait(false);
    }
  }
  return (
    <div className="app-shell rb">
      <header className="masthead">
        <strong className="eyebrow">◈ SPARKCUBE LABS</strong>
        <ThemePicker />
        {user && (
          <button disabled={busy} data-variant="secondary" onClick={() => void authenticate()}>
            Sign out · {user.login}
          </button>
        )}
      </header>
      <main>
        <h1>Release readiness</h1>
        {notice && <p role="alert">{notice}</p>}
        {user === undefined ? (
          <p role="status">Checking session…</p>
        ) : user ? (
          <Workspace
            user={user}
            expire={() => {
              say('Session expired. Sign in again.');
              setUser(null);
            }}
          />
        ) : (
          <form className="card signin" onSubmit={authenticate}>
            <h2>Sign in</h2>
            <label>
              Login
              <input autoComplete="username" name="login" required />
            </label>
            <label>
              Password
              <input name="password" type="password" autoComplete="current-password" required />
            </label>
            <button disabled={busy}>Sign in</button>
          </form>
        )}
      </main>
    </div>
  );
}
type Props = { user: User; expire: () => void };
function Workspace(props: Props) {
  const [projects, set] = useState<Project[]>(),
    [message, say] = useState(''),
    [chosen, choose] = useState(Number(new URLSearchParams(location.search).get('project')));
  useEffect(() => {
    let active = true;
    request<Project[]>('/projects')
      .then((rows) => {
        if (active) set(rows);
      })
      .catch((e) => {
        if (!active) return;
        if (e instanceof Failure && e.code === 401) props.expire();
        else say(errorMessage(e));
      });
    return () => {
      active = false;
    };
  }, []);
  const project = projects?.find((p) => p.id === chosen) ?? projects?.[0];
  if (!project)
    return (
      <p role="status">{message || (projects ? 'No projects assigned.' : 'Loading projects…')}</p>
    );
  return (
    <>
      <div className="scope">
        <label htmlFor="board-project">Project</label>
        <select
          id="board-project"
          value={project.id}
          onChange={(e) => {
            history.replaceState(null, '', boardQuery(Number(e.target.value)));
            choose(Number(e.target.value));
          }}
        >
          {projects?.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} · {roles[p.role]}
            </option>
          ))}
        </select>
      </div>
      <ProjectBoard key={project.id} {...props} project={project} />
    </>
  );
}
function ProjectBoard({ project, user, expire }: Props & { project: Project }) {
  const initial = readFilters(location.search, project.id);
  const [search, find] = useState(initial.search),
    [filter, select] = useState(initial.status);
  const [items, setItems] = useState<Release[]>([]),
    [chosen, choose] = useState<number>();
  const [info, setInfo] = useState<{
    row: Release;
    bugs: Bug[];
    events: EventRow[];
    view: View;
    client: ReturnType<typeof decisionClient>;
  }>();
  const [notice, say] = useState(''),
    [running, wait] = useState(false),
    [loading, load] = useState(true),
    [tick, refresh] = useState(0);
  const [problem, setProblem] = useState('');
  const current = useRef(0),
    writing = useRef(false);
  const path = '/projects/' + project.id + '/releases';
  const qa = project.role === 'qa';
  useEffect(() => {
    history.replaceState(null, '', boardQuery(project.id, search, filter));
  }, [project.id, filter, search]);
  useEffect(() => {
    const id = ++current.current;
    load(true);
    setProblem('');
    async function sync() {
      const list = await request<Release[]>(path);
      if (current.current !== id) return;
      setItems(list);
      const item = list.find((row) => row.id === chosen) ?? list[0];
      if (!item) {
        setInfo(undefined);
        return;
      }
      const client = decisionClient(project.id, item.id);
      const url = path + '/' + item.id;
      const view = await client.read();
      const [row, bugs, events] = await Promise.all([
        request<Release>(url),
        request<Bug[]>(url + '/defects'),
        request<EventRow[]>(url + '/audit'),
      ]);
      const after = await request<Release>(url);
      if (current.current !== id) return;
      if (
        [after.decision, row.decision].some(
          (d) => d.revision !== view.snapshot.revision || d.version !== view.snapshot.version,
        )
      )
        throw Error('Evidence changed');
      setInfo({ row, view, bugs, events, client });
    }
    sync()
      .catch((e) => {
        if (id !== current.current) return;
        if (e instanceof Failure && e.code === 401) expire();
        else setProblem(errorMessage(e));
      })
      .finally(() => {
        if (id === current.current) load(false);
      });
    return () => {
      current.current++;
    };
  }, [chosen, tick, path, project.id]);
  async function mutate(fn: () => Promise<string>, form?: HTMLFormElement) {
    if (writing.current || loading || problem) return;
    writing.current = true;
    wait(true);
    say('');
    try {
      const msg = await fn();
      say(msg);
      if (msg === 'Saved.') form?.reset();
    } catch (e) {
      if (e instanceof Failure && e.code === 401) {
        expire();
        return;
      }
      say(
        e instanceof Failure && e.code < 500
          ? e.message
          : 'Write outcome unknown. Check the refreshed history before retrying.',
      );
    } finally {
      refresh((t) => t + 1);
      writing.current = false;
      wait(false);
    }
  }
  const checks = items.flatMap((r) => r.checks.filter((c) => c.mandatory));
  const passed = checks.filter((c) => c.result === 'passed').length;
  const blockers = items.reduce((sum, row) => sum + row.decision.blockers, 0);
  const visible = items.filter(
    (row) =>
      (!filter || row.decision.status === filter) &&
      row.title.toLowerCase().includes(search.toLowerCase()),
  );
  const disabled = running || loading || !!problem;
  const url = path + '/' + info?.row.id;
  function submit(action: DecisionAction, form?: HTMLFormElement) {
    if (!info) return;
    void mutate(async () => {
      const result = await info.client.write(info.view, action, user.csrfToken);
      if (result.state === 'rejected') throw new Failure(result.status);
      return {
        saved: 'Saved.',
        stale: 'Evidence changed. Review the refreshed reasons before deciding again.',
        conflict: 'Release is no longer eligible.',
        uncertain: 'Decision outcome unknown. Review history.',
        reloadRequired: 'Reload required before deciding again.',
      }[result.state];
    }, form);
  }
  function change(bug: Bug, kind: string, reference?: string) {
    void mutate(async () => {
      await request(url + '/defects/' + bug.id, 'PATCH', user, { kind, reference });
      return 'Saved.';
    });
  }
  return (
    <>
      <div className="stats card">
        <div>
          <small>Releases</small>
          <strong>{items.length}</strong>
        </div>
        <div>
          <small>Mandatory checks passed</small>
          <strong>
            {passed} of {checks.length}
          </strong>
          <progress aria-label="Mandatory checks passed" max={checks.length || 1} value={passed} />
        </div>
        <div>
          <small>Blocking defects</small>
          <strong>{blockers}</strong>
        </div>
      </div>
      <div className="line">
        <p role="status">{loading ? 'Loading releases…' : running ? 'Saving…' : notice}</p>
        <button disabled={running || loading} onClick={() => refresh((t) => t + 1)}>
          Refresh
        </button>
      </div>
      {problem && <p role="alert">{problem}</p>}
      <div className="columns">
        <aside className="card">
          <h2>Releases</h2>
          <label>
            Search titles
            <input type="search" value={search} onChange={(e) => find(e.target.value)} />
          </label>
          <label htmlFor="board-status">Status</label>
          <select id="board-status" value={filter} onChange={(e) => select(e.target.value)}>
            <option value="">All statuses</option>
            {Object.entries(label).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
          {visible.map((r) => (
            <button
              className="release"
              key={r.id}
              disabled={disabled}
              aria-pressed={r.id === info?.row.id}
              onClick={() => {
                choose(r.id);
                say('');
              }}
            >
              {r.title}
              <span>
                {r.build} · {label[r.decision.status]}
              </span>
            </button>
          ))}
          {!visible.length && !loading && <p>No matching releases.</p>}
          {qa && (
            <form
              onSubmit={(e) => {
                const f = values(e);
                void mutate(async () => {
                  const row = await request<Release>(path, 'POST', user, {
                    title: f.get('title'),
                    build: f.get('build'),
                  });
                  choose(row.id);
                  find('');
                  select('');
                  return 'Saved.';
                }, e.currentTarget);
              }}
            >
              <h3>New release</h3>
              <label>
                Title
                <input name="title" required />
              </label>
              <label>
                Build
                <input name="build" required />
              </label>
              <button disabled={disabled}>Create release</button>
            </form>
          )}
        </aside>
        {info && (
          <div className="detail" key={info.row.id}>
            <section className="card">
              <p className="eyebrow">
                {info.row.build} · Revision {info.view.snapshot.revision}
              </p>
              <h2>{info.row.title}</h2>
              <h3>{label[info.view.snapshot.status]}</h3>
              {info.view.snapshot.empty && <p>No mandatory checks configured.</p>}
              <p>
                {info.view.snapshot.blockers} blocking{' '}
                {info.view.snapshot.blockers === 1 ? 'defect' : 'defects'}
              </p>
              {info.row.checks.map((c) => (
                <div className="line" key={c.key}>
                  <span>
                    {c.key} · {c.mandatory ? 'Required' : 'Optional'}
                  </span>
                  {qa ? (
                    <select
                      aria-label={'Result for ' + c.key}
                      value={c.result}
                      disabled={disabled}
                      onChange={(e) => {
                        const result = e.target.value;
                        void mutate(async () => {
                          await request(url + '/checks/' + encodeURIComponent(c.key), 'PUT', user, {
                            result,
                          });
                          return 'Saved.';
                        });
                      }}
                    >
                      <option value="pending">Pending</option>
                      <option value="passed">Passed</option>
                      <option value="failed">Failed</option>
                    </select>
                  ) : (
                    <strong>{c.result}</strong>
                  )}
                </div>
              ))}
              {project.role === 'reviewer' &&
                (info.view.snapshot.status === 'approved' ? (
                  <form
                    onSubmit={(e) => {
                      const f = values(e);
                      submit({ kind: 'revoke', reason: String(f.get('reason')) }, e.currentTarget);
                    }}
                  >
                    <label>
                      Reason for revocation
                      <input name="reason" required />
                    </label>
                    <button disabled={disabled}>Revoke approval</button>
                  </form>
                ) : (
                  <button
                    disabled={disabled || info.view.snapshot.status !== 'readyForReview'}
                    onClick={() => submit({ kind: 'approve' })}
                  >
                    Approve release
                  </button>
                ))}
            </section>
            <section className="card">
              <h2>Defects</h2>
              {!info.bugs.length && <p>No defects reported.</p>}
              {info.bugs.map((b) => (
                <article key={b.id}>
                  <h3>{b.title}</h3>
                  <p>
                    {b.severity} · {b.blocking ? 'Blocking' : 'Non-blocking'} ·{' '}
                    {defectStateLabel(b.state)}
                  </p>
                  {b.fix && <p>Fix reference · {b.fix}</p>}
                  {project.role === 'developer' && b.state === 'open' && (
                    <button disabled={disabled} onClick={() => change(b, 'claim')}>
                      Claim defect
                    </button>
                  )}
                  {project.role === 'developer' &&
                    b.state === 'inProgress' &&
                    b.claimant === user.id && (
                      <form
                        onSubmit={(e) => {
                          const f = values(e);
                          change(b, 'submit', String(f.get('reference')));
                        }}
                      >
                        <label>
                          Fix reference
                          <input name="reference" required />
                        </label>
                        <button disabled={disabled}>Submit fix</button>
                      </form>
                    )}
                  {qa && b.state === 'readyForQa' && (
                    <div className="line">
                      <button disabled={disabled} onClick={() => change(b, 'verify')}>
                        Verify fix
                      </button>
                      <button disabled={disabled} onClick={() => change(b, 'reject')}>
                        Reject fix
                      </button>
                    </div>
                  )}
                  {qa && b.state === 'verified' && (
                    <button disabled={disabled} onClick={() => change(b, 'reopen')}>
                      Reopen defect
                    </button>
                  )}
                </article>
              ))}
              {qa && (
                <form
                  onSubmit={(e) => {
                    const f = values(e);
                    void mutate(async () => {
                      await request(url + '/defects', 'POST', user, {
                        title: f.get('title'),
                        severity: f.get('severity'),
                        blocking: f.has('blocking'),
                      });
                      return 'Saved.';
                    }, e.currentTarget);
                  }}
                >
                  <label>
                    Defect title
                    <input name="title" required />
                  </label>
                  <label>
                    Severity
                    <select name="severity">
                      <option>Low</option>
                      <option>Medium</option>
                      <option>High</option>
                    </select>
                  </label>
                  <label>
                    <input type="checkbox" name="blocking" /> Blocks approval
                  </label>
                  <button disabled={disabled}>Report defect</button>
                </form>
              )}
            </section>
            <section className="card">
              <h2>History</h2>
              <ol>
                {info.events.map((ev) => (
                  <li key={ev.id}>
                    {ev.action} · User {ev.actor} · Revision {ev.revision} ·{' '}
                    <time dateTime={ev.at}>{new Date(ev.at).toLocaleString()}</time>
                  </li>
                ))}
              </ol>
            </section>
          </div>
        )}
      </div>
    </>
  );
}
