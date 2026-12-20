import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';
import { inspectDirectory } from '../../apps/backend/scripts/migrate.mjs';

const dir = join(import.meta.dirname, '../../apps/backend/migrations');
const files = (await readdir(dir)).sort();

test('migration runner accepts the ordered C2 catalog', async () => {
  await inspectDirectory(dir);
  assert.deepEqual(files.slice(0, 2), ['1797760000000-projects.js', '1797760001000-evidence.js']);
});

for (const file of files) {
  const migration = await import(join(dir, file));
  for (const direction of ['up', 'down']) {
    test(file + ' emits schema-scoped ' + direction + ' SQL', async () => {
      const statements = [];
      await migration[direction]({ sql: (sql) => statements.push(sql) });
      assert.ok(statements.length);
      const sql = statements.join('\n');
      assert.doesNotMatch(sql, /\b(?:CASCADE|TRUNCATE TABLE|DROP DATABASE|DROP SCHEMA)\b/i);
      if (direction === 'up') {
        assert.match(sql, /CREATE TABLE public\./);
        assert.doesNotMatch(sql, /DROP TABLE/i);
      } else {
        assert.match(sql, /LOCK TABLE[\s\S]+RAISE EXCEPTION[\s\S]+DROP TABLE public\./);
      }
    });
  }
}
