import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button, Card, Spinner, TextField } from './ui.js';

const meta = {
  title: 'Qualification/Workspace',
  tags: ['autodocs'],
  component: Card,
} satisfies Meta<typeof Card>;
export default meta;
type Story = StoryObj<typeof Card>;

export const Pending = {
  args: { headingId: 'pending', title: 'Tasks', children: <Spinner label="Loading tasks" /> },
} satisfies Story;
export const Empty = {
  args: {
    headingId: 'empty',
    title: 'Tasks',
    children: <p className="text-pending">No tasks found.</p>,
  },
} satisfies Story;
export const Blocked = {
  args: {
    headingId: 'blocked',
    title: 'Read only',
    children: <Button disabled>Create task</Button>,
  },
} satisfies Story;
export const Failed = {
  args: {
    headingId: 'failed',
    title: 'Create task',
    children: <TextField id="title" label="Title" error="Enter a title." />,
  },
} satisfies Story;
export const Stale = {
  args: {
    headingId: 'stale',
    title: 'Tasks',
    children: <p role="status">Tasks may be out of date.</p>,
  },
} satisfies Story;
