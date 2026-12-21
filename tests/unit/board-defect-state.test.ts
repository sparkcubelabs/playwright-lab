import assert from 'node:assert/strict';
import { test } from 'vitest';
import { defectStateLabel } from '../../apps/frontend/src/board/defect-state.js';

for (const [state, label] of [
  ['open', 'Open'],
  ['inProgress', 'In progress'],
  ['readyForQa', 'Ready for QA'],
  ['verified', 'Verified'],
] as const) {
  test('render defect state ' + state, () => {
    assert.equal(defectStateLabel(state), label);
  });
}
for (const state of ['paused', 'pendingReview', 'constructor', '__proto__']) {
  test('preserve unknown defect state ' + state, () => {
    assert.equal(defectStateLabel(state), state);
  });
}
