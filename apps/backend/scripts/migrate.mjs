import { readdir, lstat } from 'node:fs/promises';
import { isAbsolute, join, normalize } from 'node:path';

export function connection(socket, database) {
  if (
    typeof socket !== 'string' ||
    !isAbsolute(socket) ||
    normalize(socket) !== socket ||
    socket.endsWith('/') ||
    socket.includes('\0')
  ) {
    throw new Error('Expected a dedicated absolute socket directory');
  }
  if (typeof database !== 'string' || !/^lab_[a-z][a-z0-9_]{0,58}$/.test(database)) {
    throw new Error('Expected a lab database name');
  }
  return {
    host: socket,
    database,
    user: 'lab_owner',
    port: 5432,
    ssl: false,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
    lock_timeout: 5000,
  };
}

export async function inspectDirectory(dir) {
  if (!isAbsolute(dir) || !(await lstat(dir)).isDirectory()) {
    throw new Error('Expected an absolute migration directory');
  }
  const stamps = new Set();
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const match = /^(\d{13})-[a-z][a-z0-9-]*\.js$/.exec(entry.name);
    if (!entry.isFile() || !match || stamps.has(match[1])) {
      throw new Error('Invalid migration file or duplicate timestamp');
    }
    stamps.add(match[1]);
  }
  if (stamps.size === 0) throw new Error('No migrations found');
}

async function dependencies(socket) {
  if (!(await lstat(join(socket, '.s.PGSQL.5432'))).isSocket()) {
    throw new Error('Expected a PostgreSQL Unix socket');
  }
  const { Client } = await import('pg');
  const { runner } = await import('node-pg-migrate');
  return { Client, runner };
}

export async function migrate(options, load = dependencies) {
  const { socket, database, dir, direction, count } = options;
  const config = connection(socket, database);
  if (!['up', 'down'].includes(direction) || (count !== undefined && count !== 1)) {
    throw new Error('Expected up or down with an optional single step');
  }
  if (direction === 'down' && count !== 1) throw new Error('Rollback requires one explicit step');
  await inspectDirectory(dir);
  const { Client, runner } = await load(socket);
  const client = new Client(config);
  try {
    await client.connect();
    const { rows } = await client.query(
      `SELECT current_database() AS db, current_user AS role,
              inet_server_addr() IS NULL AS local,
              rolsuper OR rolcreatedb OR rolcreaterole AS elevated
         FROM pg_roles WHERE rolname = current_user`,
    );
    const [session] = rows;
    if (
      rows.length !== 1 ||
      session.db !== database ||
      session.role !== config.user ||
      session.local !== true ||
      session.elevated !== false
    ) {
      throw new Error('Unexpected migration session');
    }
    return await runner({
      dbClient: client,
      direction,
      dir,
      migrationsTable: 'lab_history',
      schema: 'public',
      checkOrder: true,
      singleTransaction: true,
      verbose: false,
      ...(count === undefined ? {} : { count }),
      log: () => {},
    });
  } finally {
    await client.end();
  }
}
