import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from 'react-error-boundary';
import { Outlet, useLocation } from 'react-router-dom';
import { getProcesses, GetProcessesOutputType } from 'zitejs/api';
import { Menu } from 'lucide-react';
import { Sheet, SheetContent, SheetTitle } from '@project/components/ui/sheet';
import { useMe } from '@/lib/me';
import { useTrackTrail } from '@/lib/backTrail';
import CommandMenu from './CommandMenu';
import ShortcutsDialog from './ShortcutsDialog';
import Sidebar from './Sidebar';
import { PageError } from './PageState';

type ProcessRow = GetProcessesOutputType['processes'][number];

const COLLAPSE_KEY = 'bpm_sidebar_collapsed';

const isMac = typeof navigator !== 'undefined' && /mac/i.test(navigator.platform);
export const MOD_KEY = isMac ? '⌘' : 'Ctrl';

/**
 * The frame around every page: a slim sidebar on the left with the workspace
 * and your account, search, the pages, and the admin's preview switcher.
 * It collapses to icons (press [) so a process map gets almost the full width.
 */
export default function AppShell() {
  const location = useLocation();
  const { canEdit } = useMe();

  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      try {
        localStorage.setItem(COLLAPSE_KEY, c ? '0' : '1');
      } catch {
        /* it just opens expanded next time */
      }
      return !c;
    });
  }, []);
  const [processes, setProcesses] = useState<ProcessRow[]>([]);

  // The process list feeds the Cmd+K menu. It refreshes as you move around,
  // so a new process shows up there without a reload.
  const loadProcesses = useCallback(() => {
    getProcesses({})
      .then((r) => setProcesses(r.processes))
      .catch(() => {
        /* the menu just keeps what it had */
      });
  }, []);
  useEffect(() => {
    loadProcesses();
  }, [loadProcesses, location.pathname]);

  // Remember the pages visited, so Back buttons return to where you came from.
  useTrackTrail();

  // A trackpad pinch the page didn't catch zooms the whole browser page, and that zoom
  // follows you to the next page (the edit page opened huge after zooming the Brain).
  // The Brain and the process map zoom themselves; everywhere else a pinch does nothing.
  useEffect(() => {
    const stopPageZoom = (e: WheelEvent) => {
      if (e.ctrlKey) e.preventDefault();
    };
    const stopGesture = (e: Event) => e.preventDefault(); // Safari's own pinch events
    window.addEventListener('wheel', stopPageZoom, { passive: false });
    document.addEventListener('gesturestart', stopGesture);
    document.addEventListener('gesturechange', stopGesture);
    return () => {
      window.removeEventListener('wheel', stopPageZoom);
      document.removeEventListener('gesturestart', stopGesture);
      document.removeEventListener('gesturechange', stopGesture);
    };
  }, []);

  // Cmd/Ctrl+K opens the menu from anywhere. ? opens the shortcuts list unless you are typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // The jump-to menu is full of editing shortcuts, so it's for editors; viewers search their list.
      if (canEdit && (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setMenuOpen((o) => !o);
        return;
      }
      const typing = (e.target as HTMLElement | null)?.closest('input, textarea, select, [contenteditable="true"]');
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '?') {
        e.preventDefault();
        setShortcutsOpen(true);
      }
      if (!typing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key === '[') {
        e.preventDefault();
        toggleCollapsed();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canEdit, toggleCollapsed]);

  const sorted = useMemo(() => [...processes].sort((a, b) => a.name.localeCompare(b.name)), [processes]);

  return (
    <div className="flex h-screen bg-[hsl(220_14%_95.5%)] print:block print:h-auto print:bg-white">
      <aside
        className={`hidden shrink-0 transition-[width] duration-200 ease-out md:block print:hidden ${collapsed ? 'w-[52px]' : 'w-[232px]'}`}
      >
        <Sidebar
          collapsed={collapsed}
          modKey={MOD_KEY}
          onToggle={toggleCollapsed}
          onSearch={() => setMenuOpen(true)}
          onShortcuts={() => setShortcutsOpen(true)}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2 print:block print:p-0">
        {/* Phones: a slim bar with the menu, the drawer holds the same sidebar. */}
        <header className="flex h-12 shrink-0 items-center gap-2 border-b border-border px-3 md:hidden print:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-foreground/[0.05]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <span className="text-[13px] font-semibold tracking-tight">Process Mapper</span>
        </header>

        <main className="min-h-0 flex-1 overflow-y-auto bg-[hsl(220_20%_98.5%)] md:rounded-lg md:border md:border-border md:shadow-[0_1px_2px_rgba(16,24,40,0.04)] print:overflow-visible print:border-0 print:shadow-none">
          {/* A crash on one page shows a calm message here instead of a blank screen. */}
          <ErrorBoundary
            key={location.pathname}
            fallbackRender={({ resetErrorBoundary }) => (
              <div className="mx-auto max-w-xl px-8 py-16">
                <PageError
                  message="This page hit a problem. Your work is safe. Try again, or go back Home."
                  onRetry={resetErrorBoundary}
                />
              </div>
            )}
          >
            <Outlet />
          </ErrorBoundary>
        </main>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-[260px] bg-[hsl(220_14%_95.5%)] p-0">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <Sidebar
            collapsed={false}
            modKey={MOD_KEY}
            onSearch={() => {
              setDrawerOpen(false);
              setMenuOpen(true);
            }}
            onShortcuts={() => setShortcutsOpen(true)}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <CommandMenu
        open={menuOpen}
        onOpenChange={setMenuOpen}
        processes={sorted}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      <ShortcutsDialog open={shortcutsOpen} onOpenChange={setShortcutsOpen} />
    </div>
  );
}
