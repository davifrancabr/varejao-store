import { Boxes, LayoutDashboard, LogOut, Package, Warehouse } from 'lucide-react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';

import { Button } from '@/components/ui/button';
import { hasPermission } from '@/lib/permissions';
import { roleLabel } from '@/lib/labels';
import { cn } from '@/lib/cn';
import { useSession } from '@/session/session-context';

const pageTitles: Record<string, string> = {
  '/dashboard': 'Visão geral',
  '/products': 'Catálogo',
  '/stock': 'Estoque'
};

export function AppShell() {
  const { user, signOut } = useSession();
  const location = useLocation();
  const role = user?.role ?? null;

  const canReadProducts = hasPermission(role, { product: ['read'] });
  const canReadStock = hasPermission(role, { stock: ['read'] });
  const pageTitle = pageTitles[location.pathname] ?? 'Back-office';

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            V
          </span>
          <div>
            <p className="brand-name">Varejão</p>
            <p className="brand-subtitle">Back-office</p>
          </div>
        </div>

        <nav className="nav" aria-label="Navegação principal">
          <NavLink
            to="/dashboard"
            className={({ isActive }) => cn('nav-link', isActive && 'active')}
          >
            <LayoutDashboard aria-hidden="true" />
            Visão geral
          </NavLink>

          {canReadProducts ? (
            <NavLink
              to="/products"
              className={({ isActive }) => cn('nav-link', isActive && 'active')}
            >
              <Package aria-hidden="true" />
              Catálogo
            </NavLink>
          ) : null}

          {canReadStock ? (
            <NavLink to="/stock" className={({ isActive }) => cn('nav-link', isActive && 'active')}>
              <Warehouse aria-hidden="true" />
              Estoque
            </NavLink>
          ) : null}
        </nav>

        <div className="sidebar-footer">
          <div className="user-summary">
            <span className="user-avatar" aria-hidden="true">
              {user?.name.slice(0, 1).toUpperCase() ?? '?'}
            </span>
            <div>
              <p className="user-name">{user?.name}</p>
              <p className="user-role">{roleLabel(user?.role)}</p>
            </div>
          </div>
          <Button variant="ghost" size="sm" onClick={() => void signOut()} className="sign-out">
            <LogOut aria-hidden="true" />
            Sair
          </Button>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="topbar-title">
            <Boxes aria-hidden="true" />
            <span>{pageTitle}</span>
          </div>
          <span className="topbar-user">{user?.email}</span>
        </header>
        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
