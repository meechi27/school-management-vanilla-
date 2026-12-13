import { Link } from 'react-router-dom';

import { useApp } from '../context/AppContext.jsx';
import {
  StatCards,
  formatMoney,
} from '../components/ui.jsx';
import { buttonVariants } from '../components/ui/button.jsx';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '../components/ui/card.jsx';

function getDashboardStats(state, currentUser) {
  const pendingSupplyRequests = state.supplyRequests.filter(
    (supplyRequest) => supplyRequest.status === 'pending',
  ).length;
  const lowStockItems = state.items.filter(
    (stockItem) => stockItem.quantity < stockItem.minimumStock,
  ).length;
  const pendingPurchaseRequests = state.purchaseRequests.filter(
    (purchaseRequest) => purchaseRequest.status === 'pending_approval',
  ).length;

  if (currentUser.role === 'principal') {
    return [
      ['Total Students', state.students.length],
      ['Pending Approvals', pendingPurchaseRequests],
      ['Low Stock Items', lowStockItems],
      ['Total Vehicles', state.vehicles.length],
    ];
  }

  if (currentUser.role === 'inventory_manager') {
    return [
      ['Total Items', state.items.length],
      ['Low Stock', lowStockItems],
      ['Department Requests', pendingSupplyRequests],
      ['Purchase Requests', pendingPurchaseRequests],
    ];
  }

  if (currentUser.role === 'teacher') {
    const mySupplyRequests = state.supplyRequests.filter(
      (supplyRequest) => supplyRequest.requesterId === currentUser.id,
    );
    const fulfilledRequests = mySupplyRequests.filter(
      (supplyRequest) => supplyRequest.status === 'fulfilled',
    );
    const receivedItemCount = fulfilledRequests.reduce(
      (total, supplyRequest) => total + supplyRequest.items.length,
      0,
    );

    return [
      ['My Requests', mySupplyRequests.length],
      [
        'Pending',
        mySupplyRequests.filter(
          (supplyRequest) => supplyRequest.status === 'pending',
        ).length,
      ],
      ['Fulfilled', fulfilledRequests.length],
      ['Received Materials', receivedItemCount],
    ];
  }

  if (currentUser.role === 'supplier') {
    const myOffers = state.offers.filter(
      (offer) => offer.supplierId === state.currentSupplierId,
    );
    const requestsForMe = state.consultations.filter(
      (consultation) =>
        consultation.status === 'open' &&
        consultation.supplierIds.includes(state.currentSupplierId),
    );
    const offersForMyRequests = requestsForMe.filter(
      (consultation) =>
        !myOffers.some((offer) => offer.consultationId === consultation.id),
    );

    return [
      ['New Requests', requestsForMe.length],
      ['Submitted Offers', myOffers.length],
      [
        'Selected Offers',
        myOffers.filter((offer) => offer.status === 'selected').length,
      ],
      ['Pending Responses', offersForMyRequests.length],
    ];
  }

  const assignedRoute = state.routes.find(
    (route) =>
      route.driverId === currentUser.id && route.status === 'approved',
  );
  const nextJourney = state.journeys.find(
    (journey) =>
      journey.routeId === assignedRoute?.id &&
      journey.driverId === currentUser.id &&
      journey.status !== 'completed',
  );
  const assignedVehicle = state.vehicles.find(
    (vehicle) => vehicle.id === assignedRoute?.vehicleId,
  );
  const openReports = state.driverReports.filter(
    (report) =>
      report.driverId === currentUser.id && report.status !== 'resolved',
  ).length;

  return [
    ['Assigned Vehicle', assignedVehicle?.registration ?? '—'],
    ['Assigned Route', assignedRoute?.name ?? '—'],
    ['Next Journey', nextJourney?.date ?? '—'],
    ['Open Reports', openReports],
  ];
}

function getDashboardSections(state, currentUser) {
  if (currentUser.role === 'principal') {
    return [
      [
        'Pending purchase approvals',
        state.purchaseRequests
          .filter((purchaseRequest) => purchaseRequest.status === 'pending_approval')
          .map(
            (purchaseRequest) =>
              `${purchaseRequest.reference} · ${formatMoney(purchaseRequest.estimatedTotal)}`,
          ),
      ],
      [
        'Inventory warnings',
        state.items
          .filter((stockItem) => stockItem.quantity < stockItem.minimumStock)
          .map((stockItem) => `${stockItem.name} · ${stockItem.quantity} left`),
      ],
      [
        'Transportation alerts',
        state.driverReports
          .filter((report) => report.status !== 'resolved')
          .map(
            (report) =>
              `${report.reference} · ${report.type}: ${report.description}`,
          ),
      ],
      [
        'Recent school activity',
        state.movements
          .slice(-4)
          .reverse()
          .map((movement) => {
            const stockItem = state.items.find(
              (item) => item.id === movement.itemId,
            );
            return `${movement.date} · ${movement.type} ${stockItem?.name ?? 'item'}`;
          }),
      ],
    ];
  }

  if (currentUser.role === 'inventory_manager') {
    return [
      [
        'Recent stock movements',
        state.movements
          .slice(-4)
          .reverse()
          .map((movement) => {
            const stockItem = state.items.find(
              (item) => item.id === movement.itemId,
            );
            return `${movement.date} · ${movement.type} ${movement.quantity} ${stockItem?.name ?? 'item'}`;
          }),
      ],
      [
        'Department requests',
        state.supplyRequests
          .filter((supplyRequest) => supplyRequest.status === 'pending')
          .map(
            (supplyRequest) =>
              `${supplyRequest.reference} · ${supplyRequest.department}`,
          ),
      ],
      [
        'Low-stock items',
        state.items
          .filter((stockItem) => stockItem.quantity < stockItem.minimumStock)
          .map(
            (stockItem) =>
              `${stockItem.name} · ${stockItem.quantity}/${stockItem.minimumStock}`,
          ),
      ],
      [
        'Purchase requests',
        state.purchaseRequests
          .slice(0, 4)
          .map(
            (purchaseRequest) =>
              `${purchaseRequest.reference} · ${purchaseRequest.status}`,
          ),
      ],
    ];
  }

  if (currentUser.role === 'teacher') {
    const mySupplyRequests = state.supplyRequests.filter(
      (supplyRequest) => supplyRequest.requesterId === currentUser.id,
    );
    const myFulfilledRequests = mySupplyRequests.filter(
      (supplyRequest) => supplyRequest.status === 'fulfilled',
    );

    return [
      [
        'Recent requests',
        mySupplyRequests
          .slice(0, 5)
          .map(
            (supplyRequest) =>
              `${supplyRequest.reference} · ${supplyRequest.department} · ${supplyRequest.status}`,
          ),
      ],
      [
        'Received materials',
        myFulfilledRequests.flatMap((supplyRequest) =>
          supplyRequest.items.map((requestedItem) => {
            const stockItem = state.items.find(
              (item) => item.id === requestedItem.itemId,
            );
            return `${stockItem?.name} · ${requestedItem.quantity} · ${supplyRequest.issuedAt}`;
          }),
        ),
      ],
    ];
  }

  if (currentUser.role === 'supplier') {
    const requestsForMe = state.consultations.filter(
      (consultation) =>
        consultation.status === 'open' &&
        consultation.supplierIds.includes(state.currentSupplierId),
    );
    const myOffers = state.offers.filter(
      (offer) => offer.supplierId === state.currentSupplierId,
    );

    return [
      [
        'Incoming quotation requests',
        requestsForMe.map(
          (consultation) =>
            `${consultation.reference} · deadline ${consultation.deadline}`,
        ),
      ],
      [
        'Recent offers',
        myOffers.map(
          (offer) =>
            `${offer.reference} · ${formatMoney(offer.totalAmount)} · ${offer.status}`,
        ),
      ],
    ];
  }

  const assignedRoute = state.routes.find(
    (route) =>
      route.driverId === currentUser.id && route.status === 'approved',
  );
  const assignedVehicle = state.vehicles.find(
    (vehicle) => vehicle.id === assignedRoute?.vehicleId,
  );
  const myJourneys = state.journeys.filter(
    (journey) => journey.driverId === currentUser.id,
  );
  const myReports = state.driverReports.filter(
    (report) => report.driverId === currentUser.id,
  );

  return [
    [
      'Today’s transport schedule',
      assignedRoute
        ? [`${assignedRoute.name} · ${assignedRoute.scheduledDeparture}–${assignedRoute.scheduledArrival}`]
        : [],
    ],
    [
      'Vehicle and passengers',
      assignedRoute
        ? [
          `${assignedVehicle?.registration} · ${assignedRoute.studentIds.length}/${assignedVehicle?.capacity} passengers`,
        ]
        : [],
    ],
    [
      'Journey history',
      myJourneys
        .slice(0, 4)
        .map((journey) => `${journey.date} · ${journey.status}`),
    ],
    [
      'Recent reports',
      myReports
        .slice(0, 4)
        .map((report) => `${report.reference} · ${report.status}`),
    ],
  ];
}

function getNextStep(state, currentUser) {
  if (currentUser.role === 'principal') {
    const pendingPr = state.purchaseRequests.filter((r) => r.status === 'pending_approval').length;
    if (pendingPr > 0) {
      return {
        message: `${pendingPr} purchase ${pendingPr === 1 ? 'request needs' : 'requests need'} your approval.`,
        label: 'Review requests',
        to: '/principal/procurement',
      };
    }
    const pendingTr = state.transportRequests.filter((r) => r.status === 'pending').length;
    if (pendingTr > 0) {
      return {
        message: `${pendingTr} student transport ${pendingTr === 1 ? 'request is' : 'requests are'} waiting for a decision.`,
        label: 'Review transport',
        to: '/principal/transportation',
      };
    }
    const openReports = state.driverReports.filter((r) => r.status !== 'resolved').length;
    if (openReports > 0) {
      return {
        message: `${openReports} driver ${openReports === 1 ? 'report needs' : 'reports need'} your attention.`,
        label: 'View reports',
        to: '/principal/transportation',
      };
    }
    return { message: 'All caught up — nothing waiting for your approval.', label: null, to: null };
  }

  if (currentUser.role === 'inventory_manager') {
    const pendingSr = state.supplyRequests.filter((r) => r.status === 'pending').length;
    if (pendingSr > 0) {
      return {
        message: `${pendingSr} department supply ${pendingSr === 1 ? 'request is' : 'requests are'} ready to fulfill.`,
        label: 'Issue supplies',
        to: '/inventory/stock',
      };
    }
    const approvedPr = state.purchaseRequests.filter(
      (pr) => pr.status === 'approved' && !state.consultations.some((c) => c.purchaseRequestId === pr.id),
    ).length;
    if (approvedPr > 0) {
      return {
        message: `${approvedPr} approved purchase ${approvedPr === 1 ? 'request is' : 'requests are'} ready for supplier consultation.`,
        label: 'Create consultation',
        to: '/inventory/procurement',
      };
    }
    return { message: 'All caught up — stock and procurement are up to date.', label: null, to: null };
  }

  if (currentUser.role === 'teacher') {
    const pending = state.supplyRequests.filter(
      (r) => r.requesterId === currentUser.id && r.status === 'pending',
    ).length;
    return {
      message: pending > 0
        ? `You have ${pending} pending supply ${pending === 1 ? 'request' : 'requests'} awaiting fulfillment.`
        : 'Need classroom or lab materials? Submit a new request in seconds.',
      label: 'Go to Supply Requests',
      to: '/teacher/requests',
    };
  }

  if (currentUser.role === 'supplier') {
    const myOffers = state.offers.filter((o) => o.supplierId === state.currentSupplierId);
    const awaitingQuote = state.consultations.filter(
      (c) =>
        c.status === 'open' &&
        c.supplierIds.includes(state.currentSupplierId) &&
        !myOffers.some((o) => o.consultationId === c.id),
    ).length;
    return awaitingQuote > 0
      ? {
          message: `${awaitingQuote} quotation ${awaitingQuote === 1 ? 'request needs' : 'requests need'} your offer.`,
          label: 'Submit offer',
          to: '/supplier/quotations',
        }
      : { message: 'All caught up — no open quotation requests waiting for your response.', label: null, to: null };
  }

  const assignedRoute = state.routes.find(
    (r) => r.driverId === currentUser.id && r.status === 'approved',
  );
  const activeJourney = state.journeys.find(
    (j) => j.routeId === assignedRoute?.id && j.driverId === currentUser.id && j.status !== 'completed',
  );
  if (activeJourney) {
    return {
      message:
        activeJourney.status === 'in_progress'
          ? `Journey on ${assignedRoute?.name} is currently in progress.`
          : `Next journey on ${assignedRoute?.name} is scheduled for ${activeJourney.date}.`,
      label: 'Open My Route',
      to: '/driver/route',
    };
  }
  return { message: 'All caught up — no active journeys scheduled right now.', label: null, to: null };
}

export function DashboardPage() {
  const { state } = useApp();
  const currentUser = state.actors.find(
    (user) => user.id === state.currentActorId,
  );
  const summaryCards = getDashboardStats(state, currentUser);
  const dashboardSections = getDashboardSections(state, currentUser);
  const nextStep = getNextStep(state, currentUser);

  return (
    <div className="dashboard-page">
      <StatCards
        items={summaryCards.map(([label, value]) => ({ label, value }))}
      />
      <Card className="glass glass-card next-step-banner">
        <CardContent className="next-step-banner__content">
          <div>
            <p className="next-step-banner__eyebrow">
              Next step
            </p>
            <p className="next-step-banner__message">{nextStep.message}</p>
          </div>
          {nextStep.label && nextStep.to && (
            <Link
              className={buttonVariants({ className: 'button--primary dark-glass', variant: 'default' })}
              to={nextStep.to}
            >
              {nextStep.label}
            </Link>
          )}
        </CardContent>
      </Card>
      <div className="dashboard-sections">
        {dashboardSections.map(([heading, rows]) => (
          <Card className="glass glass-card list-card" key={heading}>
            <CardHeader className="list-card__header">
              <CardTitle className="list-card__title">{heading}</CardTitle>
            </CardHeader>
            <CardContent className="list-card__content">
              {rows.length ? (
                <ul className="list-card__rows">
                  {rows.map((row, index) => (
                    <li className="list-card__row" key={`${heading}-${index}`}>
                      {row}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="list-card__empty">Nothing to review right now.</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
