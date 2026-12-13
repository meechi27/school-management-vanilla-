import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { routeDefinitions } from '../js/routes.jsx';
import { FormDialog } from '../js/components/ui.jsx';
import { AppProvider } from '../js/context/AppContext.jsx';
import { createSchoolData } from '../../backend/data/schoolData.js';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

let root;
let container;

function openRoute(path, actorId, configure = () => {}) {
  const state = createSchoolData();
  const actor = state.actors.find((item) => item.id === actorId);
  configure(state);
  document.body.innerHTML = '<div id="app"></div>';
  container = document.querySelector('#app');
  root = createRoot(container);
  act(() => {
    root.render(createElement(AppProvider, {
      initialUser: { ...actor, actorId: actor.id },
      initialSchoolData: state,
    }, createElement(
      MemoryRouter,
      { initialEntries: [path] },
      createElement(Routes, null, ...routeDefinitions.map(({ path: routePath, element }) =>
        createElement(Route, { element, key: routePath, path: routePath }),
      )),
    )));
  });
  return container;
}

afterEach(() => {
  if (root) act(() => root.unmount());
  root = null;
  vi.restoreAllMocks();
});

describe('MVP screens', () => {
  const screens = [
    ['/principal/dashboard', 'principal', 'Dashboard'],
    ['/inventory/dashboard', 'inventory_manager', 'Dashboard'],
    ['/teacher/dashboard', 'teacher', 'Dashboard'],
    ['/supplier/dashboard', 'supplier', 'Dashboard'],
    ['/driver/dashboard', 'driver', 'Dashboard'],
    ['/principal/school', 'principal', 'School Records'],
    ['/inventory/stock', 'inventory_manager', 'Inventory & Stock'],
    ['/teacher/requests', 'teacher', 'Supply Requests'],
    ['/inventory/procurement', 'inventory_manager', 'Procurement Management'],
    ['/principal/procurement', 'principal', 'Procurement Approval'],
    ['/supplier/quotations', 'supplier', 'Supplier Quotations'],
    ['/principal/transportation', 'principal', 'Transportation Management'],
    ['/driver/route', 'driver', 'My Route'],
  ];

  it.each(screens)('renders %s for the assigned actor', (path, actorId, title) => {
    const app = openRoute(path, actorId);
    const heading = app.querySelector('.page-heading h1') ?? app.querySelector('header strong');
    expect(heading.textContent).toBe(title);
    expect(app.querySelector('main')).not.toBeNull();
  });

  it('renders the dashboard with the glass shell and dashboard sections', () => {
    const app = openRoute('/teacher/dashboard', 'teacher');

    expect(app.querySelector('.app-shell')).not.toBeNull();
    expect(app.querySelector('.brand-mark').getAttribute('src')).toBe('/school-manager-logo.png');
    expect(app.querySelector('.brand-name').textContent).toBe('School Manager');
    expect(app.querySelector('.app-sidebar')).not.toBeNull();
    expect(app.querySelector('.scene-backdrop')).not.toBeNull();
    expect(app.querySelector('.stat-grid')).not.toBeNull();
    expect(app.querySelector('.next-step-banner')).not.toBeNull();
    expect(app.querySelectorAll('.stat-card')).toHaveLength(4);
    expect(app.querySelectorAll('.list-card')).toHaveLength(2);
  });

  it('renders supply requests with glass tabs, search, and a table card', () => {
    const app = openRoute('/teacher/requests', 'teacher');

    expect(app.querySelector('.supply-requests-page')).not.toBeNull();
    expect(app.querySelector('[data-slot="tabs-list"].glass-tabs')).not.toBeNull();
    expect(app.querySelector('.table-card')).not.toBeNull();
    expect(app.querySelector('.table-search')).not.toBeNull();
    expect(app.querySelector('table').textContent).toContain('Reference');
  });

  it('switches screen tabs without losing the route', () => {
    const app = openRoute('/inventory/stock', 'inventory_manager');
    act(() => app.querySelector('[role="tab"][aria-selected="false"]').click());
    expect(app.querySelector('[aria-selected="true"]').textContent).toBe('Stock Movements');
    expect(app.querySelector('table')).not.toBeNull();
  });

  it('initializes multi-select fields without a React value warning', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    document.body.innerHTML = '<div id="app"></div>';
    container = document.querySelector('#app');
    root = createRoot(container);

    act(() => root.render(createElement(FormDialog, {
      fields: [{ name: 'supplierIds', label: 'Suppliers', type: 'multi-select', options: [{ value: 'supplier-1', label: 'Atlas School Supplies' }] }],
      onClose: () => {},
      onSubmit: () => {},
      title: 'Create Consultation',
    })));

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('opens a reason form when the principal rejects a purchase request', () => {
    const app = openRoute('/principal/procurement', 'principal');
    const rejectButton = [...app.querySelectorAll('button')].find((button) => button.textContent === 'Reject');

    act(() => rejectButton.click());

    expect(document.querySelector('[role="dialog"] h2').textContent).toMatch(/^Reject /);
    expect(document.querySelector('[role="dialog"] textarea')).not.toBeNull();
  });

  it('keeps route action clicks from opening row details', () => {
    const app = openRoute('/principal/transportation', 'principal');
    act(() => [...app.querySelectorAll('[role="tab"]')].find((tab) => tab.textContent === 'Routes').click());
    const draftRoute = [...app.querySelectorAll('tbody tr')].find((row) => row.textContent.includes('RT-2026-002'));

    act(() => draftRoute.querySelector('button').click());

    expect(app.querySelector('.overlay--drawer')).toBeNull();
    expect(document.querySelector('[role="dialog"] h2').textContent).toBe('Confirm action');
  });

  it('does not change sample journey data when the API rejects an action', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: false,
      status: 501,
      json: async () => ({
        error: {
          code: 'ACTION_NOT_IMPLEMENTED',
          message: 'This action is not handled by the demo backend yet.',
        },
      }),
    }));
    const app = openRoute('/driver/route', 'driver', (state) => {
      state.routes[0].driverId = null;
      state.routes.push({
        id: 'route-3', reference: 'RT-2026-003', name: 'Demo Route',
        vehicleId: 'vehicle-2', driverId: 'driver', stops: [],
        scheduledDeparture: '07:15', scheduledArrival: '08:00',
        studentIds: [], status: 'approved',
      });
      state.journeys.push({
        id: 'journey-2', routeId: 'route-3', vehicleId: 'vehicle-2',
        driverId: 'driver', date: '2026-11-26', scheduledDeparture: '07:15',
        scheduledArrival: '08:00', actualDeparture: null, actualArrival: null,
        status: 'scheduled',
      });
    });

    act(() => app.querySelector('.journey-controls button').click());
    await act(async () => {
      document.querySelector('[role="dialog"] button.button--primary').click();
      await Promise.resolve();
    });

    expect(app.querySelector('.journey-controls').textContent).toContain('Start Journey');
    expect(app.querySelector('[role="alert"]').textContent).toContain(
      'This action is not handled by the demo backend yet.',
    );
  });

  it('renders duplicate journey summaries without React key warnings', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});

    openRoute('/driver/dashboard', 'driver', (state) => {
      state.journeys.push({ ...state.journeys[0], id: 'journey-2' });
    });

    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });

  it('guards FormDialog fields against invalid phone, number, and missing required values', async () => {
    const onSubmit = vi.fn();
    document.body.innerHTML = '<div id="app"></div>';
    container = document.querySelector('#app');
    root = createRoot(container);

    act(() => root.render(createElement(FormDialog, {
      fields: [
        { name: 'name', label: 'Student name', required: true },
        { name: 'capacity', label: 'Capacity', type: 'number', min: 5, defaultValue: 2 },
        { name: 'phone', label: 'Phone', type: 'tel', defaultValue: 'abc' },
        { name: 'deadline', label: 'Deadline', type: 'date', defaultValue: '2000-01-01' },
      ],
      onClose: () => {},
      onSubmit,
      title: 'Guard Test',
    })));

    await act(async () => {
      document.querySelector('[role="dialog"] form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(onSubmit).not.toHaveBeenCalled();
    const text = document.querySelector('[role="dialog"]').textContent;
    expect(text).toContain('Student name is required.');
    expect(text).toContain('Capacity must be at least 5.');
    expect(text).toContain('Enter a valid phone number');
    expect(text).toContain('Deadline cannot be earlier than');
  });

  it('guards item-lines against missing item selection and duplicate items', async () => {
    const onSubmit = vi.fn();
    document.body.innerHTML = '<div id="app"></div>';
    container = document.querySelector('#app');
    root = createRoot(container);

    act(() => root.render(createElement(FormDialog, {
      fields: [
        {
          name: 'items',
          label: 'Items',
          type: 'item-lines',
          required: true,
          withPrice: true,
          items: [{ id: 'item-1', name: 'Paper', code: 'ST-100' }],
        },
      ],
      initialValues: {
        items: [
          { itemId: 'item-1', quantity: 2, unitPrice: 100 },
          { itemId: 'item-1', quantity: 1, unitPrice: 100 },
        ],
      },
      onClose: () => {},
      onSubmit,
      title: 'Item Lines Test',
    })));

    await act(async () => {
      document.querySelector('[role="dialog"] form').dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    expect(onSubmit).not.toHaveBeenCalled();
    expect(document.querySelector('[role="dialog"]').textContent).toContain('Remove duplicate items.');
  });
});
