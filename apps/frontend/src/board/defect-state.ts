const labels = new Map<string, string>([
  ['open', 'Open'],
  ['inProgress', 'In progress'],
  ['readyForQa', 'Ready for QA'],
  ['verified', 'Verified'],
]);

export function defectStateLabel(state: string): string {
  return labels.get(state) ?? state;
}
