// ──────────────────────────────────────────────────────────────
// In-memory action handlers
//
// There is NO database. Every handler mutates the schoolData
// object that lives in server memory. Changes are lost when
// the server restarts (Vercel cold starts, redeploy, etc.).
//
// The pattern is always:  mutate schoolData → return schoolData
// The frontend receives { data: schoolData, message: '...' }
// and refreshes its local state from the response.
// ──────────────────────────────────────────────────────────────

let counter = 1000;
function nextId(prefix) {
  counter += 1;
  return `${prefix}-${counter}`;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function nextRef(prefix, list) {
  const year = new Date().getFullYear();
  const num = String(list.length + 1).padStart(3, '0');
  return `${prefix}-${year}-${num}`;
}

// ── Main dispatcher ─────────────────────────────────────────

export function handleAction(type, payload, schoolData, hasDb = false) {
  const handler = handlers[type];
  if (!handler) {
    return { error: `Unknown action type: ${type}` };
  }
  try {
    const message = handler(payload, schoolData);
    return {
      data: schoolData,
      message: hasDb
        ? message
        : `${message}  ⚠️ No database — changes reset on server restart.`,
    };
  } catch (error) {
    return { error: error.message };
  }
}

// ── Individual handlers ─────────────────────────────────────

const handlers = {

  // ─── School Records ───────────────────────────────────────

  ADD_STUDENT(payload, data) {
    if (data.students.some((s) => s.id === payload.id)) {
      throw new Error(`Student ${payload.id} already exists.`);
    }
    data.students.push({
      id: payload.id,
      firstName: payload.firstName,
      lastName: payload.lastName,
      classId: payload.classId,
      academicYear: payload.academicYear || data.academicYear,
      guardianName: payload.guardianName || '',
      guardianPhone: payload.guardianPhone || '',
    });
    return `Student ${payload.firstName} ${payload.lastName} registered.`;
  },

  UPDATE_STUDENT(payload, data) {
    const student = data.students.find((s) => s.id === (payload.originalId || payload.id));
    if (!student) throw new Error('Student not found.');
    Object.assign(student, {
      id: payload.id,
      firstName: payload.firstName,
      lastName: payload.lastName,
      classId: payload.classId,
      academicYear: payload.academicYear || student.academicYear,
      guardianName: payload.guardianName ?? student.guardianName,
      guardianPhone: payload.guardianPhone ?? student.guardianPhone,
    });
    return `Student ${student.firstName} ${student.lastName} updated.`;
  },

  CHANGE_STUDENT_CLASS(payload, data) {
    const student = data.students.find((s) => s.id === payload.studentId);
    if (!student) throw new Error('Student not found.');
    const cls = data.classes.find((c) => c.id === payload.classId);
    if (!cls) throw new Error('Class not found.');
    student.classId = payload.classId;
    return `${student.firstName} moved to ${cls.name}.`;
  },

  // ─── Supply Requests (teacher) ────────────────────────────

  CREATE_SUPPLY_REQUEST(payload, data) {
    const actor = data.actors.find((a) => a.role === 'teacher');
    const ref = nextRef('SR', data.supplyRequests);
    data.supplyRequests.push({
      id: nextId('sreq'),
      reference: ref,
      requesterId: actor?.id || 'teacher',
      requesterName: actor?.name || 'Teacher',
      department: payload.department,
      createdAt: today(),
      reason: payload.reason,
      status: 'pending',
      issuedAt: null,
      items: payload.items,
    });
    return `Supply request ${ref} created.`;
  },

  FULFILL_SUPPLY_REQUEST(payload, data) {
    const request = data.supplyRequests.find((r) => r.id === payload.requestId);
    if (!request) throw new Error('Supply request not found.');
    if (request.status !== 'pending') throw new Error('Only pending requests can be fulfilled.');

    for (const line of request.items) {
      const item = data.items.find((i) => i.id === line.itemId);
      if (!item) throw new Error(`Item ${line.itemId} not found in inventory.`);
      if (item.quantity < line.quantity) {
        throw new Error(`Not enough ${item.name}: need ${line.quantity}, have ${item.quantity}.`);
      }
    }

    for (const line of request.items) {
      const item = data.items.find((i) => i.id === line.itemId);
      item.quantity -= line.quantity;
      data.movements.push({
        id: nextId('mov'),
        reference: nextRef('MV', data.movements),
        itemId: line.itemId,
        type: 'issue',
        quantity: line.quantity,
        date: today(),
        recipient: request.department,
      });
    }

    request.status = 'fulfilled';
    request.issuedAt = today();
    return `Materials issued for ${request.reference}.`;
  },

  // ─── Inventory Items ──────────────────────────────────────

  ADD_ITEM(payload, data) {
    const id = nextId('item');
    data.items.push({
      id,
      code: payload.code,
      name: payload.name,
      description: payload.description || '',
      category: payload.category,
      unit: payload.unit,
      supplierId: payload.supplierId || null,
      countryOfOrigin: payload.countryOfOrigin || '',
      quantity: payload.quantity || 0,
      minimumStock: payload.minimumStock || 0,
      purchasePrice: payload.purchasePrice || 0,
      location: payload.location,
    });
    return `Item ${payload.name} added to inventory.`;
  },

  UPDATE_ITEM(payload, data) {
    const item = data.items.find((i) => i.id === payload.id);
    if (!item) throw new Error('Item not found.');
    Object.assign(item, {
      code: payload.code ?? item.code,
      name: payload.name ?? item.name,
      description: payload.description ?? item.description,
      category: payload.category ?? item.category,
      unit: payload.unit ?? item.unit,
      supplierId: payload.supplierId ?? item.supplierId,
      countryOfOrigin: payload.countryOfOrigin ?? item.countryOfOrigin,
      quantity: payload.quantity ?? item.quantity,
      minimumStock: payload.minimumStock ?? item.minimumStock,
      purchasePrice: payload.purchasePrice ?? item.purchasePrice,
      location: payload.location ?? item.location,
    });
    return `Item ${item.name} updated.`;
  },

  // ─── Stock Movements ──────────────────────────────────────

  RECORD_STOCK_MOVEMENT(payload, data) {
    const item = data.items.find((i) => i.id === payload.itemId);
    if (!item) throw new Error('Item not found.');
    const qty = Number(payload.quantity);

    if (payload.type === 'delivery') {
      item.quantity += qty;
    } else if (payload.type === 'issue') {
      if (item.quantity < qty) throw new Error(`Not enough ${item.name} in stock.`);
      item.quantity -= qty;
    } else if (payload.type === 'return') {
      item.quantity += qty;
    }
    // transfer doesn't change total quantity

    const ref = nextRef('MV', data.movements);
    data.movements.push({
      id: nextId('mov'),
      reference: ref,
      itemId: payload.itemId,
      type: payload.type,
      quantity: qty,
      date: payload.date || today(),
      recipient: payload.recipient || null,
      source: payload.source || null,
      destination: payload.destination || null,
    });
    return `Stock movement ${ref} recorded.`;
  },

  // ─── Procurement ──────────────────────────────────────────

  CREATE_PURCHASE_REQUEST(payload, data) {
    const ref = nextRef('PR', data.purchaseRequests);
    const estimatedTotal = payload.items.reduce(
      (sum, line) => sum + Number(line.quantity) * Number(line.estimatedUnitPrice || 0),
      0,
    );
    data.purchaseRequests.push({
      id: nextId('pr'),
      reference: ref,
      requesterId: 'inventory_manager',
      createdAt: today(),
      justification: payload.justification,
      items: payload.items,
      estimatedTotal,
      status: 'pending_approval',
      decisionNote: '',
      decidedAt: null,
    });
    return `Purchase request ${ref} created.`;
  },

  DECIDE_PURCHASE_REQUEST(payload, data) {
    const request = data.purchaseRequests.find((r) => r.id === payload.requestId);
    if (!request) throw new Error('Purchase request not found.');
    if (request.status !== 'pending_approval') throw new Error('Only pending requests can be decided.');
    request.status = payload.status; // 'approved' or 'rejected'
    request.decisionNote = payload.decisionNote || (payload.status === 'approved' ? 'Approved for quotation.' : '');
    request.decidedAt = today();
    return `Purchase request ${request.reference} ${payload.status}.`;
  },

  // ─── Supplier Consultations ───────────────────────────────

  CREATE_CONSULTATION(payload, data) {
    const ref = nextRef('SC', data.consultations);
    data.consultations.push({
      id: nextId('con'),
      reference: ref,
      purchaseRequestId: payload.purchaseRequestId,
      supplierIds: payload.supplierIds,
      createdAt: today(),
      deadline: payload.deadline,
      status: 'pending_authorization',
    });
    return `Consultation ${ref} created, awaiting principal authorization.`;
  },

  AUTHORIZE_CONSULTATION(payload, data) {
    const consultation = data.consultations.find((c) => c.id === payload.consultationId);
    if (!consultation) throw new Error('Consultation not found.');
    consultation.status = 'open';
    return `Consultation ${consultation.reference} authorized and open to suppliers.`;
  },

  // ─── Supplier Offers ──────────────────────────────────────

  SUBMIT_OFFER(payload, data) {
    const ref = nextRef('OF', data.offers);
    const totalAmount = payload.items.reduce(
      (sum, line) => sum + Number(line.quantity) * Number(line.unitPrice),
      0,
    );
    data.offers.push({
      id: nextId('offer'),
      reference: ref,
      consultationId: payload.consultationId,
      supplierId: payload.supplierId,
      items: payload.items,
      totalAmount,
      deliveryDays: payload.deliveryDays,
      paymentTerms: payload.paymentTerms || '',
      warranty: payload.warranty || '',
      countryOfOrigin: payload.countryOfOrigin || '',
      validityDate: payload.validityDate,
      commercialNotes: payload.commercialNotes || '',
      submittedAt: today(),
      status: 'submitted',
    });
    return `Offer ${ref} submitted.`;
  },

  SELECT_OFFER(payload, data) {
    const offer = data.offers.find((o) => o.id === payload.offerId);
    if (!offer) throw new Error('Offer not found.');

    // Mark competing offers as not selected
    for (const other of data.offers) {
      if (other.consultationId === offer.consultationId && other.id !== offer.id) {
        other.status = 'not_selected';
      }
    }
    offer.status = 'selected';
    return `Offer ${offer.reference} selected.`;
  },

  // ─── Purchase Orders ──────────────────────────────────────

  CREATE_PURCHASE_ORDER(payload, data) {
    const offer = data.offers.find((o) => o.id === payload.offerId);
    if (!offer) throw new Error('Offer not found.');
    const ref = nextRef('PO', data.purchaseOrders);

    // Find the consultation to get the purchase request items with quantities
    const consultation = data.consultations.find((c) => c.id === offer.consultationId);
    const purchaseRequest = consultation
      ? data.purchaseRequests.find((r) => r.id === consultation.purchaseRequestId)
      : null;

    data.purchaseOrders.push({
      id: nextId('po'),
      reference: ref,
      purchaseRequestId: purchaseRequest?.id || null,
      offerId: offer.id,
      supplierId: offer.supplierId,
      createdAt: today(),
      expectedDeliveryDate: payload.expectedDeliveryDate,
      status: 'ordered',
      items: (purchaseRequest?.items || offer.items).map((line) => ({
        itemId: line.itemId,
        quantity: line.quantity,
        receivedQuantity: 0,
        unitPrice: offer.items.find((i) => i.itemId === line.itemId)?.unitPrice || 0,
      })),
    });
    return `Purchase order ${ref} created.`;
  },

  RECEIVE_ORDER(payload, data) {
    const order = data.purchaseOrders.find((o) => o.id === payload.orderId);
    if (!order) throw new Error('Order not found.');

    for (const received of payload.items) {
      const orderLine = order.items.find((line) => line.itemId === received.itemId);
      if (orderLine) {
        orderLine.receivedQuantity += Number(received.quantity);
      }
      // Add to inventory
      const item = data.items.find((i) => i.id === received.itemId);
      if (item) {
        item.quantity += Number(received.quantity);
      }
      // Record movement
      data.movements.push({
        id: nextId('mov'),
        reference: nextRef('MV', data.movements),
        itemId: received.itemId,
        type: 'delivery',
        quantity: Number(received.quantity),
        date: payload.date || today(),
        source: data.suppliers.find((s) => s.id === order.supplierId)?.name || 'Supplier',
      });
    }
    order.status = 'received';
    return `Order ${order.reference} received. Stock updated.`;
  },

  // ─── Transportation ───────────────────────────────────────

  ADD_VEHICLE(payload, data) {
    const id = nextId('vehicle');
    data.vehicles.push({
      id,
      registration: payload.registration,
      capacity: payload.capacity,
      mileage: payload.mileage || 0,
      condition: payload.condition || 'Good',
      driverId: payload.driverId || null,
    });
    return `Vehicle ${payload.registration} added.`;
  },

  UPDATE_VEHICLE(payload, data) {
    const vehicle = data.vehicles.find((v) => v.id === payload.id);
    if (!vehicle) throw new Error('Vehicle not found.');
    Object.assign(vehicle, {
      registration: payload.registration ?? vehicle.registration,
      capacity: payload.capacity ?? vehicle.capacity,
      mileage: payload.mileage ?? vehicle.mileage,
      condition: payload.condition ?? vehicle.condition,
      driverId: payload.driverId ?? vehicle.driverId,
    });
    return `Vehicle ${vehicle.registration} updated.`;
  },

  CREATE_ROUTE(payload, data) {
    const ref = nextRef('RT', data.routes);
    data.routes.push({
      id: nextId('route'),
      reference: ref,
      name: payload.name,
      vehicleId: payload.vehicleId,
      driverId: payload.driverId || null,
      stops: payload.stops || [],
      scheduledDeparture: payload.scheduledDeparture,
      scheduledArrival: payload.scheduledArrival,
      studentIds: payload.studentIds || [],
      status: 'draft',
    });
    return `Route ${payload.name} created as draft.`;
  },

  UPDATE_ROUTE(payload, data) {
    const route = data.routes.find((r) => r.id === payload.id);
    if (!route) throw new Error('Route not found.');
    Object.assign(route, {
      name: payload.name ?? route.name,
      vehicleId: payload.vehicleId ?? route.vehicleId,
      driverId: payload.driverId ?? route.driverId,
      stops: payload.stops ?? route.stops,
      scheduledDeparture: payload.scheduledDeparture ?? route.scheduledDeparture,
      scheduledArrival: payload.scheduledArrival ?? route.scheduledArrival,
      studentIds: payload.studentIds ?? route.studentIds,
    });
    return `Route ${route.name} updated.`;
  },

  APPROVE_ROUTE(payload, data) {
    const route = data.routes.find((r) => r.id === payload.routeId);
    if (!route) throw new Error('Route not found.');
    route.status = 'approved';
    return `Route ${route.name} approved.`;
  },

  DECIDE_TRANSPORT_REQUEST(payload, data) {
    const request = data.transportRequests.find((r) => r.id === payload.requestId);
    if (!request) throw new Error('Transport request not found.');
    request.status = payload.status; // 'approved' or 'rejected'
    return `Transport request ${request.reference} ${payload.status}.`;
  },

  // ─── Journeys ─────────────────────────────────────────────

  START_JOURNEY(payload, data) {
    const journey = data.journeys.find((j) => j.id === payload.journeyId);
    if (!journey) throw new Error('Journey not found.');
    if (journey.status !== 'scheduled') throw new Error('Only scheduled journeys can be started.');
    journey.status = 'in_progress';
    journey.actualDeparture = new Date().toTimeString().slice(0, 5);
    return 'Journey started.';
  },

  FINISH_JOURNEY(payload, data) {
    const journey = data.journeys.find((j) => j.id === payload.journeyId);
    if (!journey) throw new Error('Journey not found.');
    if (journey.status !== 'in_progress') throw new Error('Only in-progress journeys can be finished.');
    journey.status = 'completed';
    journey.actualArrival = new Date().toTimeString().slice(0, 5);
    return 'Journey completed.';
  },

  // ─── Driver Reports ───────────────────────────────────────

  REPORT_DRIVER_ISSUE(payload, data) {
    const ref = nextRef('DR', data.driverReports);
    data.driverReports.push({
      id: nextId('report'),
      reference: ref,
      driverId: payload.driverId || 'driver',
      vehicleId: payload.vehicleId || null,
      journeyId: payload.journeyId || null,
      type: payload.type, // 'incident' or 'maintenance'
      description: payload.description,
      problemType: payload.problemType || null,
      requestedIntervention: payload.requestedIntervention || null,
      date: today(),
      status: 'open',
      administrativeNote: '',
    });
    return `Report ${ref} filed.`;
  },

  UPDATE_DRIVER_REPORT(payload, data) {
    const report = data.driverReports.find((r) => r.id === payload.reportId);
    if (!report) throw new Error('Report not found.');
    report.status = payload.status || report.status;
    report.administrativeNote = payload.administrativeNote || report.administrativeNote;
    return `Report ${report.reference} updated.`;
  },
};
