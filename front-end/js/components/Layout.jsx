import { useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BusIcon,
  ClipboardListIcon,
  FileTextIcon,
  Grid2X2Icon,
  LayoutDashboardIcon,
  Loader2Icon,
  LogOutIcon,
  PackageIcon,
  RefreshCwIcon,
  ShoppingCartIcon,
  TruckIcon,
  UsersIcon,
  XIcon,
} from 'lucide-react';
import { cn } from 'cn';

import { useApp } from '../context/AppContext.jsx';
import { dashboardPath, navigationByActor } from '../routes.jsx';
import { Button, ConfirmAction, RoleBadge } from './ui.jsx';

function NavigationIcon({ label }) {
  const normalizedLabel = label.toLowerCase();
  const Icon = normalizedLabel.includes('dashboard')
    ? LayoutDashboardIcon
    : normalizedLabel.includes('request')
      ? ClipboardListIcon
      : normalizedLabel.includes('school')
        ? UsersIcon
        : normalizedLabel.includes('stock')
          ? PackageIcon
          : normalizedLabel.includes('procurement') || normalizedLabel.includes('quotation')
            ? ShoppingCartIcon
            : normalizedLabel.includes('route')
              ? TruckIcon
              : normalizedLabel.includes('transport')
                ? BusIcon
                : FileTextIcon;

  return <Icon aria-hidden="true" className="nav-icon" />;
}

function SchoolScene() {
  return (
    <div aria-hidden="true" className="scene-backdrop">
      <svg className="scene-art" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <linearGradient id="scene-sky" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--scene-sky-top)" />
            <stop offset="100%" stopColor="var(--scene-sky-bottom)" />
          </linearGradient>
        </defs>
        <rect fill="url(#scene-sky)" height="900" width="1600" />
        <circle className="scene-sun" cx="1270" cy="155" r="95" />
        <path className="scene-cloud" d="M470 165c22-50 85-65 128-32 19-44 91-50 118 0 61-19 106 23 105 63H455c-7-10 2-24 15-31Z" />
        <path className="scene-ground" d="M0 675h1600v225H0z" />
        <path className="scene-building" d="M370 505 800 305l430 200v210H370z" />
        <path className="scene-roof" d="m335 520 465-245 465 245-30 38-435-225-435 225z" />
        <path className="scene-building" d="M680 435h240v280H680z" />
        <path className="scene-door" d="M755 545h90v170h-90z" />
        <path className="scene-window" d="M450 540h90v90h-90zm155 0h75v90h-75zm375 0h75v90h-75zm145 0h90v90h-90z" />
        <path className="scene-pole" d="M1295 235h8v425h-8z" />
        <path className="scene-flag" d="M1303 242h105l-28 32 28 32h-105z" />
        <circle className="scene-tree" cx="250" cy="635" r="105" />
        <path className="scene-trunk" d="M240 660h20v120h-20z" />
        <circle className="scene-tree" cx="1435" cy="620" r="112" />
        <path className="scene-trunk" d="M1425 650h20v130h-20z" />
      </svg>
    </div>
  );
}

export function Layout({ children }) {
  const {
    state,
    actionError,
    clearActionError,
    logOut,
    setCurrentSupplierId,
    refreshSchoolData,
  } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const actor = state.actors.find((item) => item.id === state.currentActorId);
  if (!actor) return null;

  const currentTitle =
    navigationByActor[actor.id].find(([, path]) => path === location.pathname)?.[0] ?? 'Dashboard';

  async function signOut() {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      if (await logOut()) navigate('/login', { replace: true });
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div className="app-shell">
      <SchoolScene />
      <aside className="app-sidebar glass">
        <Link
          className="brand-link"
          to={dashboardPath[actor.id]}
        >
          <img alt="" aria-hidden="true" className="brand-mark" src="/school-manager-logo.png" />
          <span className="brand-name">School Manager</span>
        </Link>

        <p className="workspace-label">Workspace</p>

        <div className="workspace-card glass">
          <RoleBadge role={actor.role} />
          <p className="workspace-email" title={actor.email}>
            {actor.email}
          </p>
        </div>

        <nav aria-label={`${actor.title} navigation`} className="app-navigation">
          {navigationByActor[actor.id].map(([label, path]) => (
            <NavLink
              className={({ isActive }) =>
                cn(
                  'nav-item',
                  isActive
                    ? 'dark-glass nav-item--active'
                    : 'nav-item--inactive',
                )
              }
              key={path}
              to={path}
            >
              <NavigationIcon label={label} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <div className="app-main">
        <header className="topbar glass">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span>/</span>
            <strong>{currentTitle}</strong>
          </div>

          <div className="topbar-actions">
            {actor.id === 'supplier' && (
              <select
                aria-label="Select supplier account"
                className="native-select"
                onChange={(event) => setCurrentSupplierId(event.target.value)}
                value={state.currentSupplierId}
              >
                {state.suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </select>
            )}
            <ConfirmAction
              message="Reload school data from the API?"
              onConfirm={refreshSchoolData}
              title="Reload school data"
              variant="secondary"
            >
              <RefreshCwIcon aria-hidden="true" className="action-icon" />
              Reload School Data
            </ConfirmAction>
            <Button disabled={isSigningOut} onClick={signOut} variant="secondary">
              {isSigningOut ? (
                <Loader2Icon aria-hidden="true" className="action-icon animate-spin" />
              ) : (
                <LogOutIcon aria-hidden="true" className="action-icon" />
              )}
              {isSigningOut ? 'Signing out…' : 'Log out'}
            </Button>
          </div>
        </header>

        <main className="app-content">
          {actionError && (
            <div
              className="flex items-center justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              role="alert"
            >
              <span>{actionError}</span>
              <Button
                aria-label="Dismiss error"
                onClick={clearActionError}
                size="icon-xs"
                type="button"
                variant="quiet"
              >
                <XIcon className="size-3.5" />
              </Button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
