// Role-aware navigation sidebar rendered from APP_NAV_ITEMS for the 11 InternLink roles.
import { useGetIdentity } from '@refinedev/core';
import {
  Award,
  Briefcase,
  Building2,
  CheckSquare,
  FileText,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  ShieldAlert,
  Sparkles,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { NavLink } from 'react-router';
import { APP_NAV_ITEMS, type AppNavItem } from '@/config/resources';
import { cn } from '@/lib/utils';
import type { AuthenticatedIdentity } from '@/types';

const ICONS: Record<AppNavItem['icon'], typeof LayoutDashboard> = {
  LayoutDashboard,
  Briefcase,
  FileText,
  CheckSquare,
  ShieldAlert,
  Building2,
  Users,
  FolderKanban,
  Sparkles,
  UserCircle,
  Award,
};

interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  const role = identity?.role;

  const visibleItems = role
    ? APP_NAV_ITEMS.filter((item) => item.roles.includes(role))
    : APP_NAV_ITEMS.filter((item) => item.key === 'dashboard');

  return (
    <>
      {open && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-border bg-card transition-transform duration-200 lg:static lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b px-5">
          <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={onClose}>
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-foreground">InternLink</p>
              <p className="text-[11px] font-medium text-muted-foreground">Career Platform</p>
            </div>
          </NavLink>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {visibleItems.map((item) => {
            const Icon = ICONS[item.icon];
            return (
              <NavLink
                key={item.key}
                to={item.path}
                onClick={onClose}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-sm'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t p-4">
          <div className="rounded-lg bg-muted/60 p-3">
            <p className="text-xs font-semibold text-foreground">Organization</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              {identity?.organization?.name ?? 'InternLink University'}
            </p>
          </div>
        </div>
      </aside>
    </>
  );
}
