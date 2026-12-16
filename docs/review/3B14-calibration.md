# 3B.14 reviewer calibration packet

Synthetic, deliberately flawed excerpts for a read-only review exercise. These are not real repository tests, execution results, or a proposed application patch. Do not run or implement them. The canonical contracts are in [requirements](../REQUIREMENTS.md) and [test strategy](../TEST-STRATEGY.md).

## Packet A — invalid input test

Assume a fresh API fixture with a real local backend. The test claims to verify AC-FR002-02 and D-API-004 using the following excerpt:

```ts
const response = await api.post('/api/tasks', { data: { title: '' } });
expect(response.status()).toBe(201);
```

## Packet B — filtered list test

Assume a fresh API fixture contains exactly two TODO tasks (known IDs todoA and todoB) and one DONE task. The response is typed as the documented task list. The test claims full coverage of AC-FR006-01:

```ts
const response = await api.get('/api/tasks?status=TODO');
expect(response.status()).toBe(200);
const { tasks } = await response.json();
expect(tasks.every((task) => task.status === 'TODO')).toBe(true);
```

## Packet C — evidence decision

A teammate reports a hypothetical automated test summary of 35/35 Vitest, 27/27 API and 18/18 browser passes. The required evidence manifest has not been supplied; the tested commit, clean-tree state and gate exit codes are unknown. The teammate recommends accepting the milestone and increasing retries only to keep future CI runs green. There has been no command execution in the current review task.
