import type {
  AuthCheckLogEntry,
  AuthObjectRule,
  AuthProfileDef,
  BdefDef,
  CdsViewDef,
  DdicDataElementDef,
  DdicDomainDef,
  DdicTableDef,
  MessageClassDef,
  RepoObjectType,
  ServiceBindingDef,
  SqlRow,
  SyntheticDatabase,
  TransportRequest,
  WorkbenchSnapshot,
} from './types';
import {
  cloneDatabase,
  deleteTableRow,
  ensureTableInDatabase,
  getLiveDatabase,
  insertTableRow,
  resetLiveDatabase,
} from './database';
import { DEFAULT_CDS_VIEWS, evaluateCdsView, parseCdsView } from './cds';

/**
 * OpenABAP Workbench Store (100% Open Source / Clean-Room):
 * Equivalente abierto a las capacidades principales de un entorno ABAP Developer Trial:
 * - Diccionario de Datos abierto (DDIC: tablas ZLAB_* creables en caliente)
 * - Open CDS View Entities (vistas declarativas con JOIN, CASE y GROUP BY)
 * - Service Bindings OData v4 (OASIS) con $metadata XML y Preview OpenUI5
 * - Organizador de Transportes (CTS abierto / paquete reproducible Git)
 */

export const DEFAULT_DDIC_TABLES: DdicTableDef[] = [
  {
    name: 'zlab_orders',
    packageName: 'ZLAB_SALES',
    description: 'Pedidos comerciales sintéticos del laboratorio (sin relación con tablas SAP).',
    custom: false,
    fields: [
      { name: 'order_id', dataType: 'CHAR', length: 12, isKey: true, notNull: true, description: 'ID único de pedido sintético' },
      { name: 'customer_id', dataType: 'CHAR', length: 12, isKey: false, notNull: true, description: 'Referencia a zlab_customers' },
      { name: 'product_id', dataType: 'CHAR', length: 12, isKey: false, notNull: true, description: 'Referencia a zlab_products' },
      { name: 'quantity', dataType: 'INT4', length: 10, isKey: false, notNull: true, description: 'Cantidad solicitada' },
      { name: 'net_amount', dataType: 'CURR', length: 15, isKey: false, notNull: true, description: 'Importe neto en divisa' },
      { name: 'currency', dataType: 'CHAR', length: 3, isKey: false, notNull: true, description: 'Código ISO divisa (EUR)' },
      { name: 'status', dataType: 'CHAR', length: 12, isKey: false, notNull: true, description: 'DRAFT | PENDING | APPROVED | CANCELLED' },
      { name: 'created_on', dataType: 'DATS', length: 10, isKey: false, notNull: true, description: 'Fecha ISO de creación sintética' },
    ],
  },
  {
    name: 'zlab_products',
    packageName: 'ZLAB_CORE',
    description: 'Catálogo sintético de productos industriales para pruebas ABAP SQL y CDS.',
    custom: false,
    fields: [
      { name: 'product_id', dataType: 'CHAR', length: 12, isKey: true, notNull: true, description: 'ID de producto sintético' },
      { name: 'sku', dataType: 'CHAR', length: 20, isKey: false, notNull: true, description: 'Código SKU de laboratorio' },
      { name: 'name', dataType: 'STRING', length: 80, isKey: false, notNull: true, description: 'Descripción del artículo' },
      { name: 'category', dataType: 'CHAR', length: 20, isKey: false, notNull: true, description: 'HARDWARE | IOT | SERVICIOS' },
      { name: 'unit_price', dataType: 'CURR', length: 15, isKey: false, notNull: true, description: 'Precio unitario' },
      { name: 'currency', dataType: 'CHAR', length: 3, isKey: false, notNull: true, description: 'Divisa' },
      { name: 'stock', dataType: 'INT4', length: 10, isKey: false, notNull: true, description: 'Unidades disponibles sintéticas' },
    ],
  },
  {
    name: 'zlab_customers',
    packageName: 'ZLAB_CORE',
    description: 'Maestro sintético de cuentas demo sin datos personales (0% PII).',
    custom: false,
    fields: [
      { name: 'customer_id', dataType: 'CHAR', length: 12, isKey: true, notNull: true, description: 'ID de cliente demo' },
      { name: 'company_name', dataType: 'STRING', length: 80, isKey: false, notNull: true, description: 'Razón social ficticia' },
      { name: 'country', dataType: 'CHAR', length: 2, isKey: false, notNull: true, description: 'Código ISO país' },
      { name: 'tier', dataType: 'CHAR', length: 16, isKey: false, notNull: true, description: 'ENTERPRISE | STANDARD | STARTUP' },
      { name: 'credit_limit', dataType: 'CURR', length: 15, isKey: false, notNull: true, description: 'Límite de crédito sintético' },
    ],
  },
];

export const DEFAULT_SERVICE_BINDINGS: ServiceBindingDef[] = [
  {
    id: 'srvb-orders-overview',
    name: 'ZLAB_UI_ORDER_OVERVIEW_O4',
    packageName: 'ZLAB_SALES',
    protocol: 'OData V4 (OASIS)',
    entityName: 'zlab_i_order_overview',
    sourceType: 'DDLS',
    endpoint: 'odata/v4/entity/zlab_i_order_overview',
    metadataUrl: 'odata/v4/$metadata',
    published: true,
    description: 'Servicio OData v4 abierto sobre la Open CDS View zlab_i_order_overview (pedidos enriquecidos con cliente).',
  },
  {
    id: 'srvb-sales-country',
    name: 'ZLAB_UI_SALES_ANALYTICS_O4',
    packageName: 'ZLAB_SALES',
    protocol: 'OData V4 (OASIS)',
    entityName: 'zlab_c_sales_by_country',
    sourceType: 'DDLS',
    endpoint: 'odata/v4/entity/zlab_c_sales_by_country',
    metadataUrl: 'odata/v4/$metadata',
    published: true,
    description: 'Endpoint analítico OData v4 con ventas agrupadas por país desde Open CDS.',
  },
  {
    id: 'srvb-orders-crud',
    name: 'ZLAB_API_ORDERS_O4',
    packageName: 'ZLAB_SALES',
    protocol: 'OData V4 (OASIS)',
    entityName: 'zlab_orders',
    sourceType: 'TABL',
    endpoint: 'odata/v4/Orders',
    metadataUrl: 'odata/v4/$metadata',
    published: true,
    description: 'Servicio transaccional OData v4 con lectura, filtrado y alta (POST) sobre zlab_orders.',
  },
];

export const DEFAULT_DOMAINS: DdicDomainDef[] = [
  {
    name: 'ZLAB_DOM_STATUS',
    packageName: 'ZLAB_SALES',
    dataType: 'CHAR',
    length: 12,
    description: 'Estados permitidos de un pedido sintético en OpenABAP Lab.',
    fixedValues: [
      { value: 'DRAFT', text: 'Borrador en edición' },
      { value: 'PENDING', text: 'Pendiente de aprobación' },
      { value: 'APPROVED', text: 'Aprobado para facturación' },
      { value: 'CANCELLED', text: 'Anulado' },
    ],
  },
  {
    name: 'ZLAB_DOM_CURRENCY',
    packageName: 'ZLAB_CORE',
    dataType: 'CHAR',
    length: 3,
    description: 'Código ISO de divisa para documentos comerciales del laboratorio.',
    fixedValues: [
      { value: 'EUR', text: 'Euro' },
      { value: 'USD', text: 'Dólar estadounidense' },
      { value: 'MXN', text: 'Peso mexicano' },
      { value: 'GBP', text: 'Libra esterlina' },
    ],
  },
  {
    name: 'ZLAB_DOM_TIER',
    packageName: 'ZLAB_CORE',
    dataType: 'CHAR',
    length: 16,
    description: 'Segmento comercial del cliente demo.',
    fixedValues: [
      { value: 'ENTERPRISE', text: 'Gran cuenta Enterprise' },
      { value: 'STANDARD', text: 'Cuenta Estándar' },
      { value: 'STARTUP', text: 'Cuenta Startup / Piloto' },
    ],
  },
  {
    name: 'ZLAB_DOM_COUNTRY',
    packageName: 'ZLAB_CORE',
    dataType: 'CHAR',
    length: 2,
    description: 'Código ISO-2 de país de operación.',
    fixedValues: [
      { value: 'ES', text: 'España' },
      { value: 'MX', text: 'México' },
      { value: 'DE', text: 'Alemania' },
      { value: 'FR', text: 'Francia' },
      { value: 'US', text: 'Estados Unidos' },
    ],
  },
];

export const DEFAULT_DATA_ELEMENTS: DdicDataElementDef[] = [
  {
    name: 'ZLAB_DE_ORDER_ID',
    packageName: 'ZLAB_SALES',
    domainName: 'CHAR12',
    shortLabel: 'Pedido',
    mediumLabel: 'ID Pedido',
    longLabel: 'Identificador de Pedido Comercial',
    description: 'Clave primaria de pedidos sintéticos en zlab_orders.',
  },
  {
    name: 'ZLAB_DE_STATUS',
    packageName: 'ZLAB_SALES',
    domainName: 'ZLAB_DOM_STATUS',
    shortLabel: 'Estado',
    mediumLabel: 'Estado Pedido',
    longLabel: 'Estado del Ciclo de Vida del Pedido',
    description: 'Estado controlado por el dominio ZLAB_DOM_STATUS y acciones RAP.',
  },
  {
    name: 'ZLAB_DE_CURRENCY',
    packageName: 'ZLAB_CORE',
    domainName: 'ZLAB_DOM_CURRENCY',
    shortLabel: 'Div.',
    mediumLabel: 'Divisa',
    longLabel: 'Moneda del Documento',
    description: 'Divisa ISO asociada a importes netos.',
  },
  {
    name: 'ZLAB_DE_TIER',
    packageName: 'ZLAB_CORE',
    domainName: 'ZLAB_DOM_TIER',
    shortLabel: 'Tier',
    mediumLabel: 'Segmento',
    longLabel: 'Segmento Comercial de Cliente',
    description: 'Clasificación comercial utilizada en reglas de descuento.',
  },
  {
    name: 'ZLAB_DE_COUNTRY',
    packageName: 'ZLAB_CORE',
    domainName: 'ZLAB_DOM_COUNTRY',
    shortLabel: 'País',
    mediumLabel: 'Código País',
    longLabel: 'País de Facturación (ISO-2)',
    description: 'Usado en analítica CDS y comprobaciones AUTHORITY-CHECK.',
  },
];

export const DEFAULT_MESSAGE_CLASSES: MessageClassDef[] = [
  {
    name: 'ZLAB_MSG',
    packageName: 'ZLAB_CORE',
    description: 'Clase de mensajes educativa (SE91) para validaciones, RAP y autorizaciones.',
    messages: [
      { number: '001', text: 'Pedido &1 procesado correctamente (importe &2 &3).' },
      { number: '002', text: 'Sin autorización en objeto &1 (ACTVT=&2, país=&3).' },
      { number: '003', text: 'El importe neto (&1) debe ser mayor que cero.' },
      { number: '004', text: 'Pedido &1 aprobado mediante acción RAP &2.' },
      { number: '005', text: 'Pedido &1 anulado por el usuario &2.' },
      { number: '006', text: 'Entidad &1 con clave &2 no encontrada en repositorio.' },
      { number: '007', text: 'Validación &1 superada para &2 registros.' },
      { number: '008', text: 'Operación &1 ejecutada en modo simulación educativa.' },
    ],
  },
];

export const DEFAULT_BDEFS: BdefDef[] = [
  {
    name: 'zlab_i_order_overview',
    entityName: 'zlab_i_order_overview',
    alias: 'Order',
    persistentTable: 'zlab_orders',
    packageName: 'ZLAB_SALES',
    description: 'Behavior Definition RAP gestionado (clean-room) sobre pedidos comerciales con acciones y validación.',
    active: true,
    operations: ['create', 'update', 'delete'],
    actions: ['approveOrder', 'cancelOrder'],
    validations: ['validateAmount'],
    lastActivatedAt: '2026-11-26T09:00:00.000Z',
    sourceCode: `managed implementation in class zbp_lab_i_order_overview unique;
strict ( 2 );

define behavior for zlab_i_order_overview alias Order
persistent table zlab_orders
lock master
authorization master ( instance )
{
  create;
  update;
  delete;

  field ( readonly ) order_id;
  field ( mandatory ) customer_id, net_amount;

  action approveOrder result [1] $self;
  action cancelOrder result [1] $self;

  validation validateAmount on save { field net_amount; create; update; }
}`,
  },
  {
    name: 'zlab_orders',
    entityName: 'zlab_orders',
    alias: 'OrderItem',
    persistentTable: 'zlab_orders',
    packageName: 'ZLAB_SALES',
    description: 'Behavior Definition directo sobre la tabla transparente zlab_orders para pruebas EML.',
    active: true,
    operations: ['create', 'update', 'delete'],
    actions: ['approveOrder', 'cancelOrder'],
    validations: ['validateAmount'],
    lastActivatedAt: '2026-11-26T09:00:00.000Z',
    sourceCode: `managed implementation in class zbp_lab_orders unique;
strict ( 2 );

define behavior for zlab_orders alias OrderItem
persistent table zlab_orders
{
  create;
  update;
  delete;

  action approveOrder result [1] $self;
  action cancelOrder result [1] $self;

  validation validateAmount on save { field net_amount; create; update; }
}`,
  },
];

export const DEFAULT_AUTH_PROFILES: AuthProfileDef[] = [
  {
    id: 'Z_DEV_FULL',
    name: 'Z_DEV_FULL',
    roleTitle: 'Desarrollador Full-Stack Lab',
    description: 'Acceso completo (*) sobre pedidos, productos y clientes para pruebas y formación.',
    rules: [
      {
        objectName: 'ZLAB_ORD',
        description: 'Gestión de pedidos comerciales sintéticos',
        fields: { ACTVT: ['*'], COUNTRY: ['*'] },
      },
      {
        objectName: 'ZLAB_PROD',
        description: 'Catálogo de productos del laboratorio',
        fields: { ACTVT: ['*'] },
      },
      {
        objectName: 'ZLAB_CUST',
        description: 'Maestro de cuentas demo',
        fields: { ACTVT: ['*'], COUNTRY: ['*'] },
      },
    ],
  },
  {
    id: 'Z_SALES_CLERK',
    name: 'Z_SALES_CLERK',
    roleTitle: 'Gestor Comercial (ES / MX)',
    description: 'Puede crear (01), modificar (02) y consultar (03) pedidos en ES/MX, pero NO borrar (06) ni operar en DE/US.',
    rules: [
      {
        objectName: 'ZLAB_ORD',
        description: 'Pedidos comerciales (sin borrado, solo ES y MX)',
        fields: { ACTVT: ['01', '02', '03'], COUNTRY: ['ES', 'MX'] },
      },
      {
        objectName: 'ZLAB_PROD',
        description: 'Catálogo de productos (solo lectura)',
        fields: { ACTVT: ['03'] },
      },
      {
        objectName: 'ZLAB_CUST',
        description: 'Clientes demo (solo lectura ES y MX)',
        fields: { ACTVT: ['03'], COUNTRY: ['ES', 'MX'] },
      },
    ],
  },
  {
    id: 'Z_DISPLAY_ONLY',
    name: 'Z_DISPLAY_ONLY',
    roleTitle: 'Auditor Solo Lectura',
    description: 'Únicamente permite visualización (ACTVT=03); bloquea altas, cambios y borrados.',
    rules: [
      {
        objectName: 'ZLAB_ORD',
        description: 'Consulta de pedidos',
        fields: { ACTVT: ['03'], COUNTRY: ['*'] },
      },
      {
        objectName: 'ZLAB_PROD',
        description: 'Consulta de productos',
        fields: { ACTVT: ['03'] },
      },
      {
        objectName: 'ZLAB_CUST',
        description: 'Consulta de clientes',
        fields: { ACTVT: ['03'], COUNTRY: ['*'] },
      },
    ],
  },
];

function createDefaultTransports(): TransportRequest[] {
  const now = '2026-11-23T12:00:00.000Z';
  return [
    {
      id: 'ZLABK900001',
      description: 'OpenABAP Lab — Paquete inicial DDIC, Dominios, Mensajes, CDS, BDEF y Servicios OData v4',
      owner: 'SANDBOX_USER',
      status: 'Modificable',
      targetSystem: 'GIT-MAIN / QAS-OPEN',
      createdAt: now,
      objects: [
        { objectType: 'TABL', objectName: 'ZLAB_ORDERS', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'TABL', objectName: 'ZLAB_PRODUCTS', packageName: 'ZLAB_CORE', status: 'Activo', updatedAt: now },
        { objectType: 'TABL', objectName: 'ZLAB_CUSTOMERS', packageName: 'ZLAB_CORE', status: 'Activo', updatedAt: now },
        { objectType: 'DOMA', objectName: 'ZLAB_DOM_STATUS', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'DTEL', objectName: 'ZLAB_DE_STATUS', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'MSAG', objectName: 'ZLAB_MSG', packageName: 'ZLAB_CORE', status: 'Activo', updatedAt: now },
        { objectType: 'DDLS', objectName: 'ZLAB_I_ORDER_OVERVIEW', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'DDLS', objectName: 'ZLAB_C_SALES_BY_COUNTRY', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'DDLS', objectName: 'ZLAB_I_PRODUCT_CATALOG', packageName: 'ZLAB_CORE', status: 'Activo', updatedAt: now },
        { objectType: 'BDEF', objectName: 'ZLAB_I_ORDER_OVERVIEW', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
        { objectType: 'CLAS', objectName: 'ZCL_ORDER_SERVICE', packageName: 'ZLAB_CORE', status: 'Activo', updatedAt: now },
        { objectType: 'SRVB', objectName: 'ZLAB_UI_ORDER_OVERVIEW_O4', packageName: 'ZLAB_SALES', status: 'Activo', updatedAt: now },
      ],
    },
  ];
}

interface WorkbenchStore {
  ddicTables: DdicTableDef[];
  domains: DdicDomainDef[];
  dataElements: DdicDataElementDef[];
  messageClasses: MessageClassDef[];
  cdsViews: CdsViewDef[];
  bdefs: BdefDef[];
  serviceBindings: ServiceBindingDef[];
  authProfiles: AuthProfileDef[];
  activeAuthProfileId: string;
  authCheckLogs: AuthCheckLogEntry[];
  transports: TransportRequest[];
}

const globalForWb = globalThis as typeof globalThis & { __openabapWorkbench?: WorkbenchStore };
function getWbStore(): WorkbenchStore {
  if (!globalForWb.__openabapWorkbench) {
    globalForWb.__openabapWorkbench = {
      ddicTables: structuredClone(DEFAULT_DDIC_TABLES),
      domains: structuredClone(DEFAULT_DOMAINS),
      dataElements: structuredClone(DEFAULT_DATA_ELEMENTS),
      messageClasses: structuredClone(DEFAULT_MESSAGE_CLASSES),
      cdsViews: structuredClone(DEFAULT_CDS_VIEWS),
      bdefs: structuredClone(DEFAULT_BDEFS),
      serviceBindings: structuredClone(DEFAULT_SERVICE_BINDINGS),
      authProfiles: structuredClone(DEFAULT_AUTH_PROFILES),
      activeAuthProfileId: 'Z_DEV_FULL',
      authCheckLogs: [],
      transports: createDefaultTransports(),
    };
  }
  return globalForWb.__openabapWorkbench;
}

export function getWorkbenchSnapshot(): WorkbenchSnapshot {
  const s = getWbStore();
  return {
    ddicTables: structuredClone(s.ddicTables),
    domains: structuredClone(s.domains),
    dataElements: structuredClone(s.dataElements),
    messageClasses: structuredClone(s.messageClasses),
    cdsViews: structuredClone(s.cdsViews),
    bdefs: structuredClone(s.bdefs),
    serviceBindings: structuredClone(s.serviceBindings),
    authProfiles: structuredClone(s.authProfiles),
    activeAuthProfileId: s.activeAuthProfileId,
    authCheckLogs: structuredClone(s.authCheckLogs),
    transports: structuredClone(s.transports),
    database: cloneDatabase(getLiveDatabase()),
  };
}

export function getLiveCdsViews(): CdsViewDef[] {
  return getWbStore().cdsViews;
}

export function getLiveDdicTables(): DdicTableDef[] {
  return getWbStore().ddicTables;
}

export function getLiveServiceBindings(): ServiceBindingDef[] {
  return getWbStore().serviceBindings;
}

export function getLiveMessageClasses(): MessageClassDef[] {
  return getWbStore().messageClasses;
}

export function getLiveBdefs(): BdefDef[] {
  return getWbStore().bdefs;
}

export function getLiveAuthProfiles(): AuthProfileDef[] {
  return getWbStore().authProfiles;
}

export function getActiveAuthProfile(): AuthProfileDef {
  const s = getWbStore();
  return s.authProfiles.find((p) => p.id === s.activeAuthProfileId) || s.authProfiles[0];
}

export function resetWorkbenchState(): WorkbenchSnapshot {
  resetLiveDatabase();
  globalForWb.__openabapWorkbench = {
    ddicTables: structuredClone(DEFAULT_DDIC_TABLES),
    domains: structuredClone(DEFAULT_DOMAINS),
    dataElements: structuredClone(DEFAULT_DATA_ELEMENTS),
    messageClasses: structuredClone(DEFAULT_MESSAGE_CLASSES),
    cdsViews: structuredClone(DEFAULT_CDS_VIEWS),
    bdefs: structuredClone(DEFAULT_BDEFS),
    serviceBindings: structuredClone(DEFAULT_SERVICE_BINDINGS),
    authProfiles: structuredClone(DEFAULT_AUTH_PROFILES),
    activeAuthProfileId: 'Z_DEV_FULL',
    authCheckLogs: [],
    transports: createDefaultTransports(),
  };
  return getWorkbenchSnapshot();
}

export function recordTransportEntry(
  objectType: RepoObjectType,
  objectName: string,
  packageName: string,
  status: 'Modificado' | 'Nuevo' | 'Activo' = 'Modificado'
): void {
  const { transports } = getWbStore();
  let openReq = transports.find((t) => t.status === 'Modificable');
  if (!openReq) {
    const nextNum = 900001 + transports.length;
    openReq = {
      id: `ZLABK${nextNum}`,
      description: 'Orden Workbench abierta para nuevos objetos OpenABAP',
      owner: 'SANDBOX_USER',
      status: 'Modificable',
      targetSystem: 'GIT-MAIN / QAS-OPEN',
      createdAt: new Date().toISOString(),
      objects: [],
    };
    transports.unshift(openReq);
  }

  const upperName = objectName.toUpperCase();
  const existing = openReq.objects.find(
    (o) => o.objectType === objectType && o.objectName === upperName
  );
  const now = new Date().toISOString();
  if (existing) {
    existing.status = status;
    existing.updatedAt = now;
  } else {
    openReq.objects.push({
      objectType,
      objectName: upperName,
      packageName: packageName.toUpperCase(),
      status,
      updatedAt: now,
    });
  }
}

const MAX_CUSTOM_TABLES = 25;
const MAX_FIELDS_PER_TABLE = 30;
const MAX_CDS_VIEWS = 25;
const MAX_SERVICE_BINDINGS = 30;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function escapeXmlAttr(value: string): string {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeXmlIdentifier(raw: string, fallback = 'field'): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_]/g, '_');
  if (!cleaned || !/^[a-zA-Z_]/.test(cleaned)) {
    return `${fallback}_${cleaned}`.slice(0, 64);
  }
  return cleaned.slice(0, 64);
}

export function createCustomDdicTable(def: DdicTableDef, seedRow?: SqlRow): DdicTableDef {
  const { ddicTables } = getWbStore();
  const customCount = ddicTables.filter((t) => t.custom).length;
  if (customCount >= MAX_CUSTOM_TABLES) {
    throw new Error(`Límite máximo de ${MAX_CUSTOM_TABLES} tablas DDIC personalizadas alcanzado.`);
  }
  if (!def || typeof def !== 'object' || typeof def.name !== 'string') {
    throw new Error('Definición de tabla DDIC inválida.');
  }
  const cleanName = def.name.trim().toLowerCase();
  if (!/^zlab_[a-z0-9_]{2,26}$/.test(cleanName)) {
    throw new Error(
      'Por cumplimiento legal, las tablas personalizadas deben usar el prefijo ZLAB_ (solo letras, números y guion bajo, máx. 30 caracteres).'
    );
  }
  if (ddicTables.some((t) => t.name === cleanName)) {
    throw new Error(`La tabla ${cleanName.toUpperCase()} ya existe en el Diccionario DDIC.`);
  }
  if (!Array.isArray(def.fields) || def.fields.length === 0) {
    throw new Error('Define al menos una columna para la tabla DDIC.');
  }
  if (def.fields.length > MAX_FIELDS_PER_TABLE) {
    throw new Error(`Una tabla DDIC no puede superar ${MAX_FIELDS_PER_TABLE} columnas.`);
  }

  const seenFields = new Set<string>();
  const normalizedFields = def.fields.map((f, idx) => {
    const fName = String(f?.name || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    if (!/^[a-z][a-z0-9_]{0,29}$/.test(fName) || FORBIDDEN_KEYS.has(fName)) {
      throw new Error(`Nombre de columna inválido: "${String(f?.name || '')}".`);
    }
    if (seenFields.has(fName)) {
      throw new Error(`Columna duplicada en la definición DDIC: "${fName}".`);
    }
    seenFields.add(fName);
    const allowedType =
      f.dataType === 'CHAR' ||
      f.dataType === 'INT4' ||
      f.dataType === 'DEC' ||
      f.dataType === 'CURR' ||
      f.dataType === 'DATS' ||
      f.dataType === 'STRING'
        ? f.dataType
        : 'STRING';
    return {
      name: fName,
      dataType: allowedType,
      length: Math.min(255, Math.max(1, Number(f.length) || 40)),
      isKey: idx === 0 ? true : Boolean(f.isKey),
      notNull: idx === 0 ? true : Boolean(f.notNull),
      description: String(f.description || fName).slice(0, 120),
    };
  });

  const normalized: DdicTableDef = {
    name: cleanName,
    packageName: String(def.packageName || 'ZLAB_CUSTOM')
      .trim()
      .toUpperCase()
      .replace(/[^$A-Z0-9_]/g, '')
      .slice(0, 30) || 'ZLAB_CUSTOM',
    description: String(def.description || 'Tabla transparente personalizada OpenABAP').slice(0, 200),
    custom: true,
    fields: normalizedFields,
  };

  ddicTables.push(normalized);
  let safeSeed: SqlRow[] = [];
  if (seedRow && typeof seedRow === 'object' && !Array.isArray(seedRow)) {
    const typedSeed: SqlRow = {};
    for (const field of normalizedFields) {
      const raw = Object.prototype.hasOwnProperty.call(seedRow, field.name) ? seedRow[field.name] : undefined;
      if (field.dataType === 'INT4' || field.dataType === 'DEC' || field.dataType === 'CURR') {
        const n = raw === undefined || raw === '' ? 0 : Number(raw);
        typedSeed[field.name] = Number.isFinite(n) ? n : 0;
      } else {
        typedSeed[field.name] = raw === undefined ? '' : String(raw).slice(0, 255);
      }
    }
    safeSeed = [typedSeed];
  }
  ensureTableInDatabase(cleanName, safeSeed);
  recordTransportEntry('TABL', cleanName, normalized.packageName, 'Nuevo');
  return normalized;
}

export function upsertDdicRow(tableName: string, row: SqlRow): SqlRow {
  const { ddicTables } = getWbStore();
  const cleanName = tableName.trim().toLowerCase();
  const tableDef = ddicTables.find((t) => t.name === cleanName);
  if (!tableDef) {
    throw new Error(`Tabla DDIC "${cleanName.toUpperCase()}" no encontrada.`);
  }
  const keyField = tableDef.fields.find((f) => f.isKey)?.name || tableDef.fields[0]?.name;
  const typedRow: SqlRow = {};
  for (const field of tableDef.fields) {
    const raw = Object.prototype.hasOwnProperty.call(row, field.name) ? row[field.name] : undefined;
    if (field.dataType === 'INT4' || field.dataType === 'DEC' || field.dataType === 'CURR') {
      const n = raw === undefined || raw === '' ? 0 : Number(raw);
      typedRow[field.name] = Number.isFinite(n) ? n : 0;
    } else {
      typedRow[field.name] = raw === undefined ? '' : String(raw).slice(0, 255);
    }
  }
  return insertTableRow(cleanName, typedRow, keyField);
}

export function removeDdicRow(tableName: string, keyValue: string): boolean {
  const { ddicTables } = getWbStore();
  const cleanName = tableName.trim().toLowerCase();
  const tableDef = ddicTables.find((t) => t.name === cleanName);
  if (!tableDef) return false;
  const keyField = tableDef.fields.find((f) => f.isKey)?.name || tableDef.fields[0]?.name;
  return deleteTableRow(cleanName, keyField, keyValue);
}

export function saveAndActivateCdsView(input: {
  name?: string;
  packageName?: string;
  title?: string;
  description?: string;
  sourceCode: string;
}): { view: CdsViewDef; preview: ReturnType<typeof evaluateCdsView> } {
  const { cdsViews } = getWbStore();
  const parsed = parseCdsView(input.sourceCode);
  const viewName = parsed.viewName;
  if (!/^zlab_[a-z0-9_]{2,28}$/.test(viewName)) {
    throw new Error(
      'Por política clean-room, las vistas Open CDS deben comenzar por ZLAB_ (ej. zlab_i_mi_vista).'
    );
  }

  const preview = evaluateCdsView(input.sourceCode, getLiveDatabase());
  if (!preview.success) {
    throw new Error(preview.error || 'Error al activar Open CDS View.');
  }

  const now = new Date().toISOString();
  const existingIdx = cdsViews.findIndex((v) => v.name === viewName);
  const viewDef: CdsViewDef = {
    name: viewName,
    packageName: (input.packageName || (existingIdx >= 0 ? cdsViews[existingIdx].packageName : 'ZLAB_SALES')).toUpperCase(),
    title: input.title || preview.annotations['EndUserText.label'] || viewName.toUpperCase(),
    description:
      input.description ||
      (existingIdx >= 0 ? cdsViews[existingIdx].description : 'Vista Open CDS activada dinámicamente en el laboratorio.'),
    active: true,
    sourceCode: input.sourceCode,
    lastActivatedAt: now,
  };

  if (existingIdx >= 0) {
    cdsViews[existingIdx] = viewDef;
    recordTransportEntry('DDLS', viewName, viewDef.packageName, 'Modificado');
  } else {
    if (cdsViews.length >= MAX_CDS_VIEWS) {
      throw new Error(`Límite máximo de ${MAX_CDS_VIEWS} vistas Open CDS alcanzado.`);
    }
    cdsViews.push(viewDef);
    recordTransportEntry('DDLS', viewName, viewDef.packageName, 'Nuevo');
  }

  return { view: viewDef, preview };
}

export function createServiceBinding(input: {
  name: string;
  entityName: string;
  sourceType: 'TABL' | 'DDLS';
  packageName?: string;
  description?: string;
}): ServiceBindingDef {
  const { serviceBindings } = getWbStore();
  const cleanName = input.name.trim().toUpperCase();
  if (!/^ZLAB_[A-Z0-9_]{2,28}$/.test(cleanName)) {
    throw new Error('El nombre del Service Binding debe empezar por ZLAB_ (ej. ZLAB_UI_CUSTOM_O4).');
  }
  const entityLower = input.entityName.trim().toLowerCase();
  if (!/^zlab_[a-z0-9_]{2,28}$/.test(entityLower)) {
    throw new Error('La entidad objetivo del Service Binding debe tener un identificador ZLAB_* válido.');
  }
  const binding: ServiceBindingDef = {
    id: `srvb-${Date.now()}`,
    name: cleanName,
    packageName: String(input.packageName || 'ZLAB_SALES')
      .trim()
      .toUpperCase()
      .replace(/[^$A-Z0-9_]/g, '')
      .slice(0, 30) || 'ZLAB_SALES',
    protocol: 'OData V4 (OASIS)',
    entityName: entityLower,
    sourceType: input.sourceType,
    endpoint: `odata/v4/entity/${encodeURIComponent(entityLower)}`,
    metadataUrl: 'odata/v4/$metadata',
    published: true,
    description: String(input.description || `Servicio OData v4 publicado sobre ${entityLower.toUpperCase()}.`).slice(0, 200),
  };
  const idx = serviceBindings.findIndex((b) => b.name === cleanName);
  if (idx >= 0) {
    serviceBindings[idx] = binding;
  } else {
    if (serviceBindings.length >= MAX_SERVICE_BINDINGS) {
      throw new Error(`Límite máximo de ${MAX_SERVICE_BINDINGS} Service Bindings alcanzado.`);
    }
    serviceBindings.push(binding);
  }

  recordTransportEntry('SRVB', cleanName, binding.packageName, 'Nuevo');
  return binding;
}

export function releaseTransportRequest(transportId: string): TransportRequest {
  const { transports } = getWbStore();
  const req = transports.find((t) => t.id === transportId);
  if (!req) throw new Error(`Orden de transporte ${transportId} no encontrada.`);
  if (req.status === 'Liberada') return req;
  req.status = 'Liberada';
  req.releasedAt = new Date().toISOString();
  for (const obj of req.objects) {
    obj.status = 'Activo';
  }
  return req;
}

/**
 * Construye una base de datos ampliada que materializa también las vistas Open CDS activas,
 * permitiendo ejecutar SELECT ... FROM zlab_i_order_overview directamente desde ABAP.
 */
export function buildDatabaseWithMaterializedCds(baseDb: SyntheticDatabase): SyntheticDatabase {
  const { cdsViews } = getWbStore();
  const extended = cloneDatabase(baseDb);
  for (const view of cdsViews) {
    if (!view.active) continue;
    const res = evaluateCdsView(view.sourceCode, baseDb);
    if (res.success) {
      extended[view.name.toLowerCase()] = res.rows;
    }
  }
  return extended;
}

/**
 * Resuelve cualquier entidad (tabla DDIC o Open CDS View) para endpoints OData v4 genéricos.
 */
export function queryEntityRows(entityName: string): {
  entityName: string;
  sourceType: 'TABL' | 'DDLS';
  rows: SqlRow[];
  columns: string[];
} {
  const { cdsViews, ddicTables } = getWbStore();
  const lower = entityName.trim().toLowerCase();
  const db = getLiveDatabase();

  const cds = cdsViews.find((v) => v.name.toLowerCase() === lower && v.active);
  if (cds) {
    const res = evaluateCdsView(cds.sourceCode, db);
    if (!res.success) {
      throw new Error(res.error || `Error evaluando CDS View ${lower}`);
    }
    return {
      entityName: lower,
      sourceType: 'DDLS',
      rows: res.rows,
      columns: res.columns,
    };
  }

  const tableDef = ddicTables.find((t) => t.name.toLowerCase() === lower);
  if (tableDef && Array.isArray(db[lower])) {
    return {
      entityName: lower,
      sourceType: 'TABL',
      rows: db[lower].map((r) => ({ ...r })),
      columns: tableDef.fields.map((f) => f.name),
    };
  }

  throw new Error(`Entidad OData "${entityName}" no registrada en DDIC ni en Open CDS.`);
}

/**
 * Genera el documento estándar OASIS OData v4 $metadata XML para todas las tablas DDIC y vistas Open CDS activas.
 */
export function generateODataV4MetadataXml(): string {
  const { ddicTables, cdsViews } = getWbStore();
  const edmType = (dt: string): string => {
    switch (dt) {
      case 'INT4':
        return 'Edm.Int32';
      case 'DEC':
      case 'CURR':
        return 'Edm.Decimal';
      default:
        return 'Edm.String';
    }
  };

  const entityTypes: string[] = [];
  const entitySets: string[] = [];

  for (const tbl of ddicTables) {
    const safeTblName = escapeXmlAttr(sanitizeXmlIdentifier(tbl.name, 'zlab_tbl'));
    const typeName = escapeXmlAttr(sanitizeXmlIdentifier(tbl.name.toUpperCase(), 'ZLAB_TBL'));
    const rawKeyField = tbl.fields.find((f) => f.isKey)?.name || tbl.fields[0]?.name || 'id';
    const keyField = escapeXmlAttr(sanitizeXmlIdentifier(rawKeyField, 'id'));
    const props = tbl.fields
      .map((f) => {
        const safeProp = escapeXmlAttr(sanitizeXmlIdentifier(f.name, 'col'));
        return `        <Property Name="${safeProp}" Type="${edmType(f.dataType)}" Nullable="${f.notNull ? 'false' : 'true'}" />`;
      })
      .join('\n');
    entityTypes.push(
      `      <EntityType Name="${typeName}">
        <Key>
          <PropertyRef Name="${keyField}" />
        </Key>
${props}
      </EntityType>`
    );
    entitySets.push(
      `        <EntitySet Name="${safeTblName}" EntityType="OpenAbapLab.${typeName}" />`
    );
  }

  const db = getLiveDatabase();
  for (const view of cdsViews) {
    if (!view.active) continue;
    const preview = evaluateCdsView(view.sourceCode, db);
    const safeViewName = escapeXmlAttr(sanitizeXmlIdentifier(view.name, 'zlab_cds'));
    const typeName = escapeXmlAttr(sanitizeXmlIdentifier(view.name.toUpperCase(), 'ZLAB_CDS'));
    const sample = preview.rows[0] || {};
    const cols = preview.columns.length > 0 ? preview.columns : Object.keys(sample);
    const keyCol = escapeXmlAttr(sanitizeXmlIdentifier(cols[0] || 'id', 'id'));
    const props = cols
      .map((c) => {
        const val = Object.prototype.hasOwnProperty.call(sample, c) ? sample[c] : undefined;
        const t = typeof val === 'number' ? (Number.isInteger(val) ? 'Edm.Int32' : 'Edm.Decimal') : 'Edm.String';
        const safeCol = escapeXmlAttr(sanitizeXmlIdentifier(c, 'col'));
        return `        <Property Name="${safeCol}" Type="${t}" />`;
      })
      .join('\n');
    entityTypes.push(
      `      <EntityType Name="${typeName}">
        <Key>
          <PropertyRef Name="${keyCol}" />
        </Key>
${props}
      </EntityType>`
    );
    entitySets.push(
      `        <EntitySet Name="${safeViewName}" EntityType="OpenAbapLab.${typeName}" />`
    );
  }

  return `<?xml version="1.0" encoding="utf-8"?>
<edmx:Edmx Version="4.0" xmlns:edmx="http://docs.oasis-open.org/odata/ns/edmx">
  <edmx:DataServices>
    <Schema Namespace="OpenAbapLab" xmlns="http://docs.oasis-open.org/odata/ns/edm">
${entityTypes.join('\n')}
      <EntityContainer Name="OpenAbapContainer">
${entitySets.join('\n')}
      </EntityContainer>
    </Schema>
  </edmx:DataServices>
</edmx:Edmx>`;
}

// ============================================================================
// DDIC DOMAINS, DATA ELEMENTS & MESSAGE CLASSES (SE11 / SE91)
// ============================================================================

export function createDdicDomain(def: DdicDomainDef): DdicDomainDef {
  const { domains } = getWbStore();
  if (domains.length >= 40) {
    throw new Error('Límite máximo de 40 dominios DDIC alcanzado.');
  }
  const cleanName = String(def?.name || '').trim().toUpperCase();
  if (!/^ZLAB_[A-Z0-9_]{2,26}$/.test(cleanName)) {
    throw new Error('Los dominios personalizados deben empezar por ZLAB_ (ej. ZLAB_DOM_PRIORITY).');
  }
  const allowedType =
    def.dataType === 'CHAR' ||
    def.dataType === 'INT4' ||
    def.dataType === 'DEC' ||
    def.dataType === 'CURR' ||
    def.dataType === 'DATS' ||
    def.dataType === 'STRING'
      ? def.dataType
      : 'CHAR';
  const normalized: DdicDomainDef = {
    name: cleanName,
    packageName: String(def.packageName || 'ZLAB_CUSTOM')
      .trim()
      .toUpperCase()
      .replace(/[^$A-Z0-9_]/g, '')
      .slice(0, 30) || 'ZLAB_CUSTOM',
    dataType: allowedType,
    length: Math.min(255, Math.max(1, Number(def.length) || 10)),
    description: String(def.description || 'Dominio DDIC personalizado OpenABAP').slice(0, 180),
    fixedValues: Array.isArray(def.fixedValues)
      ? def.fixedValues
          .filter((fv) => fv && String(fv.value || '').trim().length > 0)
          .slice(0, 20)
          .map((fv) => ({
            value: String(fv.value).trim().slice(0, 30),
            text: String(fv.text || fv.value).trim().slice(0, 100),
          }))
      : [],
    custom: true,
  };
  const idx = domains.findIndex((d) => d.name === cleanName);
  if (idx >= 0) {
    domains[idx] = normalized;
    recordTransportEntry('DOMA', cleanName, normalized.packageName, 'Modificado');
  } else {
    domains.push(normalized);
    recordTransportEntry('DOMA', cleanName, normalized.packageName, 'Nuevo');
  }
  return normalized;
}

export function createDdicDataElement(def: DdicDataElementDef): DdicDataElementDef {
  const { dataElements } = getWbStore();
  if (dataElements.length >= 60) {
    throw new Error('Límite máximo de 60 elementos de datos DDIC alcanzado.');
  }
  const cleanName = String(def?.name || '').trim().toUpperCase();
  if (!/^ZLAB_[A-Z0-9_]{2,26}$/.test(cleanName)) {
    throw new Error('Los elementos de datos personalizados deben empezar por ZLAB_ (ej. ZLAB_DE_PRIORITY).');
  }
  const normalized: DdicDataElementDef = {
    name: cleanName,
    packageName: String(def.packageName || 'ZLAB_CUSTOM')
      .trim()
      .toUpperCase()
      .replace(/[^$A-Z0-9_]/g, '')
      .slice(0, 30) || 'ZLAB_CUSTOM',
    domainName: String(def.domainName || 'CHAR20')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_]/g, '')
      .slice(0, 30) || 'CHAR20',
    shortLabel: String(def.shortLabel || cleanName).trim().slice(0, 15),
    mediumLabel: String(def.mediumLabel || def.shortLabel || cleanName).trim().slice(0, 30),
    longLabel: String(def.longLabel || def.mediumLabel || cleanName).trim().slice(0, 60),
    description: String(def.description || 'Elemento de datos OpenABAP').trim().slice(0, 180),
    custom: true,
  };
  const idx = dataElements.findIndex((d) => d.name === cleanName);
  if (idx >= 0) {
    dataElements[idx] = normalized;
    recordTransportEntry('DTEL', cleanName, normalized.packageName, 'Modificado');
  } else {
    dataElements.push(normalized);
    recordTransportEntry('DTEL', cleanName, normalized.packageName, 'Nuevo');
  }
  return normalized;
}

export function upsertMessageEntry(input: {
  className: string;
  number: string;
  text: string;
  packageName?: string;
  description?: string;
}): MessageClassDef {
  const { messageClasses } = getWbStore();
  const cleanClass = String(input?.className || 'ZLAB_MSG').trim().toUpperCase();
  if (!/^ZLAB_[A-Z0-9_]{1,20}$/.test(cleanClass)) {
    throw new Error('La clase de mensajes debe empezar por ZLAB_ (ej. ZLAB_MSG).');
  }
  const cleanNum = String(input?.number || '').trim().replace(/\D/g, '').padStart(3, '0').slice(-3);
  if (!/^\d{3}$/.test(cleanNum)) {
    throw new Error('El número de mensaje debe tener 3 dígitos (000–999).');
  }
  const cleanText = String(input?.text || '').trim().slice(0, 200);
  if (!cleanText) {
    throw new Error('Introduce un texto de plantilla para el mensaje (puedes usar &1–&4).');
  }

  let msgClass = messageClasses.find((c) => c.name === cleanClass);
  if (!msgClass) {
    if (messageClasses.length >= 20) {
      throw new Error('Límite máximo de 20 clases de mensajes alcanzado.');
    }
    msgClass = {
      name: cleanClass,
      packageName: String(input.packageName || 'ZLAB_CUSTOM')
        .trim()
        .toUpperCase()
        .replace(/[^$A-Z0-9_]/g, '')
        .slice(0, 30) || 'ZLAB_CUSTOM',
      description: String(input.description || 'Clase de mensajes personalizada OpenABAP').slice(0, 180),
      messages: [],
      custom: true,
    };
    messageClasses.push(msgClass);
  }

  const entryIdx = msgClass.messages.findIndex((m) => m.number === cleanNum);
  if (entryIdx >= 0) {
    msgClass.messages[entryIdx].text = cleanText;
  } else {
    if (msgClass.messages.length >= 100) {
      throw new Error(`La clase ${cleanClass} alcanzó el límite de 100 mensajes.`);
    }
    msgClass.messages.push({ number: cleanNum, text: cleanText });
    msgClass.messages.sort((a, b) => a.number.localeCompare(b.number));
  }

  recordTransportEntry('MSAG', cleanClass, msgClass.packageName, 'Modificado');
  return msgClass;
}

// ============================================================================
// RAP BEHAVIOR DEFINITIONS (BDEF) & CLEAN-ROOM ACTION EXECUTOR
// ============================================================================

export function parseBdefSource(sourceCode: string): {
  entityName: string;
  alias: string;
  persistentTable: string;
  operations: string[];
  actions: string[];
  validations: string[];
} {
  const clean = String(sourceCode || '');
  const defMatch = clean.match(/define\s+behavior\s+for\s+([a-zA-Z0-9_]+)(?:\s+alias\s+([a-zA-Z0-9_]+))?/i);
  if (!defMatch) {
    throw new Error('Falta la cláusula obligatoria: define behavior for <zlab_entity> [alias <Alias>].');
  }
  const entityName = defMatch[1].toLowerCase();
  const alias = defMatch[2] || entityName;
  const tableMatch = clean.match(/persistent\s+table\s+([a-zA-Z0-9_]+)/i);
  const persistentTable = tableMatch ? tableMatch[1].toLowerCase() : 'zlab_orders';

  const operations: string[] = [];
  if (/\bcreate\s*;/i.test(clean)) operations.push('create');
  if (/\bupdate\s*;/i.test(clean)) operations.push('update');
  if (/\bdelete\s*;/i.test(clean)) operations.push('delete');

  const actions: string[] = [];
  const actionRx = /\baction\s+([a-zA-Z0-9_]+)/gi;
  let am: RegExpExecArray | null;
  while ((am = actionRx.exec(clean)) !== null) {
    if (!actions.includes(am[1])) actions.push(am[1]);
  }

  const validations: string[] = [];
  const valRx = /\bvalidation\s+([a-zA-Z0-9_]+)/gi;
  let vm: RegExpExecArray | null;
  while ((vm = valRx.exec(clean)) !== null) {
    if (!validations.includes(vm[1])) validations.push(vm[1]);
  }

  return { entityName, alias, persistentTable, operations, actions, validations };
}

export function saveAndActivateBdef(input: {
  sourceCode: string;
  packageName?: string;
  description?: string;
}): BdefDef {
  const { bdefs } = getWbStore();
  const parsed = parseBdefSource(input.sourceCode);
  if (!/^zlab_[a-z0-9_]{2,28}$/.test(parsed.entityName)) {
    throw new Error('Por política clean-room, los Behavior Definitions (BDEF) deben apuntar a entidades ZLAB_*.');
  }
  const now = new Date().toISOString();
  const idx = bdefs.findIndex((b) => b.entityName.toLowerCase() === parsed.entityName);
  const bdef: BdefDef = {
    name: parsed.entityName,
    entityName: parsed.entityName,
    alias: parsed.alias,
    persistentTable: parsed.persistentTable,
    packageName: String(input.packageName || (idx >= 0 ? bdefs[idx].packageName : 'ZLAB_SALES'))
      .trim()
      .toUpperCase()
      .replace(/[^$A-Z0-9_]/g, '')
      .slice(0, 30) || 'ZLAB_SALES',
    description: String(
      input.description ||
        (idx >= 0 ? bdefs[idx].description : `Behavior Definition RAP activado para ${parsed.entityName.toUpperCase()}.`)
    ).slice(0, 200),
    active: true,
    sourceCode: input.sourceCode,
    operations: parsed.operations,
    actions: parsed.actions,
    validations: parsed.validations,
    lastActivatedAt: now,
  };
  if (idx >= 0) {
    bdefs[idx] = bdef;
    recordTransportEntry('BDEF', bdef.name, bdef.packageName, 'Modificado');
  } else {
    if (bdefs.length >= 25) {
      throw new Error('Límite máximo de 25 Behavior Definitions (BDEF) alcanzado.');
    }
    bdefs.push(bdef);
    recordTransportEntry('BDEF', bdef.name, bdef.packageName, 'Nuevo');
  }
  return bdef;
}

export function executeBdefAction(input: {
  entityName: string;
  operation: 'create' | 'update' | 'delete' | 'action';
  actionName?: string;
  keyValue?: string;
  payload?: SqlRow;
}): { ok: boolean; message: string; row?: SqlRow } {
  const { bdefs } = getWbStore();
  const entityLower = String(input.entityName || '').trim().toLowerCase();
  const bdef = bdefs.find(
    (b) => b.entityName.toLowerCase() === entityLower || b.persistentTable.toLowerCase() === entityLower
  );
  if (!bdef || !bdef.active) {
    throw new Error(`No existe un Behavior Definition (BDEF) activo para la entidad ${entityLower.toUpperCase()}.`);
  }
  const tableName = bdef.persistentTable.toLowerCase();
  const db = getLiveDatabase();
  if (!Array.isArray(db[tableName])) {
    throw new Error(`Tabla persistente ${tableName.toUpperCase()} no encontrada en BD sintética.`);
  }

  const pkField =
    tableName === 'zlab_orders'
      ? 'order_id'
      : tableName === 'zlab_products'
        ? 'product_id'
        : tableName === 'zlab_customers'
          ? 'customer_id'
          : Object.keys(db[tableName][0] || { id: '' })[0];

  if (input.operation === 'create') {
    if (!bdef.operations.includes('create')) {
      throw new Error(`La operación CREATE no está habilitada en el BDEF ${bdef.name.toUpperCase()}.`);
    }
    const row = { ...(input.payload || {}) } as SqlRow;
    if (bdef.validations.includes('validateAmount') && 'net_amount' in row && Number(row.net_amount) <= 0) {
      throw new Error('Validación RAP validateAmount fallida: el importe neto debe ser mayor que 0.');
    }
    if (!row[pkField]) {
      row[pkField] = `ORD-${Math.floor(2000 + Math.random() * 7900)}`;
    }
    if (tableName === 'zlab_orders') {
      if (!row.customer_id) row.customer_id = 'CUST-01';
      if (!row.product_id) row.product_id = 'PRD-100';
      if (!row.quantity) row.quantity = 1;
      if (!row.currency) row.currency = 'EUR';
      if (!row.status) row.status = 'PENDING';
      if (!row.created_on) row.created_on = new Date().toISOString().slice(0, 10);
    }
    const saved = insertTableRow(tableName, row, pkField);
    return { ok: true, message: `RAP CREATE ejecutado en ${bdef.alias} (${String(saved[pkField])}).`, row: saved };
  }

  if (input.operation === 'delete') {
    if (!bdef.operations.includes('delete')) {
      throw new Error(`La operación DELETE no está habilitada en el BDEF ${bdef.name.toUpperCase()}.`);
    }
    const deleted = deleteTableRow(tableName, pkField, String(input.keyValue || ''));
    if (!deleted) {
      throw new Error(`Registro ${String(input.keyValue || '')} no encontrado en ${tableName.toUpperCase()}.`);
    }
    return { ok: true, message: `RAP DELETE ejecutado para ${String(input.keyValue || '')}.` };
  }

  const keyVal = String(input.keyValue || (input.payload && input.payload[pkField]) || '');
  const existing = db[tableName].find((r) => String(r[pkField]) === keyVal);
  if (!existing) {
    throw new Error(`Entidad ${bdef.alias} con clave "${keyVal}" no encontrada.`);
  }

  if (input.operation === 'update') {
    if (!bdef.operations.includes('update')) {
      throw new Error(`La operación UPDATE no está habilitada en el BDEF ${bdef.name.toUpperCase()}.`);
    }
    const merged: SqlRow = { ...existing, ...(input.payload || {}) };
    if (bdef.validations.includes('validateAmount') && 'net_amount' in merged && Number(merged.net_amount) <= 0) {
      throw new Error('Validación RAP validateAmount fallida: el importe neto debe ser mayor que 0.');
    }
    const saved = insertTableRow(tableName, merged, pkField);
    return { ok: true, message: `RAP UPDATE aplicado a ${keyVal}.`, row: saved };
  }

  // Action execution
  const actName = String(input.actionName || '').trim();
  const matchedAction = bdef.actions.find((a) => a.toLowerCase() === actName.toLowerCase());
  if (!matchedAction) {
    throw new Error(`Acción RAP "${actName}" no declarada en BDEF ${bdef.name.toUpperCase()}.`);
  }
  const updated: SqlRow = { ...existing };
  if (matchedAction.toLowerCase() === 'approveorder') {
    if (bdef.validations.includes('validateAmount') && Number(updated.net_amount) <= 0) {
      throw new Error('Validación RAP validateAmount impide aprobar un pedido con importe <= 0.');
    }
    updated.status = 'APPROVED';
  } else if (matchedAction.toLowerCase() === 'cancelorder') {
    updated.status = 'CANCELLED';
  } else {
    updated.status = matchedAction.toUpperCase().slice(0, 12);
  }
  const saved = insertTableRow(tableName, updated, pkField);
  return { ok: true, message: `Acción RAP ${matchedAction} ejecutada sobre ${keyVal} -> status=${String(saved.status)}.`, row: saved };
}

// ============================================================================
// SIMULATED AUTHORIZATIONS (PFCG ROLES / AUTHORITY-CHECK / SU53 LOG)
// ============================================================================

export function setActiveAuthProfile(profileId: string): AuthProfileDef {
  const s = getWbStore();
  const found = s.authProfiles.find((p) => p.id.toUpperCase() === String(profileId || '').trim().toUpperCase());
  if (!found) {
    throw new Error(`Perfil PFCG simulado "${profileId}" no encontrado.`);
  }
  s.activeAuthProfileId = found.id;
  return found;
}

export function updateAuthProfileRule(input: {
  profileId: string;
  objectName: string;
  description?: string;
  fields: Record<string, string[]>;
}): AuthProfileDef {
  const s = getWbStore();
  const profile = s.authProfiles.find((p) => p.id.toUpperCase() === String(input.profileId || '').trim().toUpperCase());
  if (!profile) {
    throw new Error(`Perfil PFCG "${input.profileId}" no encontrado.`);
  }
  const objUpper = String(input.objectName || '').trim().toUpperCase();
  if (!/^[A-Z][A-Z0-9_]{1,20}$/.test(objUpper)) {
    throw new Error('Nombre de objeto de autorización inválido (usa letras, números y guion bajo, ej. ZLAB_ORD).');
  }
  const cleanFields: Record<string, string[]> = {};
  for (const [k, vals] of Object.entries(input.fields || {})) {
    const fk = String(k).trim().toUpperCase();
    if (!fk || FORBIDDEN_KEYS.has(fk.toLowerCase())) continue;
    cleanFields[fk] = (Array.isArray(vals) ? vals : String(vals).split(','))
      .map((v) => String(v).trim().toUpperCase())
      .filter(Boolean)
      .slice(0, 20);
  }
  const rule: AuthObjectRule = {
    objectName: objUpper,
    description: String(input.description || `Objeto de autorización ${objUpper}`).slice(0, 140),
    fields: cleanFields,
  };
  const idx = profile.rules.findIndex((r) => r.objectName.toUpperCase() === objUpper);
  if (idx >= 0) {
    profile.rules[idx] = rule;
  } else {
    profile.rules.push(rule);
  }
  recordTransportEntry('AUTH', `${profile.id}_${objUpper}`, 'ZLAB_CORE', 'Modificado');
  return profile;
}

export function recordAuthCheckLogs(entries: AuthCheckLogEntry[]): void {
  if (!Array.isArray(entries) || entries.length === 0) return;
  const s = getWbStore();
  for (const e of entries) {
    s.authCheckLogs.unshift(e);
  }
  if (s.authCheckLogs.length > 80) {
    s.authCheckLogs.length = 80;
  }
}

export function clearAuthCheckLogs(): void {
  getWbStore().authCheckLogs = [];
}

