import * as Dialog from '@radix-ui/react-dialog';
import { Box, LayoutDashboard, ListChecks, Menu, Pencil, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { ReactNode } from 'react';
import { ThemePicker } from './ThemePicker.js';
import { Button } from './ui.js';

const destinations = [
  { id: 'workspace', label: 'Overview', Icon: LayoutDashboard },
  { id: 'form-heading', label: 'Task form', Icon: Pencil },
  { id: 'tasks-heading', label: 'Task list', Icon: ListChecks },
] as const;

function watchLocation(notify: () => void) {
  window.addEventListener('hashchange', notify);
  return () => window.removeEventListener('hashchange', notify);
}

function activeSection() {
  const hash = window.location.hash.slice(1);
  return destinations.find(({ id }) => id === hash)?.id ?? 'workspace';
}

function Navigation({ onSelect }: { onSelect?: (id: string) => void }) {
  const current = useSyncExternalStore(watchLocation, activeSection);
  return (
    <nav aria-label="Workspace" className="workspace-links">
      {destinations.map(({ id, label, Icon }) => (
        <a
          key={id}
          aria-current={current === id ? 'location' : undefined}
          href={'#' + id}
          onClick={(event) => {
            if (onSelect && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
              onSelect(id);
            }
          }}
        >
          <Icon aria-hidden="true" size={18} />
          {label}
        </a>
      ))}
    </nav>
  );
}

function MobileNavigation() {
  const [open, setOpen] = useState(false);
  const target = useRef<string | null>(null);

  function select(id: string) {
    target.current = id;
    setOpen(false);
  }

  useEffect(() => {
    if (!open) return;
    // Keep this breakpoint aligned with the sidebar in styles.css.
    const desktop = window.matchMedia('(min-width: 56rem)');
    function onResize() {
      if (desktop.matches) select('workspace');
    }
    desktop.addEventListener('change', onResize);
    return () => desktop.removeEventListener('change', onResize);
  }, [open]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <Button className="open-navigation" aria-label="Open navigation">
          <Menu aria-hidden="true" size={20} />
        </Button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" data-testid="navigation-backdrop" />
        <Dialog.Content
          className="navigation-drawer"
          aria-describedby={undefined}
          onCloseAutoFocus={(event) => {
            // Escape and Close retain Radix's default trigger restoration.
            if (target.current) {
              const destination = document.getElementById(target.current);
              target.current = null;
              if (destination) {
                event.preventDefault();
                destination.focus();
              }
            }
          }}
        >
          <div className="drawer-heading">
            <Dialog.Title>Navigation</Dialog.Title>
            <Dialog.Close asChild>
              <Button aria-label="Close navigation">
                <X aria-hidden="true" size={20} />
              </Button>
            </Dialog.Close>
          </div>
          <Navigation onSelect={select} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace">
        Skip to content
      </a>
      <header className="masthead">
        <div className="brand-group">
          <MobileNavigation />
          <p className="eyebrow font-semibold uppercase">
            <Box aria-hidden="true" size={24} />
            Sparkcube Labs
          </p>
        </div>
        <ThemePicker />
      </header>
      <div className="workspace-layout">
        <aside className="sidebar" aria-label="Page sections">
          <p className="eyebrow font-semibold uppercase">Workspace</p>
          <Navigation />
        </aside>
        <main id="workspace" tabIndex={-1}>
          <div className="workspace-heading">
            <h1>Sparkcube Task Manager</h1>
            <p>Tasks are stored in memory and cleared when the API restarts.</p>
          </div>
          {children}
        </main>
      </div>
    </div>
  );
}
