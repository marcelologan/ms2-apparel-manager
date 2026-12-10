import { ReactNode, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  ClipboardList,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Shirt,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../../contexts/auth-context';
import { ROLE_LABELS, SECTOR_LABELS, UserRole } from '../../types/user';
import { Badge, Button } from '../ui';

interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  allowedRoles: readonly UserRole[];
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    to: '/dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
    allowedRoles: ['ADMIN', 'PCP', 'SUPERVISOR'],
  },
  {
    to: '/kanban',
    label: 'Kanban',
    icon: <Kanban className="h-4 w-4" aria-hidden="true" />,
    allowedRoles: ['ADMIN', 'PCP', 'SUPERVISOR'],
  },
  {
    to: '/orders',
    label: 'Ordens de Produção',
    icon: <ClipboardList className="h-4 w-4" aria-hidden="true" />,
    allowedRoles: ['ADMIN', 'PCP', 'SUPERVISOR'],
  },
  {
    to: '/references',
    label: 'Referências',
    icon: <Shirt className="h-4 w-4" aria-hidden="true" />,
    allowedRoles: ['ADMIN', 'PCP'],
  },
  {
    to: '/users',
    label: 'Usuários',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
    allowedRoles: ['ADMIN'],
  },
];

function getRoleBadgeVariant(
  role: UserRole,
): 'primary' | 'accent' | 'secondary' {
  if (role === 'ADMIN') {
    return 'primary';
  }
  if (role === 'PCP') {
    return 'accent';
  }
  return 'secondary';
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (!user) {
    return null;
  }

  const visibleNavItems = NAV_ITEMS.filter((item) =>
    item.allowedRoles.includes(user.role),
  );

  const profileLabel =
    user.role === 'SUPERVISOR' && user.sector
      ? `${ROLE_LABELS[user.role]} — ${SECTOR_LABELS[user.sector].toUpperCase()}`
      : ROLE_LABELS[user.role];

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-app text-ink-primary font-sans">
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-app/80 backdrop-blur-xs md:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Navegação principal"
        className={`fixed inset-y-0 left-0 z-40 flex w-60 shrink-0 flex-col border-r border-subtle bg-surface transition-transform duration-200 md:static md:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-subtle px-5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-xs font-bold tracking-wider text-on-brand">
              MS²
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink-primary">
                Apparel Manager
              </p>
              <p className="truncate text-[11px] text-ink-secondary">
                PCP &amp; Chão de Fábrica
              </p>
            </div>
          </div>

          <Button
            variant="ghost"
            size="sm"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Fechar menu"
            className="px-2 md:hidden"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {visibleNavItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'border-brand/35 bg-brand/15 text-brand'
                    : 'border-transparent text-ink-secondary hover:bg-elevated hover:text-ink-primary'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-subtle px-4 py-3 text-[11px] text-ink-secondary">
          <span className="font-mono">MVP v1.0</span> · Gestão Industrial
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-subtle bg-surface/95 px-4 backdrop-blur-xs md:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Abrir menu de navegação"
              className="px-2 md:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </Button>
            <span className="hidden text-xs font-medium uppercase tracking-wider text-ink-secondary sm:inline">
              MS² Confecções
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2.5">
              <span className="hidden text-sm font-medium text-ink-primary sm:inline">
                {user.name}
              </span>
              <Badge variant={getRoleBadgeVariant(user.role)} mono>
                {profileLabel}
              </Badge>
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={handleLogout}
              leftIcon={<LogOut className="h-4 w-4" aria-hidden="true" />}
            >
              Sair
            </Button>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
