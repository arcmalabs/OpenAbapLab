import type { SyntheticDatabase, SqlRow } from './types';

/**
 * Datos 100% sintéticos y ficticios diseñados desde cero para el laboratorio.
 * No utiliza esquemas, nombres de tablas ni datos propietarios de SAP.
 * Cero PII, cero credenciales, cero identificadores reales.
 */
export function createSeedDatabase(): SyntheticDatabase {
  return {
    zlab_customers: [
      { customer_id: 'CUST-001', company_name: 'Norte Logística Demo S.A.', country: 'ES', tier: 'ENTERPRISE', credit_limit: 50000 },
      { customer_id: 'CUST-002', company_name: 'Andes Manufactura Lab', country: 'CL', tier: 'STANDARD', credit_limit: 25000 },
      { customer_id: 'CUST-003', company_name: 'Atlántico Energía Ficticia', country: 'MX', tier: 'ENTERPRISE', credit_limit: 80000 },
      { customer_id: 'CUST-004', company_name: 'Soluciones Delta Sandbox', country: 'CO', tier: 'STARTUP', credit_limit: 12000 },
    ],
    zlab_products: [
      { product_id: 'PRD-101', sku: 'SENS-IND-01', name: 'Sensor Térmico Industrial Lab', category: 'HARDWARE', unit_price: 240, currency: 'EUR', stock: 85 },
      { product_id: 'PRD-102', sku: 'VALV-CTRL-04', name: 'Válvula de Control Modular', category: 'HARDWARE', unit_price: 680, currency: 'EUR', stock: 32 },
      { product_id: 'PRD-103', sku: 'MOD-TELEM-09', name: 'Módulo de Telemetría Abierta', category: 'IOT', unit_price: 415, currency: 'EUR', stock: 54 },
      { product_id: 'PRD-104', sku: 'KIT-CALIB-02', name: 'Kit de Calibración Estándar', category: 'SERVICIOS', unit_price: 150, currency: 'EUR', stock: 120 },
    ],
    zlab_orders: [
      { order_id: 'ORD-1001', customer_id: 'CUST-001', product_id: 'PRD-101', quantity: 10, net_amount: 2400, currency: 'EUR', status: 'APPROVED', created_on: '2026-10-12' },
      { order_id: 'ORD-1002', customer_id: 'CUST-002', product_id: 'PRD-102', quantity: 4, net_amount: 2720, currency: 'EUR', status: 'PENDING', created_on: '2026-10-18' },
      { order_id: 'ORD-1003', customer_id: 'CUST-003', product_id: 'PRD-103', quantity: 12, net_amount: 4980, currency: 'EUR', status: 'APPROVED', created_on: '2026-10-25' },
      { order_id: 'ORD-1004', customer_id: 'CUST-001', product_id: 'PRD-104', quantity: 6, net_amount: 900, currency: 'EUR', status: 'DRAFT', created_on: '2026-11-02' },
      { order_id: 'ORD-1005', customer_id: 'CUST-004', product_id: 'PRD-101', quantity: 5, net_amount: 1200, currency: 'EUR', status: 'CANCELLED', created_on: '2026-11-05' },
    ],
  };
}

const FORBIDDEN_DB_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizeRow(row: SqlRow): SqlRow {
  const clean: SqlRow = {};
  if (!row || typeof row !== 'object') return clean;
  for (const k of Object.keys(row)) {
    if (FORBIDDEN_DB_KEYS.has(k)) continue;
    clean[k] = row[k];
  }
  return clean;
}

export function cloneDatabase(db: SyntheticDatabase): SyntheticDatabase {
  const cloned = {} as SyntheticDatabase;
  if (!db || typeof db !== 'object') return cloned;
  for (const key of Object.keys(db)) {
    if (FORBIDDEN_DB_KEYS.has(key)) continue;
    const rows = db[key];
    cloned[key] = Array.isArray(rows) ? rows.map((r) => sanitizeRow(r)) : [];
  }
  return cloned;
}

// Shared in-memory singleton for the OpenABAP browser runtime (isolated per student & resettable)
const globalForDb = globalThis as typeof globalThis & { __openabapLiveDb?: SyntheticDatabase };
function getStore(): SyntheticDatabase {
  if (!globalForDb.__openabapLiveDb) {
    globalForDb.__openabapLiveDb = createSeedDatabase();
  }
  return globalForDb.__openabapLiveDb;
}

export function getLiveDatabase(): SyntheticDatabase {
  return getStore();
}

export function resetLiveDatabase(): SyntheticDatabase {
  globalForDb.__openabapLiveDb = createSeedDatabase();
  return cloneDatabase(globalForDb.__openabapLiveDb);
}

export function setLiveDatabase(db: SyntheticDatabase): void {
  globalForDb.__openabapLiveDb = cloneDatabase(db);
}

const MAX_TABLES = 35;
const MAX_ROWS_PER_TABLE = 200;

export function ensureTableInDatabase(tableName: string, initialRows: SqlRow[] = []): void {
  const db = getStore();
  const key = tableName.toLowerCase();
  if (FORBIDDEN_DB_KEYS.has(key)) {
    throw new Error('Nombre de tabla no permitido en el sandbox.');
  }
  if (!Object.prototype.hasOwnProperty.call(db, key)) {
    if (Object.keys(db).length >= MAX_TABLES) {
      throw new Error(`Límite máximo de ${MAX_TABLES} tablas en memoria alcanzado en el sandbox.`);
    }
    db[key] = initialRows.slice(0, MAX_ROWS_PER_TABLE).map((r) => sanitizeRow(r));
  }
}

export function insertTableRow(tableName: string, row: SqlRow, keyField?: string): SqlRow {
  const db = getStore();
  const key = tableName.toLowerCase();
  if (FORBIDDEN_DB_KEYS.has(key)) {
    throw new Error('Nombre de tabla no permitido en el sandbox.');
  }
  const safeRow = sanitizeRow(row);
  if (!Object.prototype.hasOwnProperty.call(db, key)) {
    if (Object.keys(db).length >= MAX_TABLES) {
      throw new Error(`Límite máximo de ${MAX_TABLES} tablas en memoria alcanzado en el sandbox.`);
    }
    db[key] = [];
  }
  const rows = db[key];
  if (keyField && !FORBIDDEN_DB_KEYS.has(keyField) && Object.prototype.hasOwnProperty.call(safeRow, keyField) && safeRow[keyField] !== undefined) {
    const idx = rows.findIndex(
      (r) =>
        Object.prototype.hasOwnProperty.call(r, keyField) &&
        String(r[keyField]).toUpperCase() === String(safeRow[keyField]).toUpperCase()
    );
    if (idx >= 0) {
      rows[idx] = { ...rows[idx], ...safeRow };
      return rows[idx];
    }
  }
  if (rows.length >= MAX_ROWS_PER_TABLE) {
    throw new Error(
      `La tabla ${tableName.toUpperCase()} alcanzó el límite seguro de ${MAX_ROWS_PER_TABLE} registros en el sandbox.`
    );
  }
  rows.push(safeRow);
  return safeRow;
}

export function deleteTableRow(tableName: string, keyField: string, keyValue: string): boolean {
  const db = getStore();
  const key = tableName.toLowerCase();
  if (FORBIDDEN_DB_KEYS.has(key) || FORBIDDEN_DB_KEYS.has(keyField)) return false;
  if (!Object.prototype.hasOwnProperty.call(db, key)) return false;
  const rows = db[key];
  if (!rows) return false;
  const before = rows.length;
  db[key] = rows.filter(
    (r) =>
      !Object.prototype.hasOwnProperty.call(r, keyField) ||
      String(r[keyField]).toUpperCase() !== String(keyValue).toUpperCase()
  );
  return db[key].length < before;
}

export function insertOrderRow(row: SqlRow): SqlRow {
  return insertTableRow('zlab_orders', row, 'order_id');
}

export function deleteOrderRow(orderId: string): boolean {
  return deleteTableRow('zlab_orders', 'order_id', orderId);
}
