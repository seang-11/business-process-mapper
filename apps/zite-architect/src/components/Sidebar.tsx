import { NavLink, useLocation } from 'react-router-dom';
import { logout } from 'zitejs/auth';
import {
  BrainCircuit, ChevronsUpDown, Eye, GraduationCap, House, Keyboard, LogOut, Network, PanelLeft, Search, ShieldCheck, Users, X,
} from 'lucide-react';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@project/components/ui/dropdown-menu';
import { cn } from '@project/components/lib/utils';
import { useMe } from '@/lib/me';
import PreviewSwitcher from './PreviewSwitcher';

const ACCESS_WORD: Record<string, string> = { admin: 'Admin', viewer: 'Viewer', editor: 'Editor' };

const initialsOf = (name: string) =>
  name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || '?';

interface Props {
  collapsed: boolean;
  modKey: string;
  onToggle?: () => void;
  onSearch: () => void;
  onShortcuts: () => void;
  /** Called after picking a page, so the phone drawer can close. */
  onNavigate?: () => void;
}

/** The left rail: workspace and account at the top, search, pages, then preview and collapse at the bottom. */
export default function Sidebar({ collapsed, modKey, onToggle, onSearch, onShortcuts, onNavigate }: Props) {
  const { pathname } = useLocation();
  const { me, isAdmin, canEdit, viewAs, setViewAs } = useMe();

  // Home covers the list of processes, the elements tab, and any process or element opened from them.
  const onHome = pathname === '/' || ['/process/', '/element/', '/view/'].some((p) => pathname.startsWith(p));
  const main = [
    { to: '/', label: 'Home', icon: House, active: onHome },
    { to: '/brain', label: 'Brain', icon: BrainCircuit, active: pathname === '/brain' },
    { to: '/roles', label: 'Roles', icon: Users, active: pathname.startsWith('/roles') },
    { to: '/training', label: 'Training', icon: GraduationCap, active: pathname === '/training' },
  ];
  // Follows the preview: an admin previewing as a viewer sees what a viewer sees.
  const workspace = isAdmin ? [{ to: '/team', label: 'Team and access', icon: ShieldCheck, active: pathname === '/team' }] : [];

  const name = me?.name || me?.email || 'You';

  return (
    <div className="flex h-full flex-col gap-1 px-2 py-2.5">
      {/* Workspace + account */}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className={cn(
              'flex h-9 items-center gap-2 rounded-md px-1.5 text-left transition-colors hover:bg-foreground/[0.05] data-[state=open]:bg-foreground/[0.05]',
              collapsed && 'justify-center px-0',
            )}
            title={collapsed ? 'Process Mapper' : undefined}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground shadow-[inset_0_1px_0_hsl(0_0%_100%/0.2)]">
              <Network className="h-3.5 w-3.5" />
            </span>
            {!collapsed && (
              <>
                <span className="min-w-0 flex-1 truncate text-[13px] font-semibold tracking-tight">Process Mapper</span>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              </>
            )}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel className="flex items-center gap-2.5 py-2 font-normal">
            <Avatar name={name} size="md" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold">{name}</span>
              {me?.email && me.email !== name && <span className="block truncate text-xs text-muted-foreground">{me.email}</span>}
            </span>
            <span className="rounded border border-border px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
              {ACCESS_WORD[me?.access ?? 'viewer'] ?? 'Viewer'}
            </span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onShortcuts} className="text-[13px]">
            <Keyboard className="mr-2 h-4 w-4" /> Keyboard shortcuts
            <Kbd className="ml-auto">?</Kbd>
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => logout()} className="text-[13px]">
            <LogOut className="mr-2 h-4 w-4" /> Sign out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {canEdit && (
        <button
          type="button"
          onClick={onSearch}
          title={`Search or jump to (${modKey}+K)`}
          className={cn(
            'mb-2 mt-1 flex h-8 items-center gap-2 rounded-md border border-border bg-background px-2 text-[13px] text-muted-foreground shadow-[0_1px_1px_rgba(16,24,40,0.03)] transition-colors hover:text-foreground',
            collapsed && 'justify-center px-0',
          )}
        >
          <Search className="h-3.5 w-3.5 shrink-0" />
          {!collapsed && (
            <>
              <span className="flex-1 text-left">Search</span>
              <Kbd>{modKey} K</Kbd>
            </>
          )}
        </button>
      )}

      <nav className="flex flex-col gap-px" aria-label="Main">
        {main.map((l) => <Item key={l.to} {...l} collapsed={collapsed} onNavigate={onNavigate} />)}
      </nav>

      {workspace.length > 0 && (
        <nav className="mt-4 flex flex-col gap-px" aria-label="Workspace">
          {!collapsed && <div className="px-2 pb-1 text-[11px] font-medium text-muted-foreground/80">Workspace</div>}
          {workspace.map((l) => <Item key={l.to} {...l} collapsed={collapsed} onNavigate={onNavigate} />)}
        </nav>
      )}

      <div className="mt-auto flex flex-col gap-1.5">
        {!collapsed && <PreviewSwitcher />}
        {collapsed && viewAs && (
          <button
            type="button"
            onClick={() => setViewAs(null)}
            title={`Previewing as ${viewAs.label}. Click to stop.`}
            className="flex h-8 items-center justify-center rounded-md border border-amber-300 bg-amber-50 text-amber-900"
          >
            <Eye className="h-3.5 w-3.5" />
            <X className="h-3 w-3" />
          </button>
        )}
        {onToggle && (
          <button
            type="button"
            onClick={onToggle}
            title={`${collapsed ? 'Expand' : 'Collapse'} sidebar ([)`}
            className={cn(
              'flex h-7 items-center gap-2 rounded-md px-2 text-[13px] text-muted-foreground transition-colors hover:bg-foreground/[0.05] hover:text-foreground',
              collapsed && 'justify-center px-0',
            )}
          >
            <PanelLeft className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="flex-1 text-left">Collapse</span>}
            {!collapsed && <Kbd>[</Kbd>}
          </button>
        )}
      </div>
    </div>
  );
}

function Item({ to, label, icon: Icon, active, collapsed, onNavigate }: {
  to: string; label: string; icon: typeof House; active: boolean; collapsed: boolean; onNavigate?: () => void;
}) {
  return (
    <NavLink
      to={to}
      end={to === '/'}
      onClick={onNavigate}
      title={collapsed ? label : undefined}
      className={cn(
        'flex h-7 items-center gap-2.5 rounded-md px-2 text-[13px] transition-colors',
        collapsed && 'justify-center px-0',
        active
          ? 'bg-foreground/[0.07] font-medium text-foreground'
          : 'text-muted-foreground hover:bg-foreground/[0.04] hover:text-foreground',
      )}
    >
      <Icon className={cn('h-4 w-4 shrink-0', active ? 'text-foreground' : 'text-muted-foreground')} strokeWidth={active ? 2.2 : 1.9} />
      {!collapsed && <span className="truncate">{label}</span>}
    </NavLink>
  );
}

export function Avatar({ name, size = 'sm' }: { name: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary/80 to-primary font-semibold text-primary-foreground',
        size === 'md' ? 'h-8 w-8 text-[11px]' : 'h-5 w-5 text-[9px]',
      )}
    >
      {initialsOf(name)}
    </span>
  );
}

function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd className={cn('rounded border border-border bg-muted/60 px-1 py-px font-sans text-[10px] font-medium text-muted-foreground', className)}>
      {children}
    </kbd>
  );
}
