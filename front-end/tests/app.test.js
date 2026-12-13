import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AppProvider } from '../js/context/AppContext.jsx';
import { AppRoutes } from '../js/App.jsx';
import { createSchoolData } from '../../backend/data/schoolData.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let mount;

function renderAt(path, actorId = null) {
  const schoolData = createSchoolData();
  const actor = schoolData.actors.find((item) => item.id === actorId);
  document.body.innerHTML = '<div id="app"></div>';
  mount = document.querySelector('#app');
  root = createRoot(mount);
  act(() => {
    root.render(
      createElement(
        AppProvider,
        {
          initialUser: actor ? { ...actor, actorId: actor.id } : null,
          initialSchoolData: schoolData,
        },
        createElement(
          MemoryRouter,
          { initialEntries: [path] },
          createElement(AppRoutes),
        ),
      ),
    );
  });
  return mount;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  root = null;
  vi.unstubAllGlobals();
});

describe('React school-management application', () => {
  it('sends the site root to the login page', () => {
    const container = renderAt('/');

    expect(container.querySelector('.login-form')).not.toBeNull();
  });

  it('sends visitors without a session to the login page', () => {
    const container = renderAt('/principal/dashboard');

    expect(container.querySelector('.login-form')).not.toBeNull();
  });

  it('shows the School Manager logo in the sign-in header', () => {
    const container = renderAt('/login');
    const logo = container.querySelector('.brand-mark');

    expect(logo.getAttribute('src')).toBe('/school-manager-logo.png');
    expect(logo.getAttribute('alt')).toBe('');
    expect(container.querySelector('.brand-name').textContent).toBe('School Manager');
  });

  it('checks the login session before showing application routes', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ user: null }),
    }));
    document.body.innerHTML = '<div id="app"></div>';
    mount = document.querySelector('#app');
    root = createRoot(mount);

    act(() => {
      root.render(
        createElement(
          AppProvider,
          null,
          createElement(
            MemoryRouter,
            { initialEntries: ['/'] },
            createElement(AppRoutes),
          ),
        ),
      );
    });

    expect(mount.textContent).toContain('Loading school data');

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(mount.querySelector('.login-form')).not.toBeNull();
  });

  it('logs in and opens the account dashboard', async () => {
    const user = {
      id: 'principal',
      actorId: 'principal',
      role: 'principal',
      name: 'Amira Benali',
      title: 'Principal',
      email: 'amira.benali@example.test',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ user }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ data: createSchoolData() }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const container = renderAt('/login');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const emailInput = container.querySelector('#login-email');
    const passwordInput = container.querySelector('#login-password');
    act(() => {
      setter.call(emailInput, 'amira.benali@example.test');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(passwordInput, 'schooldemo123');
      passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    await act(async () => {
      container.querySelector('.login-form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(container.querySelector('header strong').textContent).toBe('Dashboard');
    expect(container.querySelector('aside').textContent).toContain('amira.benali@example.test');
  });

  it('starts a 30 second cooldown after 5 failed login attempts', async () => {
    vi.useFakeTimers();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'LOGIN_FAILED', message: 'Email or password is incorrect.' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const container = renderAt('/login');
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    const emailInput = container.querySelector('#login-email');
    const passwordInput = container.querySelector('#login-password');

    act(() => {
      setter.call(emailInput, 'amira.benali@example.test');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
      setter.call(passwordInput, 'wrong');
      passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
    });

    for (let i = 0; i < 5; i += 1) {
      await act(async () => {
        container.querySelector('.login-form').dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true }),
        );
      });
    }

    expect(container.querySelector('[role="alert"]').textContent).toContain('30s');
    expect(container.querySelector('button[type="submit"]').disabled).toBe(true);

    act(() => {
      vi.advanceTimersByTime(30000);
    });

    expect(container.querySelector('button[type="submit"]').disabled).toBe(false);
    vi.useRealTimers();
  });

  it('redirects an actor away from another role’s screen', () => {
    const container = renderAt('/principal/school', 'teacher');

    expect(container.querySelector('header strong').textContent).toBe('Dashboard');
    expect(container.querySelector('aside').textContent).toContain('dpt');
  });

  it('loads the initial dashboard from each role-specific route', () => {
    const cases = [
      ['/principal/dashboard', 'principal', 'amira.benali@example.test'],
      ['/inventory/dashboard', 'inventory_manager', 'yacine.haddad@example.test'],
      ['/teacher/dashboard', 'teacher', 'nadia.karim@example.test'],
      ['/supplier/dashboard', 'supplier', 'supplier@example.test'],
      ['/driver/dashboard', 'driver', 'samir.bensaid@example.test'],
    ];

    for (const [path, actorId, expectedEmail] of cases) {
      const container = renderAt(path, actorId);
      expect(container.querySelector('aside').textContent).toContain(expectedEmail);
      act(() => root.unmount());
      root = null;
    }
  });
});
