import * as Dialog from '@radix-ui/react-dialog';
import { LoaderCircle } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';

type ButtonProps = ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
};

export function Button({
  type = 'button',
  variant = 'secondary',
  loading = false,
  disabled,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      type={type}
      data-variant={variant}
      disabled={loading || disabled}
      aria-busy={loading}
    />
  );
}

export function Card({
  headingId,
  title,
  children,
}: {
  headingId: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} tabIndex={-1}>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function Badge({ status, children }: { status: string; children: ReactNode }) {
  return (
    <p className="task-meta" data-status={status}>
      {children}
    </p>
  );
}

export function StatCard({
  label,
  value,
  status,
}: {
  label: string;
  value: number;
  status?: string;
}) {
  return (
    <div data-status={status}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

export function Alert({ children }: { children: ReactNode }) {
  return <p role="alert">{children}</p>;
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <p className="empty-state">{children}</p>;
}

export function Spinner({ label }: { label: string }) {
  return (
    <p role="status" className="spinner">
      <LoaderCircle aria-hidden="true" size={18} />
      {label}
    </p>
  );
}

type FieldProps = {
  id: string;
  label: string;
  hint?: string | undefined;
  error?: string | undefined;
};
function Field({ id, label, hint, error, children }: FieldProps & { children: ReactNode }) {
  return (
    <>
      <label htmlFor={id}>{label}</label>
      {children}
      {hint && <small id={id + '-help'}>{hint}</small>}
      {error && (
        <small id={id + '-error'} role="alert">
          {error}
        </small>
      )}
    </>
  );
}

function description(id: string, hint?: string, error?: string) {
  return {
    id,
    'aria-invalid': error ? true : undefined,
    'aria-describedby':
      [hint && id + '-help', error && id + '-error'].filter(Boolean).join(' ') || undefined,
  };
}

export function TextField({
  id,
  label,
  hint,
  error,
  ...props
}: FieldProps & Omit<ComponentProps<'input'>, 'aria-invalid' | 'aria-describedby'>) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <input {...props} {...description(id, hint, error)} />
    </Field>
  );
}

export function TextArea({
  id,
  label,
  hint,
  error,
  ...props
}: FieldProps & Omit<ComponentProps<'textarea'>, 'aria-invalid' | 'aria-describedby'>) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <textarea {...props} {...description(id, hint, error)} />
    </Field>
  );
}

export function Select({
  id,
  label,
  hint,
  error,
  ...props
}: FieldProps & Omit<ComponentProps<'select'>, 'aria-invalid' | 'aria-describedby'>) {
  return (
    <Field id={id} label={label} hint={hint} error={error}>
      <select {...props} {...description(id, hint, error)} />
    </Field>
  );
}

type ConfirmDialogProps = {
  trigger: string;
  title: string;
  subject: string;
  description: string;
  confirmLabel: string;
  disabled: boolean;
  onConfirm: () => void;
};

export function ConfirmDialog({
  trigger,
  title,
  subject,
  description,
  confirmLabel,
  disabled,
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <Button disabled={disabled} className="danger">
          {trigger}
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className="confirm-dialog">
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description asChild>
            <div>
              <p>{subject}</p>
              <p>{description}</p>
            </div>
          </Dialog.Description>
          <div className="actions">
            <Dialog.Close asChild>
              <Button>Cancel</Button>
            </Dialog.Close>
            <Dialog.Close asChild>
              <Button variant="danger" disabled={disabled} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </Dialog.Close>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
