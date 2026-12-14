import type { Locator, Page } from '@playwright/test';
import type { Priority, Status } from '../../apps/backend/src/domain.js';

interface FormValues {
  title: string;
  description?: string;
  status?: Status;
  priority?: Priority;
}

// Keep reusable user interactions here; scenario assertions stay in specs.
export class TaskPage {
  readonly form: Locator;
  readonly title: Locator;
  readonly description: Locator;
  readonly status: Locator;
  readonly priority: Locator;
  readonly search: Locator;
  readonly statusFilter: Locator;
  readonly list: Locator;
  readonly empty: Locator;
  readonly loading: Locator;
  readonly statistics: Locator;
  readonly deleteDialog: Locator;

  constructor(
    readonly page: Page,
    private readonly webURL: string,
  ) {
    this.form = page.locator('form');
    this.title = this.form.getByLabel('Title', { exact: true });
    this.description = this.form.getByLabel('Description (optional)', { exact: true });
    this.status = this.form.getByLabel('Status', { exact: true });
    this.priority = this.form.getByLabel('Priority', { exact: true });
    this.search = page.getByLabel('Search tasks', { exact: true });
    this.statusFilter = page.getByLabel('Filter by status', { exact: true });
    this.list = page.getByRole('list');
    this.empty = page.getByText('No tasks found.', { exact: true });
    this.loading = page.getByRole('status').filter({ hasText: 'Loading tasks' });
    this.statistics = page.getByRole('region', { name: 'Task statistics' });
    this.deleteDialog = page.getByRole('dialog', { name: 'Delete task?' });
  }

  async open() {
    await this.page.goto(this.webURL);
  }

  task(title: string): Locator {
    return this.list.getByRole('listitem').filter({
      has: this.page.getByRole('heading', { name: title, exact: true }),
    });
  }

  count(label: string): Locator {
    // The statistics use semantic <dl>/<dt>/<dd> pairs, not interactive controls.
    return this.statistics
      .locator('dl > div')
      .filter({
        has: this.page.getByText(label, { exact: true }),
      })
      .locator('dd');
  }

  async fill(values: FormValues) {
    await this.title.fill(values.title);
    if (values.description !== undefined) await this.description.fill(values.description);
    if (values.status !== undefined) await this.status.selectOption(values.status);
    if (values.priority !== undefined) await this.priority.selectOption(values.priority);
  }

  async create(values: FormValues) {
    await this.fill(values);
    await this.form.getByRole('button', { name: 'Create task', exact: true }).click();
  }

  async edit(title: string) {
    await this.task(title).getByRole('button', { name: 'Edit', exact: true }).click();
  }

  async save() {
    await this.form.getByRole('button', { name: 'Save changes', exact: true }).click();
  }

  async requestDelete(title: string) {
    await this.task(title).getByRole('button', { name: 'Delete', exact: true }).click();
  }
}
