const statuses = ['blocked', 'readyForReview', 'approved'];

export function readFilters(query: string, project: number) {
  const params = new URLSearchParams(query);
  if (params.has('project') && params.get('project') !== String(project)) {
    return { search: '', status: '' };
  }
  const status = params.get('status') ?? '';
  return { search: params.get('q') ?? '', status: statuses.includes(status) ? status : '' };
}

export function boardQuery(project: number, search = '', status = '') {
  const params = new URLSearchParams({ project: String(project) });
  if (search) params.set('q', search);
  if (statuses.includes(status)) params.set('status', status);
  return '?' + params.toString();
}
