import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Pool } from 'pg';

export function derive(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(
      password,
      salt,
      64,
      { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 },
      (error, key) => (error ? reject(error) : resolve(key)),
    ),
  );
}
const token = () => randomBytes(32).toString('hex');
const digest = (value: string) => createHash('sha256').update(value).digest();
export type Member = { id: number; login: string; csrfToken: string };
export class Throttled extends Error {}
export function sessions(db: Pool) {
  let running = 0;
  const attempts = new Map<string, number[]>();
  function admit(login: string) {
    const now = Date.now();
    for (const [key, times] of attempts)
      if ((times.at(-1) ?? 0) <= now - 60000) attempts.delete(key);
    const recent = (key: string) => (attempts.get(key) ?? []).filter((t) => t > now - 60000);
    const total = recent('all'),
      personal = recent('user:' + login);
    if (running >= 2 || total.length >= 40 || personal.length >= 8) throw new Throttled();
    attempts.set('all', [...total, now]);
    attempts.set('user:' + login, [...personal, now]);
  }
  return {
    async login(login: string, password: string, previous: string) {
      admit(login);
      running++;
      try {
        const result = await db.query<{ id: number; salt: Buffer; verifier: Buffer }>(
          'SELECT u.id,c.salt,c.verifier FROM users u JOIN board_credentials c ON c.user_id=u.id WHERE u.login=$1',
          [login],
        );
        const entry = result.rows[0];
        const derived = await derive(password, entry?.salt ?? randomBytes(16));
        if (!timingSafeEqual(derived, entry?.verifier ?? Buffer.alloc(64)) || !entry) return null;
        const sid = token(),
          csrfToken = token();
        const saved = await db.query(
          `WITH retired AS (
      DELETE FROM board_sessions WHERE digest=$1 OR last_seen<=now()-interval '15 minutes' OR created_at<=now()-interval '8 hours'
    ) INSERT INTO board_sessions(digest,user_id,csrf)
    SELECT $2,user_id,$4 FROM board_credentials WHERE user_id=$3 AND verifier=$5`,
          [digest(previous), digest(sid), entry.id, csrfToken, entry.verifier],
        );
        return saved.rowCount === 1 ? { sid, profile: { id: entry.id, login, csrfToken } } : null;
      } finally {
        running--;
      }
    },
    async current(sid: string) {
      if (!sid) return null;
      const result = await db.query<Member>(
        `UPDATE board_sessions s SET last_seen=clock_timestamp()
      FROM users u WHERE s.user_id=u.id AND s.digest=$1 AND s.last_seen>now()-interval '15 minutes'
      AND s.created_at>now()-interval '8 hours' RETURNING u.id,u.login,s.csrf AS "csrfToken"`,
        [digest(sid)],
      );
      return result.rows[0] ?? null;
    },
    async logout(sid: string) {
      await db.query('DELETE FROM board_sessions WHERE digest=$1', [digest(sid)]);
    },
  };
}
