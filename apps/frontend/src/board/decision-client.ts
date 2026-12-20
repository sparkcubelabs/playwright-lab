export type DecisionAction = { kind: 'approve' } | { kind: 'revoke'; reason: string };
export type Snapshot = {
  status: 'blocked' | 'readyForReview' | 'approved';
  revision: number;
  version: number;
  blockers: number;
  empty: boolean;
  outstanding: { key: string; result: 'pending' | 'failed' }[];
};
export type View = { snapshot: Snapshot; etag: string };
type Outcome =
  | { state: 'saved' | 'stale' | 'conflict' | 'uncertain'; view: View }
  | { state: 'reloadRequired' }
  | { state: 'rejected'; status: number };

function natural(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function snapshot(input: unknown): input is Snapshot {
  if (!input || typeof input !== 'object') return false;
  const record: Record<string, unknown> = Object.fromEntries(Object.entries(input));
  if (
    !natural(record.revision) ||
    !natural(record.version) ||
    !natural(record.blockers) ||
    typeof record.empty !== 'boolean' ||
    !Array.isArray(record.outstanding)
  )
    return false;
  if (
    !record.outstanding.every(
      (item: unknown) =>
        item !== null &&
        typeof item === 'object' &&
        'key' in item &&
        typeof item.key === 'string' &&
        item.key.length > 0 &&
        'result' in item &&
        (item.result === 'pending' || item.result === 'failed'),
    )
  )
    return false;
  const blocked = record.empty || record.blockers > 0 || record.outstanding.length > 0;
  return blocked
    ? record.status === 'blocked'
    : record.status === 'approved' || record.status === 'readyForReview';
}

export function decisionClient(project: number, release: number, send: typeof fetch = fetch) {
  if (
    !natural(project) ||
    !natural(release) ||
    project === 0 ||
    release === 0 ||
    project > 2147483647 ||
    release > 2147483647
  )
    throw new RangeError('Invalid release scope');
  const url = '/api/v2/projects/' + project + '/releases/' + release + '/decision';
  const tag = (v: Snapshot) =>
    '"p' + project + '-r' + release + '-e' + v.revision + '-v' + v.version + '"';
  let busy = false;
  let last: View | undefined;
  let generation = 0;
  async function decode(response: Response): Promise<View> {
    if (response.status !== 200) throw Error('Decision unavailable');
    const data: unknown = await response.json();
    const etag = response.headers.get('etag');
    if (!snapshot(data) || etag !== tag(data)) throw Error('Invalid decision response');
    return { snapshot: data, etag };
  }
  async function refresh() {
    const id = ++generation;
    last = undefined;
    const view = await decode(
      await send(url, {
        method: 'GET',
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'error',
      }),
    );
    if (generation !== id) throw Error('Obsolete request');
    last = view;
    return view;
  }
  return {
    async read() {
      if (busy) throw Error('Write in progress');
      return refresh();
    },
    async write(view: View, action: DecisionAction, csrf: string): Promise<Outcome> {
      if (busy || !last || last !== view || view.etag !== tag(view.snapshot))
        throw Error('Refresh before writing');
      if (!csrf.trim()) throw Error('Missing CSRF token');
      if (action.kind === 'revoke' && (!action.reason.trim() || [...action.reason].length > 500))
        throw Error('Invalid revocation reason');
      busy = true;
      last = undefined;
      let state: 'stale' | 'conflict' | 'uncertain' = 'uncertain';
      try {
        try {
          const response = await send(url, {
            method: 'PUT',
            credentials: 'same-origin',
            redirect: 'error',
            headers: {
              'Content-Type': 'application/json',
              'If-Match': view.etag,
              'X-CSRF-Token': csrf,
            },
            body: JSON.stringify(action),
          });
          if (response.status === 200) {
            const updated = await decode(response);
            last = updated;
            return { state: 'saved', view: updated };
          }
          if (response.status === 412) state = 'stale';
          else if (response.status === 409) state = 'conflict';
          else if ([400, 401, 403, 404, 413, 415, 428].includes(response.status))
            return { state: 'rejected', status: response.status };
        } catch {
          // A lost response can follow a committed write. Only a GET is safe here.
          state = 'uncertain';
        }
        try {
          return { state, view: await refresh() };
        } catch {
          return { state: 'reloadRequired' };
        }
      } finally {
        busy = false;
      }
    },
  };
}
