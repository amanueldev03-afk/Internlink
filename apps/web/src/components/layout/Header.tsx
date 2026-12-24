// Top application header with mobile sidebar trigger, role badge, org status, and sign-out button.
import { useGetIdentity, useLogout } from '@refinedev/core';
import { LogOut, Menu } from 'lucide-react';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ROLE_LABELS, type AuthenticatedIdentity } from '@/types';

interface HeaderProps {
  onMenuClick: () => void;
  title?: string;
}

export function Header({ onMenuClick, title = 'Dashboard' }: HeaderProps) {
  const { data: identity } = useGetIdentity<AuthenticatedIdentity>();
  const { mutate: logout, isPending } = useLogout();

  const roleLabel = identity ? ROLE_LABELS[identity.role] : 'Guest';

  return (
    <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-card/95 px-4 backdrop-blur sm:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-md p-2 text-muted-foreground hover:bg-muted lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>
        <h1 className="text-base font-semibold text-foreground sm:text-lg">{title}</h1>
      </div>

      <div className="flex items-center gap-3">
        {identity?.organization && identity.organization.verificationStatus !== 'VERIFIED' && (
          <StatusBadge status={identity.organization.verificationStatus} />
        )}

        <Badge variant="info" className="hidden sm:inline-flex">
          {roleLabel}
        </Badge>

        <div className="hidden text-right md:block">
          <p className="text-sm font-medium leading-none text-foreground">
            {identity?.name ?? 'Loading...'}
          </p>
          <p className="mt-1 text-xs leading-none text-muted-foreground">{identity?.email ?? ''}</p>
        </div>

        <Button
          variant="outline"
          size="sm"
          disabled={isPending}
          onClick={() => logout()}
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Sign Out</span>
        </Button>
      </div>
    </header>
  );
}
