import mysql from 'mysql2/promise';

import { actors as defaultActors, createSchoolData } from './data/schoolData.js';
import { SCHEMA_SQL } from './schema.js';

const DEMO_PASSWORD_HASH = '$2b$12$hAMvkH4mVG9e7Jr0hjcwWuy56zQs48n8vIrT/R6QomFrF3EnnhyCu';

let pool = null;
let initPromise = null;

export function isDbConfigured() {
  return Boolean(process.env.DATABASE_URL || process.env.MYSQL_HOST);
}

function getTargetInfo() {
  if (process.env.DATABASE_URL) {
    try {
      const parsed = new URL(process.env.DATABASE_URL);
      return { source: 'DATABASE_URL', host: parsed.hostname, port: parsed.port || '3306' };
    } catch {
      return { source: 'DATABASE_URL', host: 'invalid-url', port: 'unknown' };
    }
  }
  return {
    source: 'MYSQL_HOST',
    host: process.env.MYSQL_HOST || 'localhost',
    port: String(process.env.MYSQL_PORT || 3306),
  };
}

export function getPool() {
  if (pool) return pool;

  if (process.env.DATABASE_URL) {
    const isLocal =
      process.env.DATABASE_URL.includes('localhost') ||
      process.env.DATABASE_URL.includes('127.0.0.1');
    pool = mysql.createPool({
      uri: process.env.DATABASE_URL,
      multipleStatements: true,
      connectTimeout: 20000,
      ...(isLocal ? {} : { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true } }),
    });
  } else {
    pool = mysql.createPool({
      host: process.env.MYSQL_HOST || 'localhost',
      port: Number(process.env.MYSQL_PORT || 3306),
      user: process.env.MYSQL_USER || 'root',
      password: process.env.MYSQL_PASSWORD || '',
      database: process.env.MYSQL_DATABASE || 'school_management',
      multipleStatements: true,
      connectTimeout: 20000,
    });
  }
  return pool;
}

function parseJson(value, fallback = []) {
  if (Array.isArray(value) || (value && typeof value === 'object')) return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

// Create tables and seed demo data once if actors table is empty
export async function initDb() {
  if (!isDbConfigured()) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      const db = getPool();
      await db.query(SCHEMA_SQL);

      const [rows] = await db.query('SELECT COUNT(*) AS count FROM actors');
      if (rows[0].count === 0) {
        const seed = createSchoolData();
        for (const actor of seed.actors) {
          await db.query(
            'INSERT INTO actors (id, role, name, email, password_hash) VALUES (?, ?, ?, ?, ?)',
            [actor.id, actor.role, actor.name, actor.email, DEMO_PASSWORD_HASH],
          );
        }
        await saveSchoolData(seed);
      }
    } catch (error) {
      initPromise = null;
      console.error(JSON.stringify({ event: 'db_init_failed', ...getTargetInfo(), code: error?.code }));
      throw error;
    }
  })();

  return initPromise;
}

export async function findActorByEmail(email) {
  const db = getPool();
  const [rows] = await db.query(
    'SELECT id, role, name, email, password_hash FROM actors WHERE LOWER(email) = ?',
    [email.toLowerCase()],
  );
  if (!rows[0]) return null;
  const meta = defaultActors.find((a) => a.id === rows[0].id);
  return { ...rows[0], title: meta?.title || rows[0].role };
}

export async function findActorById(id) {
  const db = getPool();
  const [rows] = await db.query(
    'SELECT id, role, name, email FROM actors WHERE id = ?',
    [id],
  );
  if (!rows[0]) return null;
  const meta = defaultActors.find((a) => a.id === rows[0].id);
  return { ...rows[0], title: meta?.title || rows[0].role };
}

// Read all 16 tables into the exact shape the frontend expects
export async function loadSchoolData() {
  const db = getPool();
  const [
    [actorRows],
    [classRows],
    [studentRows],
    [supplierRows],
    [itemRows],
    [movementRows],
    [supplyReqRows],
    [purchaseReqRows],
    [consultationRows],
    [offerRows],
    [poRows],
    [vehicleRows],
    [transportReqRows],
    [routeRows],
    [journeyRows],
    [reportRows],
  ] = await Promise.all([
    db.query('SELECT id, role, name, email FROM actors'),
    db.query('SELECT id, name, academic_year FROM classes'),
    db.query('SELECT id, first_name, last_name, class_id, guardian_phone FROM students'),
    db.query('SELECT id, name, email, phone FROM suppliers'),
    db.query('SELECT id, code, name, category, unit, quantity, min_stock, price, location FROM items'),
    db.query('SELECT id, ref, item_id, type, quantity, date, party FROM movements'),
    db.query('SELECT id, ref, requester_id, department, reason, items, status, created_at FROM supply_requests'),
    db.query('SELECT id, ref, justification, items, total, status, decision_note, created_at FROM purchase_requests'),
    db.query('SELECT id, ref, purchase_request_id, supplier_ids, deadline, status FROM consultations'),
    db.query('SELECT id, ref, consultation_id, supplier_id, items, total, delivery_days, status, notes FROM offers'),
    db.query('SELECT id, ref, offer_id, supplier_id, items, expected_date, status FROM purchase_orders'),
    db.query('SELECT id, registration, capacity, condition_status, driver_id FROM vehicles'),
    db.query('SELECT id, ref, student_id, description, status, created_at FROM transport_requests'),
    db.query('SELECT id, ref, name, vehicle_id, driver_id, stops, student_ids, departure, arrival, status FROM routes'),
    db.query('SELECT id, route_id, driver_id, date, actual_departure, actual_arrival, status FROM journeys'),
    db.query('SELECT id, ref, driver_id, vehicle_id, type, description, status, admin_note, date FROM driver_reports'),
  ]);

  const actors = actorRows.map((row) => {
    const meta = defaultActors.find((a) => a.id === row.id);
    return {
      id: row.id,
      role: row.role,
      name: row.name,
      email: row.email,
      title: meta?.title || row.role,
      description: meta?.description || '',
    };
  });

  const classes = classRows.map((r) => ({
    id: r.id,
    name: r.name,
    academicYear: r.academic_year,
  }));

  const academicYear = classes[0]?.academicYear || '2026–2027';

  const routes = routeRows.map((r) => ({
    id: r.id,
    reference: r.ref,
    name: r.name,
    vehicleId: r.vehicle_id,
    driverId: r.driver_id,
    stops: parseJson(r.stops),
    studentIds: parseJson(r.student_ids),
    scheduledDeparture: r.departure,
    scheduledArrival: r.arrival,
    status: r.status,
  }));

  const offers = offerRows.map((r) => ({
    id: r.id,
    reference: r.ref,
    consultationId: r.consultation_id,
    supplierId: r.supplier_id,
    items: parseJson(r.items),
    totalAmount: Number(r.total),
    deliveryDays: r.delivery_days,
    status: r.status,
    commercialNotes: r.notes || '',
  }));

  const consultations = consultationRows.map((r) => ({
    id: r.id,
    reference: r.ref,
    purchaseRequestId: r.purchase_request_id,
    supplierIds: parseJson(r.supplier_ids),
    deadline: r.deadline,
    status: r.status,
  }));

  return {
    academicYear,
    actors,
    suppliers: supplierRows,
    classes,
    students: studentRows.map((r) => ({
      id: r.id,
      firstName: r.first_name,
      lastName: r.last_name,
      classId: r.class_id,
      academicYear,
      guardianPhone: r.guardian_phone || '',
    })),
    items: itemRows.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      category: r.category,
      unit: r.unit,
      quantity: r.quantity,
      minimumStock: r.min_stock,
      purchasePrice: Number(r.price),
      location: r.location,
    })),
    movements: movementRows.map((r) => ({
      id: r.id,
      reference: r.ref,
      itemId: r.item_id,
      type: r.type,
      quantity: r.quantity,
      date: r.date,
      recipient: r.type === 'issue' || r.type === 'return' ? r.party : null,
      source: r.type === 'delivery' || r.type === 'transfer' ? r.party : null,
      destination: null,
    })),
    supplyRequests: supplyReqRows.map((r) => ({
      id: r.id,
      reference: r.ref,
      requesterId: r.requester_id,
      requesterName: actors.find((a) => a.id === r.requester_id)?.name || 'Teacher',
      department: r.department,
      reason: r.reason,
      items: parseJson(r.items),
      status: r.status,
      createdAt: r.created_at,
    })),
    purchaseRequests: purchaseReqRows.map((r) => ({
      id: r.id,
      reference: r.ref,
      justification: r.justification,
      items: parseJson(r.items),
      estimatedTotal: Number(r.total),
      status: r.status,
      decisionNote: r.decision_note || '',
      createdAt: r.created_at,
    })),
    consultations,
    offers,
    purchaseOrders: poRows.map((r) => {
      const offer = offers.find((o) => o.id === r.offer_id);
      const consultation = consultations.find((c) => c.id === offer?.consultationId);
      return {
        id: r.id,
        reference: r.ref,
        purchaseRequestId: consultation?.purchaseRequestId || null,
        offerId: r.offer_id,
        supplierId: r.supplier_id,
        items: parseJson(r.items),
        expectedDeliveryDate: r.expected_date,
        status: r.status,
      };
    }),
    vehicles: vehicleRows.map((r) => ({
      id: r.id,
      registration: r.registration,
      capacity: r.capacity,
      condition: r.condition_status,
      driverId: r.driver_id,
    })),
    transportRequests: transportReqRows.map((r) => ({
      id: r.id,
      reference: r.ref,
      studentId: r.student_id,
      description: r.description,
      status: r.status,
      requestedAt: r.created_at,
    })),
    routes,
    journeys: journeyRows.map((r) => {
      const route = routes.find((rt) => rt.id === r.route_id);
      return {
        id: r.id,
        routeId: r.route_id,
        vehicleId: route?.vehicleId || null,
        driverId: r.driver_id,
        date: r.date,
        scheduledDeparture: route?.scheduledDeparture || '',
        scheduledArrival: route?.scheduledArrival || '',
        actualDeparture: r.actual_departure,
        actualArrival: r.actual_arrival,
        status: r.status,
      };
    }),
    driverReports: reportRows.map((r) => ({
      id: r.id,
      reference: r.ref,
      driverId: r.driver_id,
      vehicleId: r.vehicle_id,
      type: r.type,
      description: r.description,
      status: r.status,
      administrativeNote: r.admin_note || '',
      date: r.date,
    })),
  };
}

// Helper to upsert rows into any table cleanly
async function upsert(db, table, columns, rows) {
  if (!rows.length) return;
  const placeholders = columns.map(() => '?').join(', ');
  const updates = columns.slice(1).map((col) => `${col} = VALUES(${col})`).join(', ');
  const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${updates}`;
  for (const row of rows) {
    await db.query(sql, row);
  }
}

// Persist all schoolData tables to MySQL
export async function saveSchoolData(data) {
  const db = getPool();

  await upsert(db, 'classes', ['id', 'name', 'academic_year'],
    data.classes.map((c) => [c.id, c.name, c.academicYear]));

  await upsert(db, 'suppliers', ['id', 'name', 'email', 'phone'],
    data.suppliers.map((s) => [s.id, s.name, s.email || '', s.phone || '']));

  await upsert(db, 'students', ['id', 'first_name', 'last_name', 'class_id', 'guardian_phone'],
    data.students.map((s) => [s.id, s.firstName, s.lastName, s.classId, s.guardianPhone || '']));

  await upsert(db, 'items', ['id', 'code', 'name', 'category', 'unit', 'quantity', 'min_stock', 'price', 'location'],
    data.items.map((i) => [i.id, i.code, i.name, i.category, i.unit, i.quantity, i.minimumStock, i.purchasePrice || 0, i.location]));

  await upsert(db, 'movements', ['id', 'ref', 'item_id', 'type', 'quantity', 'date', 'party'],
    data.movements.map((m) => [m.id, m.reference, m.itemId, m.type, m.quantity, m.date, m.recipient || m.source || m.destination || null]));

  await upsert(db, 'supply_requests', ['id', 'ref', 'requester_id', 'department', 'reason', 'items', 'status', 'created_at'],
    data.supplyRequests.map((r) => [r.id, r.reference, r.requesterId, r.department, r.reason, JSON.stringify(r.items), r.status, r.createdAt]));

  await upsert(db, 'purchase_requests', ['id', 'ref', 'justification', 'items', 'total', 'status', 'decision_note', 'created_at'],
    data.purchaseRequests.map((r) => [r.id, r.reference, r.justification, JSON.stringify(r.items), r.estimatedTotal, r.status, r.decisionNote || '', r.createdAt]));

  await upsert(db, 'consultations', ['id', 'ref', 'purchase_request_id', 'supplier_ids', 'deadline', 'status'],
    data.consultations.map((c) => [c.id, c.reference, c.purchaseRequestId, JSON.stringify(c.supplierIds), c.deadline, c.status]));

  await upsert(db, 'offers', ['id', 'ref', 'consultation_id', 'supplier_id', 'items', 'total', 'delivery_days', 'status', 'notes'],
    data.offers.map((o) => [o.id, o.reference, o.consultationId, o.supplierId, JSON.stringify(o.items), o.totalAmount, o.deliveryDays, o.status, o.commercialNotes || '']));

  await upsert(db, 'purchase_orders', ['id', 'ref', 'offer_id', 'supplier_id', 'items', 'expected_date', 'status'],
    data.purchaseOrders.map((p) => [p.id, p.reference, p.offerId, p.supplierId, JSON.stringify(p.items), p.expectedDeliveryDate, p.status]));

  await upsert(db, 'vehicles', ['id', 'registration', 'capacity', 'condition_status', 'driver_id'],
    data.vehicles.map((v) => [v.id, v.registration, v.capacity, v.condition, v.driverId || null]));

  await upsert(db, 'transport_requests', ['id', 'ref', 'student_id', 'description', 'status', 'created_at'],
    data.transportRequests.map((t) => [t.id, t.reference, t.studentId, t.description, t.status, t.requestedAt]));

  await upsert(db, 'routes', ['id', 'ref', 'name', 'vehicle_id', 'driver_id', 'stops', 'student_ids', 'departure', 'arrival', 'status'],
    data.routes.map((r) => [r.id, r.reference, r.name, r.vehicleId, r.driverId || null, JSON.stringify(r.stops), JSON.stringify(r.studentIds), r.scheduledDeparture, r.scheduledArrival, r.status]));

  await upsert(db, 'journeys', ['id', 'route_id', 'driver_id', 'date', 'actual_departure', 'actual_arrival', 'status'],
    data.journeys.map((j) => [j.id, j.routeId, j.driverId, j.date, j.actualDeparture || null, j.actualArrival || null, j.status]));

  await upsert(db, 'driver_reports', ['id', 'ref', 'driver_id', 'vehicle_id', 'type', 'description', 'status', 'admin_note', 'date'],
    data.driverReports.map((d) => [d.id, d.reference, d.driverId, d.vehicleId || null, d.type, d.description, d.status, d.administrativeNote || '', d.date]));
}
