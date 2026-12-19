import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

const createServer = vi.hoisted(() => vi.fn());
vi.mock('node:http', async (importOriginal) => ({
  ...(await importOriginal<typeof import('node:http')>()),
  createServer,
}));

const initialExitCode = process.exitCode;
const server = Object.assign(new EventEmitter(), { listen: vi.fn() });

beforeEach(() => {
  vi.resetModules();
  createServer.mockReset().mockReturnValue(server);
  server.listen.mockReset();
  vi.spyOn(console, 'log').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  server.removeAllListeners();
  process.exitCode = initialExitCode;
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it.each([
  { source: 'default', port: undefined, expected: 43101 },
  { source: 'lower boundary', port: '1', expected: 1 },
  { source: 'upper boundary', port: '65535', expected: 65535 },
])('binds only on loopback using the $source port', async ({ port, expected }) => {
  vi.stubEnv('PORT', port);
  server.listen.mockImplementationOnce((_port: number, _host: string, ready: () => void) =>
    ready(),
  );
  await import('../../apps/backend/src/index.js');
  expect(createServer).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
  expect(server.listen).toHaveBeenCalledExactlyOnceWith(
    expected,
    '127.0.0.1',
    expect.any(Function),
  );
  expect(console.log).toHaveBeenCalledWith('Task API listening at http://127.0.0.1:' + expected);
});

it.each(['0', '-1', '65536', '8080.5', 'not-a-port'])(
  'rejects PORT=%s before creating a listener',
  async (port) => {
    vi.stubEnv('PORT', port);
    await expect(import('../../apps/backend/src/index.js')).rejects.toThrow('Invalid PORT.');
    expect(createServer).not.toHaveBeenCalled();
    expect(server.listen).not.toHaveBeenCalled();
  },
);

it('reports a bind failure once and marks the process unsuccessful', async () => {
  vi.stubEnv('PORT', '45891');
  const error = new Error('address already in use');
  await import('../../apps/backend/src/index.js');
  server.emit('error', error);
  expect(process.exitCode).toBe(1);
  expect(server.listenerCount('error')).toBe(0);
  expect(console.error).toHaveBeenCalledExactlyOnceWith(
    'Task API failed to listen at http://127.0.0.1:45891:',
    error,
  );
  expect(console.log).not.toHaveBeenCalled();
});
