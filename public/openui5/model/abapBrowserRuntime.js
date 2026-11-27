/* Auto-generated from lib/abap/{database,linter,cds,workbench,examples,interpreter}.ts — OpenABAP Lab Clean-Room Browser Engine (Apache-2.0) */
sap.ui.define([], function () {
  "use strict";

  var STORAGE_KEY = "openabap_lab_wb_state_v1";

  var __modules = {
  "./database": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createSeedDatabase = createSeedDatabase;
exports.cloneDatabase = cloneDatabase;
exports.getLiveDatabase = getLiveDatabase;
exports.resetLiveDatabase = resetLiveDatabase;
exports.setLiveDatabase = setLiveDatabase;
exports.ensureTableInDatabase = ensureTableInDatabase;
exports.insertTableRow = insertTableRow;
exports.deleteTableRow = deleteTableRow;
exports.insertOrderRow = insertOrderRow;
exports.deleteOrderRow = deleteOrderRow;
/**
 * Datos 100% sintéticos y ficticios diseñados desde cero para el laboratorio.
 * No utiliza esquemas, nombres de tablas ni datos propietarios de SAP.
 * Cero PII, cero credenciales, cero identificadores reales.
 */
function createSeedDatabase() {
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
function sanitizeRow(row) {
    const clean = {};
    if (!row || typeof row !== 'object')
        return clean;
    for (const k of Object.keys(row)) {
        if (FORBIDDEN_DB_KEYS.has(k))
            continue;
        clean[k] = row[k];
    }
    return clean;
}
function cloneDatabase(db) {
    const cloned = {};
    if (!db || typeof db !== 'object')
        return cloned;
    for (const key of Object.keys(db)) {
        if (FORBIDDEN_DB_KEYS.has(key))
            continue;
        const rows = db[key];
        cloned[key] = Array.isArray(rows) ? rows.map((r) => sanitizeRow(r)) : [];
    }
    return cloned;
}
// Shared in-memory singleton for the OpenABAP browser runtime (isolated per student & resettable)
const globalForDb = globalThis;
function getStore() {
    if (!globalForDb.__openabapLiveDb) {
        globalForDb.__openabapLiveDb = createSeedDatabase();
    }
    return globalForDb.__openabapLiveDb;
}
function getLiveDatabase() {
    return getStore();
}
function resetLiveDatabase() {
    globalForDb.__openabapLiveDb = createSeedDatabase();
    return cloneDatabase(globalForDb.__openabapLiveDb);
}
function setLiveDatabase(db) {
    globalForDb.__openabapLiveDb = cloneDatabase(db);
}
const MAX_TABLES = 35;
const MAX_ROWS_PER_TABLE = 200;
function ensureTableInDatabase(tableName, initialRows = []) {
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
function insertTableRow(tableName, row, keyField) {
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
        const idx = rows.findIndex((r) => Object.prototype.hasOwnProperty.call(r, keyField) &&
            String(r[keyField]).toUpperCase() === String(safeRow[keyField]).toUpperCase());
        if (idx >= 0) {
            rows[idx] = { ...rows[idx], ...safeRow };
            return rows[idx];
        }
    }
    if (rows.length >= MAX_ROWS_PER_TABLE) {
        throw new Error(`La tabla ${tableName.toUpperCase()} alcanzó el límite seguro de ${MAX_ROWS_PER_TABLE} registros en el sandbox.`);
    }
    rows.push(safeRow);
    return safeRow;
}
function deleteTableRow(tableName, keyField, keyValue) {
    const db = getStore();
    const key = tableName.toLowerCase();
    if (FORBIDDEN_DB_KEYS.has(key) || FORBIDDEN_DB_KEYS.has(keyField))
        return false;
    if (!Object.prototype.hasOwnProperty.call(db, key))
        return false;
    const rows = db[key];
    if (!rows)
        return false;
    const before = rows.length;
    db[key] = rows.filter((r) => !Object.prototype.hasOwnProperty.call(r, keyField) ||
        String(r[keyField]).toUpperCase() !== String(keyValue).toUpperCase());
    return db[key].length < before;
}
function insertOrderRow(row) {
    return insertTableRow('zlab_orders', row, 'order_id');
}
function deleteOrderRow(orderId) {
    return deleteTableRow('zlab_orders', 'order_id', orderId);
}

  },

  "./linter": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.lintAbapCode = lintAbapCode;
exports.formatAbapCode = formatAbapCode;
const SECRET_PATTERNS = [
    { regex: /\b(AKIA[0-9A-Z]{16})\b/, label: 'Posible clave AWS Access Key' },
    { regex: /\b(password|passwd|secret_key|api_key|token)\s*=\s*['"][^'"]{4,}['"]/i, label: 'Posible secreto o credencial embebida' },
    { regex: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/i, label: 'Clave privada detectada en código fuente' },
    { regex: /\b[A-Za-z0-9._%+-]+@(?!example\.com|demo\.local|sandbox\.test)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, label: 'Posible correo electrónico real (política cero PII)' },
];
const OBSOLETE_STATEMENTS = [
    {
        regex: /^\s*MOVE\s+.+\s+TO\s+/i,
        ruleId: 'CLEAN-001',
        message: 'Sentencia obsoleta MOVE ... TO detectada.',
        suggestion: 'Usa asignación directa con el operador = (ej. lv_dest = lv_src.).',
    },
    {
        regex: /^\s*COMPUTE\s+/i,
        ruleId: 'CLEAN-002',
        message: 'Sentencia obsoleta COMPUTE detectada.',
        suggestion: 'Asigna expresiones aritméticas directamente sin la palabra clave COMPUTE.',
    },
    {
        regex: /^\s*(ADD|SUBTRACT|MULTIPLY|DIVIDE)\s+.+\s+(TO|FROM|BY)\s+/i,
        ruleId: 'CLEAN-003',
        message: 'Operador aritmético clásico (ADD/SUBTRACT/MULTIPLY/DIVIDE) detectado.',
        suggestion: 'Usa operadores modernos +=, -=, *= o expresiones en línea.',
    },
    {
        regex: /\bWITH\s+HEADER\s+LINE\b|\bOCCURS\s+\d+/i,
        ruleId: 'CLEAN-004',
        message: 'Tabla interna con HEADER LINE u OCCURS está obsoleta.',
        suggestion: 'Declara tipos explícitos con TYPES ... TYPE STANDARD TABLE OF ... y áreas de trabajo separadas.',
    },
];
function lintAbapCode(code) {
    const issues = [];
    const lines = code.split('\n');
    let insideCatch = false;
    let catchLine = 0;
    let catchHasStatements = false;
    let hasClassrunInterface = /\bINTERFACES\s+if_oo_adt_classrun\b/i.test(code);
    let hasReportStatement = /^\s*REPORT\s+\w+/im.test(code);
    let warnedOutInReport = false;
    const guardedFaeTables = new Set();
    for (let i = 0; i < lines.length; i++) {
        const rawLine = lines[i];
        const lineNum = i + 1;
        const trimmed = rawLine.trim();
        // Check line length even for comments
        if (rawLine.length > 120) {
            issues.push({
                line: lineNum,
                ruleId: 'STYLE-120',
                severity: 'warning',
                message: `La línea supera el máximo recomendado de 120 caracteres (${rawLine.length}).`,
                suggestion: 'Divide la sentencia en múltiples líneas siguiendo la guía Clean ABAP.',
            });
        }
        // Security check (runs even on commented lines to prevent leaked secrets)
        for (const pattern of SECRET_PATTERNS) {
            if (pattern.regex.test(rawLine)) {
                issues.push({
                    line: lineNum,
                    ruleId: 'SEC-001',
                    severity: 'error',
                    message: `${pattern.label}. Está prohibido incluir credenciales o PII en el sandbox.`,
                    suggestion: 'Usa únicamente variables o datos sintéticos de prueba (nunca credenciales, secretos ni PII real).',
                });
            }
        }
        // Skip pure comments for syntax/style rules
        if (trimmed === '' || trimmed.startsWith('*') || trimmed.startsWith('"')) {
            continue;
        }
        // Strip inline comment for code analysis
        const codeOnly = stripInlineComment(trimmed);
        // Check obsolete statements
        for (const rule of OBSOLETE_STATEMENTS) {
            if (rule.regex.test(codeOnly)) {
                issues.push({
                    line: lineNum,
                    ruleId: rule.ruleId,
                    severity: 'warning',
                    message: rule.message,
                    suggestion: rule.suggestion,
                });
            }
        }
        // Detect SAP standard table references (boundary honesty reminder)
        const sapTableMatch = codeOnly.match(/\bFROM\s+(MARA|MARC|MARD|VBAK|VBAP|VBRK|VBRP|LIKP|LIPS|EKKO|EKPO|BKPF|BSEG|ACDOCA|KNA1|LFA1|BUT000|T001|T001W|PA0001|SFLIGHT|SPFLI|SCARR|USR02)\b/i);
        if (sapTableMatch) {
            issues.push({
                line: lineNum,
                ruleId: 'LEGAL-SAP-TBL',
                severity: 'error',
                message: `Referencia a tabla estándar de SAP (${sapTableMatch[1].toUpperCase()}) no permitida en el sandbox open source.`,
                suggestion: 'Usa exclusivamente las tablas sintéticas del laboratorio: zlab_orders, zlab_products, zlab_customers o tus tablas ZLAB_* del Workbench.',
            });
        }
        // ABAP Cloud / Clean Core (Tier-1) readiness advisory — keeps R/3 Classic runnable while educating on ABAP Cloud
        const cloudClassicMatch = codeOnly.match(/^\s*(WRITE\b|FORM\s+\w+|PERFORM\s+\w+|CALL\s+SCREEN\b|TABLES\s+\w+)/i);
        if (cloudClassicMatch) {
            issues.push({
                line: lineNum,
                ruleId: 'CLOUD-001',
                severity: 'info',
                message: `Construcción R/3 clásica (${cloudClassicMatch[1].toUpperCase()}): válida en modo educativo clásico, no permitida en perfil estricto ABAP Cloud (Tier-1).`,
                suggestion: 'Para código 100% portable a ABAP Cloud, usa clases con INTERFACES if_oo_adt_classrun, métodos OO y Open CDS / OData v4.',
            });
        }
        // Empty CATCH block detection
        if (/^CATCH\b/i.test(codeOnly)) {
            if (insideCatch && !catchHasStatements) {
                issues.push({
                    line: catchLine,
                    ruleId: 'CLEAN-010',
                    severity: 'warning',
                    message: 'Bloque CATCH vacío detectado; las excepciones no deben silenciarse.',
                    suggestion: 'Registra el error, propaga la excepción o añade un manejo explícito.',
                });
            }
            insideCatch = true;
            catchLine = lineNum;
            catchHasStatements = false;
        }
        else if (/^(CLEANUP|ENDTRY)\b/i.test(codeOnly)) {
            if (insideCatch && !catchHasStatements) {
                issues.push({
                    line: catchLine,
                    ruleId: 'CLEAN-010',
                    severity: 'warning',
                    message: 'Bloque CATCH vacío detectado; las excepciones no deben silenciarse.',
                    suggestion: 'Registra el error o maneja explícitamente la excepción capturada.',
                });
            }
            insideCatch = false;
        }
        else if (insideCatch) {
            catchHasStatements = true;
        }
        // SELECT * advisory
        if (/\bSELECT\s+\*\s+FROM\b/i.test(codeOnly)) {
            issues.push({
                line: lineNum,
                ruleId: 'PERF-001',
                severity: 'info',
                message: 'Uso de SELECT * detectado.',
                suggestion: 'Especifica la lista explícita de columnas necesarias para optimizar ancho de banda y memoria.',
            });
        }
        // Track IS NOT INITIAL / lines(...) > 0 guards for FOR ALL ENTRIES safety
        const notInitGuard = codeOnly.match(/\bIF\s+(?:NOT\s+)?(\w+)\s+IS\s+NOT\s+INITIAL\b/i);
        if (notInitGuard) {
            guardedFaeTables.add(notInitGuard[1].toLowerCase());
        }
        const notIsInitGuard = codeOnly.match(/\bIF\s+NOT\s+(\w+)\s+IS\s+INITIAL\b/i);
        if (notIsInitGuard) {
            guardedFaeTables.add(notIsInitGuard[1].toLowerCase());
        }
        const linesGuard = codeOnly.match(/\bIF\s+lines\(\s*(\w+)\s*\)\s*(?:>|>=|<>)\s*0\b/i);
        if (linesGuard) {
            guardedFaeTables.add(linesGuard[1].toLowerCase());
        }
        // FOR ALL ENTRIES without IS NOT INITIAL guard (classic SAP full-table-scan pitfall)
        const faeMatch = codeOnly.match(/\bFOR\s+ALL\s+ENTRIES\s+IN\s+@?(\w+)\b/i);
        if (faeMatch && !guardedFaeTables.has(faeMatch[1].toLowerCase())) {
            issues.push({
                line: lineNum,
                ruleId: 'PERF-FAE',
                severity: 'warning',
                message: `FOR ALL ENTRIES IN ${faeMatch[1].toUpperCase()} sin comprobación previa IS NOT INITIAL: si la tabla está vacía, SAP real lee TODA la tabla de BD.`,
                suggestion: `Protege siempre el SELECT con: IF ${faeMatch[1]} IS NOT INITIAL. ... ENDIF.`,
            });
        }
        // Packed TYPE p without DECIMALS (in real SAP ABAP, TYPE p defaults to 0 decimals and rounds away cents!)
        if (/\bTYPE\s+p\b/i.test(codeOnly) &&
            !/\bDECIMALS\s+\d+/i.test(codeOnly) &&
            !/\bTYPE\s+p\s+LENGTH\s+\d+\s+DECIMALS\s+\d+/i.test(codeOnly)) {
            issues.push({
                line: lineNum,
                ruleId: 'TYPE-P-DEC',
                severity: 'warning',
                message: 'Declaración TYPE p sin DECIMALS: en SAP ABAP real TYPE p tiene 0 decimales y trunca/redondea céntimos.',
                suggestion: 'Especifica TYPE p LENGTH 13 DECIMALS 2 en variables/estructuras, o usa TYPE decfloat34 en firmas de métodos.',
            });
        }
        // out->write( ) outside IF_OO_ADT_CLASSRUN (does not compile in real SAP REPORT programs)
        if (!warnedOutInReport && (hasReportStatement || !hasClassrunInterface) && /\bout->write\s*\(/i.test(codeOnly)) {
            warnedOutInReport = true;
            issues.push({
                line: lineNum,
                ruleId: 'SYNTAX-OUT',
                severity: 'warning',
                message: 'out->write( ) solo existe en clases con INTERFACES if_oo_adt_classrun (no compila en un REPORT real de SAP).',
                suggestion: 'En un REPORT usa cl_demo_output=>write( ) o WRITE /; en ABAP Cloud usa CLASS ... INTERFACES if_oo_adt_classrun.',
            });
        }
    }
    return issues;
}
function formatAbapCode(code) {
    const lines = code.split('\n');
    let indent = 0;
    const formatted = [];
    const dedentBefore = /^(ENDIF|ENDLOOP|ENDDO|ENDWHILE|ENDCASE|ENDTRY|ENDCLASS|ENDMETHOD|ENDINTERFACE|ENDFORM|ELSE|ELSEIF|WHEN|CATCH|CLEANUP|PROTECTED\s+SECTION|PRIVATE\s+SECTION|PUBLIC\s+SECTION)\b/i;
    const indentAfter = /^(IF|ELSE|ELSEIF|LOOP|DO|WHILE|CASE|WHEN|TRY|CATCH|CLEANUP|FORM|CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)|METHOD|INTERFACE|PUBLIC\s+SECTION|PROTECTED\s+SECTION|PRIVATE\s+SECTION|TYPES:\s*BEGIN\s+OF|TYPES\s+BEGIN\s+OF)\b/i;
    const endOfType = /^END\s+OF\b/i;
    for (const rawLine of lines) {
        const trimmed = rawLine.trim();
        if (trimmed === '') {
            formatted.push('');
            continue;
        }
        if (trimmed.startsWith('*')) {
            formatted.push(trimmed);
            continue;
        }
        const codeOnly = stripInlineComment(trimmed);
        if (dedentBefore.test(codeOnly) || endOfType.test(codeOnly)) {
            indent = Math.max(0, indent - 1);
        }
        // Special alignment for SECTION keywords inside CLASS
        const currentIndent = /^(PUBLIC|PROTECTED|PRIVATE)\s+SECTION\b/i.test(codeOnly)
            ? Math.max(1, indent)
            : indent;
        formatted.push(`${'  '.repeat(currentIndent)}${trimmed}`);
        if (indentAfter.test(codeOnly) && !/\bEND(IF|LOOP|DO|WHILE|CASE|TRY|CLASS|METHOD|INTERFACE)\b/i.test(codeOnly)) {
            // Avoid double indenting CLASS ... DEFINITION DEFERRED
            if (!/^CLASS\s+\w+\s+DEFINITION\s+DEFERRED\b/i.test(codeOnly)) {
                indent = currentIndent + 1;
            }
        }
    }
    return formatted.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd() + '\n';
}
function stripInlineComment(line) {
    let inSingle = false;
    let inTemplate = false;
    for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (inTemplate && ch === '\\' && i + 1 < line.length) {
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle)
            inTemplate = !inTemplate;
        else if (ch === '"' && !inSingle && !inTemplate)
            return line.slice(0, i).trim();
    }
    return line;
}

  },

  "./cds": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_CDS_VIEWS = void 0;
exports.parseCdsView = parseCdsView;
exports.evaluateCdsView = evaluateCdsView;
/**
 * Motor clean-room Open CDS View Entities (Apache-2.0).
 * Parsea y evalúa vistas declarativas DEFINE VIEW ENTITY ... AS SELECT FROM ...
 * directamente sobre la base de datos sintética ZLAB_*.
 * Sin componentes ni gramáticas propietarias de SAP.
 */
exports.DEFAULT_CDS_VIEWS = [
    {
        name: 'zlab_i_order_overview',
        packageName: 'ZLAB_SALES',
        title: 'Vista Compuesta de Pedidos y Clientes',
        description: 'Open CDS View Entity con INNER JOIN entre zlab_orders y zlab_customers más columnas calculadas.',
        active: true,
        lastActivatedAt: '2026-11-23T12:00:00.000Z',
        sourceCode: `@EndUserText.label: 'Resumen de Pedidos Sintéticos'
@AccessControl.authorizationCheck: #NOT_REQUIRED
@UI.headerInfo.typeName: 'Pedido OpenABAP'
define view entity zlab_i_order_overview
  as select from zlab_orders as ord
    inner join zlab_customers as cust
      on ord.customer_id = cust.customer_id
{
  key ord.order_id      as order_id,
      ord.customer_id   as customer_id,
      cust.company_name as company_name,
      cust.country      as country,
      cust.tier         as customer_tier,
      ord.product_id    as product_id,
      ord.quantity      as quantity,
      ord.net_amount    as net_amount,
      ord.currency      as currency,
      ord.status        as status,
      ord.created_on    as created_on,
      case ord.status
        when 'APPROVED' then 'Aprobado'
        when 'PENDING'  then 'Pendiente'
        when 'DRAFT'    then 'Borrador'
        else 'Anulado'
      end               as status_text,
      ord.net_amount / ord.quantity as unit_avg
}
where ord.status <> 'CANCELLED'`,
    },
    {
        name: 'zlab_c_sales_by_country',
        packageName: 'ZLAB_SALES',
        title: 'Vista Analítica de Ventas por País',
        description: 'Open CDS View analítica con INNER JOIN, agregaciones COUNT/SUM y GROUP BY país.',
        active: true,
        lastActivatedAt: '2026-11-23T12:00:00.000Z',
        sourceCode: `@EndUserText.label: 'Ventas Sintéticas Agregadas por País'
@AccessControl.authorizationCheck: #NOT_REQUIRED
define view entity zlab_c_sales_by_country
  as select from zlab_orders as ord
    inner join zlab_customers as cust
      on ord.customer_id = cust.customer_id
{
  key cust.country          as country,
      count( * )            as total_orders,
      sum( ord.quantity )   as total_units,
      sum( ord.net_amount ) as total_revenue,
      avg( ord.net_amount ) as avg_order_value
}
where ord.status <> 'CANCELLED'
group by cust.country`,
    },
    {
        name: 'zlab_i_product_catalog',
        packageName: 'ZLAB_CORE',
        title: 'Catálogo de Productos y Valor de Inventario',
        description: 'Open CDS View sobre zlab_products con cálculo de valoración total de inventario y alerta de stock.',
        active: true,
        lastActivatedAt: '2026-11-23T12:00:00.000Z',
        sourceCode: `@EndUserText.label: 'Catálogo Sintético de Productos'
@AccessControl.authorizationCheck: #NOT_REQUIRED
define view entity zlab_i_product_catalog
  as select from zlab_products as prod
{
  key prod.product_id                as product_id,
      prod.sku                       as sku,
      prod.name                      as product_name,
      prod.category                  as category,
      prod.unit_price                as unit_price,
      prod.currency                  as currency,
      prod.stock                     as stock,
      prod.unit_price * prod.stock   as inventory_value,
      case
        when prod.stock < 40 then 'BAJO'
        else 'OPTIMO'
      end                            as stock_health
}`,
    },
];
function stripCdsComments(source) {
    return source
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .split('\n')
        .map((line) => line.replace(/\/\/.*$/, ''))
        .join('\n');
}
function splitTopLevelCommas(input) {
    const parts = [];
    let cur = '';
    let depth = 0;
    let inSingle = false;
    for (let i = 0; i < input.length; i++) {
        const ch = input[i];
        if (ch === "'") {
            inSingle = !inSingle;
            cur += ch;
            continue;
        }
        if (!inSingle) {
            if (ch === '(')
                depth++;
            else if (ch === ')')
                depth = Math.max(0, depth - 1);
            else if (ch === ',' && depth === 0) {
                if (cur.trim())
                    parts.push(cur.trim());
                cur = '';
                continue;
            }
        }
        cur += ch;
    }
    if (cur.trim())
        parts.push(cur.trim());
    return parts;
}
const MAX_CDS_SOURCE_BYTES = 16 * 1024;
const MAX_CDS_JOIN_ROWS = 2000;
function utf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
        return new TextEncoder().encode(str).length;
    }
    return str.length;
}
function parseCdsView(sourceCode) {
    if (typeof sourceCode !== 'string' || utf8ByteLength(sourceCode) > MAX_CDS_SOURCE_BYTES) {
        throw new Error('El código fuente Open CDS supera el límite seguro de 16 KB.');
    }
    const clean = stripCdsComments(sourceCode);
    const annotations = {};
    const annRegex = /@([\w.]+)\s*:\s*([^\n]+)/g;
    let annM;
    while ((annM = annRegex.exec(clean)) !== null) {
        annotations[annM[1]] = annM[2].trim().replace(/^'|'$/g, '');
    }
    const bodyOnly = clean.replace(/^\s*@[^\n]+$/gm, '').trim();
    const headerMatch = bodyOnly.match(/define\s+(?:root\s+)?view(?:\s+entity)?\s+(\w+)\s+as\s+select\s+from\s+(\w+)(?:\s+as\s+(\w+))?([\s\S]*?)\{([\s\S]*?)\}([\s\S]*)$/i);
    if (!headerMatch) {
        throw new Error('Sintaxis Open CDS inválida. Usa: DEFINE VIEW ENTITY <nombre> AS SELECT FROM <tabla> { campo1, campo2 }.');
    }
    const viewName = headerMatch[1].toLowerCase();
    const baseTable = headerMatch[2].toLowerCase();
    const baseAlias = (headerMatch[3] || baseTable).toLowerCase();
    const joinBlock = (headerMatch[4] || '').trim();
    const selectListRaw = (headerMatch[5] || '').trim();
    const trailing = (headerMatch[6] || '').trim();
    // Parse joins
    const joins = [];
    const joinRegex = /(inner|left\s+outer|left)\s+join\s+(\w+)(?:\s+as\s+(\w+))?\s+on\s+([\w.]+)\s*=\s*([\w.]+)/gi;
    let jm;
    while ((jm = joinRegex.exec(joinBlock)) !== null) {
        joins.push({
            type: jm[1].toLowerCase().startsWith('left') ? 'left' : 'inner',
            table: jm[2].toLowerCase(),
            alias: (jm[3] || jm[2]).toLowerCase(),
            leftExpr: jm[4].toLowerCase(),
            rightExpr: jm[5].toLowerCase(),
        });
    }
    // Parse projection fields
    const rawFields = splitTopLevelCommas(selectListRaw);
    const fields = rawFields.map((raw) => {
        let f = raw.replace(/^\s*@[^\n]+\n?/gm, '').trim();
        const isKey = /^key\s+/i.test(f);
        if (isKey)
            f = f.replace(/^key\s+/i, '').trim();
        const asMatch = f.match(/^([\s\S]+?)\s+as\s+(\w+)$/i);
        if (asMatch) {
            return {
                expr: asMatch[1].trim(),
                alias: asMatch[2].trim().toLowerCase(),
                isKey,
            };
        }
        const simpleCol = f.includes('.') ? f.split('.').pop() : f;
        return {
            expr: f,
            alias: simpleCol.trim().toLowerCase(),
            isKey,
        };
    });
    if (fields.length === 0) {
        throw new Error('La vista Open CDS debe proyectar al menos una columna dentro de { ... }.');
    }
    // Parse trailing WHERE and GROUP BY
    let whereClause;
    let groupByFields = [];
    const groupMatch = trailing.match(/\bgroup\s+by\s+([\s\S]+)$/i);
    let beforeGroup = trailing;
    if (groupMatch) {
        groupByFields = groupMatch[1]
            .replace(/;\s*$/, '')
            .split(',')
            .map((s) => s.trim().toLowerCase())
            .filter(Boolean);
        beforeGroup = trailing.slice(0, groupMatch.index).trim();
    }
    const whereMatch = beforeGroup.match(/\bwhere\s+([\s\S]+)$/i);
    if (whereMatch) {
        whereClause = whereMatch[1].replace(/;\s*$/, '').trim();
    }
    return {
        viewName,
        baseTable,
        baseAlias,
        joins,
        fields,
        whereClause,
        groupByFields,
        annotations,
    };
}
function resolveField(row, token) {
    const clean = token.trim().toLowerCase();
    if (Object.prototype.hasOwnProperty.call(row, clean))
        return row[clean];
    if (clean.includes('.')) {
        const bare = clean.split('.').pop();
        if (Object.prototype.hasOwnProperty.call(row, bare))
            return row[bare];
    }
    return '';
}
function evalScalarExpr(expr, row) {
    const t = expr.trim();
    // String literal
    if (/^'[^']*'$/.test(t))
        return t.slice(1, -1);
    // Number literal
    if (/^-?\d+(?:\.\d+)?$/.test(t))
        return Number(t);
    // cast( inner as ... )
    const castMatch = t.match(/^cast\s*\(\s*([\s\S]+?)\s+as\s+[\w.(),\s]+\)$/i);
    if (castMatch) {
        return evalScalarExpr(castMatch[1], row);
    }
    // CASE expr WHEN ... THEN ... ELSE ... END  OR  CASE WHEN cond THEN ... ELSE ... END
    const caseMatch = t.match(/^case\b([\s\S]+?)\bend$/i);
    if (caseMatch) {
        const inner = caseMatch[1].trim();
        const firstWhenIdx = inner.search(/\bwhen\b/i);
        const switchTargetExpr = firstWhenIdx > 0 ? inner.slice(0, firstWhenIdx).trim() : '';
        const switchTargetVal = switchTargetExpr ? evalScalarExpr(switchTargetExpr, row) : undefined;
        const branchesStr = firstWhenIdx >= 0 ? inner.slice(firstWhenIdx) : inner;
        const elseMatch = branchesStr.match(/\belse\s+([\s\S]+)$/i);
        const whenPart = elseMatch ? branchesStr.slice(0, elseMatch.index) : branchesStr;
        const whenRegex = /\bwhen\s+([\s\S]+?)\s+then\s+([\s\S]+?)(?=\bwhen\b|$)/gi;
        let wm;
        while ((wm = whenRegex.exec(whenPart)) !== null) {
            const condExpr = wm[1].trim();
            const thenExpr = wm[2].trim();
            if (switchTargetExpr) {
                const cmpVal = evalScalarExpr(condExpr, row);
                if (String(switchTargetVal) === String(cmpVal)) {
                    return evalScalarExpr(thenExpr, row);
                }
            }
            else if (evalCdsCondition(condExpr, row)) {
                return evalScalarExpr(thenExpr, row);
            }
        }
        return elseMatch ? evalScalarExpr(elseMatch[1].trim(), row) : '';
    }
    // Simple arithmetic (+ - * /)
    const addSub = t.match(/^(.+?)\s*([+-])\s*([^+-]+)$/);
    if (addSub && !t.includes("'") && !/^\s*case\b/i.test(t)) {
        const l = Number(evalScalarExpr(addSub[1], row));
        const r = Number(evalScalarExpr(addSub[3], row));
        return addSub[2] === '+' ? Number((l + r).toFixed(2)) : Number((l - r).toFixed(2));
    }
    const mulDiv = t.match(/^(.+?)\s*([*/])\s*([^*/]+)$/);
    if (mulDiv && !t.includes("'")) {
        const l = Number(evalScalarExpr(mulDiv[1], row));
        const r = Number(evalScalarExpr(mulDiv[3], row));
        if (mulDiv[2] === '*')
            return Number((l * r).toFixed(2));
        return r === 0 ? 0 : Number((l / r).toFixed(2));
    }
    // Field lookup
    return resolveField(row, t);
}
function evalCdsCondition(cond, row) {
    const t = cond.trim();
    const orParts = t.split(/\s+or\s+/i);
    if (orParts.length > 1)
        return orParts.some((p) => evalCdsCondition(p, row));
    const andParts = t.split(/\s+and\s+/i);
    if (andParts.length > 1)
        return andParts.every((p) => evalCdsCondition(p, row));
    const m = t.match(/^(.+?)\s*(<>|!=|>=|<=|=|>|<)\s*(.+)$/);
    if (!m)
        return Boolean(evalScalarExpr(t, row));
    const left = evalScalarExpr(m[1], row);
    const right = evalScalarExpr(m[3], row);
    const op = m[2];
    const lNum = Number(left);
    const rNum = Number(right);
    const bothNum = !Number.isNaN(lNum) && !Number.isNaN(rNum) && left !== '' && right !== '';
    switch (op) {
        case '=':
            return bothNum ? lNum === rNum : String(left) === String(right);
        case '<>':
        case '!=':
            return bothNum ? lNum !== rNum : String(left) !== String(right);
        case '>':
            return bothNum ? lNum > rNum : String(left) > String(right);
        case '>=':
            return bothNum ? lNum >= rNum : String(left) >= String(right);
        case '<':
            return bothNum ? lNum < rNum : String(left) < String(right);
        case '<=':
            return bothNum ? lNum <= rNum : String(left) <= String(right);
        default:
            return false;
    }
}
function evaluateCdsView(sourceCode, db) {
    const start = performance.now();
    try {
        const parsed = parseCdsView(sourceCode);
        const baseRows = db[parsed.baseTable];
        if (!Array.isArray(baseRows)) {
            throw new Error(`Fuente "${parsed.baseTable.toUpperCase()}" no encontrada en el Diccionario DDIC sintético.`);
        }
        // Build combined rows with alias-prefixed keys
        let workingRows = baseRows.map((row) => {
            const combined = { ...row };
            for (const [k, v] of Object.entries(row)) {
                combined[`${parsed.baseAlias}.${k.toLowerCase()}`] = v;
                combined[k.toLowerCase()] = v;
            }
            return combined;
        });
        // Apply JOINs
        for (const join of parsed.joins) {
            const joinTable = db[join.table];
            if (!Array.isArray(joinTable)) {
                throw new Error(`Tabla en JOIN "${join.table.toUpperCase()}" no existe en DDIC.`);
            }
            const nextRows = [];
            for (const leftRow of workingRows) {
                let matched = false;
                for (const rightRaw of joinTable) {
                    const rightScoped = {};
                    for (const [k, v] of Object.entries(rightRaw)) {
                        rightScoped[`${join.alias}.${k.toLowerCase()}`] = v;
                        rightScoped[k.toLowerCase()] = v;
                    }
                    const lVal = resolveField(leftRow, join.leftExpr) || resolveField(rightScoped, join.leftExpr);
                    const rVal = resolveField(rightScoped, join.rightExpr) || resolveField(leftRow, join.rightExpr);
                    if (String(lVal) === String(rVal)) {
                        matched = true;
                        const merged = { ...leftRow };
                        for (const [k, v] of Object.entries(rightRaw)) {
                            merged[`${join.alias}.${k.toLowerCase()}`] = v;
                            if (!Object.prototype.hasOwnProperty.call(merged, k.toLowerCase()))
                                merged[k.toLowerCase()] = v;
                        }
                        nextRows.push(merged);
                        if (nextRows.length > MAX_CDS_JOIN_ROWS) {
                            throw new Error(`El JOIN de la vista Open CDS superó el límite seguro de ${MAX_CDS_JOIN_ROWS} filas.`);
                        }
                    }
                }
                if (!matched && join.type === 'left') {
                    nextRows.push({ ...leftRow });
                }
            }
            workingRows = nextRows;
        }
        // Apply WHERE
        if (parsed.whereClause) {
            workingRows = workingRows.filter((r) => evalCdsCondition(parsed.whereClause, r));
        }
        const hasAggregates = parsed.fields.some((f) => /^(count|sum|avg|min|max)\s*\(/i.test(f.expr));
        const outputRows = [];
        if (parsed.groupByFields.length > 0 || hasAggregates) {
            const groups = new Map();
            for (const row of workingRows) {
                const gKey = parsed.groupByFields
                    .map((gf) => String(resolveField(row, gf)))
                    .join('||');
                const list = groups.get(gKey) || [];
                list.push(row);
                groups.set(gKey, list);
            }
            for (const groupRows of groups.values()) {
                const outRow = {};
                for (const field of parsed.fields) {
                    const aggM = field.expr.match(/^(count|sum|avg|min|max)\s*\(\s*([^)]+)\s*\)$/i);
                    if (aggM) {
                        const fn = aggM[1].toLowerCase();
                        const arg = aggM[2].trim();
                        if (fn === 'count') {
                            outRow[field.alias] = groupRows.length;
                        }
                        else {
                            const vals = groupRows.map((gr) => Number(evalScalarExpr(arg, gr)) || 0);
                            if (fn === 'sum')
                                outRow[field.alias] = Number(vals.reduce((a, b) => a + b, 0).toFixed(2));
                            else if (fn === 'avg')
                                outRow[field.alias] = vals.length
                                    ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2))
                                    : 0;
                            else if (fn === 'min')
                                outRow[field.alias] = vals.length ? Math.min(...vals) : 0;
                            else if (fn === 'max')
                                outRow[field.alias] = vals.length ? Math.max(...vals) : 0;
                        }
                    }
                    else {
                        outRow[field.alias] = evalScalarExpr(field.expr, groupRows[0]);
                    }
                }
                outputRows.push(outRow);
            }
        }
        else {
            for (const row of workingRows) {
                const outRow = {};
                for (const field of parsed.fields) {
                    outRow[field.alias] = evalScalarExpr(field.expr, row);
                }
                outputRows.push(outRow);
            }
        }
        return {
            success: true,
            viewName: parsed.viewName,
            baseSource: parsed.baseTable,
            columns: parsed.fields.map((f) => f.alias),
            rows: outputRows,
            annotations: parsed.annotations,
            durationMs: Number((performance.now() - start).toFixed(2)),
        };
    }
    catch (err) {
        return {
            success: false,
            viewName: 'error',
            baseSource: '',
            columns: [],
            rows: [],
            annotations: {},
            durationMs: Number((performance.now() - start).toFixed(2)),
            error: err instanceof Error ? err.message : 'Error evaluando Open CDS View.',
        };
    }
}

  },

  "./workbench": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_AUTH_PROFILES = exports.DEFAULT_BDEFS = exports.DEFAULT_MESSAGE_CLASSES = exports.DEFAULT_DATA_ELEMENTS = exports.DEFAULT_DOMAINS = exports.DEFAULT_SERVICE_BINDINGS = exports.DEFAULT_DDIC_TABLES = void 0;
exports.getWorkbenchSnapshot = getWorkbenchSnapshot;
exports.getLiveCdsViews = getLiveCdsViews;
exports.getLiveDdicTables = getLiveDdicTables;
exports.getLiveServiceBindings = getLiveServiceBindings;
exports.getLiveMessageClasses = getLiveMessageClasses;
exports.getLiveBdefs = getLiveBdefs;
exports.getLiveAuthProfiles = getLiveAuthProfiles;
exports.getActiveAuthProfile = getActiveAuthProfile;
exports.resetWorkbenchState = resetWorkbenchState;
exports.recordTransportEntry = recordTransportEntry;
exports.createCustomDdicTable = createCustomDdicTable;
exports.upsertDdicRow = upsertDdicRow;
exports.removeDdicRow = removeDdicRow;
exports.saveAndActivateCdsView = saveAndActivateCdsView;
exports.createServiceBinding = createServiceBinding;
exports.releaseTransportRequest = releaseTransportRequest;
exports.buildDatabaseWithMaterializedCds = buildDatabaseWithMaterializedCds;
exports.queryEntityRows = queryEntityRows;
exports.generateODataV4MetadataXml = generateODataV4MetadataXml;
exports.createDdicDomain = createDdicDomain;
exports.createDdicDataElement = createDdicDataElement;
exports.upsertMessageEntry = upsertMessageEntry;
exports.parseBdefSource = parseBdefSource;
exports.saveAndActivateBdef = saveAndActivateBdef;
exports.executeBdefAction = executeBdefAction;
exports.setActiveAuthProfile = setActiveAuthProfile;
exports.updateAuthProfileRule = updateAuthProfileRule;
exports.recordAuthCheckLogs = recordAuthCheckLogs;
exports.clearAuthCheckLogs = clearAuthCheckLogs;
const database_1 = require("./database");
const cds_1 = require("./cds");
/**
 * OpenABAP Workbench Store (100% Open Source / Clean-Room):
 * Equivalente abierto a las capacidades principales de un entorno ABAP Developer Trial:
 * - Diccionario de Datos abierto (DDIC: tablas ZLAB_* creables en caliente)
 * - Open CDS View Entities (vistas declarativas con JOIN, CASE y GROUP BY)
 * - Service Bindings OData v4 (OASIS) con $metadata XML y Preview OpenUI5
 * - Organizador de Transportes (CTS abierto / paquete reproducible Git)
 */
exports.DEFAULT_DDIC_TABLES = [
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
exports.DEFAULT_SERVICE_BINDINGS = [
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
exports.DEFAULT_DOMAINS = [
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
exports.DEFAULT_DATA_ELEMENTS = [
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
exports.DEFAULT_MESSAGE_CLASSES = [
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
exports.DEFAULT_BDEFS = [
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
exports.DEFAULT_AUTH_PROFILES = [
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
function createDefaultTransports() {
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
const globalForWb = globalThis;
function getWbStore() {
    if (!globalForWb.__openabapWorkbench) {
        globalForWb.__openabapWorkbench = {
            ddicTables: structuredClone(exports.DEFAULT_DDIC_TABLES),
            domains: structuredClone(exports.DEFAULT_DOMAINS),
            dataElements: structuredClone(exports.DEFAULT_DATA_ELEMENTS),
            messageClasses: structuredClone(exports.DEFAULT_MESSAGE_CLASSES),
            cdsViews: structuredClone(cds_1.DEFAULT_CDS_VIEWS),
            bdefs: structuredClone(exports.DEFAULT_BDEFS),
            serviceBindings: structuredClone(exports.DEFAULT_SERVICE_BINDINGS),
            authProfiles: structuredClone(exports.DEFAULT_AUTH_PROFILES),
            activeAuthProfileId: 'Z_DEV_FULL',
            authCheckLogs: [],
            transports: createDefaultTransports(),
        };
    }
    return globalForWb.__openabapWorkbench;
}
function getWorkbenchSnapshot() {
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
        database: (0, database_1.cloneDatabase)((0, database_1.getLiveDatabase)()),
    };
}
function getLiveCdsViews() {
    return getWbStore().cdsViews;
}
function getLiveDdicTables() {
    return getWbStore().ddicTables;
}
function getLiveServiceBindings() {
    return getWbStore().serviceBindings;
}
function getLiveMessageClasses() {
    return getWbStore().messageClasses;
}
function getLiveBdefs() {
    return getWbStore().bdefs;
}
function getLiveAuthProfiles() {
    return getWbStore().authProfiles;
}
function getActiveAuthProfile() {
    const s = getWbStore();
    return s.authProfiles.find((p) => p.id === s.activeAuthProfileId) || s.authProfiles[0];
}
function resetWorkbenchState() {
    (0, database_1.resetLiveDatabase)();
    globalForWb.__openabapWorkbench = {
        ddicTables: structuredClone(exports.DEFAULT_DDIC_TABLES),
        domains: structuredClone(exports.DEFAULT_DOMAINS),
        dataElements: structuredClone(exports.DEFAULT_DATA_ELEMENTS),
        messageClasses: structuredClone(exports.DEFAULT_MESSAGE_CLASSES),
        cdsViews: structuredClone(cds_1.DEFAULT_CDS_VIEWS),
        bdefs: structuredClone(exports.DEFAULT_BDEFS),
        serviceBindings: structuredClone(exports.DEFAULT_SERVICE_BINDINGS),
        authProfiles: structuredClone(exports.DEFAULT_AUTH_PROFILES),
        activeAuthProfileId: 'Z_DEV_FULL',
        authCheckLogs: [],
        transports: createDefaultTransports(),
    };
    return getWorkbenchSnapshot();
}
function recordTransportEntry(objectType, objectName, packageName, status = 'Modificado') {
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
    const existing = openReq.objects.find((o) => o.objectType === objectType && o.objectName === upperName);
    const now = new Date().toISOString();
    if (existing) {
        existing.status = status;
        existing.updatedAt = now;
    }
    else {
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
function escapeXmlAttr(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&apos;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}
function sanitizeXmlIdentifier(raw, fallback = 'field') {
    const cleaned = String(raw || '')
        .trim()
        .replace(/[^a-zA-Z0-9_]/g, '_');
    if (!cleaned || !/^[a-zA-Z_]/.test(cleaned)) {
        return `${fallback}_${cleaned}`.slice(0, 64);
    }
    return cleaned.slice(0, 64);
}
function createCustomDdicTable(def, seedRow) {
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
        throw new Error('Por cumplimiento legal, las tablas personalizadas deben usar el prefijo ZLAB_ (solo letras, números y guion bajo, máx. 30 caracteres).');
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
    const seenFields = new Set();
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
        const allowedType = f.dataType === 'CHAR' ||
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
    const normalized = {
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
    let safeSeed = [];
    if (seedRow && typeof seedRow === 'object' && !Array.isArray(seedRow)) {
        const typedSeed = {};
        for (const field of normalizedFields) {
            const raw = Object.prototype.hasOwnProperty.call(seedRow, field.name) ? seedRow[field.name] : undefined;
            if (field.dataType === 'INT4' || field.dataType === 'DEC' || field.dataType === 'CURR') {
                const n = raw === undefined || raw === '' ? 0 : Number(raw);
                typedSeed[field.name] = Number.isFinite(n) ? n : 0;
            }
            else {
                typedSeed[field.name] = raw === undefined ? '' : String(raw).slice(0, 255);
            }
        }
        safeSeed = [typedSeed];
    }
    (0, database_1.ensureTableInDatabase)(cleanName, safeSeed);
    recordTransportEntry('TABL', cleanName, normalized.packageName, 'Nuevo');
    return normalized;
}
function upsertDdicRow(tableName, row) {
    const { ddicTables } = getWbStore();
    const cleanName = tableName.trim().toLowerCase();
    const tableDef = ddicTables.find((t) => t.name === cleanName);
    if (!tableDef) {
        throw new Error(`Tabla DDIC "${cleanName.toUpperCase()}" no encontrada.`);
    }
    const keyField = tableDef.fields.find((f) => f.isKey)?.name || tableDef.fields[0]?.name;
    const typedRow = {};
    for (const field of tableDef.fields) {
        const raw = Object.prototype.hasOwnProperty.call(row, field.name) ? row[field.name] : undefined;
        if (field.dataType === 'INT4' || field.dataType === 'DEC' || field.dataType === 'CURR') {
            const n = raw === undefined || raw === '' ? 0 : Number(raw);
            typedRow[field.name] = Number.isFinite(n) ? n : 0;
        }
        else {
            typedRow[field.name] = raw === undefined ? '' : String(raw).slice(0, 255);
        }
    }
    return (0, database_1.insertTableRow)(cleanName, typedRow, keyField);
}
function removeDdicRow(tableName, keyValue) {
    const { ddicTables } = getWbStore();
    const cleanName = tableName.trim().toLowerCase();
    const tableDef = ddicTables.find((t) => t.name === cleanName);
    if (!tableDef)
        return false;
    const keyField = tableDef.fields.find((f) => f.isKey)?.name || tableDef.fields[0]?.name;
    return (0, database_1.deleteTableRow)(cleanName, keyField, keyValue);
}
function saveAndActivateCdsView(input) {
    const { cdsViews } = getWbStore();
    const parsed = (0, cds_1.parseCdsView)(input.sourceCode);
    const viewName = parsed.viewName;
    if (!/^zlab_[a-z0-9_]{2,28}$/.test(viewName)) {
        throw new Error('Por política clean-room, las vistas Open CDS deben comenzar por ZLAB_ (ej. zlab_i_mi_vista).');
    }
    const preview = (0, cds_1.evaluateCdsView)(input.sourceCode, (0, database_1.getLiveDatabase)());
    if (!preview.success) {
        throw new Error(preview.error || 'Error al activar Open CDS View.');
    }
    const now = new Date().toISOString();
    const existingIdx = cdsViews.findIndex((v) => v.name === viewName);
    const viewDef = {
        name: viewName,
        packageName: (input.packageName || (existingIdx >= 0 ? cdsViews[existingIdx].packageName : 'ZLAB_SALES')).toUpperCase(),
        title: input.title || preview.annotations['EndUserText.label'] || viewName.toUpperCase(),
        description: input.description ||
            (existingIdx >= 0 ? cdsViews[existingIdx].description : 'Vista Open CDS activada dinámicamente en el laboratorio.'),
        active: true,
        sourceCode: input.sourceCode,
        lastActivatedAt: now,
    };
    if (existingIdx >= 0) {
        cdsViews[existingIdx] = viewDef;
        recordTransportEntry('DDLS', viewName, viewDef.packageName, 'Modificado');
    }
    else {
        if (cdsViews.length >= MAX_CDS_VIEWS) {
            throw new Error(`Límite máximo de ${MAX_CDS_VIEWS} vistas Open CDS alcanzado.`);
        }
        cdsViews.push(viewDef);
        recordTransportEntry('DDLS', viewName, viewDef.packageName, 'Nuevo');
    }
    return { view: viewDef, preview };
}
function createServiceBinding(input) {
    const { serviceBindings } = getWbStore();
    const cleanName = input.name.trim().toUpperCase();
    if (!/^ZLAB_[A-Z0-9_]{2,28}$/.test(cleanName)) {
        throw new Error('El nombre del Service Binding debe empezar por ZLAB_ (ej. ZLAB_UI_CUSTOM_O4).');
    }
    const entityLower = input.entityName.trim().toLowerCase();
    if (!/^zlab_[a-z0-9_]{2,28}$/.test(entityLower)) {
        throw new Error('La entidad objetivo del Service Binding debe tener un identificador ZLAB_* válido.');
    }
    const binding = {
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
    }
    else {
        if (serviceBindings.length >= MAX_SERVICE_BINDINGS) {
            throw new Error(`Límite máximo de ${MAX_SERVICE_BINDINGS} Service Bindings alcanzado.`);
        }
        serviceBindings.push(binding);
    }
    recordTransportEntry('SRVB', cleanName, binding.packageName, 'Nuevo');
    return binding;
}
function releaseTransportRequest(transportId) {
    const { transports } = getWbStore();
    const req = transports.find((t) => t.id === transportId);
    if (!req)
        throw new Error(`Orden de transporte ${transportId} no encontrada.`);
    if (req.status === 'Liberada')
        return req;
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
function buildDatabaseWithMaterializedCds(baseDb) {
    const { cdsViews } = getWbStore();
    const extended = (0, database_1.cloneDatabase)(baseDb);
    for (const view of cdsViews) {
        if (!view.active)
            continue;
        const res = (0, cds_1.evaluateCdsView)(view.sourceCode, baseDb);
        if (res.success) {
            extended[view.name.toLowerCase()] = res.rows;
        }
    }
    return extended;
}
/**
 * Resuelve cualquier entidad (tabla DDIC o Open CDS View) para endpoints OData v4 genéricos.
 */
function queryEntityRows(entityName) {
    const { cdsViews, ddicTables } = getWbStore();
    const lower = entityName.trim().toLowerCase();
    const db = (0, database_1.getLiveDatabase)();
    const cds = cdsViews.find((v) => v.name.toLowerCase() === lower && v.active);
    if (cds) {
        const res = (0, cds_1.evaluateCdsView)(cds.sourceCode, db);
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
function generateODataV4MetadataXml() {
    const { ddicTables, cdsViews } = getWbStore();
    const edmType = (dt) => {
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
    const entityTypes = [];
    const entitySets = [];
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
        entityTypes.push(`      <EntityType Name="${typeName}">
        <Key>
          <PropertyRef Name="${keyField}" />
        </Key>
${props}
      </EntityType>`);
        entitySets.push(`        <EntitySet Name="${safeTblName}" EntityType="OpenAbapLab.${typeName}" />`);
    }
    const db = (0, database_1.getLiveDatabase)();
    for (const view of cdsViews) {
        if (!view.active)
            continue;
        const preview = (0, cds_1.evaluateCdsView)(view.sourceCode, db);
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
        entityTypes.push(`      <EntityType Name="${typeName}">
        <Key>
          <PropertyRef Name="${keyCol}" />
        </Key>
${props}
      </EntityType>`);
        entitySets.push(`        <EntitySet Name="${safeViewName}" EntityType="OpenAbapLab.${typeName}" />`);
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
function createDdicDomain(def) {
    const { domains } = getWbStore();
    if (domains.length >= 40) {
        throw new Error('Límite máximo de 40 dominios DDIC alcanzado.');
    }
    const cleanName = String(def?.name || '').trim().toUpperCase();
    if (!/^ZLAB_[A-Z0-9_]{2,26}$/.test(cleanName)) {
        throw new Error('Los dominios personalizados deben empezar por ZLAB_ (ej. ZLAB_DOM_PRIORITY).');
    }
    const allowedType = def.dataType === 'CHAR' ||
        def.dataType === 'INT4' ||
        def.dataType === 'DEC' ||
        def.dataType === 'CURR' ||
        def.dataType === 'DATS' ||
        def.dataType === 'STRING'
        ? def.dataType
        : 'CHAR';
    const normalized = {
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
    }
    else {
        domains.push(normalized);
        recordTransportEntry('DOMA', cleanName, normalized.packageName, 'Nuevo');
    }
    return normalized;
}
function createDdicDataElement(def) {
    const { dataElements } = getWbStore();
    if (dataElements.length >= 60) {
        throw new Error('Límite máximo de 60 elementos de datos DDIC alcanzado.');
    }
    const cleanName = String(def?.name || '').trim().toUpperCase();
    if (!/^ZLAB_[A-Z0-9_]{2,26}$/.test(cleanName)) {
        throw new Error('Los elementos de datos personalizados deben empezar por ZLAB_ (ej. ZLAB_DE_PRIORITY).');
    }
    const normalized = {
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
    }
    else {
        dataElements.push(normalized);
        recordTransportEntry('DTEL', cleanName, normalized.packageName, 'Nuevo');
    }
    return normalized;
}
function upsertMessageEntry(input) {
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
    }
    else {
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
function parseBdefSource(sourceCode) {
    const clean = String(sourceCode || '');
    const defMatch = clean.match(/define\s+behavior\s+for\s+([a-zA-Z0-9_]+)(?:\s+alias\s+([a-zA-Z0-9_]+))?/i);
    if (!defMatch) {
        throw new Error('Falta la cláusula obligatoria: define behavior for <zlab_entity> [alias <Alias>].');
    }
    const entityName = defMatch[1].toLowerCase();
    const alias = defMatch[2] || entityName;
    const tableMatch = clean.match(/persistent\s+table\s+([a-zA-Z0-9_]+)/i);
    const persistentTable = tableMatch ? tableMatch[1].toLowerCase() : 'zlab_orders';
    const operations = [];
    if (/\bcreate\s*;/i.test(clean))
        operations.push('create');
    if (/\bupdate\s*;/i.test(clean))
        operations.push('update');
    if (/\bdelete\s*;/i.test(clean))
        operations.push('delete');
    const actions = [];
    const actionRx = /\baction\s+([a-zA-Z0-9_]+)/gi;
    let am;
    while ((am = actionRx.exec(clean)) !== null) {
        if (!actions.includes(am[1]))
            actions.push(am[1]);
    }
    const validations = [];
    const valRx = /\bvalidation\s+([a-zA-Z0-9_]+)/gi;
    let vm;
    while ((vm = valRx.exec(clean)) !== null) {
        if (!validations.includes(vm[1]))
            validations.push(vm[1]);
    }
    return { entityName, alias, persistentTable, operations, actions, validations };
}
function saveAndActivateBdef(input) {
    const { bdefs } = getWbStore();
    const parsed = parseBdefSource(input.sourceCode);
    if (!/^zlab_[a-z0-9_]{2,28}$/.test(parsed.entityName)) {
        throw new Error('Por política clean-room, los Behavior Definitions (BDEF) deben apuntar a entidades ZLAB_*.');
    }
    const now = new Date().toISOString();
    const idx = bdefs.findIndex((b) => b.entityName.toLowerCase() === parsed.entityName);
    const bdef = {
        name: parsed.entityName,
        entityName: parsed.entityName,
        alias: parsed.alias,
        persistentTable: parsed.persistentTable,
        packageName: String(input.packageName || (idx >= 0 ? bdefs[idx].packageName : 'ZLAB_SALES'))
            .trim()
            .toUpperCase()
            .replace(/[^$A-Z0-9_]/g, '')
            .slice(0, 30) || 'ZLAB_SALES',
        description: String(input.description ||
            (idx >= 0 ? bdefs[idx].description : `Behavior Definition RAP activado para ${parsed.entityName.toUpperCase()}.`)).slice(0, 200),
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
    }
    else {
        if (bdefs.length >= 25) {
            throw new Error('Límite máximo de 25 Behavior Definitions (BDEF) alcanzado.');
        }
        bdefs.push(bdef);
        recordTransportEntry('BDEF', bdef.name, bdef.packageName, 'Nuevo');
    }
    return bdef;
}
function executeBdefAction(input) {
    const { bdefs } = getWbStore();
    const entityLower = String(input.entityName || '').trim().toLowerCase();
    const bdef = bdefs.find((b) => b.entityName.toLowerCase() === entityLower || b.persistentTable.toLowerCase() === entityLower);
    if (!bdef || !bdef.active) {
        throw new Error(`No existe un Behavior Definition (BDEF) activo para la entidad ${entityLower.toUpperCase()}.`);
    }
    const tableName = bdef.persistentTable.toLowerCase();
    const db = (0, database_1.getLiveDatabase)();
    if (!Array.isArray(db[tableName])) {
        throw new Error(`Tabla persistente ${tableName.toUpperCase()} no encontrada en BD sintética.`);
    }
    const pkField = tableName === 'zlab_orders'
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
        const row = { ...(input.payload || {}) };
        if (bdef.validations.includes('validateAmount') && 'net_amount' in row && Number(row.net_amount) <= 0) {
            throw new Error('Validación RAP validateAmount fallida: el importe neto debe ser mayor que 0.');
        }
        if (!row[pkField]) {
            row[pkField] = `ORD-${Math.floor(2000 + Math.random() * 7900)}`;
        }
        if (tableName === 'zlab_orders') {
            if (!row.customer_id)
                row.customer_id = 'CUST-01';
            if (!row.product_id)
                row.product_id = 'PRD-100';
            if (!row.quantity)
                row.quantity = 1;
            if (!row.currency)
                row.currency = 'EUR';
            if (!row.status)
                row.status = 'PENDING';
            if (!row.created_on)
                row.created_on = new Date().toISOString().slice(0, 10);
        }
        const saved = (0, database_1.insertTableRow)(tableName, row, pkField);
        return { ok: true, message: `RAP CREATE ejecutado en ${bdef.alias} (${String(saved[pkField])}).`, row: saved };
    }
    if (input.operation === 'delete') {
        if (!bdef.operations.includes('delete')) {
            throw new Error(`La operación DELETE no está habilitada en el BDEF ${bdef.name.toUpperCase()}.`);
        }
        const deleted = (0, database_1.deleteTableRow)(tableName, pkField, String(input.keyValue || ''));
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
        const merged = { ...existing, ...(input.payload || {}) };
        if (bdef.validations.includes('validateAmount') && 'net_amount' in merged && Number(merged.net_amount) <= 0) {
            throw new Error('Validación RAP validateAmount fallida: el importe neto debe ser mayor que 0.');
        }
        const saved = (0, database_1.insertTableRow)(tableName, merged, pkField);
        return { ok: true, message: `RAP UPDATE aplicado a ${keyVal}.`, row: saved };
    }
    // Action execution
    const actName = String(input.actionName || '').trim();
    const matchedAction = bdef.actions.find((a) => a.toLowerCase() === actName.toLowerCase());
    if (!matchedAction) {
        throw new Error(`Acción RAP "${actName}" no declarada en BDEF ${bdef.name.toUpperCase()}.`);
    }
    const updated = { ...existing };
    if (matchedAction.toLowerCase() === 'approveorder') {
        if (bdef.validations.includes('validateAmount') && Number(updated.net_amount) <= 0) {
            throw new Error('Validación RAP validateAmount impide aprobar un pedido con importe <= 0.');
        }
        updated.status = 'APPROVED';
    }
    else if (matchedAction.toLowerCase() === 'cancelorder') {
        updated.status = 'CANCELLED';
    }
    else {
        updated.status = matchedAction.toUpperCase().slice(0, 12);
    }
    const saved = (0, database_1.insertTableRow)(tableName, updated, pkField);
    return { ok: true, message: `Acción RAP ${matchedAction} ejecutada sobre ${keyVal} -> status=${String(saved.status)}.`, row: saved };
}
// ============================================================================
// SIMULATED AUTHORIZATIONS (PFCG ROLES / AUTHORITY-CHECK / SU53 LOG)
// ============================================================================
function setActiveAuthProfile(profileId) {
    const s = getWbStore();
    const found = s.authProfiles.find((p) => p.id.toUpperCase() === String(profileId || '').trim().toUpperCase());
    if (!found) {
        throw new Error(`Perfil PFCG simulado "${profileId}" no encontrado.`);
    }
    s.activeAuthProfileId = found.id;
    return found;
}
function updateAuthProfileRule(input) {
    const s = getWbStore();
    const profile = s.authProfiles.find((p) => p.id.toUpperCase() === String(input.profileId || '').trim().toUpperCase());
    if (!profile) {
        throw new Error(`Perfil PFCG "${input.profileId}" no encontrado.`);
    }
    const objUpper = String(input.objectName || '').trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]{1,20}$/.test(objUpper)) {
        throw new Error('Nombre de objeto de autorización inválido (usa letras, números y guion bajo, ej. ZLAB_ORD).');
    }
    const cleanFields = {};
    for (const [k, vals] of Object.entries(input.fields || {})) {
        const fk = String(k).trim().toUpperCase();
        if (!fk || FORBIDDEN_KEYS.has(fk.toLowerCase()))
            continue;
        cleanFields[fk] = (Array.isArray(vals) ? vals : String(vals).split(','))
            .map((v) => String(v).trim().toUpperCase())
            .filter(Boolean)
            .slice(0, 20);
    }
    const rule = {
        objectName: objUpper,
        description: String(input.description || `Objeto de autorización ${objUpper}`).slice(0, 140),
        fields: cleanFields,
    };
    const idx = profile.rules.findIndex((r) => r.objectName.toUpperCase() === objUpper);
    if (idx >= 0) {
        profile.rules[idx] = rule;
    }
    else {
        profile.rules.push(rule);
    }
    recordTransportEntry('AUTH', `${profile.id}_${objUpper}`, 'ZLAB_CORE', 'Modificado');
    return profile;
}
function recordAuthCheckLogs(entries) {
    if (!Array.isArray(entries) || entries.length === 0)
        return;
    const s = getWbStore();
    for (const e of entries) {
        s.authCheckLogs.unshift(e);
    }
    if (s.authCheckLogs.length > 80) {
        s.authCheckLogs.length = 80;
    }
}
function clearAuthCheckLogs() {
    getWbStore().authCheckLogs = [];
}

  },

  "./agoraCourses": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AGORA_COURSE_OBJECTS = void 0;
exports.AGORA_COURSE_OBJECTS = [
    // =========================================================================
    // CURSO 1 · PRINCIPIANTE — FUNDAMENTOS DE ABAP
    // =========================================================================
    {
        id: 'ago-c1-01-variables-tipos',
        name: 'z_ago_c1_01_variables_tipos.abap',
        title: 'Curso 1 · L01: Variables, Constantes, Tipos y SY-*',
        category: 'Básico',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Principiante (Curso 1 · Lección 1): Declaración clásica y moderna (DATA inline), CONSTANTS, tipos elementales (i, p, string, abap_bool), aritmética y variables de sistema SY-*.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L01: Variables, Constantes, Tipos y SY-*
REPORT z_ago_c1_01_variables_tipos.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 01
* Tema: Variables, Constantes, Tipos Elementales y Variables de Sistema
*
* Objetivos de aprendizaje:
*   1) Declarar variables de forma clásica (DATA lv_x TYPE ...) y moderna
*      con inferencia de tipo (DATA(lv_y) = ...).
*   2) Usar CONSTANTS para valores inmutables (ej. tasa de IVA).
*   3) Realizar operaciones aritméticas y redondeo con round( ).
*   4) Consultar variables de sistema estándar: sy-datum, sy-uzeit, sy-uname.
*----------------------------------------------------------------------*

" 1. CONSTANTS: valores fijos que no cambian durante la ejecución
"    Nota SAP real: en TYPE p especifica siempre LENGTH y DECIMALS
"    (sin DECIMALS, SAP redondea a 0 decimales y pierde los céntimos).
CONSTANTS lc_tasa_iva TYPE p LENGTH 5 DECIMALS 2 VALUE 21.
CONSTANTS lc_moneda   TYPE string VALUE 'EUR'.

" 2. Declaración clásica de variables elementales (convención lv_ = local variable)
DATA lv_alumno   TYPE string VALUE 'Estudiante Agora'.
DATA lv_unidades TYPE i VALUE 4.
DATA lv_precio   TYPE p LENGTH 13 DECIMALS 2 VALUE 125.
DATA lv_activo   TYPE abap_bool VALUE abap_true.

" 3. Declaración inline moderna (ABAP 7.40+): el compilador infiere el tipo
DATA(lv_subtotal) = lv_unidades * lv_precio.
DATA(lv_iva)      = round( val = lv_subtotal * lc_tasa_iva / 100 dec = 2 ).
DATA(lv_total)    = lv_subtotal + lv_iva.

" 4. Salida en un REPORT real: usa cl_demo_output=>write( ) o WRITE /
"    (out->write( ) pertenece exclusivamente a clases ABAP Cloud IF_OO_ADT_CLASSRUN)
cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 01: VARIABLES Y TIPOS ===' ).
cl_demo_output=>write( |Alumno: { lv_alumno } · Matrícula activa: { lv_activo }| ).
cl_demo_output=>write( |Cálculo -> { lv_unidades } uds x { lv_precio } { lc_moneda } = { lv_subtotal } { lc_moneda }| ).
cl_demo_output=>write( |IVA ({ lc_tasa_iva }%): { lv_iva DECIMALS = 2 } { lc_moneda }| ).
cl_demo_output=>write( |Total factura: { lv_total DECIMALS = 2 } { lc_moneda }| ).

" 5. Variables de sistema (estructura SY disponible en todo programa ABAP)
cl_demo_output=>write( |Sistema -> Fecha: { sy-datum } · Hora: { sy-uzeit } · Usuario: { sy-uname }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade una constante lc_descuento = 10 (%) y calcula un nuevo campo
*   lv_total_dto restando el 10% sobre lv_subtotal antes de aplicar el IVA.
*----------------------------------------------------------------------*
`,
    },
    {
        id: 'ago-c1-02-strings-funciones',
        name: 'z_ago_c1_02_strings_funciones.abap',
        title: 'Curso 1 · L02: Cadenas, Templates y Funciones de Texto',
        category: 'Básico',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Principiante (Curso 1 · Lección 2): String templates |...|, funciones to_upper, to_lower, strlen, condense, substring, replace, reverse, contains y segment.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L02: Cadenas, Templates y Funciones de Texto
REPORT z_ago_c1_02_strings_funciones.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 02
* Tema: Manipulación de Cadenas de Texto y Funciones Integradas
*
* Objetivos de aprendizaje:
*   1) Construir cadenas dinámicas con String Templates |... { expr } ...|.
*   2) Limpiar y normalizar texto: condense( ), to_upper( ), to_lower( ).
*   3) Extraer, buscar y reemplazar fragmentos: substring( ), replace( ),
*      segment( ), contains( ) y reverse( ).
*----------------------------------------------------------------------*

DATA(lv_bruto) = '   abap   moderno   en   agora   '.
DATA(lv_limpio) = condense( val = lv_bruto ).

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 02: CADENAS Y FUNCIONES ===' ).
cl_demo_output=>write( |Texto original   : "{ lv_bruto }" (len={ strlen( lv_bruto ) })| ).
cl_demo_output=>write( |Tras condense( ) : "{ lv_limpio }" (len={ strlen( lv_limpio ) })| ).
cl_demo_output=>write( |Mayúsculas       : { to_upper( lv_limpio ) }| ).
cl_demo_output=>write( |Minúsculas       : { to_lower( lv_limpio ) }| ).

" Extracción por posición (base 0 en funciones modernas ABAP)
DATA(lv_codigo) = 'ES-2026-AGORA-001'.
DATA(lv_pais)   = substring( val = lv_codigo off = 0 len = 2 ).
DATA(lv_anio)   = substring( val = lv_codigo off = 3 len = 4 ).

" Extracción por delimitador con segment( )
DATA(lv_escuela) = segment( val = lv_codigo index = 3 sep = '-' ).
DATA(lv_numero)  = segment( val = lv_codigo index = 4 sep = '-' ).

cl_demo_output=>write( |Código analizado : { lv_codigo }| ).
cl_demo_output=>write( |  País={ lv_pais } · Año={ lv_anio } · Academia={ lv_escuela } · Nº={ lv_numero }| ).

" Búsqueda y sustitución
DATA(lv_actualizado) = replace( val = lv_codigo sub = '2026' with = '2027' ).
cl_demo_output=>write( |Código renovado  : { lv_actualizado }| ).

IF contains( val = lv_codigo sub = 'AGORA' ).
  cl_demo_output=>write( 'Verificación contains( ): el código pertenece a la academia AGORA.' ).
ENDIF.

cl_demo_output=>write( |Palabra invertida: { reverse( 'ABAP' ) }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Cambia lv_codigo a 'MX-2026-CLOUD-042' y verifica cómo cambian
*   automáticamente lv_pais, lv_escuela y el mensaje de contains( ).
*----------------------------------------------------------------------*
`,
    },
    {
        id: 'ago-c1-03-control-flujo',
        name: 'z_ago_c1_03_control_flujo.abap',
        title: 'Curso 1 · L03: Control de Flujo (IF, CASE, DO, WHILE, COND)',
        category: 'Básico',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Principiante (Curso 1 · Lección 3): Decisiones con IF/ELSEIF, CASE, expresiones COND/SWITCH y bucles DO/WHILE con sy-index, CONTINUE y EXIT.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L03: Control de Flujo (IF, CASE, DO, WHILE, COND)
REPORT z_ago_c1_03_control_flujo.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 03
* Tema: Estructuras de Control de Flujo y Expresiones Condicionales
*
* Objetivos de aprendizaje:
*   1) Evaluar condiciones con IF / ELSEIF / ELSE y CASE / WHEN.
*   2) Simplificar asignaciones usando COND #( ) y SWITCH #( ).
*   3) Iterar con DO ... TIMES y WHILE usando sy-index, CONTINUE y EXIT.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 03: CONTROL DE FLUJO ===' ).

" 1. IF / ELSEIF / ELSE clásico
DATA(lv_nota) = 86.
DATA lv_calificacion TYPE string.

IF lv_nota >= 90.
  lv_calificacion = 'Sobresaliente'.
ELSEIF lv_nota >= 75.
  lv_calificacion = 'Notable'.
ELSEIF lv_nota >= 50.
  lv_calificacion = 'Aprobado'.
ELSE.
  lv_calificacion = 'Necesita refuerzo'.
ENDIF.
cl_demo_output=>write( |Evaluación IF -> Nota: { lv_nota } => { lv_calificacion }| ).

" 2. Equivalente moderno en una sola expresión: COND
DATA(lv_badge) = COND string(
  WHEN lv_nota >= 90 THEN 'ORO'
  WHEN lv_nota >= 75 THEN 'PLATA'
  WHEN lv_nota >= 50 THEN 'BRONCE'
  ELSE 'EN_PROGRESO'
).
cl_demo_output=>write( |Insignia COND -> { lv_badge }| ).

" 3. CASE y SWITCH para valores discretos
DATA(lv_nivel_codigo) = 'B2'.
DATA(lv_ruta) = SWITCH string( lv_nivel_codigo
  WHEN 'A1' THEN 'Curso 1: Principiante'
  WHEN 'B1' THEN 'Curso 2: Intermedio'
  WHEN 'B2' THEN 'Curso 3: Avanzado OO'
  WHEN 'C1' THEN 'Curso 4: Experto ABAP Cloud'
  ELSE 'Nivel personalizado'
).
cl_demo_output=>write( |Itinerario SWITCH ({ lv_nivel_codigo }) -> { lv_ruta }| ).

" 4. Bucle DO ... TIMES con sy-index, CONTINUE (saltar pares) y EXIT
DATA(lv_suma_impares) = 0.
DO 10 TIMES.
  DATA(lv_resto) = sy-index MOD 2.
  IF lv_resto = 0.
    CONTINUE.
  ENDIF.
  lv_suma_impares += sy-index.
  IF sy-index = 7.
    cl_demo_output=>write( |Bucle DO detenido anticipadamente en sy-index={ sy-index } con EXIT.| ).
    EXIT.
  ENDIF.
ENDDO.
cl_demo_output=>write( |Suma acumulada de impares (1+3+5+7) = { lv_suma_impares }| ).

" 5. Bucle WHILE controlado por condición
DATA(lv_cuenta) = 3.
WHILE lv_cuenta > 0.
  cl_demo_output=>write( |Cuenta atrás WHILE: { lv_cuenta }...| ).
  lv_cuenta -= 1.
ENDWHILE.
cl_demo_output=>write( 'Despegue completado.' ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Quita el bloque IF sy-index = 7 ... EXIT para sumar todos los
*   impares del 1 al 10 y comprueba que el resultado pasa a ser 25.
*----------------------------------------------------------------------*
`,
    },
    {
        id: 'ago-c1-04-estructuras-tablas',
        name: 'z_ago_c1_04_estructuras_tablas.abap',
        title: 'Curso 1 · L04: Estructuras y Tablas Internas',
        category: 'Tablas',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Principiante (Curso 1 · Lección 4): Definición de TYPES, estructuras (ls_), tablas internas (lt_), VALUE #, APPEND, SORT, LOOP AT ... WHERE, READ TABLE y DELETE.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L04: Estructuras y Tablas Internas
REPORT z_ago_c1_04_estructuras_tablas.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 04
* Tema: Estructuras (Work Areas) y Tablas Internas en Memoria
*
* Objetivos de aprendizaje:
*   1) Definir tipos estructurados (TYPES: BEGIN OF ... END OF) y tipos
*      de tabla (TYPES tt_* TYPE STANDARD TABLE OF ... WITH EMPTY KEY).
*   2) Poblar tablas internas con VALUE #( ) y APPEND.
*   3) Filtrar, ordenar, leer y eliminar filas con LOOP AT ... WHERE,
*      SORT, READ TABLE (revisando sy-subrc) y DELETE.
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_modulo_curso,
         codigo TYPE string,
         titulo TYPE string,
         nivel  TYPE string,
         horas  TYPE i,
       END OF ty_modulo_curso.

TYPES tt_modulos TYPE STANDARD TABLE OF ty_modulo_curso WITH EMPTY KEY.

" 1. Inicialización declarativa moderna con constructor VALUE
DATA(lt_modulos) = VALUE tt_modulos(
  ( codigo = 'M01' titulo = 'Sintaxis Base y Tipos'     nivel = 'BASICO'     horas = 6 )
  ( codigo = 'M02' titulo = 'Tablas Internas y SQL'     nivel = 'INTERMEDIO' horas = 10 )
  ( codigo = 'M03' titulo = 'ABAP Orientado a Objetos'  nivel = 'AVANZADO'   horas = 14 )
  ( codigo = 'M04' titulo = 'Borrador Obsoleto'         nivel = 'ARCHIVADO'  horas = 0 )
).

" 2. Añadir una fila dinámicamente con APPEND VALUE
APPEND VALUE ty_modulo_curso(
  codigo = 'M05'
  titulo = 'Open CDS y ABAP Cloud'
  nivel  = 'AVANZADO'
  horas  = 12
) TO lt_modulos.

" 3. Depurar registros obsoletos y ordenar por horas descendentes
DELETE lt_modulos WHERE horas = 0.
SORT lt_modulos BY horas DESCENDING.

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 04: TABLAS INTERNAS ===' ).
cl_demo_output=>write( |Catálogo activo ({ lines( lt_modulos ) } módulos):| ).

DATA(lv_total_horas) = 0.
LOOP AT lt_modulos INTO DATA(ls_mod).
  lv_total_horas += ls_mod-horas.
  cl_demo_output=>write( |  [{ sy-tabix }] { ls_mod-codigo } · { ls_mod-titulo } ({ ls_mod-nivel }) -> { ls_mod-horas }h| ).
ENDLOOP.
cl_demo_output=>write( |Duración total del itinerario: { lv_total_horas } horas| ).

" 4. Búsqueda puntual con READ TABLE y verificación obligatoria de sy-subrc
READ TABLE lt_modulos INTO DATA(ls_buscado) WITH KEY codigo = 'M03'.
IF sy-subrc = 0.
  cl_demo_output=>write( |READ TABLE OK (sy-subrc=0): encontrado "{ ls_buscado-titulo }" ({ ls_buscado-horas }h)| ).
ELSE.
  cl_demo_output=>write( |READ TABLE sin resultados (sy-subrc={ sy-subrc })| ).
ENDIF.

" 5. Recorrido filtrado con LOOP AT ... WHERE
cl_demo_output=>write( 'Módulos de nivel AVANZADO:' ).
LOOP AT lt_modulos INTO DATA(ls_adv) WHERE nivel = 'AVANZADO'.
  cl_demo_output=>write( |  * { ls_adv-codigo } - { ls_adv-titulo }| ).
ENDLOOP.
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade un módulo M06 de nivel 'INTERMEDIO' con 8 horas y calcula
*   las horas totales solo de los módulos que tengan horas >= 10.
*----------------------------------------------------------------------*
`,
    },
    // =========================================================================
    // CURSO 2 · INTERMEDIO — MODULARIZACIÓN, SQL, PANTALLAS R/3 Y DEPURACIÓN
    // =========================================================================
    {
        id: 'ago-c2-01-modularizacion',
        name: 'z_ago_c2_01_modularizacion.abap',
        title: 'Curso 2 · L01: Modularización (FORM y CALL FUNCTION)',
        category: 'Básico',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Intermedio (Curso 2 · Lección 1): Subrutinas FORM/PERFORM con USING/CHANGING y módulos de función FUNCTION/CALL FUNCTION con EXCEPTIONS y sy-subrc.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L01: Modularización (FORM y CALL FUNCTION)
REPORT z_ago_c2_01_modularizacion.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 01
* Tema: Modularización Clásica — Subrutinas FORM y Módulos de Función
*
* Objetivos de aprendizaje:
*   1) Reutilizar lógica con FORM ... USING / CHANGING y PERFORM.
*   2) Definir e invocar módulos FUNCTION con CALL FUNCTION.
*   3) Controlar errores clásicos mediante RAISE y EXCEPTIONS (sy-subrc).
*----------------------------------------------------------------------*

" 1. Subrutina local clásica (FORM / ENDFORM)
FORM calcular_precio_final
  USING    iv_base    TYPE decfloat34
           iv_dto_pct TYPE decfloat34
  CHANGING cv_final   TYPE decfloat34.
  DATA(lv_dto) = round( val = iv_base * iv_dto_pct / 100 dec = 2 ).
  cv_final = iv_base - lv_dto.
ENDFORM.

" 2. Módulo de función educativo con excepciones clásicas
FUNCTION z_ago_validar_cupo.
  IF iv_inscritos < 0 OR iv_capacidad <= 0.
    RAISE parametros_invalidos.
  ENDIF.
  IF iv_inscritos >= iv_capacidad.
    RAISE aula_completa.
  ENDIF.
  ev_plazas_libres = iv_capacidad - iv_inscritos.
  ev_estado = 'DISPONIBLE'.
ENDFUNCTION.

START-OF-SELECTION.
  cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 01: MODULARIZACIÓN ===' ).

  " Invocación de subrutina FORM
  DATA lv_matricula TYPE p LENGTH 13 DECIMALS 2 VALUE 0.
  PERFORM calcular_precio_final USING 600 15 CHANGING lv_matricula.
  cl_demo_output=>write( |PERFORM calcular_precio_final (600 EUR - 15%): { lv_matricula DECIMALS = 2 } EUR| ).

  " Caso A: CALL FUNCTION exitoso (sy-subrc = 0)
  DATA lv_libres TYPE i.
  DATA lv_estado TYPE string.

  CALL FUNCTION 'Z_AGO_VALIDAR_CUPO'
    EXPORTING
      iv_inscritos     = 18
      iv_capacidad     = 25
    IMPORTING
      ev_plazas_libres = lv_libres
      ev_estado        = lv_estado
    EXCEPTIONS
      parametros_invalidos = 1
      aula_completa        = 2
      OTHERS               = 3.

  cl_demo_output=>write( |CALL FUNCTION Caso A -> sy-subrc={ sy-subrc } · Estado={ lv_estado } · Libres={ lv_libres }| ).

  " Caso B: CALL FUNCTION con excepción clásica aula_completa (sy-subrc = 2)
  CALL FUNCTION 'Z_AGO_VALIDAR_CUPO'
    EXPORTING
      iv_inscritos     = 25
      iv_capacidad     = 25
    IMPORTING
      ev_plazas_libres = lv_libres
      ev_estado        = lv_estado
    EXCEPTIONS
      parametros_invalidos = 1
      aula_completa        = 2
      OTHERS               = 3.

  IF sy-subrc = 2.
    cl_demo_output=>write( 'CALL FUNCTION Caso B -> sy-subrc=2 capturado: el aula ha alcanzado su aforo máximo.' ).
  ENDIF.
  cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade un Caso C pasando iv_capacidad = 0 y comprueba que sy-subrc
*   devuelve 1 (parametros_invalidos).
*----------------------------------------------------------------------*
`,
    },
    {
        id: 'ago-c2-02-abap-sql-luw',
        name: 'z_ago_c2_02_abap_sql_luw.abap',
        title: 'Curso 2 · L02: ABAP SQL y Transacciones LUW',
        category: 'SQL Simulado',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Intermedio (Curso 2 · Lección 2): Consultas SELECT, SELECT SINGLE, COUNT(*), INSERT, UPDATE y control transaccional LUW (COMMIT WORK / ROLLBACK WORK) sobre tablas ZLAB_*.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L02: ABAP SQL y Transacciones LUW
REPORT z_ago_c2_02_abap_sql_luw.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 02
* Tema: ABAP SQL Moderno (@host variables) y Control Transaccional LUW
*
* Tablas sintéticas del laboratorio:
*   ZLAB_ORDERS, ZLAB_PRODUCTS, ZLAB_CUSTOMERS
*
* Objetivos de aprendizaje:
*   1) Consultar conjuntos con SELECT ... INTO TABLE @DATA(...) y variables
*      de host con prefijo @.
*   2) Usar SELECT SINGLE, ORDER BY, UP TO n ROWS y SELECT COUNT(*).
*   3) Modificar datos con INSERT/UPDATE y entender ROLLBACK WORK vs COMMIT WORK.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 02: ABAP SQL Y LUW ===' ).

" 1. SELECT con variable host (@lv_min_importe) y ordenación descendente
DATA(lv_min_importe) = 1500.
SELECT order_id, customer_id, net_amount, status
  FROM zlab_orders
  WHERE net_amount >= @lv_min_importe
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_grandes).

cl_demo_output=>write( |Pedidos >= { lv_min_importe } EUR: { sy-dbcnt } registros (sy-subrc={ sy-subrc })| ).
LOOP AT lt_grandes INTO DATA(ls_ord).
  cl_demo_output=>write( |  -> { ls_ord-order_id } · Cliente { ls_ord-customer_id } · { ls_ord-net_amount } EUR [{ ls_ord-status }]| ).
ENDLOOP.

" 2. SELECT SINGLE para recuperar un único registro por clave
SELECT SINGLE customer_id, company_name, country, tier
  FROM zlab_customers
  WHERE customer_id = 'CUST-001'
  INTO @DATA(ls_cliente).

IF sy-subrc = 0.
  cl_demo_output=>write( |SELECT SINGLE -> { ls_cliente-company_name } ({ ls_cliente-country }) · Tier: { ls_cliente-tier }| ).
ENDIF.

" 3. Práctica transaccional LUW: INSERT + UPDATE + ROLLBACK WORK
"    (mantiene la BD limpia al deshacer la operación de prueba)
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_antes).

DATA(ls_prueba) = VALUE #(
  order_id    = 'ORD-AGORA-99'
  customer_id = 'CUST-002'
  product_id  = 'PRD-102'
  quantity    = 3
  net_amount  = 2040
  currency    = 'EUR'
  status      = 'DRAFT'
  created_on  = sy-datum
).

INSERT zlab_orders FROM @ls_prueba.
UPDATE zlab_orders SET status = 'APPROVED' WHERE order_id = 'ORD-AGORA-99'.

SELECT SINGLE order_id, status, net_amount
  FROM zlab_orders
  WHERE order_id = 'ORD-AGORA-99'
  INTO @DATA(ls_verif).
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_durante).

cl_demo_output=>write( |Dentro de la LUW -> { ls_verif-order_id }={ ls_verif-status } · Total filas: { lv_total_durante }| ).

" Revertimos la transacción de práctica con ROLLBACK WORK
ROLLBACK WORK.
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_despues).
cl_demo_output=>write( |Tras ROLLBACK WORK -> Antes: { lv_total_antes } · Durante: { lv_total_durante } · Después: { lv_total_despues }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Consulta la tabla ZLAB_PRODUCTS filtrando category = 'HARDWARE' y
*   muestra los productos con stock < 50 ordenados por stock ascendente.
*----------------------------------------------------------------------*
`,
    },
    {
        id: 'ago-c2-03-seleccion-y-alv',
        name: 'z_ago_c2_03_seleccion_y_alv.abap',
        title: 'Curso 2 · L03: Pantalla de Selección, Eventos y Open ALV',
        category: 'Básico',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Intermedio (Curso 2 · Lección 3): Ciclo de eventos R/3 (INITIALIZATION, AT SELECTION-SCREEN, TOP-OF-PAGE, START-OF-SELECTION), PARAMETERS, SELECT-OPTIONS y Open ALV.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L03: Pantalla de Selección, Eventos y Open ALV
REPORT z_ago_c2_03_seleccion_y_alv.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 03
* Tema: Informes Clásicos — Pantalla de Selección, Eventos y Open ALV
*
* Cómo practicar:
*   Pulsa 'run' (F8) -> se abrirá la Pantalla de Selección (Dynpro 1000)
*   en la pestaña "Pantalla / ALV". Ajusta los filtros y pulsa Ejecutar.
*----------------------------------------------------------------------*

TABLES: zlab_products.

SELECTION-SCREEN BEGIN OF BLOCK b_filtros WITH FRAME TITLE 'Curso 2 · Filtros de Catálogo Sintético'.
  SELECT-OPTIONS: s_prod FOR zlab_products-product_id DEFAULT 'PRD-101' TO 'PRD-104'.
  PARAMETERS: p_cat   TYPE string DEFAULT 'HARDWARE',
              p_maxpr TYPE p LENGTH 13 DECIMALS 2 DEFAULT 1000 OBLIGATORY,
              p_alv   AS CHECKBOX DEFAULT 'X'.
SELECTION-SCREEN END OF BLOCK b_filtros.

INITIALIZATION.
  SET TITLEBAR 'Academia Agora — Informe Clásico de Catálogo y Open ALV'.
  SET PF-STATUS 'ZLAB_STANDARD'.

AT SELECTION-SCREEN.
  IF p_maxpr <= 0.
    MESSAGE 'El precio máximo debe ser mayor que cero.' TYPE 'E'.
  ENDIF.

TOP-OF-PAGE.
  FORMAT COLOR COL_HEADING INTENSIFIED ON.
  WRITE: / 'ACADEMIA ZLAB_AGORA · INFORME DE CATÁLOGO DE PRODUCTOS'.
  WRITE: / |Categoría: { p_cat } · Precio máx: { p_maxpr } EUR · Fecha: { sy-datum }|.
  FORMAT RESET.
  ULINE.

START-OF-SELECTION.
  DATA lt_productos TYPE STANDARD TABLE OF zlab_products.
  DATA lv_valor_inv TYPE p LENGTH 13 DECIMALS 2 VALUE 0.

  SELECT product_id, sku, name, category, unit_price, currency, stock
    FROM zlab_products
    WHERE product_id IN @s_prod
      AND unit_price <= @p_maxpr
    ORDER BY unit_price DESCENDING
    INTO TABLE @lt_productos.

  IF lines( lt_productos ) = 0.
    MESSAGE 'No hay productos que cumplan el criterio seleccionado.' TYPE 'W'.
    LEAVE LIST-PROCESSING.
  ENDIF.

  LOOP AT lt_productos INTO DATA(ls_prod).
    IF p_cat IS NOT INITIAL AND ls_prod-category <> p_cat.
      CONTINUE.
    ENDIF.
    DATA(lv_val_linea) = ls_prod-unit_price * ls_prod-stock.
    lv_valor_inv += lv_val_linea.
    IF ls_prod-stock < 40.
      FORMAT COLOR COL_NEGATIVE INTENSIFIED OFF.
    ELSE.
      FORMAT COLOR COL_POSITIVE INTENSIFIED OFF.
    ENDIF.
    WRITE: / |{ ls_prod-product_id } · { ls_prod-sku } · { ls_prod-name } · Precio: { ls_prod-unit_price } { ls_prod-currency } · Stock: { ls_prod-stock }|.
  ENDLOOP.

  FORMAT RESET.
  ULINE.
  FORMAT COLOR COL_TOTAL INTENSIFIED ON.
  WRITE: / |VALORACIÓN TOTAL DE INVENTARIO FILTRADO: { lv_valor_inv DECIMALS = 2 } EUR|.
  FORMAT RESET.

  IF p_alv = abap_true.
    DATA lo_alv TYPE REF TO cl_salv_table.
    cl_salv_table=>factory(
      IMPORTING r_salv_table = lo_alv
      CHANGING  t_table      = lt_productos
    ).
    lo_alv->get_display_settings( )->set_list_header( 'Open ALV — Catálogo Sintético ZLAB_PRODUCTS' ).
    lo_alv->get_functions( )->set_all( abap_true ).
    lo_alv->get_columns( )->set_optimize( abap_true ).
    lo_alv->display( ).
  ENDIF.

  MESSAGE |Informe generado con { lines( lt_productos ) } producto(s).| TYPE 'S'.
`,
    },
    {
        id: 'ago-c2-04-field-symbols-debug',
        name: 'z_ago_c2_04_field_symbols_debug.abap',
        title: 'Curso 2 · L04: FIELD-SYMBOLS y Taller de Depuración /h',
        category: 'Tablas',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Intermedio (Curso 2 · Lección 4): Modificación in-place sin copias con ASSIGNING FIELD-SYMBOL(<...>) y práctica guiada del depurador interactivo /h con BREAK-POINT.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L04: FIELD-SYMBOLS y Taller de Depuración /h
REPORT z_ago_c2_04_field_symbols_debug.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 04
* Tema: FIELD-SYMBOLS en Tablas Internas y Depuración Interactiva (/h)
*
* Por qué usar FIELD-SYMBOLS:
*   - LOOP AT lt INTO ls copia cada fila en una estructura auxiliar.
*   - LOOP AT lt ASSIGNING FIELD-SYMBOL(<ls>) apunta directamente a la
*     fila en memoria: evita copias y modifica la tabla en caliente.
*
* Cómo practicar el depurador:
*   Pulsa 'run' (F8) o activa '/h Debug': el programa se detendrá en
*   BREAK-POINT. Usa F5 (paso) y observa el panel "Variables en Memoria".
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_evaluacion,
         alumno   TYPE string,
         teoria   TYPE p LENGTH 5 DECIMALS 2,
         practica TYPE p LENGTH 5 DECIMALS 2,
         media    TYPE p LENGTH 5 DECIMALS 2,
         apto     TYPE string,
       END OF ty_evaluacion.

TYPES tt_evaluaciones TYPE STANDARD TABLE OF ty_evaluacion WITH EMPTY KEY.

DATA(lt_clase) = VALUE tt_evaluaciones(
  ( alumno = 'Ana Gómez'    teoria = 80 practica = 92 )
  ( alumno = 'Carlos Ruiz'  teoria = 55 practica = 64 )
  ( alumno = 'Lucía Vidal'  teoria = 94 practica = 98 )
  ( alumno = 'Mateo Silva'  teoria = 40 practica = 50 )
).

cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 04: FIELD-SYMBOLS Y DEBUG /h ===' ).

" Punto de interrupción didáctico: inspecciona LT_CLASE antes y durante el bucle
BREAK-POINT.

DATA(lv_aprobados) = 0.
LOOP AT lt_clase ASSIGNING FIELD-SYMBOL(<ls_eval>).
  <ls_eval>-media = round( val = ( <ls_eval>-teoria * 40 + <ls_eval>-practica * 60 ) / 100 dec = 2 ).
  IF <ls_eval>-media >= 60.
    <ls_eval>-apto = 'APTO'.
    lv_aprobados += 1.
  ELSE.
    <ls_eval>-apto = 'REVISAR'.
  ENDIF.
ENDLOOP.

" Comprobación: los cambios hechos a través de <ls_eval> quedaron guardados en lt_clase
LOOP AT lt_clase INTO DATA(ls_final).
  cl_demo_output=>write( |  [{ sy-tabix }] { ls_final-alumno } · Media ponderada: { ls_final-media DECIMALS = 2 } -> { ls_final-apto }| ).
ENDLOOP.
cl_demo_output=>write( |Resumen del grupo: { lv_aprobados } de { lines( lt_clase ) } alumnos aptos.| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Coloca un breakpoint manual haciendo clic en el número de línea del
*   cálculo de <ls_eval>-media y observa en memoria cómo cambia cada fila.
*----------------------------------------------------------------------*
`,
    },
    // =========================================================================
    // CURSO 3 · AVANZADO — ABAP ORIENTADO A OBJETOS, EXCEPCIONES Y ABAP UNIT
    // =========================================================================
    {
        id: 'ago-c3-01-interfaz',
        name: 'zif_ago_c3_estrategia.abap',
        title: 'Curso 3 · L01: Interfaces Globales (Diseño por Contrato)',
        category: 'OO y Tests',
        packageName: 'ZLAB_AGORA',
        objectType: 'INTF',
        description: 'Avanzado (Curso 3 · Lección 1): Definición de una interfaz global INTF para desacoplar contratos de negocio e implementarla en múltiples clases.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: INTF
* @openabap-title: Curso 3 · L01: Interfaces Globales (Diseño por Contrato)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 01
* Objeto Global INTF: ZIF_AGO_C3_ESTRATEGIA
* Tema: Interfaces y Diseño por Contrato en ABAP Orientado a Objetos
*
* Objetivos de aprendizaje:
*   1) Declarar un contrato reutilizable (INTERFACE ... ENDINTERFACE)
*      sin acoplarlo a ninguna implementación concreta.
*   2) Implementar el contrato en clases concretas mediante INTERFACES.
*----------------------------------------------------------------------*

INTERFACE zif_ago_c3_estrategia.
  METHODS calcular_precio_neto
    IMPORTING iv_importe_bruto TYPE decfloat34
    RETURNING VALUE(rv_neto)   TYPE decfloat34.

  METHODS get_nombre_tarifa
    RETURNING VALUE(rv_nombre) TYPE string.
ENDINTERFACE.

" Demostración directa ejecutando una implementación local del contrato
CLASS lcl_tarifa_academica DEFINITION.
  PUBLIC SECTION.
    INTERFACES zif_ago_c3_estrategia.
    ALIASES calcular_precio_neto FOR zif_ago_c3_estrategia~calcular_precio_neto.
    ALIASES get_nombre_tarifa    FOR zif_ago_c3_estrategia~get_nombre_tarifa.
ENDCLASS.

CLASS lcl_tarifa_academica IMPLEMENTATION.
  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    rv_neto = round( val = iv_importe_bruto * 80 / 100 dec = 2 ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = 'Tarifa Académica (-20%)'.
  ENDMETHOD.
ENDCLASS.

DATA(lo_demo) = NEW lcl_tarifa_academica( ).
cl_demo_output=>write( '=== CURSO 3 · LECCIÓN 01: INTERFACES GLOBALES ===' ).
cl_demo_output=>write( |Contrato implementado: { lo_demo->get_nombre_tarifa( ) }| ).
cl_demo_output=>write( |Precio neto sobre 500 EUR: { lo_demo->calcular_precio_neto( iv_importe_bruto = 500 ) DECIMALS = 2 } EUR| ).
cl_demo_output=>display( ).
`,
    },
    {
        id: 'ago-c3-02-oo-herencia',
        name: 'zcl_ago_c3_oo_herencia.abap',
        title: 'Curso 3 · L02: Clases, Encapsulación, Herencia y Polimorfismo',
        category: 'OO y Tests',
        packageName: 'ZLAB_AGORA',
        objectType: 'CLAS',
        description: 'Avanzado (Curso 3 · Lección 2): Clases globales con PUBLIC/PROTECTED/PRIVATE SECTION, constructor, herencia (INHERITING FROM), REDEFINITION y super->.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 3 · L02: Clases, Encapsulación, Herencia y Polimorfismo
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 02
* Objeto Global CLAS: ZCL_AGO_C3_OO_HERENCIA
* Tema: Clases, Visibilidad, Constructor, Herencia y Redefinición
*
* Objetivos de aprendizaje:
*   1) Encapsular estado en PROTECTED/PRIVATE SECTION (convención mv_*).
*   2) Inicializar objetos con METHODS constructor.
*   3) Extender comportamiento con INHERITING FROM, REDEFINITION y super->.
*   4) Implementar la interfaz global ZIF_AGO_C3_ESTRATEGIA del paquete.
*----------------------------------------------------------------------*

CLASS zcl_ago_c3_oo_herencia DEFINITION PUBLIC CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES zif_ago_c3_estrategia.
    INTERFACES if_oo_adt_classrun.
    ALIASES calcular_precio_neto FOR zif_ago_c3_estrategia~calcular_precio_neto.
    ALIASES get_nombre_tarifa    FOR zif_ago_c3_estrategia~get_nombre_tarifa.
    METHODS constructor
      IMPORTING iv_dto_pct TYPE decfloat34 DEFAULT 5.
  PROTECTED SECTION.
    DATA mv_dto_pct TYPE p LENGTH 5 DECIMALS 2.
ENDCLASS.

" Subclase que hereda de zcl_ago_c3_oo_herencia y redefine el cálculo
CLASS lcl_tarifa_vip DEFINITION INHERITING FROM zcl_ago_c3_oo_herencia.
  PUBLIC SECTION.
    METHODS constructor
      IMPORTING iv_dto_pct  TYPE decfloat34 DEFAULT 10
                iv_bono_vip TYPE decfloat34 DEFAULT 50.
    METHODS zif_ago_c3_estrategia~calcular_precio_neto REDEFINITION.
    METHODS zif_ago_c3_estrategia~get_nombre_tarifa    REDEFINITION.
  PRIVATE SECTION.
    DATA mv_bono_vip TYPE p LENGTH 13 DECIMALS 2.
ENDCLASS.

CLASS zcl_ago_c3_oo_herencia IMPLEMENTATION.
  METHOD constructor.
    me->mv_dto_pct = iv_dto_pct.
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    DATA(lv_dto) = iv_importe_bruto * me->mv_dto_pct / 100.
    rv_neto = round( val = iv_importe_bruto - lv_dto dec = 2 ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = |Tarifa Estándar (-{ me->mv_dto_pct }%)|.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 3 · LECCIÓN 02: ABAP OO Y HERENCIA ===' ).
    DATA(lo_base) = NEW zcl_ago_c3_oo_herencia( iv_dto_pct = 10 ).
    DATA(lo_vip)  = NEW lcl_tarifa_vip( iv_dto_pct = 10 iv_bono_vip = 50 ).

    out->write( |{ lo_base->get_nombre_tarifa( ) } sobre 1000 EUR -> { lo_base->calcular_precio_neto( iv_importe_bruto = 1000 ) DECIMALS = 2 } EUR| ).
    out->write( |{ lo_vip->get_nombre_tarifa( ) } sobre 1000 EUR -> { lo_vip->calcular_precio_neto( iv_importe_bruto = 1000 ) DECIMALS = 2 } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS lcl_tarifa_vip IMPLEMENTATION.
  METHOD constructor.
    super->constructor( iv_dto_pct = iv_dto_pct ).
    me->mv_bono_vip = iv_bono_vip.
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    DATA(lv_tras_dto) = super->zif_ago_c3_estrategia~calcular_precio_neto( iv_importe_bruto = iv_importe_bruto ).
    rv_neto = COND decfloat34(
      WHEN lv_tras_dto > me->mv_bono_vip THEN lv_tras_dto - me->mv_bono_vip
      ELSE 0
    ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = |Tarifa VIP (-{ me->mv_dto_pct }% y bono -{ me->mv_bono_vip } EUR)|.
  ENDMETHOD.
ENDCLASS.
`,
    },
    {
        id: 'ago-c3-03-excepciones',
        name: 'z_ago_c3_03_excepciones.abap',
        title: 'Curso 3 · L03: Excepciones Basadas en Clases (TRY/CATCH/CLEANUP)',
        category: 'Excepciones',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Avanzado (Curso 3 · Lección 3): Creación de clases de excepción ZCX_* heredando de cx_static_check, propagación con RAISE EXCEPTION TYPE y bloques TRY/CATCH/CLEANUP.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 3 · L03: Excepciones Basadas en Clases (TRY/CATCH/CLEANUP)
REPORT z_ago_c3_03_excepciones.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 03
* Tema: Manejo Moderno de Excepciones Basadas en Clases (CX_*)
*
* Objetivos de aprendizaje:
*   1) Definir excepciones de dominio heredando de cx_static_check.
*   2) Lanzar excepciones tipadas con RAISE EXCEPTION TYPE ... EXPORTING.
*   3) Capturar errores específicos y generales en bloques TRY / CATCH /
*      CLEANUP y recuperar mensajes con lx_err->get_text( ).
*----------------------------------------------------------------------*

CLASS zcx_ago_stock DEFINITION INHERITING FROM cx_static_check.
  PUBLIC SECTION.
    DATA mv_sku TYPE string.
ENDCLASS.

CLASS lcl_gestor_almacen DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS reservar_stock
      IMPORTING iv_sku        TYPE string
                iv_disponible TYPE i
                iv_solicitado TYPE i
      RETURNING VALUE(rv_restante) TYPE i.
ENDCLASS.

CLASS lcl_gestor_almacen IMPLEMENTATION.
  METHOD reservar_stock.
    IF iv_solicitado <= 0.
      RAISE EXCEPTION TYPE zcx_ago_stock
        EXPORTING
          text = |Cantidad solicitada inválida ({ iv_solicitado }) para SKU { iv_sku }.|.
    ENDIF.

    IF iv_solicitado > iv_disponible.
      RAISE EXCEPTION TYPE zcx_ago_stock
        EXPORTING
          text = |Stock insuficiente en { iv_sku }: pedido { iv_solicitado } > disponible { iv_disponible }.|.
    ENDIF.

    rv_restante = iv_disponible - iv_solicitado.
  ENDMETHOD.
ENDCLASS.

cl_demo_output=>write( '=== CURSO 3 · LECCIÓN 03: EXCEPCIONES BASADAS EN CLASES ===' ).

" Caso 1: Reserva correcta
TRY.
    DATA(lv_queda) = lcl_gestor_almacen=>reservar_stock(
      iv_sku        = 'SENS-IND-01'
      iv_disponible = 85
      iv_solicitado = 20
    ).
    cl_demo_output=>write( |Caso 1 OK -> Reserva confirmada. Stock restante: { lv_queda } uds.| ).
  CATCH zcx_ago_stock INTO DATA(lx_ok).
    cl_demo_output=>write( |Error inesperado: { lx_ok->get_text( ) }| ).
ENDTRY.

" Caso 2: Error de negocio capturado con bloque CLEANUP
TRY.
    lcl_gestor_almacen=>reservar_stock(
      iv_sku        = 'VALV-CTRL-04'
      iv_disponible = 12
      iv_solicitado = 30
    ).
  CATCH zcx_ago_stock INTO DATA(lx_stock).
    cl_demo_output=>write( |Caso 2 capturado (ZCX_AGO_STOCK): { lx_stock->get_text( ) }| ).
  CLEANUP.
    cl_demo_output=>write( '  CLEANUP ejecutado: bloqueo temporal de inventario liberado.' ).
ENDTRY.

" Caso 3: Excepción estándar del kernel ABAP (división por cero)
TRY.
    DATA(lv_media) = 1000 / 0.
    cl_demo_output=>write( lv_media ).
  CATCH cx_sy_zerodivide INTO DATA(lx_zero).
    cl_demo_output=>write( |Caso 3 capturado (CX_SY_ZERODIVIDE): { lx_zero->get_text( ) }| ).
ENDTRY.
cl_demo_output=>display( ).
`,
    },
    {
        id: 'ago-c3-04-tdd-unit',
        name: 'zcl_ago_c3_tdd_unit.abap',
        title: 'Curso 3 · L04: Testing Profesional y TDD con ABAP Unit',
        category: 'OO y Tests',
        packageName: 'ZLAB_AGORA',
        objectType: 'CLAS',
        description: 'Avanzado (Curso 3 · Lección 4): Pruebas unitarias automatizadas con FOR TESTING y cl_abap_unit_assert (assert_equals, assert_true, assert_false, assert_not_initial).',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 3 · L04: Testing Profesional y TDD con ABAP Unit
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 04
* Objeto Global CLAS: ZCL_AGO_C3_TDD_UNIT
* Tema: Testing Automatizado y TDD con ABAP Unit
*
* Cómo practicar:
*   Pulsa el botón 'test' en la barra superior para lanzar la suite
*   ABAP Unit y consultar el informe detallado en la pestaña "Pruebas Unit".
*----------------------------------------------------------------------*

CLASS zcl_ago_c3_tdd_unit DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS es_codigo_valido
      IMPORTING iv_codigo       TYPE string
      RETURNING VALUE(rv_valid) TYPE abap_bool.

    METHODS calcular_envio
      IMPORTING iv_peso_kg      TYPE decfloat34
                iv_importe      TYPE decfloat34
      RETURNING VALUE(rv_coste) TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c3_tdd_unit IMPLEMENTATION.
  METHOD es_codigo_valido.
    DATA(lv_clean) = to_upper( condense( val = iv_codigo ) ).
    IF strlen( lv_clean ) >= 5 AND contains( val = lv_clean sub = 'ORD-' ).
      rv_valid = abap_true.
    ELSE.
      rv_valid = abap_false.
    ENDIF.
  ENDMETHOD.

  METHOD calcular_envio.
    " Envío gratuito para pedidos de importe >= 2000 EUR
    IF iv_importe >= 2000.
      rv_coste = 0.
      RETURN.
    ENDIF.
    rv_coste = round( val = 9 + ( iv_peso_kg * 2 ) dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 3 · LECCIÓN 04: ABAP UNIT (TDD) ===' ).
    out->write( |Envío 5 kg / 450 EUR  -> { me->calcular_envio( iv_peso_kg = 5 iv_importe = 450 ) } EUR| ).
    out->write( |Envío 12 kg / 2500 EUR -> { me->calcular_envio( iv_peso_kg = 12 iv_importe = 2500 ) } EUR (gratis)| ).
    out->write( 'Pulsa el botón "test" para ejecutar los 4 casos ABAP Unit.' ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Pruebas ABAP Unit (ejecuta con el botón "test") ---*
CLASS ltc_ago_tdd_suite DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_codigo_pedido_valido   FOR TESTING.
    METHODS test_codigo_pedido_invalido FOR TESTING.
    METHODS test_envio_estandar         FOR TESTING.
    METHODS test_envio_gratis_alto_imp  FOR TESTING.
ENDCLASS.

CLASS ltc_ago_tdd_suite IMPLEMENTATION.
  METHOD test_codigo_pedido_valido.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_true(
      act = lo_cut->es_codigo_valido( iv_codigo = 'ORD-1001' )
      msg = 'ORD-1001 debe considerarse un código válido'
    ).
  ENDMETHOD.

  METHOD test_codigo_pedido_invalido.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_false(
      act = lo_cut->es_codigo_valido( iv_codigo = 'ABC' )
      msg = 'ABC sin prefijo ORD- debe ser rechazado'
    ).
  ENDMETHOD.

  METHOD test_envio_estandar.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_envio( iv_peso_kg = 5 iv_importe = 450 )
      exp = 19
      msg = 'Envío estándar (9 + 5*2) debe ser 19 EUR'
    ).
  ENDMETHOD.

  METHOD test_envio_gratis_alto_imp.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_envio( iv_peso_kg = 12 iv_importe = 2500 )
      exp = 0
      msg = 'Pedidos >= 2000 EUR deben tener portes gratuitos'
    ).
  ENDMETHOD.
ENDCLASS.
`,
    },
    // =========================================================================
    // CURSO 4 · EXPERTO — ABAP 7.40+ FUNCIONAL, OPEN CDS Y ABAP CLOUD
    // =========================================================================
    {
        id: 'ago-c4-01-expresiones-740',
        name: 'z_ago_c4_01_expresiones_740.abap',
        title: 'Curso 4 · L01: ABAP 7.40+ Funcional (FOR, REDUCE, GROUP BY)',
        category: 'Tablas',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Experto (Curso 4 · Lección 1): Expresiones funcionales modernas VALUE con FOR ... WHERE, agregaciones REDUCE y agrupación LOOP AT ... GROUP BY.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 4 · L01: ABAP 7.40+ Funcional (FOR, REDUCE, GROUP BY)
REPORT z_ago_c4_01_expresiones_740.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · LECCIÓN 01
* Tema: Programación Funcional en ABAP 7.40+ (FOR, REDUCE, GROUP BY)
*
* Objetivos de aprendizaje:
*   1) Transformar y filtrar tablas en una sola expresión con VALUE + FOR.
*   2) Calcular sumatorios y contadores sin bucles manuales usando REDUCE.
*   3) Agrupar registros por clave analítica con LOOP AT ... GROUP BY.
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_venta,
         region  TYPE string,
         cliente TYPE string,
         importe TYPE p LENGTH 13 DECIMALS 2,
         estado  TYPE string,
       END OF ty_venta.

TYPES tt_ventas TYPE STANDARD TABLE OF ty_venta WITH EMPTY KEY.

DATA(lt_ventas) = VALUE tt_ventas(
  ( region = 'EMEA' cliente = 'Norte S.A.'   importe = 3200 estado = 'CERRADA' )
  ( region = 'EMEA' cliente = 'Iberia Tech'  importe = 1850 estado = 'CERRADA' )
  ( region = 'LATAM' cliente = 'Andes Lab'   importe = 2700 estado = 'CERRADA' )
  ( region = 'LATAM' cliente = 'Delta Corp'  importe = 950  estado = 'ANULADA' )
  ( region = 'EMEA' cliente = 'Nordic Grid'  importe = 4100 estado = 'CERRADA' )
).

cl_demo_output=>write( '=== CURSO 4 · LECCIÓN 01: ABAP 7.40+ FUNCIONAL ===' ).

" 1. Proyección funcional con VALUE + FOR ... WHERE (solo ventas CERRADA)
DATA(lt_validas) = VALUE tt_ventas(
  FOR ls_v IN lt_ventas WHERE ( estado = 'CERRADA' )
  ( ls_v )
).
cl_demo_output=>write( |Ventas válidas (FOR ... WHERE): { lines( lt_validas ) } de { lines( lt_ventas ) }| ).

" 2. Agregación funcional con REDUCE (sin variables acumuladoras mutables)
DATA(lv_facturacion) = REDUCE decfloat34(
  INIT suma = 0
  FOR ls_ok IN lt_validas
  NEXT suma = suma + ls_ok-importe
).
DATA(lv_max_venta) = REDUCE decfloat34(
  INIT maxv = 0
  FOR ls_ok IN lt_validas
  NEXT maxv = nmax( val1 = maxv val2 = ls_ok-importe )
).
cl_demo_output=>write( |REDUCE Facturación total: { lv_facturacion DECIMALS = 2 } EUR · Venta máxima: { lv_max_venta DECIMALS = 2 } EUR| ).

" 3. Agrupación analítica por región con LOOP AT ... GROUP BY
cl_demo_output=>write( 'Desglose analítico por región (LOOP AT ... GROUP BY):' ).
LOOP AT lt_validas INTO DATA(ls_row)
  GROUP BY ( region = ls_row-region ) INTO DATA(ls_grupo).

  DATA(lv_sub_region) = 0.
  DATA(lv_num_ops) = 0.
  LOOP AT GROUP ls_grupo INTO DATA(ls_miembro).
    lv_sub_region += ls_miembro-importe.
    lv_num_ops += 1.
  ENDLOOP.

  cl_demo_output=>write( |  Región { ls_grupo-region }: { lv_num_ops } operaciones · Subtotal { lv_sub_region DECIMALS = 2 } EUR| ).
ENDLOOP.
cl_demo_output=>display( ).
`,
    },
    {
        id: 'ago-c4-02-open-cds-odata',
        name: 'z_ago_c4_02_open_cds_odata.abap',
        title: 'Curso 4 · L02: Open CDS Views, Analítica y Proyección OData v4',
        category: 'CDS y Clases',
        packageName: 'ZLAB_AGORA',
        objectType: 'PROG',
        description: 'Experto (Curso 4 · Lección 2): Consumo de Open CDS View Entities del Workbench (ZLAB_I_ORDER_OVERVIEW y ZLAB_C_SALES_BY_COUNTRY) y preparación de respuestas OData v4.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 4 · L02: Open CDS Views, Analítica y Proyección OData v4
REPORT z_ago_c4_02_open_cds_odata.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · LECCIÓN 02
* Tema: Code-to-Data con Open CDS Views y Proyección OData v4
*
* Consejos didácticos:
*   - Abre la sección "Workbench -> Vistas Open CDS" para ver el DDL
*     de ZLAB_I_ORDER_OVERVIEW y ZLAB_C_SALES_BY_COUNTRY.
*   - Abre "Workbench -> Service Bindings" para previsualizar el servicio
*     OData v4 generado sobre estas vistas.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 4 · LECCIÓN 02: OPEN CDS VIEWS Y ODATA V4 ===' ).

" 1. Consumir la vista analítica agregada por país (JOIN + GROUP BY en CDS)
SELECT country, total_orders, total_units, total_revenue
  FROM zlab_c_sales_by_country
  ORDER BY total_revenue DESCENDING
  INTO TABLE @DATA(lt_paises).

cl_demo_output=>write( |1) Open CDS ZLAB_C_SALES_BY_COUNTRY -> { lines( lt_paises ) } países activos:| ).
LOOP AT lt_paises INTO DATA(ls_pais).
  cl_demo_output=>write( |   { ls_pais-country } · Pedidos: { ls_pais-total_orders } · Uds: { ls_pais-total_units } · Ingresos: { ls_pais-total_revenue DECIMALS = 2 } EUR| ).
ENDLOOP.

" 2. Consumir la vista compuesta con columnas calculadas (status_text, unit_avg)
SELECT order_id, company_name, country, customer_tier, net_amount, status_text, unit_avg
  FROM zlab_i_order_overview
  WHERE customer_tier = 'ENTERPRISE'
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_enterprise).

cl_demo_output=>write( |2) Open CDS ZLAB_I_ORDER_OVERVIEW (Tier ENTERPRISE): { lines( lt_enterprise ) } pedidos:| ).
LOOP AT lt_enterprise INTO DATA(ls_ent).
  cl_demo_output=>write( |   { ls_ent-order_id } · { ls_ent-company_name } ({ ls_ent-country }) · { ls_ent-status_text } · Medio/ud: { ls_ent-unit_avg DECIMALS = 2 } EUR| ).
ENDLOOP.

" 3. Proyección resumida estilo OASIS OData v4
DATA(lv_ent_total) = REDUCE decfloat34(
  INIT s = 0
  FOR ls_e IN lt_enterprise
  NEXT s = s + ls_e-net_amount
).
cl_demo_output=>write( |3) Payload OData v4 -> "@odata.count": { lines( lt_enterprise ) }, "enterpriseRevenueEur": { lv_ent_total DECIMALS = 2 }| ).
cl_demo_output=>display( ).
`,
    },
    {
        id: 'ago-c4-03-cloud-proyecto',
        name: 'zcl_ago_c4_cloud_proyecto.abap',
        title: 'Curso 4 · L03: Proyecto Final ABAP Cloud (IF_OO_ADT_CLASSRUN)',
        category: 'CDS y Clases',
        packageName: 'ZLAB_AGORA',
        objectType: 'CLAS',
        description: 'Experto (Curso 4 · Lección 3): Proyecto integrador 100% Clean Core con IF_OO_ADT_CLASSRUN, consumo de Open CDS, lógica OO, excepciones tipadas y pruebas ABAP Unit.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 4 · L03: Proyecto Final ABAP Cloud (IF_OO_ADT_CLASSRUN)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · PROYECTO FINAL
* Objeto Global CLAS: ZCL_AGO_C4_CLOUD_PROYECTO
* Tema: Arquitectura Clean Core / ABAP Cloud (IF_OO_ADT_CLASSRUN)
*
* Integra todos los conocimientos de los Cursos 1 al 4:
*   - Patrón ejecutable de consola ABAP Cloud (if_oo_adt_classrun~main)
*   - Consulta a Open CDS View Entity (ZLAB_I_PRODUCT_CATALOG)
*   - Programación funcional (REDUCE, COND, SWITCH)
*   - Validación con excepción tipada (ZCX_AGO_CLOUD_ERR)
*   - Suite de certificación ABAP Unit (pulsa "test" para validarla)
*----------------------------------------------------------------------*

CLASS zcx_ago_cloud_err DEFINITION INHERITING FROM cx_static_check.
ENDCLASS.

CLASS zcl_ago_c4_cloud_proyecto DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.

    METHODS clasificar_riesgo_stock
      IMPORTING iv_stock         TYPE i
      RETURNING VALUE(rv_riesgo) TYPE string.

    METHODS calcular_margen_objetivo
      IMPORTING iv_valor_inventario TYPE decfloat34
                iv_categoria        TYPE string
      RETURNING VALUE(rv_margen)    TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c4_cloud_proyecto IMPLEMENTATION.
  METHOD clasificar_riesgo_stock.
    IF iv_stock < 0.
      RAISE EXCEPTION TYPE zcx_ago_cloud_err
        EXPORTING
          text = 'El stock no puede ser negativo en el modelo Clean Core.'.
    ENDIF.

    rv_riesgo = COND string(
      WHEN iv_stock < 40  THEN 'CRITICO'
      WHEN iv_stock < 70  THEN 'MEDIO'
      ELSE 'OPTIMO'
    ).
  ENDMETHOD.

  METHOD calcular_margen_objetivo.
    DATA(lv_pct) = SWITCH decfloat34( iv_categoria
      WHEN 'HARDWARE'  THEN 22
      WHEN 'IOT'       THEN 30
      WHEN 'SERVICIOS' THEN 45
      ELSE 18
    ).
    rv_margen = round( val = iv_valor_inventario * lv_pct / 100 dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== ACADEMIA ZLAB_AGORA · PROYECTO FINAL ABAP CLOUD ===' ).

    " 1. Leer catálogo enriquecido desde Open CDS View ZLAB_I_PRODUCT_CATALOG
    SELECT product_id, sku, product_name, category, stock, inventory_value, stock_health
      FROM zlab_i_product_catalog
      ORDER BY inventory_value DESCENDING
      INTO TABLE @DATA(lt_catalogo).

    out->write( |Artículos evaluados desde Open CDS: { lines( lt_catalogo ) }| ).

    DATA(lv_margen_total) = 0.
    LOOP AT lt_catalogo INTO DATA(ls_art).
      DATA(lv_riesgo) = me->clasificar_riesgo_stock( iv_stock = ls_art-stock ).
      DATA(lv_margen) = me->calcular_margen_objetivo(
        iv_valor_inventario = ls_art-inventory_value
        iv_categoria        = ls_art-category
      ).
      lv_margen_total += lv_margen.
      out->write( |  { ls_art-sku } ({ ls_art-category }) · Valor: { ls_art-inventory_value } EUR · Margen est.: { lv_margen DECIMALS = 2 } EUR · Riesgo: { lv_riesgo }| ).
    ENDLOOP.

    DATA(lv_valor_total) = REDUCE decfloat34(
      INIT total = 0
      FOR ls_c IN lt_catalogo
      NEXT total = total + ls_c-inventory_value
    ).

    out->write( |Valor total inventario: { lv_valor_total DECIMALS = 2 } EUR · Margen proyectado: { lv_margen_total DECIMALS = 2 } EUR| ).
    out->write( '¡Enhorabuena! Siguiente paso: Curso 4 · L04 (Puente a SAP Real y Eclipse ADT).' ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Certificación ABAP Unit ---*
CLASS ltc_ago_proyecto_final DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_riesgo_critico FOR TESTING.
    METHODS test_riesgo_optimo  FOR TESTING.
    METHODS test_margen_iot     FOR TESTING.
ENDCLASS.

CLASS ltc_ago_proyecto_final IMPLEMENTATION.
  METHOD test_riesgo_critico.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->clasificar_riesgo_stock( iv_stock = 25 )
      exp = 'CRITICO'
      msg = 'Stock < 40 debe clasificarse como CRITICO'
    ).
  ENDMETHOD.

  METHOD test_riesgo_optimo.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->clasificar_riesgo_stock( iv_stock = 90 )
      exp = 'OPTIMO'
      msg = 'Stock >= 70 debe clasificarse como OPTIMO'
    ).
  ENDMETHOD.

  METHOD test_margen_iot.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_margen_objetivo( iv_valor_inventario = 10000 iv_categoria = 'IOT' )
      exp = 3000
      msg = 'La categoría IOT debe aplicar 30% de margen objetivo'
    ).
  ENDMETHOD.
ENDCLASS.
`,
    },
    {
        id: 'ago-c4-04-puente-sap-real',
        name: 'zcl_ago_c4_puente_sap_real.abap',
        title: 'Curso 4 · L04: Puente a SAP Real y Eclipse ADT (Qué cambia mañana)',
        category: 'CDS y Clases',
        packageName: 'ZLAB_AGORA',
        objectType: 'CLAS',
        description: 'Guía práctica de salto a un sistema SAP real: FOR ALL ENTRIES seguro (IS NOT INITIAL), precisión TYPE p LENGTH/DECIMALS, Eclipse ADT, MANDT/ALPHA, tablas HASHED/SORTED, RAP real y Clean Core.',
        code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 4 · L04: Puente a SAP Real y Eclipse ADT (Qué cambia mañana)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 · LECCIÓN 04 (PUENTE A SAP REAL)
* Objeto Global CLAS: ZCL_AGO_C4_PUENTE_SAP_REAL
*
* OpenABAP Lab es tu pista de entrenamiento de kilómetro cero, NO un
* sistema SAP real. Esta clase resume en código ejecutable los hábitos
* críticos que evitarán dumps y errores el primer día en un SAP real:
*   1) FOR ALL ENTRIES IN siempre protegido con IF lt_tab IS NOT INITIAL.
*   2) Importes con TYPE p LENGTH 13 DECIMALS 2 o TYPE decfloat34 (nunca
*      TYPE p a pelo, que en SAP real trunca a 0 decimales).
*   3) Separación real: IF_OO_ADT_CLASSRUN (out->write) en ABAP Cloud vs
*      cl_demo_output / WRITE en REPORTs clásicos.
*   4) Qué te encontrarás al abrir Eclipse ADT y S/4HANA en empresa.
*----------------------------------------------------------------------*

CLASS zcl_ago_c4_puente_sap_real DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.

    TYPES ty_importe TYPE p LENGTH 13 DECIMALS 2.

    METHODS buscar_pedidos_por_tier
      IMPORTING iv_tier         TYPE string
      RETURNING VALUE(rv_total) TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c4_puente_sap_real IMPLEMENTATION.
  METHOD buscar_pedidos_por_tier.
    SELECT customer_id
      FROM zlab_customers
      WHERE tier = @iv_tier
      INTO TABLE @DATA(lt_clientes).

    " REGLA DE ORO EN SAP REAL:
    " Si lt_clientes está vacía y ejecutas FOR ALL ENTRIES sin este IF,
    " SAP ignora el WHERE y lee TODA la tabla zlab_orders en producción.
    IF lt_clientes IS NOT INITIAL.
      SELECT order_id, customer_id, net_amount
        FROM zlab_orders
        FOR ALL ENTRIES IN @lt_clientes
        WHERE customer_id = @lt_clientes-customer_id
        INTO TABLE @DATA(lt_pedidos).

      rv_total = REDUCE decfloat34(
        INIT s = 0
        FOR ls_p IN lt_pedidos
        NEXT s = s + ls_p-net_amount
      ).
    ELSE.
      rv_total = 0.
    ENDIF.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 4 · L04: PUENTE A SAP REAL Y ECLIPSE ADT ===' ).

    DATA(lv_ent)   = me->buscar_pedidos_por_tier( iv_tier = 'ENTERPRISE' ).
    DATA(lv_vacio) = me->buscar_pedidos_por_tier( iv_tier = 'INEXISTENTE' ).

    out->write( |1) FOR ALL ENTRIES protegido -> ENTERPRISE: { lv_ent DECIMALS = 2 } EUR · INEXISTENTE: { lv_vacio DECIMALS = 2 } EUR| ).

    DATA lv_precio_seguro TYPE p LENGTH 13 DECIMALS 2 VALUE 125.
    DATA(lv_con_iva) = round( val = lv_precio_seguro * 121 / 100 dec = 2 ).
    out->write( |2) Precisión decimal explícita (TYPE p LENGTH 13 DECIMALS 2): { lv_precio_seguro } -> con IVA { lv_con_iva DECIMALS = 2 } EUR| ).

    out->write( '--- CHECKLIST AL DAR EL SALTO A TU PRIMER PROYECTO SAP REAL ---' ).
    out->write( '  [ADT]  Aprende Eclipse ADT: Ctrl+Shift+A (abrir objeto), Ctrl+1 (quick-fix), Ctrl+Shift+G (where-used).' ).
    out->write( '  [DDIC] En SAP real los tipos son estrictos: MANDT, ceros a la izquierda (ALPHA), fechas DATS y DECIMALS.' ).
    out->write( '  [ITAB] Usa HASHED/SORTED TABLE con claves reales (evita bucles O(N^2) y BINARY SEARCH sin SORT).' ).
    out->write( '  [RAP]  Aquí BDEF/EML es simulación guiada; en S/4HANA escribirás Behavior Pools (zbp_*), drafts y projections.' ).
    out->write( '  [CORE] Clean Core real = usar Released APIs (SAP Business Accelerator Hub), no solo evitar WRITE/PERFORM.' ).
    out->write( '  [OPS]  Domina ST22 (dumps), ST05 real (plan HANA), SM37 (jobs), SM12 (bloqueos) y leer código legacy.' ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_puente_sap_real DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_tier_existente   FOR TESTING.
    METHODS test_tier_inexistente FOR TESTING.
ENDCLASS.

CLASS ltc_puente_sap_real IMPLEMENTATION.
  METHOD test_tier_existente.
    DATA(lo_cut) = NEW zcl_ago_c4_puente_sap_real( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->buscar_pedidos_por_tier( iv_tier = 'ENTERPRISE' )
      exp = 8280
      msg = 'Clientes ENTERPRISE deben sumar 8280 EUR (ORD-1001 + ORD-1003 + ORD-1004)'
    ).
  ENDMETHOD.

  METHOD test_tier_inexistente.
    DATA(lo_cut) = NEW zcl_ago_c4_puente_sap_real( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->buscar_pedidos_por_tier( iv_tier = 'NO_EXISTE' )
      exp = 0
      msg = 'Con tabla driver vacía protegida por IS NOT INITIAL debe devolver 0 y no leer toda la tabla'
    ).
  ENDMETHOD.
ENDCLASS.
`,
    },
];

  },

  "./examples": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SANDBOX_EXAMPLES = void 0;
const agoraCourses_1 = require("./agoraCourses");
exports.SANDBOX_EXAMPLES = [
    {
        id: 'hola-mundo',
        name: 'z_hola_mundo.abap',
        title: 'Hola mundo y Clean ABAP',
        category: 'Básico',
        packageName: 'ZLAB_CORE',
        objectType: 'PROG',
        description: 'Declaraciones inline DATA(...), string templates, expresiones COND # y funciones integradas.',
        code: `REPORT z_hola_mundo.
*----------------------------------------------------------------------*
* Ejemplo 01: Sintaxis moderna ABAP-like (Clean ABAP)
* Entorno OpenABAP Lab — 100% open source, sin componentes SAP.
*----------------------------------------------------------------------*

DATA(lv_usuario) = 'Desarrollador Lab'.
DATA(lv_modulo)  = 'openabap-sandbox'.
DATA(lv_puntaje) = 92.

DATA(lv_nivel) = COND string(
  WHEN lv_puntaje >= 90 THEN 'Avanzado'
  WHEN lv_puntaje >= 70 THEN 'Intermedio'
  ELSE 'Inicial'
).

DATA(lv_saludo) = |Hola, { lv_usuario }! Bienvenido a { to_upper( lv_modulo ) }.|.

cl_demo_output=>write( lv_saludo ).
cl_demo_output=>write( |Nivel evaluado: { lv_nivel } (puntaje = { lv_puntaje })| ).
cl_demo_output=>write( |Longitud del mensaje: { strlen( lv_saludo ) } caracteres| ).
cl_demo_output=>write( |Fecha de sesión sintética: { sy-datum } / Usuario: { sy-uname }| ).
cl_demo_output=>display( ).
`,
    },
    {
        id: 'clase-tests',
        name: 'zcl_calculadora_test.abap',
        title: 'Clases OO, Interfaces y Unit Tests',
        category: 'OO y Tests',
        packageName: 'ZLAB_CORE',
        objectType: 'CLAS',
        description: 'Implementación orientada a objetos con herencia, interfaz y pruebas unitarias con cl_abap_unit_assert.',
        code: `*----------------------------------------------------------------------*
* Ejemplo 02: Clases, interfaces, herencia y ABAP Unit (FOR TESTING)
*----------------------------------------------------------------------*

INTERFACE zif_estrategia_precio.
  METHODS calcular_total
    IMPORTING iv_subtotal TYPE decfloat34
    RETURNING VALUE(rv_total) TYPE decfloat34.
ENDINTERFACE.

CLASS zcl_precio_base DEFINITION.
  PUBLIC SECTION.
    INTERFACES zif_estrategia_precio.
    INTERFACES if_oo_adt_classrun.
    ALIASES calcular_total FOR zif_estrategia_precio~calcular_total.
    METHODS constructor IMPORTING iv_tasa_iva TYPE decfloat34 DEFAULT 21.
  PROTECTED SECTION.
    DATA mv_tasa_iva TYPE p LENGTH 5 DECIMALS 2.
ENDCLASS.

CLASS zcl_precio_enterprise DEFINITION INHERITING FROM zcl_precio_base.
  PUBLIC SECTION.
    METHODS zif_estrategia_precio~calcular_total REDEFINITION.
ENDCLASS.

CLASS zcl_precio_base IMPLEMENTATION.
  METHOD constructor.
    me->mv_tasa_iva = iv_tasa_iva.
  ENDMETHOD.

  METHOD zif_estrategia_precio~calcular_total.
    DATA(lv_impuesto) = iv_subtotal * me->mv_tasa_iva / 100.
    rv_total = round( val = iv_subtotal + lv_impuesto dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    DATA(lo_std) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lo_ent) = NEW zcl_precio_enterprise( iv_tasa_iva = 21 ).
    out->write( |Tarifa estándar (1000 EUR): { lo_std->calcular_total( iv_subtotal = 1000 ) } EUR| ).
    out->write( |Tarifa enterprise (1000 EUR): { lo_ent->calcular_total( iv_subtotal = 1000 ) } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS zcl_precio_enterprise IMPLEMENTATION.
  METHOD zif_estrategia_precio~calcular_total.
    DATA(lv_descuento) = iv_subtotal * 10 / 100.
    DATA(lv_neto) = iv_subtotal - lv_descuento.
    rv_total = super->zif_estrategia_precio~calcular_total( iv_subtotal = lv_neto ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Pruebas Unitarias (ejecuta con el comando "test") ---*
CLASS ltc_precio_unit DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_iva_estandar FOR TESTING.
    METHODS test_descuento_enterprise FOR TESTING.
    METHODS test_cero_devuelve_cero FOR TESTING.
ENDCLASS.

CLASS ltc_precio_unit IMPLEMENTATION.
  METHOD test_iva_estandar.
    DATA(lo_calc) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lv_res)  = lo_calc->calcular_total( iv_subtotal = 100 ).
    cl_abap_unit_assert=>assert_equals(
      act = lv_res
      exp = 121
      msg = 'El cálculo con IVA 21% debe devolver 121'
    ).
  ENDMETHOD.

  METHOD test_descuento_enterprise.
    DATA(lo_ent) = NEW zcl_precio_enterprise( iv_tasa_iva = 21 ).
    DATA(lv_res) = lo_ent->calcular_total( iv_subtotal = 1000 ).
    cl_abap_unit_assert=>assert_equals(
      act = lv_res
      exp = 1089
      msg = 'Enterprise aplica 10% dto (900) + 21% IVA = 1089'
    ).
  ENDMETHOD.

  METHOD test_cero_devuelve_cero.
    DATA(lo_calc) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lv_res)  = lo_calc->calcular_total( iv_subtotal = 0 ).
    cl_abap_unit_assert=>assert_equals( act = lv_res exp = 0 ).
  ENDMETHOD.
ENDCLASS.
`,
    },
    {
        id: 'excepciones',
        name: 'z_excepciones.abap',
        title: 'Manejo de Excepciones',
        category: 'Excepciones',
        packageName: 'ZLAB_CORE',
        objectType: 'PROG',
        description: 'Excepciones personalizadas heredando de cx_static_check, TRY / CATCH / CLEANUP y RAISE EXCEPTION.',
        code: `REPORT z_excepciones.
*----------------------------------------------------------------------*
* Ejemplo 03: Excepciones personalizadas y bloque TRY / CATCH / CLEANUP
*----------------------------------------------------------------------*

CLASS zcx_limite_credito DEFINITION INHERITING FROM cx_static_check.
  PUBLIC SECTION.
    DATA mv_disponible TYPE p LENGTH 13 DECIMALS 2.
    DATA mv_solicitado TYPE p LENGTH 13 DECIMALS 2.
ENDCLASS.

CLASS zcl_validador_credito DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS validar
      IMPORTING iv_disponible TYPE decfloat34
                iv_solicitado TYPE decfloat34
      RETURNING VALUE(rv_aprobado) TYPE abap_bool.
ENDCLASS.

CLASS zcl_validador_credito IMPLEMENTATION.
  METHOD validar.
    IF iv_solicitado <= 0.
      RAISE EXCEPTION TYPE zcx_limite_credito
        EXPORTING
          text = 'El importe solicitado debe ser mayor que cero.'.
    ENDIF.

    IF iv_solicitado > iv_disponible.
      RAISE EXCEPTION TYPE zcx_limite_credito
        EXPORTING
          text = |Límite excedido: solicitado { iv_solicitado } EUR > disponible { iv_disponible } EUR.|.
    ENDIF.

    rv_aprobado = abap_true.
  ENDMETHOD.
ENDCLASS.

*--- Caso 1: Operación válida ---*
TRY.
    DATA(lv_ok) = zcl_validador_credito=>validar( iv_disponible = 15000 iv_solicitado = 4500 ).
    IF lv_ok = abap_true.
      cl_demo_output=>write( 'Caso 1: Solicitud de 4500 EUR aprobada correctamente.' ).
    ENDIF.
  CATCH zcx_limite_credito INTO DATA(lx_err1).
    cl_demo_output=>write( |Error inesperado: { lx_err1->get_text( ) }| ).
ENDTRY.

*--- Caso 2: Excepción controlada con CLEANUP ---*
TRY.
    zcl_validador_credito=>validar( iv_disponible = 5000 iv_solicitado = 12000 ).
  CATCH zcx_limite_credito INTO DATA(lx_err2).
    cl_demo_output=>write( |Caso 2 capturado (ZCX_LIMITE_CREDITO): { lx_err2->get_text( ) }| ).
  CLEANUP.
    cl_demo_output=>write( 'CLEANUP: Recursos temporales de validación liberados.' ).
ENDTRY.

*--- Caso 3: División entre cero estándar ---*
TRY.
    DATA(lv_ratio) = 100 / 0.
    cl_demo_output=>write( lv_ratio ).
  CATCH cx_sy_zerodivide INTO DATA(lx_div).
    cl_demo_output=>write( |Caso 3 capturado (CX_SY_ZERODIVIDE): { lx_div->get_text( ) }| ).
ENDTRY.
cl_demo_output=>display( ).
`,
    },
    {
        id: 'tablas-internas',
        name: 'z_tablas_internas.abap',
        title: 'Tablas Internas y Expresiones',
        category: 'Tablas',
        packageName: 'ZLAB_CORE',
        objectType: 'PROG',
        description: 'Constructores VALUE #, filtrado LOOP AT ... WHERE, SORT, READ TABLE, DELETE y agregación.',
        code: `REPORT z_tablas_internas.
*----------------------------------------------------------------------*
* Ejemplo 04: Tablas internas, tipos estructurados y agregación moderna
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_linea_pedido,
         sku       TYPE string,
         categoria TYPE string,
         cantidad  TYPE i,
         precio    TYPE p LENGTH 13 DECIMALS 2,
       END OF ty_linea_pedido.

TYPES tt_lineas TYPE STANDARD TABLE OF ty_linea_pedido WITH EMPTY KEY.

DATA(lt_lineas) = VALUE tt_lineas(
  ( sku = 'SENS-01' categoria = 'HARDWARE' cantidad = 8  precio = 240 )
  ( sku = 'VALV-04' categoria = 'HARDWARE' cantidad = 3  precio = 680 )
  ( sku = 'TELE-09' categoria = 'IOT'      cantidad = 10 precio = 415 )
  ( sku = 'CABL-00' categoria = 'DESC'     cantidad = 0  precio = 20  )
).

* Eliminar registros con cantidad = 0
DELETE lt_lineas WHERE cantidad = 0.

* Ordenar por precio unitario descendente
SORT lt_lineas BY precio DESCENDING.

cl_demo_output=>write( |Líneas válidas tras depuración: { lines( lt_lineas ) }| ).

DATA(lv_total_hw) = 0.
LOOP AT lt_lineas INTO DATA(ls_linea) WHERE categoria = 'HARDWARE'.
  DATA(lv_subtotal) = ls_linea-cantidad * ls_linea-precio.
  lv_total_hw += lv_subtotal.
  cl_demo_output=>write( |[{ sy-tabix }] { ls_linea-sku } \\| Cant: { ls_linea-cantidad } \\| Subtotal: { lv_subtotal } EUR| ).
ENDLOOP.

cl_demo_output=>write( |Total categoría HARDWARE: { lv_total_hw } EUR| ).

READ TABLE lt_lineas INTO DATA(ls_iot) WITH KEY categoria = 'IOT'.
IF sy-subrc = 0.
  cl_demo_output=>write( |Producto IOT encontrado: { ls_iot-sku } ({ ls_iot-precio } EUR)| ).
ENDIF.
cl_demo_output=>display( ).
`,
    },
    {
        id: 'sql-simulado',
        name: 'z_sql_simulado.abap',
        title: 'ABAP SQL Simulado (BD Sintética)',
        category: 'SQL Simulado',
        packageName: 'ZLAB_SALES',
        objectType: 'PROG',
        description: 'Consultas SELECT, INSERT y UPDATE sobre tablas sintéticas del sandbox (zlab_orders, zlab_products).',
        code: `REPORT z_sql_simulado.
*----------------------------------------------------------------------*
* Ejemplo 05: ABAP SQL simulado sobre tablas sintéticas del laboratorio
* Tablas permitidas: ZLAB_ORDERS, ZLAB_PRODUCTS, ZLAB_CUSTOMERS
* (Prohibido usar tablas/esquemas propietarios de SAP)
*----------------------------------------------------------------------*

* 1. Consulta filtrada y ordenada de pedidos aprobados
SELECT order_id, customer_id, net_amount, status
  FROM zlab_orders
  WHERE status = 'APPROVED'
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_aprobados).

cl_demo_output=>write( |Pedidos APPROVED encontrados: { sy-dbcnt } (sy-subrc = { sy-subrc })| ).

DATA(lv_suma) = 0.
LOOP AT lt_aprobados INTO DATA(ls_ord).
  lv_suma += ls_ord-net_amount.
  cl_demo_output=>write( |  -> { ls_ord-order_id } \\| Cliente { ls_ord-customer_id } \\| { ls_ord-net_amount } EUR| ).
ENDLOOP.
cl_demo_output=>write( |Facturación sintética aprobada: { lv_suma } EUR| ).

* 2. Inserción de un nuevo pedido sintético y actualización de estado
DATA(ls_nuevo) = VALUE #(
  order_id    = 'ORD-1099'
  customer_id = 'CUST-002'
  product_id  = 'PRD-103'
  quantity    = 2
  net_amount  = 830
  currency    = 'EUR'
  status      = 'PENDING'
  created_on  = '2026-11-23'
).

INSERT zlab_orders FROM @ls_nuevo.
UPDATE zlab_orders SET status = 'APPROVED' WHERE order_id = 'ORD-1099'.

SELECT SINGLE order_id, status, net_amount
  FROM zlab_orders
  WHERE order_id = 'ORD-1099'
  INTO @DATA(ls_verificado).

IF sy-subrc = 0.
  cl_demo_output=>write( |Verificación post-UPDATE: { ls_verificado-order_id } => { ls_verificado-status } ({ ls_verificado-net_amount } EUR)| ).
ENDIF.
cl_demo_output=>display( ).
`,
    },
    {
        id: 'api-rest-odata',
        name: 'z_api_rest_odata.abap',
        title: 'Servicio REST / OData v4 Abierto',
        category: 'REST / OData',
        packageName: 'ZLAB_SALES',
        objectType: 'PROG',
        description: 'Construcción de respuesta OData v4 estándar y prueba contra el motor local odata/v4/Orders en el navegador.',
        code: `REPORT z_api_rest_odata.
*----------------------------------------------------------------------*
* Ejemplo 06: Proyección OData v4 / REST con estándares abiertos OASIS
* Nota: Abre la pestaña "REST / OData v4" en el panel inferior para
* invocar GET/POST/DELETE odata/v4/Orders directamente en el navegador
*----------------------------------------------------------------------*

CLASS zcl_odata_order_service DEFINITION.
  PUBLIC SECTION.
    METHODS get_high_value_summary
      IMPORTING iv_min_amount TYPE decfloat34
      RETURNING VALUE(rv_json) TYPE string.
ENDCLASS.

CLASS zcl_odata_order_service IMPLEMENTATION.
  METHOD get_high_value_summary.
    SELECT order_id, customer_id, net_amount, status
      FROM zlab_orders
      WHERE net_amount >= @iv_min_amount
      ORDER BY net_amount DESCENDING
      INTO TABLE @DATA(lt_high).

    DATA(lv_count) = lines( lt_high ).
    DATA(lv_first_id) = 'NONE'.
    IF lv_count > 0.
      READ TABLE lt_high INTO DATA(ls_top) INDEX 1.
      lv_first_id = ls_top-order_id.
    ENDIF.

    rv_json = |"@odata.context": "$metadata#Orders", "@odata.count": { lv_count }, "topOrderId": "{ lv_first_id }"|.
  ENDMETHOD.
ENDCLASS.

DATA(lo_svc) = NEW zcl_odata_order_service( ).
DATA(lv_payload) = lo_svc->get_high_value_summary( iv_min_amount = 2000 ).

cl_demo_output=>write( 'Endpoint Open Standard: GET odata/v4/Orders?$filter=net_amount ge 2000' ).
cl_demo_output=>write( |Resumen OData v4 proyectado: { lv_payload }| ).
cl_demo_output=>display( ).
`,
    },
    {
        id: 'clase-global-servicio',
        name: 'zcl_order_service.abap',
        title: 'Clase Global Repositorio (CLAS)',
        category: 'CDS y Clases',
        packageName: 'ZLAB_CORE',
        objectType: 'CLAS',
        description: 'Clase global reutilizable desde cualquier programa del repositorio con consulta a Open CDS Views y ABAP Unit.',
        code: `*----------------------------------------------------------------------*
* Objeto Global CLAS: ZCL_ORDER_SERVICE (Paquete: ZLAB_CORE)
* Equivalente abierto a clases globales en ADT / ABAP Cloud Trial.
* Cualquier REPORT del sandbox puede instanciar NEW zcl_order_service( ).
*----------------------------------------------------------------------*
CLASS zcl_order_service DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS get_top_country_revenue
      RETURNING VALUE(rv_summary) TYPE string.
    METHODS calculate_net_after_tier
      IMPORTING iv_amount TYPE decfloat34
                iv_tier   TYPE string
      RETURNING VALUE(rv_final) TYPE decfloat34.
ENDCLASS.

CLASS zcl_order_service IMPLEMENTATION.
  METHOD get_top_country_revenue.
    SELECT country, total_orders, total_revenue
      FROM zlab_c_sales_by_country
      ORDER BY total_revenue DESCENDING
      UP TO 1 ROWS
      INTO TABLE @DATA(lt_top).

    IF lines( lt_top ) > 0.
      READ TABLE lt_top INTO DATA(ls_top) INDEX 1.
      rv_summary = |País líder: { ls_top-country } ({ ls_top-total_orders } pedidos \\| { ls_top-total_revenue DECIMALS = 2 } EUR)|.
    ELSE.
      rv_summary = 'Sin ventas sintéticas activas'.
    ENDIF.
  ENDMETHOD.

  METHOD calculate_net_after_tier.
    DATA(lv_factor) = SWITCH decfloat34( iv_tier
      WHEN 'ENTERPRISE' THEN 0.90
      WHEN 'STANDARD'   THEN 0.95
      ELSE 1
    ).
    rv_final = iv_amount * lv_factor.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( me->get_top_country_revenue( ) ).
    out->write( |Simulación ENTERPRISE sobre 5000 EUR: { me->calculate_net_after_tier( iv_amount = 5000 iv_tier = 'ENTERPRISE' ) DECIMALS = 2 } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_order_service DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_enterprise_discount FOR TESTING.
    METHODS test_cds_country_summary FOR TESTING.
ENDCLASS.

CLASS ltc_order_service IMPLEMENTATION.
  METHOD test_enterprise_discount.
    DATA(lo_cut) = NEW zcl_order_service( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calculate_net_after_tier( iv_amount = 1000 iv_tier = 'ENTERPRISE' )
      exp = 900
      msg = 'Descuento ENTERPRISE 10% debe devolver 900'
    ).
  ENDMETHOD.

  METHOD test_cds_country_summary.
    DATA(lo_cut) = NEW zcl_order_service( ).
    DATA(lv_res) = lo_cut->get_top_country_revenue( ).
    cl_abap_unit_assert=>assert_not_initial( act = lv_res msg = 'Resumen CDS no puede estar vacío' ).
  ENDMETHOD.
ENDCLASS.
`,
    },
    {
        id: 'cds-y-debugger',
        name: 'z_cds_y_debugger.abap',
        title: 'Open CDS Views + Clase Global + Debugger',
        category: 'CDS y Clases',
        packageName: 'ZLAB_SALES',
        objectType: 'PROG',
        description: 'Consulta la Open CDS View zlab_i_order_overview, invoca la clase global ZCL_ORDER_SERVICE y captura BREAK-POINT.',
        code: `REPORT z_cds_y_debugger.
*----------------------------------------------------------------------*
* Ejemplo 08: Flujo completo estilo ABAP Cloud Trial 100% Open Source
*  1) Consulta directa a Open CDS View Entity (ZLAB_I_ORDER_OVERVIEW)
*  2) Invocación de clase global del repositorio (ZCL_ORDER_SERVICE)
*  3) Captura en vivo de variables con BREAK-POINT (ver pestaña Depurador)
*----------------------------------------------------------------------*

* 1. Consultar la Open CDS View (JOIN pedidos + clientes + columna calculada)
SELECT order_id, company_name, country, customer_tier, net_amount, status_text, unit_avg
  FROM zlab_i_order_overview
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_overview).

cl_demo_output=>write( |Open CDS zlab_i_order_overview -> { lines( lt_overview ) } registros activos:| ).

* 2. Instanciar clase global ZCL_ORDER_SERVICE definida en el repositorio ZLAB_CORE
DATA(lo_service) = NEW zcl_order_service( ).
DATA(lv_total_desc) = 0.

LOOP AT lt_overview INTO DATA(ls_row).
  DATA(lv_neto) = lo_service->calculate_net_after_tier(
    iv_amount = ls_row-net_amount
    iv_tier   = ls_row-customer_tier
  ).
  lv_total_desc += lv_neto.
  cl_demo_output=>write( |  { ls_row-order_id } ({ ls_row-country }) \\| { ls_row-company_name } \\| { ls_row-status_text } \\| Neto tier: { lv_neto DECIMALS = 2 } EUR| ).
ENDLOOP.

* 3. Punto de interrupción interactivo -> abre la pestaña "Depurador"
BREAK-POINT.

cl_demo_output=>write( |Facturación neta ajustada por tier: { lv_total_desc DECIMALS = 2 } EUR| ).
cl_demo_output=>write( lo_service->get_top_country_revenue( ) ).
cl_demo_output=>display( ).
`,
    },
    {
        id: 'r3-pantalla-clasica',
        name: 'z_r3_pantalla_clasica.abap',
        title: 'R/3 Clásico: Pantalla Selección, Eventos y ALV',
        category: 'Básico',
        packageName: 'ZLAB_CORE',
        objectType: 'PROG',
        description: 'Formación R/3 y ABAP clásico: PARAMETERS, SELECT-OPTIONS, bloques con marco, eventos INITIALIZATION/START-OF-SELECTION, listado con colores y grid Open ALV.',
        code: `REPORT z_r3_pantalla_clasica.
*----------------------------------------------------------------------*
* Ejemplo 09: Formación desde R/3 y ABAP Clásico hasta Open ALV
*  - Pulsa 'run' (F8) para abrir la Pantalla de Selección interactiva
*  - Escribe /h en el campo de comandos para depurar paso a paso
*----------------------------------------------------------------------*

TABLES: zlab_orders.

SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE 'Filtros de Pedidos Sintéticos (R/3 Clásico)'.
  SELECT-OPTIONS: s_cust FOR zlab_orders-customer_id DEFAULT 'CUST-001' TO 'CUST-004'.
  PARAMETERS: p_status TYPE string DEFAULT 'APPROVED',
              p_minamt TYPE p LENGTH 13 DECIMALS 2 DEFAULT 500 OBLIGATORY,
              p_alv    AS CHECKBOX DEFAULT 'X'.
SELECTION-SCREEN END OF BLOCK b1.

SELECTION-SCREEN BEGIN OF BLOCK b2 WITH FRAME TITLE 'Formato de Salida'.
  PARAMETERS: p_rb_det RADIOBUTTON GROUP grp1 DEFAULT 'X',
              p_rb_res RADIOBUTTON GROUP grp1.
SELECTION-SCREEN END OF BLOCK b2.

INITIALIZATION.
  SET TITLEBAR 'Listado de Pedidos Sintéticos — Formación R/3 & ABAP Clásico'.
  SET PF-STATUS 'ZLAB_STANDARD'.

AT SELECTION-SCREEN.
  IF p_minamt < 0.
    MESSAGE 'El importe mínimo no puede ser negativo.' TYPE 'E'.
  ENDIF.

TOP-OF-PAGE.
  FORMAT COLOR COL_HEADING INTENSIFIED ON.
  WRITE: / 'OPENABAP LAB · INFORME CLÁSICO DE PEDIDOS SINTÉTICOS'.
  WRITE: / |Fecha: { sy-datum } · Usuario: { sy-uname } · Estado: { p_status } · Mínimo: { p_minamt } EUR|.
  FORMAT RESET.
  ULINE.

START-OF-SELECTION.
  DATA lt_orders TYPE STANDARD TABLE OF zlab_orders.
  DATA lv_total  TYPE p LENGTH 13 DECIMALS 2 VALUE 0.

  SELECT order_id, customer_id, product_id, quantity, net_amount, currency, status
    FROM zlab_orders
    WHERE customer_id IN @s_cust
      AND net_amount >= @p_minamt
    ORDER BY net_amount DESCENDING
    INTO TABLE @lt_orders.

  IF lines( lt_orders ) = 0.
    MESSAGE 'No se encontraron pedidos para los criterios indicados.' TYPE 'W'.
    LEAVE LIST-PROCESSING.
  ENDIF.

  IF p_rb_det = abap_true.
    LOOP AT lt_orders INTO DATA(ls_ord).
      IF p_status IS NOT INITIAL AND ls_ord-status <> p_status.
        CONTINUE.
      ENDIF.
      lv_total += ls_ord-net_amount.
      IF ls_ord-status = 'APPROVED'.
        FORMAT COLOR COL_POSITIVE INTENSIFIED OFF.
      ELSE.
        FORMAT COLOR COL_GROUP INTENSIFIED OFF.
      ENDIF.
      WRITE: / |{ ls_ord-order_id } \\| Cliente: { ls_ord-customer_id } \\| Cant: { ls_ord-quantity } \\| Importe: { ls_ord-net_amount } { ls_ord-currency } \\| { ls_ord-status }|.
    ENDLOOP.
  ELSE.
    LOOP AT lt_orders INTO DATA(ls_res).
      lv_total += ls_res-net_amount.
    ENDLOOP.
    FORMAT COLOR COL_KEY INTENSIFIED ON.
    WRITE: / |Modo resumen: { lines( lt_orders ) } pedido(s) analizado(s).|.
  ENDIF.

  FORMAT RESET.
  ULINE.
  FORMAT COLOR COL_TOTAL INTENSIFIED ON.
  WRITE: / |TOTAL GENERAL SELECCIONADO: { lv_total DECIMALS = 2 } EUR|.
  FORMAT RESET.

  IF p_alv = abap_true.
    DATA lo_alv TYPE REF TO cl_salv_table.
    cl_salv_table=>factory(
      IMPORTING r_salv_table = lo_alv
      CHANGING  t_table      = lt_orders
    ).
    lo_alv->get_display_settings( )->set_list_header( 'Open ALV Educativo — Pedidos Sintéticos' ).
    lo_alv->get_functions( )->set_all( abap_true ).
    lo_alv->get_columns( )->set_optimize( abap_true ).
    lo_alv->display( ).
  ENDIF.

  MESSAGE |Informe finalizado correctamente ({ lines( lt_orders ) } filas).| TYPE 'S'.
`,
    },
    {
        id: 'debug-step-by-step',
        name: 'z_debug_step_by_step.abap',
        title: 'Taller Depurador /h (F5/F6/F7/F8)',
        category: 'OO y Tests',
        packageName: 'ZLAB_CORE',
        objectType: 'PROG',
        description: 'Práctica guiada del depurador /h paso a paso con subrutinas FORM, métodos OO, tablas internas, SY-TABIX, SY-SUBRC y BREAK-POINT.',
        code: `REPORT z_debug_step_by_step.
*----------------------------------------------------------------------*
* Ejemplo 10: Práctica de Depuración Paso a Paso (/h)
*  1) Escribe /h en el campo de comandos (o activa el botón /h Debug)
*  2) Pulsa 'run' (F8) y usa:
*     - F5 (Paso simple): entra en FORM / METHOD
*     - F6 (Ejecutar): salta sobre la llamada completa
*     - F7 (Retornar): sale de la subrutina o método actual
*     - F8 (Continuar): avanza hasta el siguiente BREAK-POINT o fin
*----------------------------------------------------------------------*

CLASS zcl_descuento_debug DEFINITION.
  PUBLIC SECTION.
    METHODS aplicar_descuento
      IMPORTING iv_importe    TYPE decfloat34
                iv_porcentaje TYPE decfloat34
      RETURNING VALUE(rv_neto) TYPE decfloat34.
ENDCLASS.

CLASS zcl_descuento_debug IMPLEMENTATION.
  METHOD aplicar_descuento.
    DATA(lv_dto) = round( val = iv_importe * iv_porcentaje / 100 dec = 2 ).
    rv_neto = iv_importe - lv_dto.
  ENDMETHOD.
ENDCLASS.

FORM calcular_acumulado USING iv_valor TYPE decfloat34 CHANGING cv_total TYPE decfloat34.
  DATA lv_incremento TYPE p LENGTH 13 DECIMALS 2.
  lv_incremento = iv_valor.
  cv_total = cv_total + lv_incremento.
ENDFORM.

START-OF-SELECTION.
  TYPES: BEGIN OF ty_linea,
           codigo  TYPE string,
           importe TYPE p LENGTH 13 DECIMALS 2,
           neto    TYPE p LENGTH 13 DECIMALS 2,
         END OF ty_linea.

  DATA lt_lineas TYPE STANDARD TABLE OF ty_linea.
  DATA lv_acum   TYPE p LENGTH 13 DECIMALS 2 VALUE 0.
  DATA(lo_calc)  = NEW zcl_descuento_debug( ).

  APPEND VALUE ty_linea( codigo = 'POS-01' importe = 1000 ) TO lt_lineas.
  APPEND VALUE ty_linea( codigo = 'POS-02' importe = 2500 ) TO lt_lineas.
  APPEND VALUE ty_linea( codigo = 'POS-03' importe = 1800 ) TO lt_lineas.

  " Punto de parada para practicar F5 (entrar en método/FORM), F6 y F7
  BREAK-POINT.

  LOOP AT lt_lineas ASSIGNING FIELD-SYMBOL(<ls_linea>).
    <ls_linea>-neto = lo_calc->aplicar_descuento(
      iv_importe    = <ls_linea>-importe
      iv_porcentaje = 10
    ).
    PERFORM calcular_acumulado USING <ls_linea>-neto CHANGING lv_acum.
    WRITE: / |Fila { sy-tabix }: { <ls_linea>-codigo } -> Bruto { <ls_linea>-importe } / Neto { <ls_linea>-neto } (Acum: { lv_acum })|.
  ENDLOOP.

  MESSAGE |Depuración completada. Total acumulado: { lv_acum } EUR.| TYPE 'S'.
`,
    },
    {
        id: 'cloud-classrun-trial',
        name: 'zcl_cloud_classrun_demo.abap',
        title: 'ABAP Cloud (IF_OO_ADT_CLASSRUN) — Migración BTP Trial',
        category: 'CDS y Clases',
        packageName: 'ZLAB_CORE',
        objectType: 'CLAS',
        description: 'Clase compatible con el patrón estándar de SAP BTP ABAP Trial (INTERFACES if_oo_adt_classrun) con Open CDS, out->write( ) y pruebas ABAP Unit.',
        code: `* @openabap-package: ZLAB_CORE
* @openabap-type: CLAS
* @openabap-title: ABAP Cloud IF_OO_ADT_CLASSRUN (Migración BTP Trial)
*----------------------------------------------------------------------*
* Ejemplo 11: Migración directa desde SAP BTP ABAP Environment Trial
* Ejecuta automáticamente METHOD if_oo_adt_classrun~main al pulsar Run.
* 100% Clean Core (0 sentencias R/3 obsoletas) · Datos sintéticos ZLAB_*
*----------------------------------------------------------------------*

CLASS zcl_cloud_classrun_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS calcular_margen_vip
      IMPORTING iv_neto        TYPE decfloat34
      RETURNING VALUE(rv_vip)  TYPE decfloat34.
ENDCLASS.

CLASS zcl_cloud_classrun_demo IMPLEMENTATION.
  METHOD calcular_margen_vip.
    rv_vip = round( val = iv_neto * 85 / 100 dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== ABAP Cloud Console (IF_OO_ADT_CLASSRUN) ===' ).
    out->write( |Ejecución instantánea sin expiración de licencia · Fecha { sy-datum }| ).

    " 1. Consulta sobre Open CDS View definida en el Workbench
    SELECT order_id, customer_id, net_amount, status
      FROM zlab_orders
      WHERE status = 'APPROVED'
      ORDER BY net_amount DESCENDING
      INTO TABLE @DATA(lt_approved).

    out->write( data = lt_approved name = 'Pedidos APPROVED (ABAP Cloud)' ).

    " 2. Cálculo funcional REDUCE sobre resultados
    DATA(lv_total) = REDUCE decfloat34(
      INIT sum = 0
      FOR ls_ord IN lt_approved
      NEXT sum = sum + ls_ord-net_amount
    ).
    DATA(lv_vip) = me->calcular_margen_vip( iv_neto = lv_total ).
    out->write( |Total aprobado: { lv_total } EUR · Tarifa VIP (-15%): { lv_vip } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_cloud_classrun DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_margen_vip FOR TESTING.
ENDCLASS.

CLASS ltc_cloud_classrun IMPLEMENTATION.
  METHOD test_margen_vip.
    DATA(lo_cut) = NEW zcl_cloud_classrun_demo( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_margen_vip( iv_neto = 1000 )
      exp = 850
      msg = 'El cálculo VIP debe aplicar exactamente 15% de descuento'
    ).
  ENDMETHOD.
ENDCLASS.
`,
    },
    {
        id: 'modular-fugr-luw',
        name: 'z_modular_fugr_demo.abap',
        title: 'Módulos de Función (CALL FUNCTION) y LUW (COMMIT / ROLLBACK)',
        category: 'SQL Simulado',
        packageName: 'ZLAB_SALES',
        objectType: 'PROG',
        description: 'Demuestra FUNCTION / ENDFUNCTION, CALL FUNCTION con EXCEPTIONS (sy-subrc) y control transaccional COMMIT WORK / ROLLBACK WORK sobre BD sintética.',
        code: `REPORT z_modular_fugr_demo.
*----------------------------------------------------------------------*
* Ejemplo 12: CALL FUNCTION + EXCEPTIONS + LUW (COMMIT / ROLLBACK WORK)
* Reimplementación educativa clean-room (sin BAPIs propietarias de SAP).
*----------------------------------------------------------------------*

FUNCTION z_lab_validar_credito.
  IF iv_importe <= 0.
    RAISE importe_invalido.
  ENDIF.
  IF iv_importe > iv_limite.
    RAISE limite_excedido.
  ENDIF.
  ev_margen_libre = iv_limite - iv_importe.
  ev_estado = 'AUTORIZADO'.
ENDFUNCTION.

START-OF-SELECTION.
  DATA lv_margen TYPE p LENGTH 13 DECIMALS 2.
  DATA lv_estado TYPE string.

  " 1. Llamada válida a módulo de función Z_LAB_VALIDAR_CREDITO
  CALL FUNCTION 'Z_LAB_VALIDAR_CREDITO'
    EXPORTING
      iv_importe      = 12500
      iv_limite       = 50000
    IMPORTING
      ev_margen_libre = lv_margen
      ev_estado       = lv_estado
    EXCEPTIONS
      importe_invalido = 1
      limite_excedido  = 2
      OTHERS           = 3.

  cl_demo_output=>write( |Caso 1 -> sy-subrc={ sy-subrc } · Estado={ lv_estado } · Margen={ lv_margen } EUR| ).

  " 2. Llamada con excepción clásica capturada vía sy-subrc = 2
  CALL FUNCTION 'Z_LAB_VALIDAR_CREDITO'
    EXPORTING
      iv_importe      = 95000
      iv_limite       = 50000
    IMPORTING
      ev_margen_libre = lv_margen
      ev_estado       = lv_estado
    EXCEPTIONS
      importe_invalido = 1
      limite_excedido  = 2
      OTHERS           = 3.

  cl_demo_output=>write( |Caso 2 (exceso límite) -> sy-subrc={ sy-subrc } (esperado = 2)| ).

  " 3. Prueba transaccional LUW: INSERT + ROLLBACK WORK revierte el cambio
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_antes).
  DATA(ls_tmp) = VALUE #(
    order_id    = 'ORD-TEMP-LUW'
    customer_id = 'CUST-001'
    product_id  = 'PRD-101'
    quantity    = 1
    net_amount  = 999
    currency    = 'EUR'
    status      = 'DRAFT'
    created_on  = sy-datum
  ).
  INSERT zlab_orders FROM ls_tmp.
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_durante).
  ROLLBACK WORK.
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_despues).

  cl_demo_output=>write( |LUW sintética -> Antes: { lv_antes } · Tras INSERT: { lv_durante } · Tras ROLLBACK WORK: { lv_despues }| ).
  cl_demo_output=>display( ).
  MESSAGE 'Validación de CALL FUNCTION y ROLLBACK WORK completada con éxito.' TYPE 'S'.
`,
    },
    {
        id: 'demo-rap-auth-trace',
        name: 'z_demo_rap_auth_trace.abap',
        title: 'RAP EML + SE91 + PFCG + Traza ST05/SAT',
        category: 'REST / OData',
        packageName: 'ZLAB_SALES',
        objectType: 'PROG',
        description: 'Demostración integral de las capacidades educativas equivalentes a ABAP Trial: clases de mensajes SE91 (MESSAGE ID), autorizaciones PFCG/SU53 (AUTHORITY-CHECK), operaciones RAP EML (READ/MODIFY/COMMIT ENTITIES) y trazas ST05/SAT.',
        code: `REPORT z_demo_rap_auth_trace.
* =========================================================================
* OpenABAP Lab — Demo RAP EML + Mensajes SE91 + PFCG/SU53 + Traza ST05/SAT
* Cambia tu perfil activo en Workbench -> Autorizaciones (PFCG / SU53)
* y vuelve a pulsar Ejecutar (F8) para ver el cambio de sy-subrc en vivo.
* =========================================================================

FORM log_banner USING iv_title TYPE string.
  cl_demo_output=>write( |--- { iv_title } ---| ).
ENDFORM.

PERFORM log_banner USING '1. AUTORIZACIONES SIMULADAS (AUTHORITY-CHECK / SU53)'.

AUTHORITY-CHECK OBJECT 'ZLAB_ORD'
  ID 'ACTVT' FIELD '01'
  ID 'COUNTRY' FIELD 'ES'.
DATA(lv_subrc_create) = sy-subrc.

IF lv_subrc_create = 0.
  cl_demo_output=>write( 'Crear pedido en ES (ACTVT=01): AUTORIZADO (sy-subrc = 0)' ).
ELSE.
  MESSAGE ID 'ZLAB_MSG' TYPE 'W' NUMBER '002' WITH 'ZLAB_ORD' '01' 'ES' INTO DATA(lv_auth_warn).
  cl_demo_output=>write( |Crear pedido en ES: DENEGADO (sy-subrc = { lv_subrc_create }) -> { lv_auth_warn }| ).
ENDIF.

AUTHORITY-CHECK OBJECT 'ZLAB_ORD'
  ID 'ACTVT' FIELD '06'
  ID 'COUNTRY' FIELD 'DE'.
cl_demo_output=>write( |Borrar pedido en DE (ACTVT=06): sy-subrc = { sy-subrc } (consulta pestaña Traza ST05/SAT/SU53)| ).

PERFORM log_banner USING '2. CLASE DE MENSAJES SE91 (ZLAB_MSG)'.
MESSAGE ID 'ZLAB_MSG' TYPE 'S' NUMBER '001' WITH 'ORD-EML-01' '1450' 'EUR' INTO DATA(lv_msg_txt).
cl_demo_output=>write( |Plantilla SE91 resuelta: { lv_msg_txt }| ).

PERFORM log_banner USING '3. RAP EML (CREATE + VALIDACIÓN + ACTION approveOrder + READ)'.

* A) Intentar crear pedido con importe negativo -> bloqueado por validation validateAmount
DATA(lt_invalid) = VALUE #( ( order_id = 'ORD-BAD-01' customer_id = 'CUST-001' net_amount = -50 currency = 'EUR' ) ).
MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  CREATE WITH lt_invalid
  FAILED DATA(lt_failed_val)
  REPORTED DATA(lt_reported_val).

cl_demo_output=>write( |Validación BDEF validateAmount -> fallidos: { lines( lt_failed_val ) }| ).
LOOP AT lt_reported_val INTO DATA(ls_rep).
  cl_demo_output=>write( |  [REPORTED { ls_rep-severity }] { ls_rep-message }| ).
ENDLOOP.

* B) Crear pedido válido y aprobarlo mediante la acción RAP approveOrder
DATA(lt_new_ord) = VALUE #( ( order_id = 'ORD-EML-01' customer_id = 'CUST-001' product_id = 'PRD-101' quantity = 2 net_amount = 1450 currency = 'EUR' status = 'PENDING' ) ).
MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  CREATE WITH lt_new_ord
  MAPPED DATA(lt_mapped)
  FAILED DATA(lt_failed).

MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  EXECUTE approveOrder FROM VALUE #( ( order_id = 'ORD-EML-01' ) )
  RESULT DATA(lt_approved)
  REPORTED DATA(lt_rep_act).

COMMIT ENTITIES.

* C) Leer entidad con READ ENTITIES OF ...
READ ENTITIES OF zlab_i_order_overview
  ENTITY Order
  FIELDS ( order_id customer_id net_amount status )
  WITH VALUE #( ( order_id = 'ORD-EML-01' ) )
  RESULT DATA(lt_read_res).

LOOP AT lt_read_res INTO DATA(ls_ord).
  cl_demo_output=>write( |EML READ -> { ls_ord-order_id } \\| Cliente: { ls_ord-customer_id } \\| Importe: { ls_ord-net_amount } \\| Estado: { ls_ord-status }| ).
ENDLOOP.

PERFORM log_banner USING '4. CONSULTA SQL PARA TRAZA ST05 Y PERFILADOR SAT'.
SELECT status, COUNT( * ) AS total_rows, SUM( net_amount ) AS total_eur
  FROM zlab_orders
  GROUP BY status
  ORDER BY total_eur DESCENDING
  INTO TABLE @DATA(lt_stats).

LOOP AT lt_stats INTO DATA(ls_stat).
  cl_demo_output=>write( |  Estado { ls_stat-status }: { ls_stat-total_rows } pedidos · { ls_stat-total_eur } EUR| ).
ENDLOOP.
cl_demo_output=>display( ).

MESSAGE s004(zlab_msg) WITH 'ORD-EML-01' 'approveOrder'.
`,
    },
    ...agoraCourses_1.AGORA_COURSE_OBJECTS,
];

  },

  "./interpreter": function (require, exports, module) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.executeAbapSandbox = executeAbapSandbox;
const database_1 = require("./database");
const linter_1 = require("./linter");
const workbench_1 = require("./workbench");
const MAX_STEPS = 25000;
const MAX_DURATION_MS = 1000;
const MAX_DEBUG_TRACE_STEPS = 1500;
class AbapException extends Error {
    constructor(exceptionClass, message, extraAttrs = {}) {
        super(message);
        this.exceptionClass = exceptionClass.toLowerCase();
        this.obj = {
            __abapObject: true,
            className: this.exceptionClass,
            attrs: Object.assign(Object.create(null), {
                text: message,
                mv_message: message,
                ...extraAttrs,
            }),
        };
    }
}
class ControlSignal {
    constructor(kind) {
        this.kind = kind;
    }
}
class QuotaExceededError extends Error {
}
class AssertionFailureError extends Error {
    constructor(message, expected, actual) {
        super(message);
        this.expected = expected;
        this.actual = actual;
    }
}
function isAbapObject(val) {
    return typeof val === 'object' && val !== null && '__abapObject' in val && val.__abapObject === true;
}
function isDataRef(val) {
    return typeof val === 'object' && val !== null && '__abapDataRef' in val && val.__abapDataRef === true;
}
function isAbapGroup(val) {
    return typeof val === 'object' && val !== null && '__abapGroup' in val && val.__abapGroup === true;
}
function isFieldSymbol(val) {
    return typeof val === 'object' && val !== null && '__fieldSymbol' in val && val.__fieldSymbol === true;
}
function isPlainRecord(val) {
    return (typeof val === 'object' &&
        val !== null &&
        !Array.isArray(val) &&
        !isAbapObject(val) &&
        !isDataRef(val) &&
        !isAbapGroup(val) &&
        !isFieldSymbol(val));
}
function unwrapValue(val) {
    if (isFieldSymbol(val)) {
        return val.assigned ? val.get() : undefined;
    }
    return val;
}
function formatLiveDatum(now) {
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}${m}${d}`;
}
function formatLiveUzeit(now) {
    const h = String(now.getHours()).padStart(2, '0');
    const m = String(now.getMinutes()).padStart(2, '0');
    const s = String(now.getSeconds()).padStart(2, '0');
    return `${h}${m}${s}`;
}
function stripCommentsAndSplitStatements(code) {
    const lines = code.replace(/\r\n/g, '\n').split('\n');
    const statements = [];
    let buffer = '';
    let startLine = 1;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const lineNum = i + 1;
        if (!inSingle && !inTemplate && !inBacktick && line.trimStart().startsWith('*')) {
            continue;
        }
        let j = 0;
        while (j < line.length) {
            const ch = line[j];
            const next = line[j + 1] ?? '';
            if (!inSingle && !inTemplate && !inBacktick && ch === '"') {
                break; // Inline comment to end of line
            }
            if (inTemplate && ch === '\\' && j + 1 < line.length) {
                // Preserve ABAP template escape sequence (\|, \{, \}, \\, \n, \t)
                buffer += ch + next;
                j += 2;
                continue;
            }
            if (ch === "'" && !inTemplate && !inBacktick) {
                if (inSingle && next === "'") {
                    buffer += "''";
                    j += 2;
                    continue;
                }
                inSingle = !inSingle;
                if (buffer.trim() === '')
                    startLine = lineNum;
                buffer += ch;
                j++;
                continue;
            }
            if (ch === '`' && !inSingle && !inTemplate) {
                if (inBacktick && next === '`') {
                    buffer += '``';
                    j += 2;
                    continue;
                }
                inBacktick = !inBacktick;
                if (buffer.trim() === '')
                    startLine = lineNum;
                buffer += ch;
                j++;
                continue;
            }
            if (ch === '|' && !inSingle && !inBacktick) {
                inTemplate = !inTemplate;
                if (buffer.trim() === '')
                    startLine = lineNum;
                buffer += ch;
                j++;
                continue;
            }
            if (ch === '.' && !inSingle && !inTemplate && !inBacktick) {
                const prevChar = j > 0 ? line[j - 1] : '';
                if (/\d/.test(prevChar) && /\d/.test(next)) {
                    buffer += ch;
                    j++;
                    continue;
                }
                const trimmed = buffer.trim();
                if (trimmed.length > 0) {
                    statements.push({ line: startLine, text: trimmed });
                }
                buffer = '';
                startLine = lineNum;
                j++;
                continue;
            }
            if (buffer.trim() === '' && !/\s/.test(ch)) {
                startLine = lineNum;
            }
            buffer += ch;
            j++;
        }
        if (buffer.trim().length > 0) {
            buffer += ' ';
        }
    }
    const trailing = buffer.trim();
    if (trailing.length > 0) {
        statements.push({ line: startLine, text: trailing });
    }
    return expandChainedStatements(statements);
}
function splitTopLevelCommas(str) {
    const parts = [];
    let cur = '';
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inTemplate && ch === '\\' && i + 1 < str.length) {
            cur += ch + str[i + 1];
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate && !inBacktick)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle && !inBacktick)
            inTemplate = !inTemplate;
        else if (ch === '`' && !inSingle && !inTemplate)
            inBacktick = !inBacktick;
        else if (!inSingle && !inTemplate && !inBacktick) {
            if (ch === '(' || ch === '[')
                depth++;
            else if (ch === ')' || ch === ']')
                depth = Math.max(0, depth - 1);
            else if (ch === ',' && depth === 0) {
                if (cur.trim())
                    parts.push(cur.trim());
                cur = '';
                continue;
            }
        }
        cur += ch;
    }
    if (cur.trim())
        parts.push(cur.trim());
    return parts;
}
function expandChainedStatements(raw) {
    const result = [];
    for (const stmt of raw) {
        if (/^TYPES\s*:\s*BEGIN\s+OF\b/i.test(stmt.text)) {
            result.push(stmt);
            continue;
        }
        const colonIdx = findTopLevelChar(stmt.text, ':');
        if (colonIdx > 0) {
            const prefix = stmt.text.slice(0, colonIdx).trim();
            const rest = stmt.text.slice(colonIdx + 1).trim();
            const upperPrefix = prefix.toUpperCase();
            if ([
                'DATA',
                'STATICS',
                'CONSTANTS',
                'WRITE',
                'TYPES',
                'CLASS-DATA',
                'METHODS',
                'CLASS-METHODS',
                'EVENTS',
                'CLASS-EVENTS',
                'INTERFACES',
                'CLEAR',
                'FREE',
                'REFRESH',
                'FIELD-SYMBOLS',
                'PARAMETERS',
                'PARAMETER',
                'SELECT-OPTIONS',
                'SELECTION-SCREEN',
                'TABLES',
                'RANGES',
            ].some((kw) => upperPrefix === kw || upperPrefix.startsWith(kw + ' '))) {
                const parts = splitTopLevelCommas(rest);
                for (const p of parts) {
                    result.push({ line: stmt.line, text: `${prefix} ${p}` });
                }
                continue;
            }
        }
        result.push(stmt);
    }
    return result;
}
function findTopLevelChar(str, target) {
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inTemplate && ch === '\\' && i + 1 < str.length) {
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate && !inBacktick)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle && !inBacktick)
            inTemplate = !inTemplate;
        else if (ch === '`' && !inSingle && !inTemplate)
            inBacktick = !inBacktick;
        else if (!inSingle && !inTemplate && !inBacktick) {
            if (ch === '(' || ch === '[')
                depth++;
            else if (ch === ')' || ch === ']')
                depth = Math.max(0, depth - 1);
            else if (ch === target && depth === 0)
                return i;
        }
    }
    return -1;
}
function findMatchingEnd(stmts, startIdx, openPattern, closePattern) {
    let depth = 0;
    for (let i = startIdx; i < stmts.length; i++) {
        const t = stmts[i].text.trim();
        if (openPattern.test(t))
            depth++;
        else if (closePattern.test(t)) {
            depth--;
            if (depth === 0)
                return i;
        }
    }
    return -1;
}
function defaultValueForType(typeName) {
    const t = typeName.toLowerCase().trim();
    if (t === 'i' ||
        t === 'int1' ||
        t === 'int2' ||
        t === 'int4' ||
        t === 'int8' ||
        t === 'f' ||
        t === 'p' ||
        t.startsWith('p ') ||
        t === 'decfloat16' ||
        t === 'decfloat34') {
        return 0;
    }
    if (t === 'abap_bool' || t === 'xsdboolean' || t === 'boolean')
        return false;
    if (t === 'string' || t === 'c' || t.startsWith('c ') || t === 'd' || t === 't' || t === 'n' || t === 'xstring') {
        return '';
    }
    if (t.includes('table of'))
        return [];
    return '';
}
function isInitialValue(val) {
    const v = unwrapValue(val);
    if (v === null || v === undefined)
        return true;
    if (typeof v === 'string')
        return v === '';
    if (typeof v === 'number')
        return v === 0;
    if (typeof v === 'boolean')
        return v === false;
    if (Array.isArray(v))
        return v.length === 0;
    if (isAbapObject(v) || isDataRef(v))
        return false;
    if (isAbapGroup(v))
        return isInitialValue(v.key);
    if (isPlainRecord(v))
        return Object.values(v).every((item) => isInitialValue(item));
    return false;
}
function formatValueForOutput(val) {
    const v = unwrapValue(val);
    if (v === null || v === undefined)
        return '';
    if (typeof v === 'boolean')
        return v ? 'X' : '';
    if (typeof v === 'number')
        return String(v);
    if (typeof v === 'string')
        return v;
    if (Array.isArray(v)) {
        if (v.length === 0)
            return '[] (tabla interna vacía)';
        return v
            .map((row, idx) => {
            if (isPlainRecord(row)) {
                const cols = Object.entries(row)
                    .map(([k, rv]) => `${k}=${formatValueForOutput(rv)}`)
                    .join(' | ');
                return `[${idx + 1}] ${cols}`;
            }
            return `[${idx + 1}] ${formatValueForOutput(row)}`;
        })
            .join('\n');
    }
    if (isAbapObject(v)) {
        return `<OBJECT:${v.className.toUpperCase()}>`;
    }
    if (isDataRef(v)) {
        return `<REF:${formatValueForOutput(v.get())}>`;
    }
    if (isAbapGroup(v)) {
        return formatValueForOutput(v.key);
    }
    if (isPlainRecord(v)) {
        return Object.entries(v)
            .map(([k, rv]) => `${k}=${formatValueForOutput(rv)}`)
            .join(' | ');
    }
    return String(v);
}
function compileBlock(stmts) {
    const nodes = [];
    let i = 0;
    while (i < stmts.length) {
        const stmt = stmts[i];
        const t = stmt.text.trim();
        if (!t) {
            i++;
            continue;
        }
        // IF ... ELSEIF ... ELSE ... ENDIF
        if (/^IF\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^IF\b/i, /^ENDIF\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDIF para el bloque IF en línea ${stmt.line}.`);
            const block = stmts.slice(i, endIdx + 1);
            const rawBranches = [];
            let curBranch = {
                cond: block[0].text.trim().replace(/^IF\s+/i, ''),
                stmts: [],
            };
            let depth = 0;
            for (let k = 1; k < block.length - 1; k++) {
                const s = block[k];
                const st = s.text.trim();
                if (/^IF\b/i.test(st)) {
                    depth++;
                    curBranch.stmts.push(s);
                }
                else if (/^ENDIF\b/i.test(st)) {
                    depth--;
                    curBranch.stmts.push(s);
                }
                else if (depth === 0 && /^ELSEIF\s+/i.test(st)) {
                    rawBranches.push(curBranch);
                    curBranch = { cond: st.replace(/^ELSEIF\s+/i, ''), stmts: [] };
                }
                else if (depth === 0 && /^ELSE$/i.test(st)) {
                    rawBranches.push(curBranch);
                    curBranch = { cond: null, stmts: [] };
                }
                else {
                    curBranch.stmts.push(s);
                }
            }
            rawBranches.push(curBranch);
            nodes.push({
                kind: 'if',
                line: stmt.line,
                branches: rawBranches.map((b) => ({ cond: b.cond, body: compileBlock(b.stmts) })),
            });
            i = endIdx + 1;
            continue;
        }
        // CASE TYPE OF <obj> ... WHEN TYPE <cls> [INTO DATA(lo_x)] ... WHEN OTHERS ... ENDCASE
        if (/^CASE\s+TYPE\s+OF\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^CASE\b/i, /^ENDCASE\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDCASE para CASE TYPE OF en línea ${stmt.line}.`);
            const block = stmts.slice(i, endIdx + 1);
            const rawBranches = [];
            let curBranch = null;
            let depth = 0;
            for (let k = 1; k < block.length - 1; k++) {
                const s = block[k];
                const st = s.text.trim();
                if (/^CASE\b/i.test(st)) {
                    depth++;
                    curBranch?.stmts.push(s);
                }
                else if (/^ENDCASE\b/i.test(st)) {
                    depth--;
                    curBranch?.stmts.push(s);
                }
                else if (depth === 0 && /^WHEN\s+OTHERS$/i.test(st)) {
                    if (curBranch)
                        rawBranches.push(curBranch);
                    curBranch = { typeName: null, stmts: [] };
                }
                else if (depth === 0 && /^WHEN\s+TYPE\s+/i.test(st)) {
                    if (curBranch)
                        rawBranches.push(curBranch);
                    const wtM = st.match(/^WHEN\s+TYPE\s+(\w+)(?:\s+INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+)))?$/i);
                    curBranch = {
                        typeName: (wtM?.[1] ?? '').toLowerCase(),
                        intoVar: (wtM?.[2] || wtM?.[3])?.toLowerCase(),
                        stmts: [],
                    };
                }
                else {
                    curBranch?.stmts.push(s);
                }
            }
            if (curBranch)
                rawBranches.push(curBranch);
            nodes.push({
                kind: 'case_type',
                line: stmt.line,
                expr: block[0].text.trim().replace(/^CASE\s+TYPE\s+OF\s+/i, '').trim(),
                branches: rawBranches.map((b) => ({ typeName: b.typeName, intoVar: b.intoVar, body: compileBlock(b.stmts) })),
            });
            i = endIdx + 1;
            continue;
        }
        // CASE ... WHEN ... ENDCASE
        if (/^CASE\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^CASE\b/i, /^ENDCASE\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDCASE para CASE en línea ${stmt.line}.`);
            const block = stmts.slice(i, endIdx + 1);
            const rawBranches = [];
            let curBranch = null;
            let depth = 0;
            for (let k = 1; k < block.length - 1; k++) {
                const s = block[k];
                const st = s.text.trim();
                if (/^CASE\b/i.test(st)) {
                    depth++;
                    curBranch?.stmts.push(s);
                }
                else if (/^ENDCASE\b/i.test(st)) {
                    depth--;
                    curBranch?.stmts.push(s);
                }
                else if (depth === 0 && /^WHEN\s+OTHERS$/i.test(st)) {
                    if (curBranch)
                        rawBranches.push(curBranch);
                    curBranch = { values: null, stmts: [] };
                }
                else if (depth === 0 && /^WHEN\s+/i.test(st)) {
                    if (curBranch)
                        rawBranches.push(curBranch);
                    const rawSpec = st.replace(/^WHEN\s+/i, '').trim();
                    const byOr = splitTopLevelKeywordStatic(rawSpec, 'OR');
                    const allVals = [];
                    for (const part of byOr) {
                        for (const c of splitTopLevelCommas(part)) {
                            if (c.trim())
                                allVals.push(c.trim());
                        }
                    }
                    curBranch = { values: allVals, stmts: [] };
                }
                else {
                    curBranch?.stmts.push(s);
                }
            }
            if (curBranch)
                rawBranches.push(curBranch);
            nodes.push({
                kind: 'case',
                line: stmt.line,
                expr: block[0].text.trim().replace(/^CASE\s+/i, ''),
                branches: rawBranches.map((b) => ({ values: b.values, body: compileBlock(b.stmts) })),
            });
            i = endIdx + 1;
            continue;
        }
        // DO [n TIMES] ... ENDDO
        if (/^DO(\s+|$)/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^DO(\s+|$)/i, /^ENDDO\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDDO para DO en línea ${stmt.line}.`);
            const timesMatch = t.match(/^DO\s+(.+?)\s+TIMES$/i);
            nodes.push({
                kind: 'do',
                line: stmt.line,
                timesExpr: timesMatch ? timesMatch[1].trim() : null,
                body: compileBlock(stmts.slice(i + 1, endIdx)),
            });
            i = endIdx + 1;
            continue;
        }
        // WHILE <cond> ... ENDWHILE
        if (/^WHILE\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^WHILE\b/i, /^ENDWHILE\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDWHILE para WHILE en línea ${stmt.line}.`);
            nodes.push({
                kind: 'while',
                line: stmt.line,
                cond: t.replace(/^WHILE\s+/i, '').trim(),
                body: compileBlock(stmts.slice(i + 1, endIdx)),
            });
            i = endIdx + 1;
            continue;
        }
        // LOOP AT GROUP <grp> (INTO [DATA(]m[)] | ASSIGNING [FIELD-SYMBOL(]<fs>[)]) [WHERE cond] ... ENDLOOP
        if (/^LOOP\s+AT\s+GROUP\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^LOOP\b/i, /^ENDLOOP\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDLOOP para LOOP AT GROUP en línea ${stmt.line}.`);
            const gm = t.match(/^LOOP\s+AT\s+GROUP\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+WHERE\s+(.+))?$/i);
            if (!gm) {
                throw new Error(`Sintaxis LOOP AT GROUP no reconocida en línea ${stmt.line}: ${t}`);
            }
            const isAssigning = Boolean(gm[4] || gm[5]);
            const targetVar = isAssigning ? `<${(gm[4] || gm[5]).toLowerCase()}>` : (gm[2] || gm[3]).toLowerCase();
            nodes.push({
                kind: 'loop_at_group',
                line: stmt.line,
                groupExpr: gm[1],
                targetVar,
                isAssigning,
                whereClause: gm[6],
                body: compileBlock(stmts.slice(i + 1, endIdx)),
            });
            i = endIdx + 1;
            continue;
        }
        // LOOP AT <itab> ... GROUP BY ... ENDLOOP
        if (/^LOOP\s+AT\s+/i.test(t) && /\bGROUP\s+BY\b/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^LOOP\b/i, /^ENDLOOP\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDLOOP para LOOP AT GROUP BY en línea ${stmt.line}.`);
            const lgm = t.match(/^LOOP\s+AT\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+WHERE\s+([\s\S]+?))?\s+GROUP\s+BY\s+([\s\S]+?)(?:\s+(ASCENDING|DESCENDING))?(?:\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)))?$/i);
            if (!lgm) {
                throw new Error(`Sintaxis LOOP AT ... GROUP BY no reconocida en línea ${stmt.line}: ${t}`);
            }
            const isAssigningRow = Boolean(lgm[4] || lgm[5]);
            const rowVar = isAssigningRow ? `<${(lgm[4] || lgm[5]).toLowerCase()}>` : (lgm[2] || lgm[3]).toLowerCase();
            const groupVar = lgm[11] || lgm[12]
                ? `<${(lgm[11] || lgm[12]).toLowerCase()}>`
                : (lgm[9] || lgm[10] || rowVar).toLowerCase();
            nodes.push({
                kind: 'loop_group',
                line: stmt.line,
                tableExpr: lgm[1],
                rowVar,
                isAssigningRow,
                whereClause: lgm[6],
                groupSpec: lgm[7].trim(),
                groupVar,
                groupDesc: (lgm[8] || '').toUpperCase() === 'DESCENDING',
                body: compileBlock(stmts.slice(i + 1, endIdx)),
            });
            i = endIdx + 1;
            continue;
        }
        // LOOP AT <itab> (INTO [DATA(]wa[)] | ASSIGNING [FIELD-SYMBOL(]<fs>[)]) [FROM x] [TO y] [WHERE cond] ... ENDLOOP
        if (/^LOOP\s+AT\s+/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^LOOP\b/i, /^ENDLOOP\b/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDLOOP para LOOP AT en línea ${stmt.line}.`);
            const m = t.match(/^LOOP\s+AT\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?(?:\s+WHERE\s+(.+))?$/i);
            if (!m) {
                throw new Error(`Sintaxis LOOP AT no reconocida en línea ${stmt.line}: ${t}`);
            }
            const isAssigning = Boolean(m[4] || m[5]);
            const targetVar = isAssigning ? `<${(m[4] || m[5]).toLowerCase()}>` : (m[2] || m[3]).toLowerCase();
            nodes.push({
                kind: 'loop',
                line: stmt.line,
                tableExpr: m[1],
                targetVar,
                isAssigning,
                fromExpr: m[6],
                toExpr: m[7],
                whereClause: m[8],
                body: compileBlock(stmts.slice(i + 1, endIdx)),
            });
            i = endIdx + 1;
            continue;
        }
        // TRY ... CATCH ... CLEANUP ... ENDTRY
        if (/^TRY$/i.test(t)) {
            const endIdx = findMatchingEnd(stmts, i, /^TRY$/i, /^ENDTRY$/i);
            if (endIdx < 0)
                throw new Error(`Falta ENDTRY para TRY en línea ${stmt.line}.`);
            const inner = stmts.slice(i + 1, endIdx);
            const tryStmts = [];
            const catches = [];
            const cleanupStmts = [];
            let section = 'try';
            let depth = 0;
            for (const s of inner) {
                const st = s.text.trim();
                if (/^TRY$/i.test(st))
                    depth++;
                else if (/^ENDTRY$/i.test(st))
                    depth--;
                else if (depth === 0 && /^CATCH\s+/i.test(st)) {
                    const cm = st.match(/^CATCH\s+([\w\s]+?)(?:\s+INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+)))?$/i);
                    section = 'catch';
                    const excClasses = (cm?.[1] ?? 'cx_root')
                        .trim()
                        .split(/\s+/)
                        .map((c) => c.toLowerCase())
                        .filter(Boolean);
                    catches.push({
                        excClasses,
                        intoVar: (cm?.[2] || cm?.[3])?.toLowerCase(),
                        stmts: [],
                    });
                    continue;
                }
                else if (depth === 0 && /^CLEANUP$/i.test(st)) {
                    section = 'cleanup';
                    continue;
                }
                if (section === 'try')
                    tryStmts.push(s);
                else if (section === 'catch')
                    catches[catches.length - 1].stmts.push(s);
                else
                    cleanupStmts.push(s);
            }
            nodes.push({
                kind: 'try',
                line: stmt.line,
                tryBody: compileBlock(tryStmts),
                catches: catches.map((c) => ({
                    excClasses: c.excClasses,
                    intoVar: c.intoVar,
                    body: compileBlock(c.stmts),
                })),
                cleanupBody: compileBlock(cleanupStmts),
            });
            i = endIdx + 1;
            continue;
        }
        nodes.push({ kind: 'simple', line: stmt.line, text: t });
        i++;
    }
    return nodes;
}
function splitTopLevelKeywordStatic(str, keyword) {
    const parts = [];
    let cur = '';
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    const kwLen = keyword.length;
    for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        if (inTemplate && ch === '\\' && i + 1 < str.length) {
            cur += ch + str[i + 1];
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate && !inBacktick)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle && !inBacktick)
            inTemplate = !inTemplate;
        else if (ch === '`' && !inSingle && !inTemplate)
            inBacktick = !inBacktick;
        else if (!inSingle && !inTemplate && !inBacktick) {
            if (ch === '(' || ch === '[')
                depth++;
            else if (ch === ')' || ch === ']')
                depth = Math.max(0, depth - 1);
            else if (depth === 0) {
                const prevOk = i === 0 || /\s|\)/.test(str[i - 1]);
                const nextOk = i + kwLen === str.length || /\s|\(/.test(str[i + kwLen]);
                if (prevOk && nextOk && str.slice(i, i + kwLen).toUpperCase() === keyword) {
                    parts.push(cur.trim());
                    cur = '';
                    i += kwLen - 1;
                    continue;
                }
            }
        }
        cur += ch;
    }
    if (cur.trim() || parts.length > 0)
        parts.push(cur.trim());
    return parts;
}
function findTopLevelKeywordIndex(str, keyword, fromIndex = 0) {
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    const kwLen = keyword.length;
    const upperKw = keyword.toUpperCase();
    for (let i = fromIndex; i < str.length; i++) {
        const ch = str[i];
        if (inTemplate && ch === '\\' && i + 1 < str.length) {
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate && !inBacktick)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle && !inBacktick)
            inTemplate = !inTemplate;
        else if (ch === '`' && !inSingle && !inTemplate)
            inBacktick = !inBacktick;
        else if (!inSingle && !inTemplate && !inBacktick) {
            if (ch === '(' || ch === '[')
                depth++;
            else if (ch === ')' || ch === ']')
                depth = Math.max(0, depth - 1);
            else if (depth === 0) {
                const prevOk = i === 0 || /\s|\)/.test(str[i - 1]);
                const nextOk = i + kwLen === str.length || /\s|\(/.test(str[i + kwLen]);
                if (prevOk && nextOk && str.slice(i, i + kwLen).toUpperCase() === upperKw) {
                    return i;
                }
            }
        }
    }
    return -1;
}
function findBalancedClose(str, openIdx, openCh, closeCh) {
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = openIdx; i < str.length; i++) {
        const ch = str[i];
        if (inTemplate && ch === '\\' && i + 1 < str.length) {
            i++;
            continue;
        }
        if (ch === "'" && !inTemplate && !inBacktick)
            inSingle = !inSingle;
        else if (ch === '|' && !inSingle && !inBacktick)
            inTemplate = !inTemplate;
        else if (ch === '`' && !inSingle && !inTemplate)
            inBacktick = !inBacktick;
        else if (!inSingle && !inTemplate && !inBacktick) {
            if (ch === openCh)
                depth++;
            else if (ch === closeCh) {
                depth--;
                if (depth === 0)
                    return i;
            }
        }
    }
    return -1;
}
class FunctionRaiseSignal {
    constructor(exceptionName) {
        this.exceptionName = exceptionName;
    }
}
class AbapRuntime {
    constructor(seedDb) {
        this.output = [];
        this.errors = [];
        this.unitTests = [];
        this.breakpoints = [];
        this.debugTrace = [];
        this.debugMode = false;
        this.breakpointLines = new Set();
        this.callStack = [];
        this.classes = Object.create(null);
        this.interfaces = Object.create(null);
        this.forms = Object.create(null);
        this.functions = Object.create(null);
        this.includes = Object.create(null);
        this.structTypes = Object.create(null);
        this.scalarTypes = Object.create(null);
        this.tableTypes = new Set();
        this.globalScope = Object.create(null);
        this.staticVars = Object.create(null);
        this.currentCallableKey = '__main__';
        this.eventHandlers = [];
        this.screen = {
            titlebar: '',
            pfStatus: 'STANDARD',
            hasSelectionScreen: false,
            waitingForSelectionInput: false,
            selectionElements: [],
            selectionValues: Object.create(null),
            listLines: [],
            alvTables: [],
            messages: [],
            dynproScreens: [],
        };
        this.selectionFields = Object.create(null);
        this.currentListColor = 'normal';
        this.currentListIntensified = false;
        this.topOfPageNodes = [];
        this.topOfPageRendered = false;
        this.haltProgram = false;
        this.reportName = 'OPENABAP_REPORT';
        this.steps = 0;
        this.startPerf = 0;
        this.currentTestAssertions = 0;
        this.currentLine = 1;
        this.messageClasses = workbench_1.DEFAULT_MESSAGE_CLASSES;
        this.bdefs = workbench_1.DEFAULT_BDEFS;
        this.authProfile = workbench_1.DEFAULT_AUTH_PROFILES[0];
        this.sqlTrace = [];
        this.authTrace = [];
        this.profilerMap = new Map();
        const now = new Date();
        this.db = seedDb ? (0, database_1.cloneDatabase)(seedDb) : (0, database_1.createSeedDatabase)();
        this.committedDb = (0, database_1.cloneDatabase)(this.db);
        this.sy = {
            subrc: 0,
            dbcnt: 0,
            index: 0,
            tabix: 0,
            datum: formatLiveDatum(now),
            uzeit: formatLiveUzeit(now),
            uname: 'SANDBOX_USER',
            langu: 'S',
            mandt: '000',
            fdpos: 0,
            ucomm: '',
        };
        this.registerBuiltinExceptions();
    }
    registerBuiltinExceptions() {
        const baseClasses = [
            'cx_root',
            'cx_static_check',
            'cx_dynamic_check',
            'cx_no_check',
            'cx_sy_zerodivide',
            'cx_sy_itab_line_not_found',
            'cx_sy_conversion_no_number',
            'cx_sy_conversion_error',
            'cx_sy_move_cast_error',
            'cx_sy_assertion_failed',
            'cx_sy_range_out_of_bounds',
            'cx_sy_arithmetic_overflow',
            'cx_sy_regex',
            'cx_sy_strg_par_val',
            'cx_uuid_error',
        ];
        for (const name of baseClasses) {
            this.classes[name] = {
                name,
                parent: name === 'cx_root' ? undefined : 'cx_root',
                interfaces: [],
                isTesting: false,
                instanceAttrs: Object.assign(Object.create(null), { text: '', mv_message: '' }),
                staticAttrs: Object.create(null),
                methods: Object.create(null),
            };
        }
        // Clean-Room ABAP Cloud console entrypoint interface (compatible with BTP ABAP Trial pattern)
        this.interfaces['if_oo_adt_classrun'] = {
            name: 'if_oo_adt_classrun',
            interfaces: [],
            isTesting: false,
            instanceAttrs: Object.create(null),
            staticAttrs: Object.create(null),
            methods: Object.assign(Object.create(null), {
                main: {
                    name: 'main',
                    isStatic: false,
                    isTesting: false,
                    params: [{ name: 'out', kind: 'IMPORTING', typeName: 'ref' }],
                    body: [],
                },
            }),
        };
    }
    tick(line) {
        if (line !== undefined)
            this.currentLine = line;
        this.steps++;
        if (this.steps > MAX_STEPS) {
            throw new QuotaExceededError(`Cuota de ejecución excedida: máximo ${MAX_STEPS} pasos permitidos en el sandbox aislado (línea ${this.currentLine}).`);
        }
        if ((this.steps & 255) === 0 && performance.now() - this.startPerf > MAX_DURATION_MS) {
            throw new QuotaExceededError(`Tiempo límite de ejecución excedido (${MAX_DURATION_MS} ms). Verifica posibles bucles infinitos.`);
        }
    }
    captureVariables(scope) {
        const vars = [];
        for (const [key, raw] of Object.entries(scope)) {
            if (key.startsWith('__'))
                continue;
            let val = raw;
            if (val && typeof val === 'object' && '__fieldSymbol' in val) {
                const fs = val;
                vars.push({
                    name: key.toUpperCase(),
                    abapType: 'FIELD-SYMBOL',
                    valuePreview: fs.assigned ? formatValueForOutput(fs.get()).slice(0, 140) : '<UNASSIGNED>',
                });
                continue;
            }
            if (Array.isArray(val)) {
                const sample = val.length > 0 ? formatValueForOutput(val[0]).slice(0, 110) : '[]';
                const previewRows = val.slice(0, 50).map((item, idx) => {
                    if (isPlainRecord(item)) {
                        const flat = { '#': idx + 1 };
                        for (const [ck, cv] of Object.entries(item)) {
                            flat[ck.toUpperCase()] =
                                cv === null || cv === undefined || typeof cv === 'object' ? formatValueForOutput(cv) : cv;
                        }
                        return flat;
                    }
                    return { '#': idx + 1, VALOR: formatValueForOutput(item) };
                });
                vars.push({
                    name: key.toUpperCase(),
                    abapType: `STANDARD TABLE (${val.length} filas)`,
                    valuePreview: val.length > 0 ? `[1]: ${sample}` : 'Tabla vacía (0 filas)',
                    rowCount: val.length,
                    tableRows: previewRows,
                });
            }
            else if (isDataRef(val)) {
                vars.push({
                    name: key.toUpperCase(),
                    abapType: 'REF TO DATA',
                    valuePreview: `->* = ${formatValueForOutput(val.get()).slice(0, 120)}`,
                });
            }
            else if (isAbapGroup(val)) {
                const memberRows = val.members.slice(0, 50).map((item, idx) => {
                    if (isPlainRecord(item)) {
                        const flat = { '#': idx + 1 };
                        for (const [ck, cv] of Object.entries(item)) {
                            flat[ck.toUpperCase()] =
                                cv === null || cv === undefined || typeof cv === 'object' ? formatValueForOutput(cv) : cv;
                        }
                        return flat;
                    }
                    return { '#': idx + 1, VALOR: formatValueForOutput(item) };
                });
                vars.push({
                    name: key.toUpperCase(),
                    abapType: `GROUP (${val.members.length} filas)`,
                    valuePreview: formatValueForOutput(val.key).slice(0, 120),
                    rowCount: val.members.length,
                    tableRows: memberRows,
                });
            }
            else if (val && typeof val === 'object' && '__abapObject' in val) {
                const obj = val;
                const attrRows = Object.entries(obj.attrs).map(([ck, cv], idx) => ({
                    '#': idx + 1,
                    ATRIBUTO: ck.toUpperCase(),
                    VALOR: cv === null || cv === undefined || typeof cv === 'object' ? formatValueForOutput(cv) : String(cv),
                }));
                vars.push({
                    name: key.toUpperCase(),
                    abapType: `REF TO ${obj.className.toUpperCase()}`,
                    valuePreview: `Instancia ${obj.className.toUpperCase()} {${Object.keys(obj.attrs).join(', ')}}`,
                    rowCount: attrRows.length,
                    tableRows: attrRows,
                });
            }
            else if (isPlainRecord(val)) {
                const compRows = Object.entries(val).map(([ck, cv], idx) => ({
                    '#': idx + 1,
                    COMPONENTE: ck.toUpperCase(),
                    VALOR: cv === null || cv === undefined || typeof cv === 'object' ? formatValueForOutput(cv) : String(cv),
                }));
                vars.push({
                    name: key.toUpperCase(),
                    abapType: 'STRUCTURE',
                    valuePreview: formatValueForOutput(val).slice(0, 140),
                    rowCount: compRows.length,
                    tableRows: compRows,
                });
            }
            else if (typeof val === 'number') {
                vars.push({
                    name: key.toUpperCase(),
                    abapType: Number.isInteger(val) ? 'I' : 'P / F',
                    valuePreview: String(val),
                });
            }
            else if (typeof val === 'boolean') {
                vars.push({
                    name: key.toUpperCase(),
                    abapType: 'ABAP_BOOL',
                    valuePreview: val ? 'X (abap_true)' : '  (abap_false)',
                });
            }
            else {
                vars.push({
                    name: key.toUpperCase(),
                    abapType: 'STRING',
                    valuePreview: String(val ?? '').slice(0, 140),
                });
            }
        }
        return vars.slice(0, 40);
    }
    preloadRepositorySource(sourceCode) {
        // Register named INCLUDE sources from metadata comments (* @openabap-name: / * INCLUDE <name>)
        const metaName = sourceCode.match(/^\*\s*@openabap-name:\s*([A-Za-z0-9_]+)/im);
        const incHeader = sourceCode.match(/^\*\s*Include\s+(?:INCL:\s*)?([A-Za-z0-9_]+)/im);
        const incKey = (metaName?.[1] || incHeader?.[1] || '').toLowerCase();
        if (incKey) {
            this.includes[incKey] = sourceCode;
        }
        const statements = stripCommentsAndSplitStatements(sourceCode);
        let i = 0;
        while (i < statements.length) {
            const s = statements[i];
            const t = s.text.trim();
            const fnMatch = t.match(/^FUNCTION\s+(\w+)/i);
            if (fnMatch) {
                const endIdx = findMatchingEnd(statements, i, /^FUNCTION\s+\w+/i, /^ENDFUNCTION\b/i);
                if (endIdx >= 0) {
                    const fnName = fnMatch[1].toLowerCase();
                    this.functions[fnName] = {
                        name: fnName,
                        body: compileBlock(statements.slice(i + 1, endIdx)),
                    };
                    i = endIdx + 1;
                }
                else {
                    i++;
                }
                continue;
            }
            const ifaceMatch = t.match(/^INTERFACE\s+(\w+)/i);
            if (ifaceMatch) {
                const endIdx = findMatchingEnd(statements, i, /^INTERFACE\b/i, /^ENDINTERFACE\b/i);
                if (endIdx >= 0) {
                    this.parseInterfaceDefinition(ifaceMatch[1], statements.slice(i + 1, endIdx));
                    i = endIdx + 1;
                }
                else {
                    i++;
                }
                continue;
            }
            const classDefMatch = t.match(/^CLASS\s+(\w+)\s+DEFINITION\b(.*)$/i);
            if (classDefMatch) {
                if (/\bDEFERRED\b/i.test(classDefMatch[2] ?? '')) {
                    i++;
                    continue;
                }
                const endIdx = findMatchingEnd(statements, i, /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i, /^ENDCLASS\b/i);
                if (endIdx >= 0) {
                    const headerRest = classDefMatch[2] ?? '';
                    const isTesting = /\bFOR\s+TESTING\b/i.test(headerRest);
                    // Do not run unit tests from preloaded external repository classes when running a report
                    if (!isTesting) {
                        this.parseClassDefinition(classDefMatch[1], headerRest, statements.slice(i + 1, endIdx));
                    }
                    i = endIdx + 1;
                    continue;
                }
            }
            const classImplMatch = t.match(/^CLASS\s+(\w+)\s+IMPLEMENTATION\b/i);
            if (classImplMatch) {
                const endIdx = findMatchingEnd(statements, i, /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i, /^ENDCLASS\b/i);
                if (endIdx >= 0) {
                    if (this.classes[classImplMatch[1].toLowerCase()]) {
                        this.parseClassImplementation(classImplMatch[1], statements.slice(i + 1, endIdx));
                    }
                    i = endIdx + 1;
                    continue;
                }
            }
            i++;
        }
    }
    expandIncludes(statements, depth = 0, seen = new Set()) {
        if (depth > 8)
            return statements;
        const expanded = [];
        for (const s of statements) {
            const m = s.text.trim().match(/^INCLUDE\s+(\w+)(?:\s+IF\s+FOUND)?$/i);
            if (m) {
                const incName = m[1].toLowerCase();
                const incSource = this.includes[incName];
                if (incSource && !seen.has(incName)) {
                    const nextSeen = new Set(seen);
                    nextSeen.add(incName);
                    const incStmts = stripCommentsAndSplitStatements(incSource).map((st) => ({
                        ...st,
                        line: s.line,
                    }));
                    expanded.push(...this.expandIncludes(incStmts, depth + 1, nextSeen));
                    continue;
                }
                if (/IF\s+FOUND$/i.test(s.text.trim())) {
                    continue;
                }
                // Gracefully ignore standard SAP icon/type-pool includes like <icon> or missing optional includes
                if (!incSource) {
                    continue;
                }
            }
            expanded.push(s);
        }
        return expanded;
    }
    run(code, options) {
        this.startPerf = performance.now();
        this.committedDb = (0, database_1.cloneDatabase)(this.db);
        if (Array.isArray(options.messageClasses) && options.messageClasses.length > 0) {
            this.messageClasses = options.messageClasses;
        }
        if (Array.isArray(options.bdefs) && options.bdefs.length > 0) {
            this.bdefs = options.bdefs;
        }
        if (options.authProfile && Array.isArray(options.authProfile.rules)) {
            this.authProfile = options.authProfile;
        }
        this.sqlTrace = [];
        this.authTrace = [];
        this.profilerMap.clear();
        const lintIssues = (0, linter_1.lintAbapCode)(code);
        this.debugMode = Boolean(options.debugMode);
        this.breakpointLines = new Set(Array.isArray(options.breakpointLines) ? options.breakpointLines : []);
        if (typeof options.ucomm === 'string') {
            this.sy.ucomm = options.ucomm.toUpperCase();
        }
        if (options.repositorySources && options.repositorySources.length > 0) {
            for (const repoSrc of options.repositorySources) {
                if (repoSrc && repoSrc.trim() !== code.trim()) {
                    try {
                        this.preloadRepositorySource(repoSrc);
                    }
                    catch {
                        // Ignore malformed external repo object so active program still runs
                    }
                }
            }
        }
        const statements = this.expandIncludes(stripCommentsAndSplitStatements(code));
        // Automatically enable trace capture when explicit BREAK-POINT or user breakpoints exist
        if (!this.debugMode &&
            (this.breakpointLines.size > 0 || statements.some((st) => /^BREAK-POINT\b/i.test(st.text.trim())))) {
            this.debugMode = true;
        }
        try {
            const executableStmts = [];
            const activeClassNames = [];
            let i = 0;
            while (i < statements.length) {
                const s = statements[i];
                const t = s.text.trim();
                // Ignore FUNCTION-POOL / TYPE-POOLS header declarations gracefully
                if (/^(FUNCTION-POOL|TYPE-POOLS)\b/i.test(t)) {
                    i++;
                    continue;
                }
                // FUNCTION <name>. ... ENDFUNCTION. (clean-room function modules)
                const fnMatch = t.match(/^FUNCTION\s+(\w+)/i);
                if (fnMatch) {
                    const endIdx = findMatchingEnd(statements, i, /^FUNCTION\s+\w+/i, /^ENDFUNCTION\b/i);
                    if (endIdx < 0) {
                        throw new Error(`Falta ENDFUNCTION para el módulo de función ${fnMatch[1]} (línea ${s.line}).`);
                    }
                    const fnName = fnMatch[1].toLowerCase();
                    this.functions[fnName] = {
                        name: fnName,
                        body: compileBlock(statements.slice(i + 1, endIdx)),
                    };
                    i = endIdx + 1;
                    continue;
                }
                // Multi-line TYPES BEGIN OF ... TYPES END OF ...
                if (/^TYPES\s+BEGIN\s+OF\s+(\w+)$/i.test(t)) {
                    const structName = t.match(/^TYPES\s+BEGIN\s+OF\s+(\w+)$/i)[1].toLowerCase();
                    const template = Object.create(null);
                    i++;
                    while (i < statements.length && !/^TYPES\s+END\s+OF\b/i.test(statements[i].text.trim())) {
                        const fm = statements[i].text.trim().match(/^TYPES\s+(\w+)\s+TYPE\s+(\w+)/i);
                        if (fm)
                            template[fm[1].toLowerCase()] = defaultValueForType(fm[2]);
                        i++;
                    }
                    this.structTypes[structName] = template;
                    i++;
                    continue;
                }
                const ifaceHeaderMatch = t.match(/^INTERFACE\s+(\w+)/i);
                if (ifaceHeaderMatch) {
                    const endIdx = findMatchingEnd(statements, i, /^INTERFACE\b/i, /^ENDINTERFACE\b/i);
                    if (endIdx < 0) {
                        throw new Error(`Falta ENDINTERFACE para la interfaz en línea ${s.line}.`);
                    }
                    this.parseInterfaceDefinition(ifaceHeaderMatch[1], statements.slice(i + 1, endIdx));
                    i = endIdx + 1;
                    continue;
                }
                const classDefMatch = t.match(/^CLASS\s+(\w+)\s+DEFINITION\b(.*)$/i);
                if (classDefMatch) {
                    if (/\bDEFERRED\b/i.test(classDefMatch[2])) {
                        i++;
                        continue;
                    }
                    const endIdx = findMatchingEnd(statements, i, /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i, /^ENDCLASS\b/i);
                    if (endIdx < 0) {
                        throw new Error(`Falta ENDCLASS para la clase ${classDefMatch[1]} (línea ${s.line}).`);
                    }
                    this.parseClassDefinition(classDefMatch[1], classDefMatch[2], statements.slice(i + 1, endIdx));
                    activeClassNames.push(classDefMatch[1].toLowerCase());
                    i = endIdx + 1;
                    continue;
                }
                const classImplMatch = t.match(/^CLASS\s+(\w+)\s+IMPLEMENTATION\b/i);
                if (classImplMatch) {
                    const endIdx = findMatchingEnd(statements, i, /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i, /^ENDCLASS\b/i);
                    if (endIdx < 0) {
                        throw new Error(`Falta ENDCLASS para IMPLEMENTATION de ${classImplMatch[1]} (línea ${s.line}).`);
                    }
                    this.parseClassImplementation(classImplMatch[1], statements.slice(i + 1, endIdx));
                    i = endIdx + 1;
                    continue;
                }
                const formMatch = t.match(/^FORM\s+(\w+)(.*)$/i);
                if (formMatch) {
                    const endIdx = findMatchingEnd(statements, i, /^FORM\b/i, /^ENDFORM\b/i);
                    if (endIdx < 0) {
                        throw new Error(`Falta ENDFORM para subrutina ${formMatch[1]} (línea ${s.line}).`);
                    }
                    this.parseFormDefinition(formMatch[1], formMatch[2], statements.slice(i + 1, endIdx));
                    i = endIdx + 1;
                    continue;
                }
                executableStmts.push(s);
                i++;
            }
            if (executableStmts.length > 0) {
                this.executeReportLifecycle(executableStmts, options);
            }
            // ABAP Cloud native entrypoint: auto-execute IF_OO_ADT_CLASSRUN~MAIN when no top-level report statements ran
            const hasOnlyHeaderStmts = executableStmts.every((st) => /^(REPORT|PROGRAM)\b/i.test(st.text.trim()));
            if (hasOnlyHeaderStmts && !this.haltProgram && options.mode !== 'test') {
                for (const clsName of activeClassNames) {
                    const clsDef = this.classes[clsName];
                    if (!clsDef || clsDef.isTesting)
                        continue;
                    const implementsClassrun = clsDef.interfaces.includes('if_oo_adt_classrun') ||
                        Boolean(clsDef.methods['if_oo_adt_classrun~main']);
                    if (implementsClassrun) {
                        const consoleOut = {
                            __abapObject: true,
                            className: 'if_oo_adt_classrun_out',
                            attrs: Object.create(null),
                        };
                        const instance = this.instantiateClass(clsDef.name, {}, this.globalScope, null);
                        const binding = this.emptyCallBinding();
                        binding.importing['out'] = consoleOut;
                        this.reportName = clsDef.name.toUpperCase();
                        if (!this.screen.titlebar) {
                            this.screen.titlebar = `ABAP Cloud Console (${clsDef.name.toUpperCase()} · IF_OO_ADT_CLASSRUN)`;
                        }
                        this.invokeMethod(clsDef, instance, 'if_oo_adt_classrun~main', binding, this.globalScope, null);
                        break;
                    }
                }
            }
            const testClasses = Object.values(this.classes).filter((c) => c.isTesting);
            if ((options.mode === 'test' || testClasses.length > 0) && !this.screen.waitingForSelectionInput) {
                this.runUnitTests(testClasses);
            }
        }
        catch (err) {
            if (err instanceof QuotaExceededError) {
                this.errors.push({ message: err.message, type: 'quota', line: this.currentLine });
            }
            else if (err instanceof AbapException) {
                this.errors.push({
                    message: `Excepción no capturada ${err.exceptionClass.toUpperCase()}: ${err.message}`,
                    type: 'exception',
                    line: this.currentLine,
                });
            }
            else if (err instanceof Error) {
                this.errors.push({ message: err.message, type: 'runtime', line: this.currentLine });
            }
        }
        if (this.debugMode && this.debugTrace.length > 0) {
            const lastTrace = this.debugTrace[this.debugTrace.length - 1];
            this.recordDebugStep(this.currentLine || lastTrace.line, 'END-OF-PROGRAM (Estado final en memoria)', this.globalScope, false, null);
            // Snap any editor line breakpoints placed on comments/blank lines/headers to the nearest executable step
            for (const bpLine of this.breakpointLines) {
                const hasExact = this.debugTrace.some((st) => st.line === bpLine);
                if (!hasExact) {
                    const snapped = this.debugTrace.find((st) => st.line >= bpLine) ??
                        this.debugTrace[this.debugTrace.length - 1];
                    if (snapped) {
                        const targetLine = snapped.line;
                        for (const st of this.debugTrace) {
                            if (st.line === targetLine) {
                                st.isBreakpoint = true;
                            }
                        }
                    }
                }
            }
        }
        const rawElapsed = performance.now() - this.startPerf;
        const durationMs = Math.max(0.1, Math.round(rawElapsed * 100) / 100);
        const hasFailedTests = this.unitTests.some((t) => t.status === 'failed');
        // Finalize SAT Execution Profiler breakdown
        const profilerEntries = [];
        const totalMsRef = Math.max(0.1, rawElapsed);
        profilerEntries.push({
            unit: `PROGRAM ${this.reportName}`,
            kind: 'PROGRAM',
            calls: 1,
            steps: this.steps,
            totalMs: durationMs,
            pct: 100,
        });
        const subEntries = Array.from(this.profilerMap.values())
            .map((e) => ({
            unit: e.unit,
            kind: e.kind,
            calls: e.calls,
            steps: e.steps,
            totalMs: Math.max(0.01, Math.round(e.totalMs * 100) / 100),
            pct: Math.min(100, Math.round((e.totalMs / totalMsRef) * 1000) / 10),
        }))
            .sort((a, b) => b.totalMs - a.totalMs || b.steps - a.steps)
            .slice(0, 40);
        profilerEntries.push(...subEntries);
        return {
            success: this.errors.length === 0 && !hasFailedTests,
            output: this.output,
            errors: this.errors,
            unitTests: this.unitTests,
            lintIssues,
            sySubrc: this.sy.subrc,
            syDbcnt: this.sy.dbcnt,
            stepsExecuted: this.steps,
            maxSteps: MAX_STEPS,
            durationMs,
            databaseSnapshot: (0, database_1.cloneDatabase)(this.db),
            variables: this.captureVariables(this.globalScope),
            breakpoints: this.breakpoints,
            debugTrace: this.debugTrace.length > 0 ? this.debugTrace : undefined,
            sqlTrace: this.sqlTrace,
            profilerEntries,
            authTrace: this.authTrace,
            screen: this.screen,
            auditId: `AUD-${Date.now().toString(36).toUpperCase()}`,
            timestamp: new Date().toISOString(),
        };
    }
    recordProfiler(unit, kind, elapsedMs, stepDelta) {
        const key = `${kind}:${unit}`;
        const existing = this.profilerMap.get(key);
        if (existing) {
            existing.calls++;
            existing.steps += Math.max(0, stepDelta);
            existing.totalMs += Math.max(0, elapsedMs);
        }
        else if (this.profilerMap.size < 80) {
            this.profilerMap.set(key, {
                unit,
                kind,
                calls: 1,
                steps: Math.max(0, stepDelta),
                totalMs: Math.max(0, elapsedMs),
            });
        }
    }
    recordSqlTrace(operation, tableName, rowsAffected, elapsedMs, preview) {
        const dur = Math.max(0.01, Math.round(elapsedMs * 100) / 100);
        if (this.sqlTrace.length < 150) {
            this.sqlTrace.push({
                id: this.sqlTrace.length + 1,
                line: this.currentLine,
                operation,
                tableName: tableName.toUpperCase(),
                rowsAffected,
                durationMs: dur,
                sySubrc: this.sy.subrc,
                preview: preview.replace(/\s+/g, ' ').trim().slice(0, 140),
            });
        }
        this.recordProfiler(`${operation} ${tableName.toUpperCase()}`, operation === 'EML' ? 'EML' : 'SQL', elapsedMs, Math.max(1, rowsAffected));
    }
    pushCallFrame(label, kind, line) {
        this.callStack.push({
            index: this.callStack.length + 1,
            label,
            kind,
            line,
        });
    }
    popCallFrame() {
        if (this.callStack.length > 0) {
            this.callStack.pop();
        }
    }
    recordDebugStep(line, statement, scope, explicitBp = false, self = null) {
        if (!this.debugMode || this.debugTrace.length >= MAX_DEBUG_TRACE_STEPS)
            return;
        const topFrame = this.callStack[this.callStack.length - 1];
        const isBp = explicitBp || this.breakpointLines.has(line);
        const globalVars = this.captureVariables(this.globalScope);
        let localScopeToCapture = scope;
        if (self && self.attrs && Object.keys(self.attrs).length > 0) {
            const merged = Object.create(null);
            if (scope !== this.globalScope) {
                Object.assign(merged, scope);
            }
            for (const [ak, av] of Object.entries(self.attrs)) {
                merged[`me->${ak}`] = av;
            }
            localScopeToCapture = merged;
        }
        const localVars = localScopeToCapture === this.globalScope ? [] : this.captureVariables(localScopeToCapture);
        this.debugTrace.push({
            stepIndex: this.debugTrace.length + 1,
            line,
            statement: statement.length > 140 ? `${statement.slice(0, 137)}...` : statement,
            depth: this.callStack.length,
            eventOrProc: topFrame ? topFrame.label : this.reportName,
            callStack: this.callStack.map((f) => ({ ...f })),
            sy: {
                subrc: this.sy.subrc,
                tabix: this.sy.tabix,
                index: this.sy.index,
                dbcnt: this.sy.dbcnt,
                ucomm: this.sy.ucomm,
                datum: this.sy.datum,
                uzeit: this.sy.uzeit,
                uname: this.sy.uname,
            },
            localVariables: localVars,
            globalVariables: globalVars,
            outputCount: this.output.length,
            isBreakpoint: isBp,
        });
    }
    executeReportLifecycle(stmts, options) {
        const buckets = {
            PRE: [],
            INITIALIZATION: [],
            AT_SEL_OUTPUT: [],
            AT_SEL: [],
            START_OF_SELECTION: [],
            END_OF_SELECTION: [],
            TOP_OF_PAGE: [],
        };
        let hasExplicitEvents = false;
        let activeBucket = 'PRE';
        for (const s of stmts) {
            const t = s.text.trim();
            const repM = t.match(/^REPORT\s+(\w+)/i);
            if (repM) {
                this.reportName = repM[1].toUpperCase();
                if (!this.screen.titlebar) {
                    this.screen.titlebar = `Programa ${this.reportName}`;
                }
                continue;
            }
            if (/^INITIALIZATION$/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'INITIALIZATION';
                continue;
            }
            if (/^AT\s+SELECTION-SCREEN\s+OUTPUT$/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'AT_SEL_OUTPUT';
                continue;
            }
            if (/^AT\s+SELECTION-SCREEN\b/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'AT_SEL';
                continue;
            }
            if (/^START-OF-SELECTION$/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'START_OF_SELECTION';
                continue;
            }
            if (/^END-OF-SELECTION$/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'END_OF_SELECTION';
                continue;
            }
            if (/^TOP-OF-PAGE$/i.test(t)) {
                hasExplicitEvents = true;
                activeBucket = 'TOP_OF_PAGE';
                continue;
            }
            if (/^(END-OF-PAGE|LOAD-OF-PROGRAM)$/i.test(t)) {
                continue;
            }
            buckets[activeBucket].push(s);
        }
        if (buckets.TOP_OF_PAGE.length > 0) {
            this.topOfPageNodes = compileBlock(buckets.TOP_OF_PAGE);
        }
        // Separate declaration/selection-screen statements from executable statements when no START-OF-SELECTION was written
        const declStmts = [];
        const mainStmts = [];
        const isDeclOrSelStmt = (txt) => /^(TABLES|TYPES|DATA(?!\()|CONSTANTS|FIELD-SYMBOLS|PARAMETERS?|SELECT-OPTIONS|SELECTION-SCREEN|RANGES)\b/i.test(txt.trim());
        if (hasExplicitEvents) {
            for (const s of buckets.PRE) {
                if (isDeclOrSelStmt(s.text))
                    declStmts.push(s);
                else
                    mainStmts.push(s);
            }
        }
        else {
            let seenSelection = false;
            for (const s of buckets.PRE) {
                if (/^(PARAMETERS?|SELECT-OPTIONS|SELECTION-SCREEN)\b/i.test(s.text.trim())) {
                    seenSelection = true;
                    declStmts.push(s);
                }
                else if (!seenSelection && isDeclOrSelStmt(s.text)) {
                    declStmts.push(s);
                }
                else {
                    mainStmts.push(s);
                }
            }
        }
        // Phase 1: Declarations & Selection Screen metadata
        if (declStmts.length > 0) {
            this.pushCallFrame(`LOAD-OF-PROGRAM (${this.reportName})`, 'EVENT', declStmts[0].line);
            try {
                this.executeNodes(compileBlock(declStmts), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
        // Phase 2: INITIALIZATION & AT SELECTION-SCREEN OUTPUT
        if (buckets.INITIALIZATION.length > 0 && !this.haltProgram) {
            this.pushCallFrame('EVENT INITIALIZATION', 'EVENT', buckets.INITIALIZATION[0].line);
            try {
                this.executeNodes(compileBlock(buckets.INITIALIZATION), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
        if (buckets.AT_SEL_OUTPUT.length > 0 && !this.haltProgram) {
            this.pushCallFrame('EVENT AT SELECTION-SCREEN OUTPUT', 'EVENT', buckets.AT_SEL_OUTPUT[0].line);
            try {
                this.executeNodes(compileBlock(buckets.AT_SEL_OUTPUT), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
        // Capture computed defaults for Selection Screen
        if (this.screen.hasSelectionScreen) {
            this.syncSelectionValuesFromScope();
            // Pause to display Selection Screen if user has not submitted inputs yet
            if (options.mode !== 'test' &&
                !options.skipSelectionScreen &&
                !options.selectionInputs) {
                this.screen.waitingForSelectionInput = true;
                return;
            }
            // Apply user-submitted Selection Screen values
            if (options.selectionInputs) {
                this.applySelectionInputsToScope(options.selectionInputs);
                this.syncSelectionValuesFromScope();
                // Validate OBLIGATORY parameters (including numeric fields submitted as empty string)
                for (const [fKey, fDef] of Object.entries(this.selectionFields)) {
                    if (fDef.obligatory) {
                        const rawIn = options.selectionInputs[fDef.name] !== undefined
                            ? options.selectionInputs[fDef.name]
                            : options.selectionInputs[fKey];
                        const rawEmpty = typeof rawIn === 'string' && rawIn.trim() === '';
                        const v = this.globalScope[fKey];
                        const empty = rawEmpty ||
                            v === undefined ||
                            v === null ||
                            String(v).trim() === '' ||
                            (Array.isArray(v) && v.length === 0);
                        if (empty) {
                            const errMsg = `Complete todos los campos obligatorios: ${fDef.label} (${fDef.name}).`;
                            this.screen.messages.push({ text: errMsg, type: 'E' });
                            this.output.push(`[MESSAGE E] ${errMsg}`);
                            this.screen.waitingForSelectionInput = true;
                            this.haltProgram = true;
                            return;
                        }
                    }
                }
            }
        }
        // Phase 3: AT SELECTION-SCREEN validation
        if (buckets.AT_SEL.length > 0 && !this.haltProgram) {
            this.pushCallFrame('EVENT AT SELECTION-SCREEN', 'EVENT', buckets.AT_SEL[0].line);
            try {
                this.executeNodes(compileBlock(buckets.AT_SEL), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
        // Phase 4: START-OF-SELECTION (or main executable body)
        const startBody = [...mainStmts, ...buckets.START_OF_SELECTION];
        if (startBody.length > 0 && !this.haltProgram) {
            this.pushCallFrame('EVENT START-OF-SELECTION', 'EVENT', startBody[0].line);
            try {
                this.executeNodes(compileBlock(startBody), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
        // Phase 5: END-OF-SELECTION
        if (buckets.END_OF_SELECTION.length > 0 && !this.haltProgram) {
            this.pushCallFrame('EVENT END-OF-SELECTION', 'EVENT', buckets.END_OF_SELECTION[0].line);
            try {
                this.executeNodes(compileBlock(buckets.END_OF_SELECTION), this.globalScope, null);
            }
            finally {
                this.popCallFrame();
            }
        }
    }
    syncSelectionValuesFromScope() {
        const out = Object.create(null);
        for (const [key, def] of Object.entries(this.selectionFields)) {
            const val = this.globalScope[key];
            if (def.kind === 'select_option') {
                const arr = Array.isArray(val) ? val : [];
                const first = arr[0];
                out[def.name] = {
                    sign: first ? String(first.sign ?? 'I') : 'I',
                    option: first ? String(first.option ?? (first.high ? 'BT' : 'EQ')) : 'EQ',
                    low: first ? String(first.low ?? '') : '',
                    high: first ? String(first.high ?? '') : '',
                };
            }
            else if (def.asCheckbox || def.radioGroup) {
                out[def.name] = Boolean(val === true || val === 'X' || val === 'x');
            }
            else {
                out[def.name] = val !== undefined && val !== null ? String(val) : '';
            }
        }
        this.screen.selectionValues = out;
    }
    applySelectionInputsToScope(inputs) {
        for (const [key, def] of Object.entries(this.selectionFields)) {
            const incoming = inputs[def.name] !== undefined ? inputs[def.name] : inputs[key];
            if (incoming === undefined)
                continue;
            if (def.kind === 'select_option') {
                if (Array.isArray(incoming)) {
                    this.globalScope[key] = incoming;
                }
                else if (isPlainRecord(incoming)) {
                    const low = String(incoming.low ?? '').trim();
                    const high = String(incoming.high ?? '').trim();
                    const sign = String(incoming.sign ?? 'I').toUpperCase() === 'E' ? 'E' : 'I';
                    let option = String(incoming.option ?? '').toUpperCase();
                    if (!low && !high) {
                        this.globalScope[key] = [];
                    }
                    else {
                        if (!option) {
                            option = high ? 'BT' : low.includes('*') ? 'CP' : 'EQ';
                        }
                        const parsedLow = this.coerceSelectionScalar(low, def.dataType, def.lowerCase);
                        const parsedHigh = high ? this.coerceSelectionScalar(high, def.dataType, def.lowerCase) : '';
                        this.globalScope[key] = [{ sign, option, low: parsedLow, high: parsedHigh }];
                    }
                }
            }
            else if (def.asCheckbox || def.radioGroup) {
                this.globalScope[key] = Boolean(incoming === true || incoming === 'X' || incoming === 'x');
            }
            else {
                this.globalScope[key] = this.coerceSelectionScalar(String(incoming ?? ''), def.dataType, def.lowerCase);
            }
        }
    }
    coerceSelectionScalar(raw, dataType, lowerCase) {
        const t = dataType.toLowerCase();
        if (['i', 'int4', 'int8', 'p', 'f', 'decfloat16', 'decfloat34', 'dec', 'curr'].includes(t)) {
            const n = Number(raw.replace(',', '.'));
            return Number.isNaN(n) ? 0 : n;
        }
        if (t === 'abap_bool' || t === 'xsdboolean') {
            return raw === 'X' || raw === 'x' || raw.toLowerCase() === 'true';
        }
        return lowerCase ? raw : raw;
    }
    registerAlvTable(title, rawRows, source) {
        const arr = Array.isArray(rawRows) ? rawRows : [];
        const colSet = new Set();
        const normalizedRows = [];
        for (const item of arr) {
            if (isPlainRecord(item)) {
                const clean = {};
                for (const [k, v] of Object.entries(item)) {
                    const upper = k.toUpperCase();
                    colSet.add(upper);
                    clean[upper] = v === null || v === undefined || typeof v === 'object' ? formatValueForOutput(v) : v;
                }
                normalizedRows.push(clean);
            }
            else {
                colSet.add('VALOR');
                normalizedRows.push({ VALOR: formatValueForOutput(item) });
            }
        }
        const columns = Array.from(colSet).map((c) => ({
            name: c,
            label: c.replace(/_/g, ' '),
        }));
        this.screen.alvTables.push({
            title: title || 'Listado ALV Educativo (OpenABAP)',
            columns,
            rows: normalizedRows,
            rowCount: normalizedRows.length,
            source,
        });
    }
    ensureTopOfPage() {
        if (this.topOfPageRendered || this.topOfPageNodes.length === 0)
            return;
        this.topOfPageRendered = true;
        const prevColor = this.currentListColor;
        this.currentListColor = 'heading';
        this.pushCallFrame('EVENT TOP-OF-PAGE', 'EVENT', this.topOfPageNodes[0].line);
        try {
            this.executeNodes(this.topOfPageNodes, this.globalScope, null);
        }
        finally {
            this.popCallFrame();
            this.currentListColor = prevColor;
        }
    }
    parseFormDefinition(rawName, headerRest, body) {
        const name = rawName.toLowerCase();
        const usingParams = [];
        const changingParams = [];
        const sections = headerRest.split(/\b(USING|CHANGING)\b/i);
        let kind = null;
        for (const part of sections) {
            const up = part.trim().toUpperCase();
            if (up === 'USING' || up === 'CHANGING') {
                kind = up;
                continue;
            }
            if (!kind || !part.trim())
                continue;
            // Match "VALUE(p_x)" or "p_x TYPE i" or "p_x"
            const tokens = part.trim().split(/\s+/);
            let idx = 0;
            while (idx < tokens.length) {
                const tok = tokens[idx];
                const upTok = tok.toUpperCase();
                if (upTok === 'TYPE' || upTok === 'LIKE' || upTok === 'STRUCTURE') {
                    idx += 2;
                    continue;
                }
                const valM = tok.match(/^VALUE\(\s*(\w+)\s*\)$/i);
                const pName = (valM ? valM[1] : tok).toLowerCase();
                if (/^\w+$/.test(pName)) {
                    if (kind === 'USING')
                        usingParams.push(pName);
                    else
                        changingParams.push(pName);
                }
                idx++;
            }
        }
        this.forms[name] = {
            name,
            usingParams,
            changingParams,
            body: compileBlock(body),
        };
    }
    parseClassDefinition(rawName, headerRest, body) {
        const name = rawName.toLowerCase();
        const parentMatch = headerRest.match(/\bINHERITING\s+FROM\s+(\w+)/i);
        const isTesting = /\bFOR\s+TESTING\b/i.test(headerRest);
        const def = this.classes[name] ?? {
            name,
            parent: parentMatch ? parentMatch[1].toLowerCase() : undefined,
            interfaces: [],
            isTesting,
            instanceAttrs: Object.create(null),
            staticAttrs: Object.create(null),
            methods: Object.create(null),
        };
        if (parentMatch)
            def.parent = parentMatch[1].toLowerCase();
        if (isTesting)
            def.isTesting = true;
        for (const stmt of body) {
            const t = stmt.text.trim();
            if (/^(PUBLIC|PROTECTED|PRIVATE)\s+SECTION$/i.test(t))
                continue;
            if (/^TYPES\s*:?\s*BEGIN\s+OF\s+(\w+)/i.test(t)) {
                this.parseStructType(t);
                continue;
            }
            const tabTypeMatch = t.match(/^TYPES\s+(\w+)\s+TYPE\s+(?:STANDARD|SORTED|HASHED)\s+TABLE\s+OF\s+(\w+)/i);
            if (tabTypeMatch) {
                this.tableTypes.add(tabTypeMatch[1].toLowerCase());
                continue;
            }
            const scalarTypeMatch = t.match(/^TYPES\s+(\w+)\s+TYPE\s+(\w+)/i);
            if (scalarTypeMatch) {
                this.scalarTypes[scalarTypeMatch[1].toLowerCase()] = scalarTypeMatch[2].toLowerCase();
                continue;
            }
            const ifaceMatch = t.match(/^INTERFACES\s+(\w+)/i);
            if (ifaceMatch) {
                const ifaceName = ifaceMatch[1].toLowerCase();
                def.interfaces.push(ifaceName);
                const iDef = this.interfaces[ifaceName];
                if (iDef) {
                    for (const [mKey, mVal] of Object.entries(iDef.methods)) {
                        const fullKey = `${ifaceName}~${mKey}`;
                        if (!def.methods[fullKey]) {
                            def.methods[fullKey] = {
                                ...mVal,
                                name: fullKey,
                                body: [],
                            };
                        }
                    }
                    for (const [aKey, aVal] of Object.entries(iDef.instanceAttrs)) {
                        def.instanceAttrs[`${ifaceName}~${aKey}`] = aVal;
                    }
                    for (const [sKey, sVal] of Object.entries(iDef.staticAttrs)) {
                        def.staticAttrs[`${ifaceName}~${sKey}`] = sVal;
                    }
                    if (iDef.events) {
                        if (!def.events)
                            def.events = Object.create(null);
                        for (const [eKey, eVal] of Object.entries(iDef.events)) {
                            def.events[`${ifaceName}~${eKey}`] = eVal;
                        }
                    }
                }
                continue;
            }
            const aliasMatch = t.match(/^ALIASES\s+(\w+)\s+FOR\s+([\w~]+)/i);
            if (aliasMatch) {
                const aliasName = aliasMatch[1].toLowerCase();
                const targetMember = aliasMatch[2].toLowerCase();
                if (!def.aliases)
                    def.aliases = Object.create(null);
                def.aliases[aliasName] = targetMember;
                if (def.methods[targetMember]) {
                    def.methods[aliasName] = def.methods[targetMember];
                }
                continue;
            }
            const dataMatch = t.match(/^(CLASS-DATA|DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i);
            if (dataMatch) {
                const kw = dataMatch[1].toUpperCase();
                const isStatic = kw === 'CLASS-DATA' || kw === 'CONSTANTS';
                const attrName = dataMatch[2].toLowerCase();
                let val;
                if (dataMatch[3])
                    val = [];
                else if (dataMatch[5])
                    val = null;
                else if (dataMatch[7])
                    val = this.evalExpression(dataMatch[7], this.globalScope, null);
                else
                    val = this.createDefaultForType(dataMatch[6] || 'string');
                if (isStatic)
                    def.staticAttrs[attrName] = val;
                else
                    def.instanceAttrs[attrName] = val;
                continue;
            }
            const eventMatch = t.match(/^(CLASS-EVENTS|EVENTS)\s+(\w+)(.*)$/i);
            if (eventMatch) {
                if (!def.events)
                    def.events = Object.create(null);
                const evName = eventMatch[2].toLowerCase();
                def.events[evName] = this.parseMethodSignature(eventMatch[3] ?? '');
                continue;
            }
            const methodMatch = t.match(/^(CLASS-METHODS|METHODS)\s+([\w~]+)(.*)$/i);
            if (methodMatch) {
                const isStatic = methodMatch[1].toUpperCase() === 'CLASS-METHODS';
                const mName = methodMatch[2].toLowerCase();
                const rest = methodMatch[3] ?? '';
                const mIsTesting = /\bFOR\s+TESTING\b/i.test(rest);
                const isRedef = /\bREDEFINITION\b/i.test(rest);
                const forEventMatch = rest.match(/\bFOR\s+EVENT\s+(\w+)\s+OF\s+(\w+)/i);
                const cleanedSig = forEventMatch
                    ? rest.replace(/\bFOR\s+EVENT\s+\w+\s+OF\s+\w+/i, '')
                    : rest;
                const parsedParams = this.parseMethodSignature(cleanedSig);
                const fallbackIfaceMethod = mName.includes('~')
                    ? this.interfaces[mName.split('~')[0]]?.methods[mName.split('~')[1]]
                    : undefined;
                const params = isRedef && parsedParams.length === 0
                    ? this.findInheritedMethod(def.parent, mName)?.params ?? fallbackIfaceMethod?.params ?? []
                    : parsedParams;
                def.methods[mName] = {
                    name: mName,
                    isStatic,
                    isTesting: mIsTesting,
                    params,
                    forEvent: forEventMatch
                        ? { eventName: forEventMatch[1].toLowerCase(), senderClass: forEventMatch[2].toLowerCase() }
                        : undefined,
                    body: def.methods[mName]?.body ?? [],
                };
            }
        }
        this.classes[name] = def;
    }
    parseInterfaceDefinition(rawName, body) {
        const name = rawName.toLowerCase();
        const def = {
            name,
            interfaces: [],
            isTesting: false,
            instanceAttrs: Object.create(null),
            staticAttrs: Object.create(null),
            methods: Object.create(null),
        };
        for (const stmt of body) {
            const t = stmt.text.trim();
            if (/^TYPES\s*:?\s*BEGIN\s+OF\s+(\w+)/i.test(t)) {
                this.parseStructType(t);
                continue;
            }
            const ifaceMatch = t.match(/^INTERFACES\s+(\w+)/i);
            if (ifaceMatch) {
                def.interfaces.push(ifaceMatch[1].toLowerCase());
                continue;
            }
            const dataMatch = t.match(/^(CLASS-DATA|DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i);
            if (dataMatch) {
                const kw = dataMatch[1].toUpperCase();
                const isStatic = kw === 'CLASS-DATA' || kw === 'CONSTANTS';
                const attrName = dataMatch[2].toLowerCase();
                let val;
                if (dataMatch[3])
                    val = [];
                else if (dataMatch[5])
                    val = null;
                else if (dataMatch[7])
                    val = this.evalExpression(dataMatch[7], this.globalScope, null);
                else
                    val = this.createDefaultForType(dataMatch[6] || 'string');
                if (isStatic)
                    def.staticAttrs[attrName] = val;
                else
                    def.instanceAttrs[attrName] = val;
                continue;
            }
            const eventMatch = t.match(/^(CLASS-EVENTS|EVENTS)\s+(\w+)(.*)$/i);
            if (eventMatch) {
                if (!def.events)
                    def.events = Object.create(null);
                def.events[eventMatch[2].toLowerCase()] = this.parseMethodSignature(eventMatch[3] ?? '');
                continue;
            }
            const methodMatch = t.match(/^(CLASS-METHODS|METHODS)\s+([\w~]+)(.*)$/i);
            if (methodMatch) {
                const isStatic = methodMatch[1].toUpperCase() === 'CLASS-METHODS';
                const mName = methodMatch[2].toLowerCase();
                def.methods[mName] = {
                    name: mName,
                    isStatic,
                    isTesting: false,
                    params: this.parseMethodSignature(methodMatch[3] ?? ''),
                    body: [],
                };
            }
        }
        this.interfaces[name] = def;
    }
    parseMethodSignature(sig) {
        const params = [];
        const cleaned = sig
            .replace(/\bFOR\s+TESTING\b/gi, '')
            .replace(/\bREDEFINITION\b/gi, '')
            .replace(/\bRAISING\s+[\w\s]+$/i, '')
            .trim();
        if (!cleaned)
            return params;
        const sections = cleaned.split(/\b(IMPORTING|EXPORTING|CHANGING|RETURNING)\b/i);
        let currentKind = null;
        for (const part of sections) {
            const upper = part.trim().toUpperCase();
            if (upper === 'IMPORTING' || upper === 'EXPORTING' || upper === 'CHANGING' || upper === 'RETURNING') {
                currentKind = upper;
                continue;
            }
            if (!currentKind || !part.trim())
                continue;
            const paramRegex = /(?:VALUE\(\s*(\w+)\s*\)|(\w+))\s+TYPE\s+(?:REF\s+TO\s+|(?:STANDARD|SORTED|HASHED)\s+TABLE\s+OF\s+)?(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?(?:\s+DEFAULT\s+('[^']*'|[^\s]+))?/gi;
            let match;
            while ((match = paramRegex.exec(part)) !== null) {
                const pName = (match[1] || match[2]).toLowerCase();
                params.push({
                    name: pName,
                    kind: currentKind,
                    typeName: match[3].toLowerCase(),
                    defaultVal: match[4],
                });
            }
        }
        return params;
    }
    parseClassImplementation(rawName, body) {
        const name = rawName.toLowerCase();
        const def = this.classes[name];
        if (!def) {
            throw new Error(`IMPLEMENTATION encontrada para clase no definida: ${rawName}.`);
        }
        let i = 0;
        while (i < body.length) {
            const stmt = body[i];
            const mMatch = stmt.text.trim().match(/^METHOD\s+([\w~]+)/i);
            if (mMatch) {
                const endIdx = findMatchingEnd(body, i, /^METHOD\b/i, /^ENDMETHOD\b/i);
                if (endIdx < 0) {
                    throw new Error(`Falta ENDMETHOD para el método ${mMatch[1]} en clase ${rawName}.`);
                }
                const mName = mMatch[1].toLowerCase();
                const ifaceFallback = mName.includes('~')
                    ? this.interfaces[mName.split('~')[0]]?.methods[mName.split('~')[1]]
                    : undefined;
                const existing = def.methods[mName] ?? this.findInheritedMethod(def.parent, mName) ?? ifaceFallback;
                const compiledMethod = {
                    name: mName,
                    isStatic: existing?.isStatic ?? false,
                    isTesting: existing?.isTesting ?? false,
                    params: existing?.params?.length ? existing.params : ifaceFallback?.params ?? [],
                    forEvent: existing?.forEvent,
                    body: compileBlock(body.slice(i + 1, endIdx)),
                };
                def.methods[mName] = compiledMethod;
                // Keep ALIASES in this class and inherited aliases synchronized with the implemented/redefined method
                let curCls = def;
                const visitedAlias = new Set();
                while (curCls && !visitedAlias.has(curCls.name)) {
                    visitedAlias.add(curCls.name);
                    if (curCls.aliases) {
                        for (const [aliasKey, targetKey] of Object.entries(curCls.aliases)) {
                            if (targetKey === mName) {
                                def.methods[aliasKey] = compiledMethod;
                            }
                            else if (aliasKey === mName) {
                                def.methods[targetKey] = compiledMethod;
                            }
                        }
                    }
                    curCls = curCls.parent ? this.classes[curCls.parent] : undefined;
                }
                i = endIdx + 1;
                continue;
            }
            i++;
        }
    }
    findInheritedMethod(parentName, methodName) {
        let cur = parentName;
        const visited = new Set();
        while (cur && !visited.has(cur)) {
            visited.add(cur);
            const parentDef = this.classes[cur];
            if (!parentDef)
                break;
            if (parentDef.methods[methodName])
                return parentDef.methods[methodName];
            cur = parentDef.parent;
        }
        return undefined;
    }
    runUnitTests(testClasses) {
        for (const cls of testClasses) {
            const testMethods = Object.values(cls.methods).filter((m) => m.isTesting);
            for (const method of testMethods) {
                const tStart = performance.now();
                this.currentTestAssertions = 0;
                const instance = this.instantiateClass(cls.name, {}, this.globalScope, null);
                try {
                    if (cls.methods['setup']) {
                        this.invokeMethod(cls, instance, 'setup', this.emptyCallBinding(), this.globalScope, null);
                    }
                    this.invokeMethod(cls, instance, method.name, this.emptyCallBinding(), this.globalScope, null);
                    if (cls.methods['teardown']) {
                        this.invokeMethod(cls, instance, 'teardown', this.emptyCallBinding(), this.globalScope, null);
                    }
                    this.unitTests.push({
                        className: cls.name.toUpperCase(),
                        methodName: method.name.toUpperCase(),
                        status: 'passed',
                        assertions: this.currentTestAssertions,
                        durationMs: Math.max(0.1, Math.round((performance.now() - tStart) * 100) / 100),
                    });
                }
                catch (err) {
                    if (err instanceof AssertionFailureError) {
                        this.unitTests.push({
                            className: cls.name.toUpperCase(),
                            methodName: method.name.toUpperCase(),
                            status: 'failed',
                            assertions: this.currentTestAssertions,
                            message: err.message,
                            expected: err.expected,
                            actual: err.actual,
                            durationMs: Math.max(0.1, Math.round((performance.now() - tStart) * 100) / 100),
                        });
                    }
                    else if (err instanceof Error) {
                        this.unitTests.push({
                            className: cls.name.toUpperCase(),
                            methodName: method.name.toUpperCase(),
                            status: 'failed',
                            assertions: this.currentTestAssertions,
                            message: err.message,
                            durationMs: Math.max(0.1, Math.round((performance.now() - tStart) * 100) / 100),
                        });
                    }
                }
            }
        }
    }
    emptyCallBinding() {
        return {
            importing: {},
            exportingTargets: {},
            changingTargets: {},
            hasPositional: false,
        };
    }
    createDefaultForType(typeName) {
        const clean = typeName.toLowerCase().trim();
        if (this.tableTypes.has(clean))
            return [];
        if (this.structTypes[clean])
            return { ...this.structTypes[clean] };
        if (this.scalarTypes[clean])
            return defaultValueForType(this.scalarTypes[clean]);
        return defaultValueForType(clean);
    }
    executeNodes(nodes, scope, self) {
        for (let i = 0; i < nodes.length; i++) {
            if (this.haltProgram)
                return new ControlSignal('RETURN');
            const node = nodes[i];
            this.tick(node.line);
            switch (node.kind) {
                case 'if': {
                    this.recordDebugStep(node.line, `IF ${node.branches[0]?.cond ?? ''}`, scope, false, self);
                    for (const br of node.branches) {
                        if (br.cond === null || this.evalCondition(br.cond, scope, self)) {
                            const sig = this.executeNodes(br.body, scope, self);
                            if (sig)
                                return sig;
                            break;
                        }
                    }
                    break;
                }
                case 'case': {
                    this.recordDebugStep(node.line, `CASE ${node.expr}`, scope, false, self);
                    const switchVal = this.evalExpression(node.expr, scope, self);
                    for (const br of node.branches) {
                        if (br.values === null) {
                            const sig = this.executeNodes(br.body, scope, self);
                            if (sig)
                                return sig;
                            break;
                        }
                        let matched = false;
                        for (const expr of br.values) {
                            const candidate = this.evalExpression(expr, scope, self);
                            if (this.compareValues(switchVal, candidate, '=')) {
                                matched = true;
                                break;
                            }
                        }
                        if (matched) {
                            const sig = this.executeNodes(br.body, scope, self);
                            if (sig)
                                return sig;
                            break;
                        }
                    }
                    break;
                }
                case 'case_type': {
                    this.recordDebugStep(node.line, `CASE TYPE OF ${node.expr}`, scope, false, self);
                    const objVal = this.evalExpression(node.expr, scope, self);
                    for (const br of node.branches) {
                        if (br.typeName === null) {
                            const sig = this.executeNodes(br.body, scope, self);
                            if (sig)
                                return sig;
                            break;
                        }
                        if (isAbapObject(objVal) && this.isInstanceOf(objVal.className, br.typeName)) {
                            if (br.intoVar)
                                scope[br.intoVar] = objVal;
                            const sig = this.executeNodes(br.body, scope, self);
                            if (sig)
                                return sig;
                            break;
                        }
                    }
                    break;
                }
                case 'do': {
                    const maxIter = node.timesExpr ? Number(this.evalExpression(node.timesExpr, scope, self)) : MAX_STEPS;
                    const prevIndex = this.sy.index;
                    for (let iter = 1; iter <= maxIter; iter++) {
                        if (this.haltProgram)
                            break;
                        this.tick(node.line);
                        this.sy.index = iter;
                        this.recordDebugStep(node.line, node.timesExpr ? `DO ${node.timesExpr} TIMES (iter ${iter})` : `DO (iter ${iter})`, scope, false, self);
                        const sig = this.executeNodes(node.body, scope, self);
                        if (sig?.kind === 'EXIT')
                            break;
                        if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY') {
                            this.sy.index = prevIndex;
                            return sig;
                        }
                    }
                    this.sy.index = prevIndex;
                    break;
                }
                case 'while': {
                    const prevIndex = this.sy.index;
                    let iter = 0;
                    while (!this.haltProgram && this.evalCondition(node.cond, scope, self)) {
                        this.tick(node.line);
                        iter++;
                        this.sy.index = iter;
                        this.recordDebugStep(node.line, `WHILE ${node.cond} (iter ${iter})`, scope, false, self);
                        const sig = this.executeNodes(node.body, scope, self);
                        if (sig?.kind === 'EXIT')
                            break;
                        if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY') {
                            this.sy.index = prevIndex;
                            return sig;
                        }
                    }
                    this.sy.index = prevIndex;
                    break;
                }
                case 'loop': {
                    this.recordDebugStep(node.line, `LOOP AT ${node.tableExpr}`, scope, false, self);
                    const sig = this.executeLoopNode(node, scope, self);
                    if (sig)
                        return sig;
                    break;
                }
                case 'loop_group': {
                    this.recordDebugStep(node.line, `LOOP AT ${node.tableExpr} GROUP BY`, scope, false, self);
                    const sig = this.executeLoopGroupNode(node, scope, self);
                    if (sig)
                        return sig;
                    break;
                }
                case 'loop_at_group': {
                    this.recordDebugStep(node.line, `LOOP AT GROUP ${node.groupExpr}`, scope, false, self);
                    const sig = this.executeLoopAtGroupNode(node, scope, self);
                    if (sig)
                        return sig;
                    break;
                }
                case 'try': {
                    this.recordDebugStep(node.line, 'TRY', scope, false, self);
                    const sig = this.executeTryNode(node, scope, self);
                    if (sig)
                        return sig;
                    break;
                }
                case 'simple': {
                    const t = node.text;
                    if (/^REPORT\b/i.test(t) || /^START-OF-SELECTION\b/i.test(t))
                        break;
                    const isExplicitBp = /^BREAK-POINT\b/i.test(t);
                    this.recordDebugStep(node.line, t, scope, isExplicitBp, self);
                    if (/^EXIT$/i.test(t))
                        return new ControlSignal('EXIT');
                    if (/^CONTINUE$/i.test(t))
                        return new ControlSignal('CONTINUE');
                    if (/^RETURN$/i.test(t))
                        return new ControlSignal('RETURN');
                    if (/^RETRY$/i.test(t))
                        return new ControlSignal('RETRY');
                    if (/^CHECK\s+(.+)$/i.test(t)) {
                        const condExpr = t.replace(/^CHECK\s+/i, '');
                        if (!this.evalCondition(condExpr, scope, self)) {
                            return new ControlSignal('CONTINUE');
                        }
                        break;
                    }
                    this.executeSingleStatement(t, scope, self, node.line);
                    break;
                }
            }
        }
        return null;
    }
    executeLoopNode(node, scope, self) {
        const tableVal = this.resolveVariable(node.tableExpr, scope, self);
        if (!Array.isArray(tableVal)) {
            throw new Error(`La variable ${node.tableExpr} no es una tabla interna en línea ${node.line}.`);
        }
        const startIdx = node.fromExpr ? Math.max(0, Number(this.evalExpression(node.fromExpr, scope, self)) - 1) : 0;
        const endIdx = node.toExpr
            ? Math.min(tableVal.length - 1, Number(this.evalExpression(node.toExpr, scope, self)) - 1)
            : tableVal.length - 1;
        let looped = false;
        for (let idx = startIdx; idx <= endIdx; idx++) {
            this.tick(node.line);
            const row = tableVal[idx];
            if (node.whereClause) {
                const rowScope = isPlainRecord(row) ? Object.assign(Object.create(scope), row) : scope;
                if (!this.evalCondition(node.whereClause, rowScope, self)) {
                    continue;
                }
            }
            looped = true;
            this.sy.tabix = idx + 1;
            if (node.isAssigning) {
                const rowIdx = idx;
                const fsRef = {
                    __fieldSymbol: true,
                    assigned: true,
                    get: () => tableVal[rowIdx],
                    set: (v) => {
                        tableVal[rowIdx] = v;
                    },
                };
                scope[node.targetVar] = fsRef;
            }
            else {
                scope[node.targetVar] = isPlainRecord(row) ? { ...row } : row;
            }
            const sig = this.executeNodes(node.body, scope, self);
            if (sig?.kind === 'EXIT')
                break;
            if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY')
                return sig;
        }
        this.sy.subrc = looped ? 0 : 4;
        return null;
    }
    executeLoopGroupNode(node, scope, self) {
        const tableVal = this.resolveVariable(node.tableExpr, scope, self);
        if (!Array.isArray(tableVal)) {
            throw new Error(`La variable ${node.tableExpr} no es una tabla interna en línea ${node.line}.`);
        }
        const groupsMap = new Map();
        const specTrim = node.groupSpec.trim();
        const isStructKey = specTrim.startsWith('(') && specTrim.endsWith(')');
        const innerSpec = isStructKey ? specTrim.slice(1, -1).trim() : specTrim;
        for (let idx = 0; idx < tableVal.length; idx++) {
            this.tick(node.line);
            const row = tableVal[idx];
            if (node.whereClause) {
                const rowScope = isPlainRecord(row) ? Object.assign(Object.create(scope), row) : scope;
                if (!this.evalCondition(node.whereClause, rowScope, self))
                    continue;
            }
            const evalScope = Object.create(scope);
            evalScope[node.rowVar] = node.isAssigningRow
                ? {
                    __fieldSymbol: true,
                    assigned: true,
                    get: () => tableVal[idx],
                    set: (v) => {
                        tableVal[idx] = v;
                    },
                }
                : isPlainRecord(row)
                    ? { ...row }
                    : row;
            let keyVal;
            if (isStructKey && findTopLevelChar(innerSpec, '=') >= 0) {
                const keyObj = {};
                const tokens = this.findNamedArgPositions(innerSpec);
                for (let k = 0; k < tokens.length; k++) {
                    const valStart = tokens[k].eqIndex + 1;
                    const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : innerSpec.length;
                    const valExpr = innerSpec.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
                    if (/^GROUP\s+(SIZE|INDEX)$/i.test(valExpr)) {
                        keyObj[tokens[k].name] = valExpr.toUpperCase();
                    }
                    else {
                        keyObj[tokens[k].name] = this.evalExpression(valExpr, evalScope, self);
                    }
                }
                keyVal = keyObj;
            }
            else {
                keyVal = this.evalExpression(innerSpec, evalScope, self);
            }
            const mapKey = JSON.stringify(isPlainRecord(keyVal)
                ? Object.fromEntries(Object.entries(keyVal).filter(([, v]) => v !== 'GROUP SIZE' && v !== 'GROUP INDEX'))
                : keyVal);
            if (!groupsMap.has(mapKey)) {
                groupsMap.set(mapKey, { key: isPlainRecord(keyVal) ? { ...keyVal } : keyVal, members: [] });
            }
            groupsMap.get(mapKey).members.push(row);
        }
        const groups = Array.from(groupsMap.values());
        if (node.groupDesc)
            groups.reverse();
        let looped = false;
        for (let gIdx = 0; gIdx < groups.length; gIdx++) {
            this.tick(node.line);
            looped = true;
            this.sy.tabix = gIdx + 1;
            const g = groups[gIdx];
            let finalKey = g.key;
            if (isPlainRecord(finalKey)) {
                const hydrated = { ...finalKey };
                for (const [k, v] of Object.entries(hydrated)) {
                    if (v === 'GROUP SIZE')
                        hydrated[k] = g.members.length;
                    else if (v === 'GROUP INDEX')
                        hydrated[k] = gIdx + 1;
                }
                finalKey = hydrated;
            }
            const grpObj = { __abapGroup: true, key: finalKey, members: g.members };
            if (node.groupVar.startsWith('<') && node.groupVar.endsWith('>')) {
                scope[node.groupVar] = {
                    __fieldSymbol: true,
                    assigned: true,
                    get: () => grpObj,
                    set: () => { },
                };
            }
            else {
                scope[node.groupVar] = grpObj;
            }
            const sig = this.executeNodes(node.body, scope, self);
            if (sig?.kind === 'EXIT')
                break;
            if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY')
                return sig;
        }
        this.sy.subrc = looped ? 0 : 4;
        return null;
    }
    executeLoopAtGroupNode(node, scope, self) {
        const grp = this.resolveVariable(node.groupExpr, scope, self);
        if (!isAbapGroup(grp)) {
            throw new Error(`LOOP AT GROUP requiere una variable de grupo válida en línea ${node.line}.`);
        }
        let looped = false;
        for (let idx = 0; idx < grp.members.length; idx++) {
            this.tick(node.line);
            const row = grp.members[idx];
            if (node.whereClause) {
                const rowScope = isPlainRecord(row) ? Object.assign(Object.create(scope), row) : scope;
                if (!this.evalCondition(node.whereClause, rowScope, self))
                    continue;
            }
            looped = true;
            this.sy.tabix = idx + 1;
            if (node.isAssigning) {
                const rowIdx = idx;
                scope[node.targetVar] = {
                    __fieldSymbol: true,
                    assigned: true,
                    get: () => grp.members[rowIdx],
                    set: (v) => {
                        grp.members[rowIdx] = v;
                    },
                };
            }
            else {
                scope[node.targetVar] = isPlainRecord(row) ? { ...row } : row;
            }
            const sig = this.executeNodes(node.body, scope, self);
            if (sig?.kind === 'EXIT')
                break;
            if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY')
                return sig;
        }
        this.sy.subrc = looped ? 0 : 4;
        return null;
    }
    executeTryNode(node, scope, self) {
        while (true) {
            this.tick(node.line);
            try {
                const sig = this.executeNodes(node.tryBody, scope, self);
                if (node.cleanupBody.length > 0)
                    this.executeNodes(node.cleanupBody, scope, self);
                return sig;
            }
            catch (err) {
                if (err instanceof AbapException) {
                    const matched = node.catches.find((c) => c.excClasses.some((ec) => this.isInstanceOf(err.exceptionClass, ec)));
                    if (matched) {
                        if (matched.intoVar) {
                            scope[matched.intoVar] = err.obj;
                        }
                        const sig = this.executeNodes(matched.body, scope, self);
                        if (sig?.kind === 'RETRY') {
                            continue;
                        }
                        if (node.cleanupBody.length > 0)
                            this.executeNodes(node.cleanupBody, scope, self);
                        return sig;
                    }
                }
                if (node.cleanupBody.length > 0)
                    this.executeNodes(node.cleanupBody, scope, self);
                throw err;
            }
        }
    }
    parseStructType(text) {
        const beginMatch = text.match(/^TYPES\s*:?\s*BEGIN\s+OF\s+(\w+)\s*,(.*),\s*END\s+OF\s+\1$/i);
        if (!beginMatch)
            return;
        const structName = beginMatch[1].toLowerCase();
        const fieldsRaw = splitTopLevelCommas(beginMatch[2]);
        const template = Object.create(null);
        for (const f of fieldsRaw) {
            const fm = f.match(/^(\w+)\s+TYPE\s+(\w+)/i);
            if (fm) {
                template[fm[1].toLowerCase()] = defaultValueForType(fm[2]);
            }
        }
        this.structTypes[structName] = template;
    }
    isInstanceOf(actualClass, targetClass) {
        let cur = actualClass.toLowerCase();
        const target = targetClass.toLowerCase();
        const visited = new Set();
        while (cur && !visited.has(cur)) {
            visited.add(cur);
            if (cur === target)
                return true;
            const def = this.classes[cur];
            if (def?.interfaces.includes(target))
                return true;
            cur = def?.parent;
        }
        return target === 'cx_root' && actualClass.toLowerCase().startsWith('cx_');
    }
    executeSingleStatement(t, scope, self, line) {
        // Fast-path for direct assignments & compound assignments (hot path inside loops)
        const fastAssign = t.match(/^([a-zA-Z_<][\w><*-]*)\s*(\+=|-=|\*=|\/=|&&=|=)\s*([\s\S]+)$/);
        if (fastAssign && !(fastAssign[2] === '=' && fastAssign[3].startsWith('>'))) {
            const lhs = fastAssign[1];
            const op = fastAssign[2];
            const rhsVal = this.evalExpression(fastAssign[3], scope, self);
            if (op === '=') {
                this.assignTarget(lhs, rhsVal, scope, self);
            }
            else {
                const curVal = this.resolveVariable(lhs, scope, self);
                let nextVal;
                if (op === '+=')
                    nextVal = Number(curVal ?? 0) + Number(rhsVal);
                else if (op === '-=')
                    nextVal = Number(curVal ?? 0) - Number(rhsVal);
                else if (op === '*=')
                    nextVal = Number(curVal ?? 0) * Number(rhsVal);
                else if (op === '/=') {
                    const d = Number(rhsVal);
                    if (d === 0)
                        throw new AbapException('cx_sy_zerodivide', 'División entre cero en asignación /=');
                    nextVal = Number(curVal ?? 0) / d;
                }
                else {
                    nextVal = `${curVal ?? ''}${rhsVal ?? ''}`;
                }
                this.assignTarget(lhs, nextVal, scope, self);
            }
            return;
        }
        // Classic ABAP report event markers
        if (/^(START-OF-SELECTION|END-OF-SELECTION|INITIALIZATION|TOP-OF-PAGE|END-OF-PAGE|LOAD-OF-PROGRAM|AT\s+SELECTION-SCREEN(?:\s+OUTPUT)?)$/i.test(t)) {
            return;
        }
        // TABLES <tbl>: classic R/3 table work area declaration
        const tablesMatch = t.match(/^TABLES\s+(\w+)$/i);
        if (tablesMatch) {
            const tblKey = tablesMatch[1].toLowerCase();
            const rows = this.db[tblKey];
            const wa = Object.create(null);
            if (Array.isArray(rows) && rows.length > 0) {
                for (const k of Object.keys(rows[0])) {
                    wa[k.toLowerCase()] = typeof rows[0][k] === 'number' ? 0 : '';
                }
            }
            this.globalScope[tblKey] = wa;
            return;
        }
        // RANGES <r_tab> FOR <field>
        const rangesMatch = t.match(/^RANGES\s+(\w+)\s+FOR\s+([\w-]+)$/i);
        if (rangesMatch) {
            scope[rangesMatch[1].toLowerCase()] = [];
            return;
        }
        // SELECTION-SCREEN BEGIN OF BLOCK / END OF BLOCK / SKIP / ULINE / COMMENT
        if (/^SELECTION-SCREEN\b/i.test(t)) {
            this.screen.hasSelectionScreen = true;
            const blkStart = t.match(/^SELECTION-SCREEN\s+BEGIN\s+OF\s+BLOCK\s+(\w+)(?:\s+WITH\s+FRAME(?:\s+TITLE\s+(.+))?)?$/i);
            if (blkStart) {
                const blockId = blkStart[1].toUpperCase();
                const rawTitle = (blkStart[2] ?? '').trim();
                let title = `Bloque ${blockId}`;
                if (rawTitle) {
                    if (/^'[^']*'$/.test(rawTitle) || /^`[^`]*`$/.test(rawTitle)) {
                        title = rawTitle.slice(1, -1);
                    }
                    else {
                        title = rawTitle.toUpperCase();
                    }
                }
                this.currentBlockId = blockId;
                this.currentBlockTitle = title;
                this.screen.selectionElements.push({ kind: 'block_start', blockId, title });
                return;
            }
            const blkEnd = t.match(/^SELECTION-SCREEN\s+END\s+OF\s+BLOCK\s+(\w+)$/i);
            if (blkEnd) {
                this.screen.selectionElements.push({ kind: 'block_end', blockId: blkEnd[1].toUpperCase() });
                this.currentBlockId = undefined;
                this.currentBlockTitle = undefined;
                return;
            }
            const ssSkip = t.match(/^SELECTION-SCREEN\s+SKIP(?:\s+(\d+))?$/i);
            if (ssSkip) {
                this.screen.selectionElements.push({ kind: 'skip', lines: Number(ssSkip[1] || 1) });
                return;
            }
            if (/^SELECTION-SCREEN\s+ULINE\b/i.test(t)) {
                this.screen.selectionElements.push({ kind: 'uline' });
                return;
            }
            const ssComment = t.match(/^SELECTION-SCREEN\s+COMMENT\s+[^\s]+\s+(.+)$/i);
            if (ssComment) {
                const txtRaw = ssComment[1].trim();
                const text = /^'[^']*'$/.test(txtRaw) || /^`[^`]*`$/.test(txtRaw) ? txtRaw.slice(1, -1) : txtRaw;
                this.screen.selectionElements.push({ kind: 'comment', text });
                return;
            }
            return;
        }
        // SELECT-OPTIONS <s_opt> FOR <field> [DEFAULT <low> [TO <high>]] [NO INTERVALS] [NO-EXTENSION] [OBLIGATORY]
        const selOptMatch = t.match(/^SELECT-OPTIONS\s+(\w+)\s+FOR\s+([\w-]+)(.*)$/i);
        if (selOptMatch) {
            const sName = selOptMatch[1].toLowerCase();
            const refField = selOptMatch[2];
            const rest = (selOptMatch[3] ?? '').trim();
            const obligatory = /\bOBLIGATORY\b/i.test(rest);
            const noIntervals = /\bNO\s+INTERVALS\b/i.test(rest);
            let defLow = '';
            let defHigh = '';
            let defOption = 'EQ';
            const defRangeM = rest.match(/\bDEFAULT\s+('[^']*'|`[^`]*`|[^\s]+)(?:\s+TO\s+('[^']*'|`[^`]*`|[^\s]+))?/i);
            const rangeTable = [];
            if (defRangeM) {
                const lowVal = this.evalExpression(defRangeM[1], scope, self);
                defLow = String(lowVal ?? '');
                if (defRangeM[2]) {
                    const highVal = this.evalExpression(defRangeM[2], scope, self);
                    defHigh = String(highVal ?? '');
                    defOption = 'BT';
                    rangeTable.push({ sign: 'I', option: 'BT', low: lowVal, high: highVal });
                }
                else {
                    defOption = defLow.includes('*') ? 'CP' : 'EQ';
                    rangeTable.push({ sign: 'I', option: defOption, low: lowVal, high: '' });
                }
            }
            this.globalScope[sName] = rangeTable;
            this.screen.hasSelectionScreen = true;
            const fieldDef = {
                name: sName.toUpperCase(),
                kind: 'select_option',
                label: sName.toUpperCase().replace(/^S_/, '').replace(/_/g, ' '),
                blockId: this.currentBlockId,
                blockTitle: this.currentBlockTitle,
                dataType: refField.toLowerCase().includes('amount') || refField.toLowerCase().includes('qty') ? 'p' : 'string',
                defaultValue: defLow,
                defaultHigh: defHigh,
                defaultOption: defOption,
                obligatory,
                noIntervals,
            };
            this.selectionFields[sName] = fieldDef;
            this.screen.selectionElements.push({ kind: 'field', blockId: this.currentBlockId, field: fieldDef });
            return;
        }
        // PARAMETERS <p> [TYPE <t>] [LENGTH <n>] [DEFAULT <val>] [AS CHECKBOX] [RADIOBUTTON GROUP <g>] [OBLIGATORY] [LOWER CASE]
        if (/^PARAMETERS?\s+(\w+)/i.test(t)) {
            const pNameM = t.match(/^PARAMETERS?\s+(\w+)(.*)$/i);
            if (pNameM) {
                const pName = pNameM[1].toLowerCase();
                const rest = (pNameM[2] ?? '').trim();
                const typeM = rest.match(/\bTYPE\s+(\w+)/i);
                const pType = typeM ? typeM[1] : 'string';
                const asCheckbox = /\bAS\s+CHECKBOX\b/i.test(rest);
                const radioM = rest.match(/\bRADIOBUTTON\s+GROUP\s+(\w+)/i);
                const radioGroup = radioM ? radioM[1].toUpperCase() : undefined;
                const obligatory = /\bOBLIGATORY\b/i.test(rest);
                const lowerCase = /\bLOWER\s+CASE\b/i.test(rest);
                const defM = rest.match(/\bDEFAULT\s+('[^']*'|`[^`]*`|[^\s]+)/i);
                let initVal;
                if (defM) {
                    initVal = this.evalExpression(defM[1], scope, self);
                    if (asCheckbox || radioGroup) {
                        initVal = initVal === true || initVal === 'X' || initVal === 'x';
                    }
                }
                else if (asCheckbox) {
                    initVal = false;
                }
                else if (radioGroup) {
                    // First radio button in a group defaults to selected (authentic ABAP behavior)
                    const hasExistingInGroup = Object.values(this.selectionFields).some((f) => f.radioGroup === radioGroup);
                    initVal = !hasExistingInGroup;
                }
                else {
                    initVal = this.createDefaultForType(pType);
                }
                this.globalScope[pName] = initVal;
                this.screen.hasSelectionScreen = true;
                const fieldDef = {
                    name: pName.toUpperCase(),
                    kind: 'parameter',
                    label: pName.toUpperCase().replace(/^P_/, '').replace(/_/g, ' '),
                    blockId: this.currentBlockId,
                    blockTitle: this.currentBlockTitle,
                    dataType: pType.toLowerCase(),
                    defaultValue: asCheckbox || radioGroup ? (initVal ? 'X' : '') : String(initVal ?? ''),
                    obligatory,
                    asCheckbox,
                    radioGroup,
                    lowerCase,
                };
                this.selectionFields[pName] = fieldDef;
                this.screen.selectionElements.push({ kind: 'field', blockId: this.currentBlockId, field: fieldDef });
                return;
            }
        }
        // SET TITLEBAR <title> [WITH <p1> ...] & SET PF-STATUS <status>
        const titlebarMatch = t.match(/^SET\s+TITLEBAR\s+('[^']*'|`[^`]*`|\w+)(?:\s+WITH\s+(.+))?$/i);
        if (titlebarMatch) {
            let titleText = /^['`]/.test(titlebarMatch[1]) ? titlebarMatch[1].slice(1, -1) : titlebarMatch[1].toUpperCase();
            if (titlebarMatch[2]) {
                const extra = this.evalExpression(titlebarMatch[2].trim(), scope, self);
                titleText = `${titleText} — ${formatValueForOutput(extra)}`;
            }
            this.screen.titlebar = titleText;
            return;
        }
        const pfMatch = t.match(/^SET\s+PF-STATUS\s+('[^']*'|`[^`]*`|\w+)/i);
        if (pfMatch) {
            this.screen.pfStatus = /^['`]/.test(pfMatch[1]) ? pfMatch[1].slice(1, -1) : pfMatch[1].toUpperCase();
            return;
        }
        // FORMAT COLOR <col> [INTENSIFIED [ON|OFF]] | FORMAT RESET
        if (/^FORMAT\b/i.test(t)) {
            if (/\bRESET\b/i.test(t)) {
                this.currentListColor = 'normal';
                this.currentListIntensified = false;
                return;
            }
            const colM = t.match(/\bCOLOR\s+(COL_\w+|\d+|OFF)/i);
            if (colM) {
                const c = colM[1].toUpperCase();
                if (c === 'OFF' || c === 'COL_NORMAL' || c === 'COL_BACKGROUND' || c === '0')
                    this.currentListColor = 'normal';
                else if (c === 'COL_HEADING' || c === '1')
                    this.currentListColor = 'heading';
                else if (c === 'COL_TOTAL' || c === '3')
                    this.currentListColor = 'total';
                else if (c === 'COL_KEY' || c === '4')
                    this.currentListColor = 'key';
                else if (c === 'COL_POSITIVE' || c === '5')
                    this.currentListColor = 'positive';
                else if (c === 'COL_NEGATIVE' || c === '6')
                    this.currentListColor = 'negative';
                else if (c === 'COL_GROUP' || c === '7')
                    this.currentListColor = 'group';
            }
            if (/\bINTENSIFIED\s+OFF\b/i.test(t))
                this.currentListIntensified = false;
            else if (/\bINTENSIFIED(?:\s+ON)?\b/i.test(t))
                this.currentListIntensified = true;
            return;
        }
        // NEW-LINE / NEW-PAGE
        if (/^(NEW-LINE|NEW-PAGE)\b/i.test(t)) {
            if (/^NEW-PAGE\b/i.test(t)) {
                this.screen.listLines.push({ kind: 'uline' });
            }
            return;
        }
        // LEAVE PROGRAM / LEAVE LIST-PROCESSING / LEAVE TO SCREEN 0
        if (/^LEAVE\s+(PROGRAM|LIST-PROCESSING|TO\s+SCREEN\s+0)\b/i.test(t)) {
            this.haltProgram = true;
            return;
        }
        // COMMIT WORK [AND WAIT] / ROLLBACK WORK (Clean-Room Synthetic LUW)
        if (/^COMMIT\s+WORK(?:\s+AND\s+WAIT)?$/i.test(t)) {
            const t0 = performance.now();
            this.committedDb = (0, database_1.cloneDatabase)(this.db);
            this.sy.subrc = 0;
            this.recordSqlTrace('COMMIT', 'LUW', 0, performance.now() - t0, t);
            return;
        }
        if (/^ROLLBACK\s+WORK$/i.test(t)) {
            const t0 = performance.now();
            this.db = (0, database_1.cloneDatabase)(this.committedDb);
            this.sy.subrc = 0;
            this.recordSqlTrace('ROLLBACK', 'LUW', 0, performance.now() - t0, t);
            return;
        }
        // RAP EML: COMMIT ENTITIES / ROLLBACK ENTITIES
        if (/^COMMIT\s+ENTITIES\b/i.test(t)) {
            const t0 = performance.now();
            this.committedDb = (0, database_1.cloneDatabase)(this.db);
            this.sy.subrc = 0;
            const failM = t.match(/\bFAILED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
            const repM = t.match(/\bREPORTED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
            if (failM)
                scope[(failM[1] || failM[2]).toLowerCase()] = [];
            if (repM)
                scope[(repM[1] || repM[2]).toLowerCase()] = [];
            this.recordSqlTrace('COMMIT', 'RAP_LUW', 0, performance.now() - t0, t);
            return;
        }
        if (/^ROLLBACK\s+ENTITIES\b/i.test(t)) {
            const t0 = performance.now();
            this.db = (0, database_1.cloneDatabase)(this.committedDb);
            this.sy.subrc = 0;
            this.recordSqlTrace('ROLLBACK', 'RAP_LUW', 0, performance.now() - t0, t);
            return;
        }
        // RAP EML: READ ENTITIES OF <entity> [IN LOCAL MODE] ENTITY <alias> ...
        if (/^READ\s+ENTITIES\s+OF\b/i.test(t)) {
            this.executeEmlRead(t, scope, self);
            return;
        }
        // RAP EML: MODIFY ENTITIES OF <entity> [IN LOCAL MODE] ENTITY <alias> ...
        if (/^MODIFY\s+ENTITIES\s+OF\b/i.test(t)) {
            this.executeEmlModify(t, scope, self);
            return;
        }
        // AUTHORITY-CHECK OBJECT <obj> ID <f1> FIELD <v1> ... (Clean-Room PFCG / SU53 simulation)
        if (/^AUTHORITY-CHECK\s+OBJECT\b/i.test(t)) {
            this.executeAuthorityCheck(t, scope, self, line);
            return;
        }
        // RAISE <exception_name> inside a Function Module (classic non-class exception)
        const raiseClassicMatch = t.match(/^RAISE\s+(\w+)$/i);
        if (raiseClassicMatch && !/^RAISE\s+(EXCEPTION|EVENT)\b/i.test(t)) {
            throw new FunctionRaiseSignal(raiseClassicMatch[1].toLowerCase());
        }
        // CALL FUNCTION '<name>' [EXPORTING ...] [IMPORTING ...] [CHANGING ...] [TABLES ...] [EXCEPTIONS ...]
        const callFnMatch = t.match(/^CALL\s+FUNCTION\s+('[^']+'|\w+)([\s\S]*)$/i);
        if (callFnMatch) {
            const rawName = callFnMatch[1].startsWith("'")
                ? callFnMatch[1].slice(1, -1)
                : String(this.evalExpression(callFnMatch[1], scope, self) ?? '');
            const fnName = rawName.trim().toLowerCase();
            const fnUpper = fnName.toUpperCase();
            if (/^(BAPI_|GUI_|REUSE_ALV_|WS_|SO_|RFC_|ENQUEUE_|DEQUEUE_|NUMBER_GET_NEXT|POPUP_TO_)/.test(fnUpper)) {
                throw new Error(`Módulo de función propietario SAP '${fnUpper}' excluido por política clean-room y licencias SAP. Usa módulos Z_* propios (FUGR) o Open ALV (cl_salv_table).`);
            }
            const fnDef = this.functions[fnName];
            if (!fnDef) {
                throw new Error(`Módulo de función '${fnUpper}' no encontrado. Defínelo con FUNCTION ${fnName}. ... ENDFUNCTION. o guárdalo en un Grupo de Funciones (FUGR) del Navegador SE80.`);
            }
            const rest = callFnMatch[2] || '';
            const fnScope = Object.create(null);
            const importingTargets = [];
            const changingTargets = [];
            const exceptionsMap = Object.create(null);
            // Parse sections: EXPORTING / IMPORTING / CHANGING / TABLES / EXCEPTIONS
            const secRegex = /\b(EXPORTING|IMPORTING|CHANGING|TABLES|EXCEPTIONS)\b/gi;
            const matches = [];
            let sm;
            while ((sm = secRegex.exec(rest)) !== null) {
                matches.push({ kind: sm[1].toUpperCase(), idx: sm.index, end: sm.index + sm[0].length });
            }
            for (let mi = 0; mi < matches.length; mi++) {
                const sec = matches[mi];
                const nextIdx = mi + 1 < matches.length ? matches[mi + 1].idx : rest.length;
                const bodyStr = rest.slice(sec.end, nextIdx).trim();
                const pairs = this.parseKeyValueAssignments(bodyStr);
                for (const [k, exprStr] of pairs) {
                    const pKey = k.toLowerCase();
                    if (sec.kind === 'EXPORTING') {
                        fnScope[pKey] = this.evalExpression(exprStr, scope, self);
                    }
                    else if (sec.kind === 'IMPORTING') {
                        importingTargets.push({ param: pKey, target: exprStr });
                        fnScope[pKey] = '';
                    }
                    else if (sec.kind === 'CHANGING' || sec.kind === 'TABLES') {
                        fnScope[pKey] = this.evalExpression(exprStr, scope, self);
                        changingTargets.push({ param: pKey, target: exprStr });
                    }
                    else if (sec.kind === 'EXCEPTIONS') {
                        exceptionsMap[pKey] = Number(exprStr) || 1;
                    }
                }
            }
            this.pushCallFrame(`FUNCTION ${fnUpper}`, 'FORM', line);
            const fnPerfStart = performance.now();
            const fnStepsStart = this.steps;
            try {
                this.executeNodes(fnDef.body, fnScope, null);
                for (const imp of importingTargets) {
                    this.assignTarget(imp.target, fnScope[imp.param], scope, self);
                }
                for (const chg of changingTargets) {
                    this.assignTarget(chg.target, fnScope[chg.param], scope, self);
                }
                this.sy.subrc = 0;
            }
            catch (fnErr) {
                if (fnErr instanceof FunctionRaiseSignal) {
                    const codeNum = exceptionsMap[fnErr.exceptionName] ??
                        exceptionsMap['others'] ??
                        undefined;
                    if (codeNum !== undefined) {
                        this.sy.subrc = codeNum;
                    }
                    else {
                        throw new Error(`Excepción clásica '${fnErr.exceptionName.toUpperCase()}' lanzada en FUNCTION ${fnUpper} y no capturada en cláusula EXCEPTIONS.`);
                    }
                }
                else {
                    throw fnErr;
                }
            }
            finally {
                this.recordProfiler(`FUNCTION ${fnUpper}`, 'FUNCTION', performance.now() - fnPerfStart, this.steps - fnStepsStart);
                this.popCallFrame();
            }
            return;
        }
        // CALL SCREEN <num> (clean-room educational dialog screen)
        const callScreenMatch = t.match(/^CALL\s+SCREEN\s+(\d+|'[^']+')$/i);
        if (callScreenMatch) {
            const scrId = callScreenMatch[1].replace(/'/g, '').padStart(4, '0');
            const fields = [];
            for (const [k, v] of Object.entries(this.globalScope)) {
                if (k.startsWith('__') || k.startsWith('<') || Array.isArray(v) || isAbapObject(v) || isPlainRecord(v))
                    continue;
                fields.push({
                    name: k.toUpperCase(),
                    label: k.toUpperCase(),
                    value: formatValueForOutput(v),
                    editable: true,
                });
            }
            this.screen.dynproScreens.push({
                screenId: scrId,
                title: this.screen.titlebar || `Pantalla educativa ${scrId} (Clean-Room OpenUI5)`,
                fields: fields.slice(0, 12),
                actions: [
                    { fcode: 'EXEC', text: 'Ejecutar (EXEC)' },
                    { fcode: 'SAVE', text: 'Guardar (SAVE)' },
                    { fcode: 'BACK', text: 'Volver (BACK)' },
                ],
            });
            this.screen.activeDynproId = scrId;
            return;
        }
        // MESSAGE ID <cls> TYPE <t> NUMBER <nnn> [WITH v1 v2 v3 v4] [INTO target]
        // MESSAGE <t><nnn>(<cls>) [WITH v1 v2 v3 v4] [INTO target]
        // MESSAGE <expr> TYPE <type> [INTO target]
        if (/^MESSAGE\b/i.test(t)) {
            this.executeMessageStatement(t, scope, self, line);
            return;
        }
        // SKIP [n] and ULINE
        const skipMatch = t.match(/^SKIP(?:\s+(\d+))?$/i);
        if (skipMatch) {
            const count = Math.min(10, Number(skipMatch[1] || 1));
            for (let k = 0; k < count; k++) {
                this.output.push('');
                this.screen.listLines.push({ kind: 'skip', lineNo: line });
            }
            return;
        }
        if (/^ULINE\b/i.test(t)) {
            this.ensureTopOfPage();
            this.output.push('------------------------------------------------------------');
            this.screen.listLines.push({ kind: 'uline', lineNo: line });
            return;
        }
        // BREAK-POINT [ID <group>]: capture real interactive debugger snapshot
        if (/^BREAK-POINT\b/i.test(t)) {
            if (this.breakpoints.length < 25) {
                this.breakpoints.push({
                    id: this.breakpoints.length + 1,
                    line,
                    step: this.steps,
                    sySubrc: this.sy.subrc,
                    syTabix: this.sy.tabix,
                    syDbcnt: this.sy.dbcnt,
                    variables: this.captureVariables(scope),
                });
            }
            return;
        }
        // TYPES: BEGIN OF ... END OF ...
        if (/^TYPES\s*:?\s*BEGIN\s+OF\s+(\w+)/i.test(t)) {
            this.parseStructType(t);
            return;
        }
        // TYPES <name> TYPE [STANDARD|SORTED|HASHED] TABLE OF ...
        const tabTypeMatch = t.match(/^TYPES\s+(\w+)\s+TYPE\s+(?:(?:STANDARD|SORTED|HASHED)\s+)?TABLE\s+OF\s+(\w+)/i);
        if (tabTypeMatch) {
            this.tableTypes.add(tabTypeMatch[1].toLowerCase());
            return;
        }
        // TYPES <name> TYPE <simple> [LENGTH n] [DECIMALS d]
        const scalarTypeMatch = t.match(/^TYPES\s+(\w+)\s+TYPE\s+(\w+)/i);
        if (scalarTypeMatch) {
            this.scalarTypes[scalarTypeMatch[1].toLowerCase()] = scalarTypeMatch[2].toLowerCase();
            return;
        }
        // FIELD-SYMBOLS <fs> TYPE ...
        const fsDeclMatch = t.match(/^FIELD-SYMBOLS\s+<(\w+)>/i);
        if (fsDeclMatch) {
            const fsKey = `<${fsDeclMatch[1].toLowerCase()}>`;
            scope[fsKey] = {
                __fieldSymbol: true,
                assigned: false,
                get: () => undefined,
                set: () => {
                    throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado (línea ${line}).`);
                },
            };
            return;
        }
        // UNASSIGN <fs>
        const unassignMatch = t.match(/^UNASSIGN\s+<(\w+)>$/i);
        if (unassignMatch) {
            const fsKey = `<${unassignMatch[1].toLowerCase()}>`;
            scope[fsKey] = {
                __fieldSymbol: true,
                assigned: false,
                get: () => undefined,
                set: () => {
                    throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado.`);
                },
            };
            return;
        }
        // ASSERT [FIELDS ...] [CONDITION] <cond>
        const assertMatch = t.match(/^ASSERT\s+(?:(?:ID\s+\w+\s+)?(?:FIELDS\s+.+?\s+)?CONDITION\s+)?([\s\S]+)$/i);
        if (assertMatch) {
            if (!this.evalCondition(assertMatch[1].trim(), scope, self)) {
                throw new AbapException('cx_sy_assertion_failed', `Aserción fallida en línea ${line}: ${assertMatch[1].trim()}`);
            }
            return;
        }
        // GET TIME STAMP FIELD [DATA(]var[)]
        const getTsMatch = t.match(/^GET\s+TIME\s+STAMP\s+FIELD\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
        if (getTsMatch) {
            const now = new Date();
            const tsStr = String(now.getUTCFullYear()) +
                String(now.getUTCMonth() + 1).padStart(2, '0') +
                String(now.getUTCDate()).padStart(2, '0') +
                String(now.getUTCHours()).padStart(2, '0') +
                String(now.getUTCMinutes()).padStart(2, '0') +
                String(now.getUTCSeconds()).padStart(2, '0');
            const target = getTsMatch[1] ? getTsMatch[1].toLowerCase() : getTsMatch[2];
            if (getTsMatch[1])
                scope[target] = Number(tsStr);
            else
                this.assignTarget(target, Number(tsStr), scope, self);
            return;
        }
        // GET RUN TIME FIELD [DATA(]var[)]
        const getRtMatch = t.match(/^GET\s+RUN\s+TIME\s+FIELD\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
        if (getRtMatch) {
            const micros = Math.max(1, Math.round((performance.now() - this.startPerf) * 1000));
            const target = getRtMatch[1] ? getRtMatch[1].toLowerCase() : getRtMatch[2];
            if (getRtMatch[1])
                scope[target] = micros;
            else
                this.assignTarget(target, micros, scope, self);
            return;
        }
        // DESCRIBE FIELD <expr> [TYPE <tvar>] [LENGTH <lvar> [IN CHARACTER|BYTE MODE]]
        const descFieldMatch = t.match(/^DESCRIBE\s+FIELD\s+([\w><-]+)(?:\s+TYPE\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+)))?(?:\s+LENGTH\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))(?:\s+IN\s+(?:CHARACTER|BYTE)\s+MODE)?)?$/i);
        if (descFieldMatch && (descFieldMatch[2] || descFieldMatch[3] || descFieldMatch[4] || descFieldMatch[5])) {
            const fVal = this.resolveVariable(descFieldMatch[1], scope, self);
            let abapType = 'C';
            let fLen = 0;
            if (Array.isArray(fVal)) {
                abapType = 'h';
                fLen = fVal.length;
            }
            else if (isAbapObject(fVal)) {
                abapType = 'r';
                fLen = 8;
            }
            else if (isDataRef(fVal)) {
                abapType = 'l';
                fLen = 8;
            }
            else if (isPlainRecord(fVal)) {
                abapType = 'u';
                fLen = Object.keys(fVal).length;
            }
            else if (typeof fVal === 'number') {
                abapType = Number.isInteger(fVal) ? 'I' : 'P';
                fLen = Number.isInteger(fVal) ? 4 : 8;
            }
            else if (typeof fVal === 'boolean') {
                abapType = 'C';
                fLen = 1;
            }
            else {
                const s = String(fVal ?? '');
                abapType = 'g';
                fLen = s.length;
            }
            if (descFieldMatch[2])
                scope[descFieldMatch[2].toLowerCase()] = abapType;
            else if (descFieldMatch[3])
                this.assignTarget(descFieldMatch[3], abapType, scope, self);
            if (descFieldMatch[4])
                scope[descFieldMatch[4].toLowerCase()] = fLen;
            else if (descFieldMatch[5])
                this.assignTarget(descFieldMatch[5], fLen, scope, self);
            return;
        }
        // CREATE DATA <dref> TYPE <t> | LIKE <v>
        const createDataMatch = t.match(/^CREATE\s+DATA\s+([\w><-]+)\s+(?:TYPE\s+(?:(?:STANDARD|SORTED|HASHED)\s+(TABLE)\s+OF\s+(\w+)|(\w+))|LIKE\s+([\w><-]+))$/i);
        if (createDataMatch) {
            let boxVal;
            if (createDataMatch[2])
                boxVal = [];
            else if (createDataMatch[4])
                boxVal = this.createDefaultForType(createDataMatch[4]);
            else if (createDataMatch[5]) {
                const sample = this.resolveVariable(createDataMatch[5], scope, self);
                boxVal = Array.isArray(sample) ? [] : isPlainRecord(sample) ? { ...sample } : typeof sample === 'number' ? 0 : '';
            }
            else {
                boxVal = '';
            }
            const dref = {
                __abapDataRef: true,
                get: () => boxVal,
                set: (nv) => {
                    boxVal = nv;
                },
            };
            this.assignTarget(createDataMatch[1], dref, scope, self);
            return;
        }
        // SET HANDLER <handler> [FOR <sender|ALL INSTANCES>] [ACTIVATION <flag>]
        const setHandlerMatch = t.match(/^SET\s+HANDLER\s+([\w><-]+)(->|=>)(\w+)(?:\s+FOR\s+(ALL\s+INSTANCES|[\w><-]+))?(?:\s+ACTIVATION\s+(.+))?$/i);
        if (setHandlerMatch) {
            const targetExpr = setHandlerMatch[1];
            const op = setHandlerMatch[2];
            const handlerMethod = setHandlerMatch[3].toLowerCase();
            const forClause = setHandlerMatch[4]?.trim();
            const activation = setHandlerMatch[5]
                ? Boolean(this.evalExpression(setHandlerMatch[5], scope, self))
                : true;
            let handlerObj = null;
            let handlerClass = '';
            if (op === '=>') {
                handlerClass = targetExpr.toLowerCase();
            }
            else {
                const resolved = targetExpr.toLowerCase() === 'me' ? self : this.resolveVariable(targetExpr, scope, self);
                if (!isAbapObject(resolved)) {
                    throw new Error(`SET HANDLER requiere una instancia válida: ${targetExpr} (línea ${line}).`);
                }
                handlerObj = resolved;
                handlerClass = resolved.className;
            }
            const hDef = this.classes[handlerClass];
            const mDef = hDef?.methods[handlerMethod] ?? this.findInheritedMethod(hDef?.parent, handlerMethod);
            if (!mDef?.forEvent) {
                throw new Error(`El método ${handlerMethod.toUpperCase()} no está declarado con FOR EVENT (línea ${line}).`);
            }
            let senderInstance = null;
            if (forClause && !/^ALL\s+INSTANCES$/i.test(forClause)) {
                const sObj = forClause.toLowerCase() === 'me' ? self : this.resolveVariable(forClause, scope, self);
                if (isAbapObject(sObj))
                    senderInstance = sObj;
            }
            if (activation) {
                this.eventHandlers.push({
                    senderClass: mDef.forEvent.senderClass,
                    eventName: mDef.forEvent.eventName,
                    senderInstance,
                    handlerObj,
                    handlerClass,
                    handlerMethod,
                });
            }
            else {
                this.eventHandlers = this.eventHandlers.filter((h) => !(h.handlerClass === handlerClass &&
                    h.handlerMethod === handlerMethod &&
                    h.handlerObj === handlerObj &&
                    (senderInstance === null || h.senderInstance === senderInstance)));
            }
            return;
        }
        // RAISE EVENT <ev> [EXPORTING ...]
        const raiseEventMatch = t.match(/^RAISE\s+EVENT\s+(\w+)(?:\s+EXPORTING\s+(.+))?$/i);
        if (raiseEventMatch) {
            const evName = raiseEventMatch[1].toLowerCase();
            const exportedArgs = raiseEventMatch[2] ? this.parseNamedArgs(raiseEventMatch[2], scope, self) : {};
            const senderClass = self?.className ?? '';
            for (const reg of [...this.eventHandlers]) {
                if (reg.eventName !== evName)
                    continue;
                if (reg.senderInstance !== null && reg.senderInstance !== self)
                    continue;
                if (senderClass && !this.isInstanceOf(senderClass, reg.senderClass))
                    continue;
                const hDef = this.classes[reg.handlerClass];
                if (!hDef)
                    continue;
                const binding = this.emptyCallBinding();
                binding.importing = { ...exportedArgs };
                if (self)
                    binding.importing['sender'] = self;
                this.invokeMethod(hDef, reg.handlerObj, reg.handlerMethod, binding, scope, self);
            }
            return;
        }
        // ASSIGN <expr> TO [FIELD-SYMBOL(]<fs>[)]
        const assignMatch = t.match(/^ASSIGN\s+(.+?)\s+TO\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)$/i);
        if (assignMatch) {
            const srcExpr = assignMatch[1].trim();
            const fsKey = `<${(assignMatch[2] || assignMatch[3]).toLowerCase()}>`;
            // ASSIGN lr_ref->* TO FIELD-SYMBOL(<fs>)
            if (srcExpr.endsWith('->*')) {
                const refBase = srcExpr.slice(0, -3).trim();
                const dref = this.resolveVariable(refBase, scope, self);
                if (isDataRef(dref)) {
                    scope[fsKey] = {
                        __fieldSymbol: true,
                        assigned: true,
                        get: () => dref.get(),
                        set: (nv) => dref.set(nv),
                    };
                    this.sy.subrc = 0;
                }
                else {
                    scope[fsKey] = {
                        __fieldSymbol: true,
                        assigned: false,
                        get: () => undefined,
                        set: () => {
                            throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado.`);
                        },
                    };
                    this.sy.subrc = 4;
                }
                return;
            }
            // ASSIGN lt_tab[ key ] TO FIELD-SYMBOL(<fs>)
            const tabAssignM = srcExpr.match(/^(\w+)\[\s*(.+?)\s*\]$/);
            if (tabAssignM) {
                const arr = this.resolveVariable(tabAssignM[1], scope, self);
                if (Array.isArray(arr)) {
                    const found = this.lookupTableExpression(tabAssignM[1], tabAssignM[2], scope, self);
                    if (found.index > 0) {
                        const rIdx = found.index - 1;
                        scope[fsKey] = {
                            __fieldSymbol: true,
                            assigned: true,
                            get: () => arr[rIdx],
                            set: (nv) => {
                                arr[rIdx] = nv;
                            },
                        };
                        this.sy.subrc = 0;
                    }
                    else {
                        scope[fsKey] = {
                            __fieldSymbol: true,
                            assigned: false,
                            get: () => undefined,
                            set: () => {
                                throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado.`);
                            },
                        };
                        this.sy.subrc = 4;
                    }
                    return;
                }
            }
            const val = this.evalExpression(srcExpr, scope, self);
            scope[fsKey] = {
                __fieldSymbol: true,
                assigned: true,
                get: () => this.resolveVariable(srcExpr, scope, self) ?? val,
                set: (nv) => this.assignTarget(srcExpr, nv, scope, self),
            };
            this.sy.subrc = 0;
            return;
        }
        // RAISE EXCEPTION TYPE <zcx> [EXPORTING ...]
        const raiseMatch = t.match(/^RAISE\s+EXCEPTION\s+TYPE\s+(\w+)(?:\s+EXPORTING\s+(.+))?$/i);
        if (raiseMatch) {
            const excClass = raiseMatch[1].toLowerCase();
            const params = raiseMatch[2] ? this.parseNamedArgs(raiseMatch[2], scope, self) : {};
            const msg = String(params['text'] ?? params['iv_message'] ?? params['message'] ?? `Excepción ${excClass.toUpperCase()}`);
            throw new AbapException(excClass, msg, params);
        }
        // PERFORM <form> [USING ...] [CHANGING ...]
        const performMatch = t.match(/^PERFORM\s+(\w+)(.*)$/i);
        if (performMatch) {
            this.executePerform(performMatch[1].toLowerCase(), performMatch[2], scope, self, line);
            return;
        }
        // WRITE [AT /pos(len)] [/] <expr> [COLOR <col>] [INTENSIFIED [ON|OFF]]
        if (/^WRITE\b/i.test(t)) {
            this.ensureTopOfPage();
            let expr = t.replace(/^WRITE\s*:?\s*(?:AT\s+)?(?:\/\d*(?:\(\d+\))?\s*|\d+\(\d+\)\s*)?/i, '').trim();
            let lineColor = this.currentListColor;
            let lineInt = this.currentListIntensified;
            const inlineColorM = expr.match(/\s+COLOR\s+(COL_\w+|\d+|OFF)(?:\s+INTENSIFIED(?:\s+(ON|OFF))?)?$/i);
            if (inlineColorM) {
                expr = expr.slice(0, inlineColorM.index).trim();
                const c = inlineColorM[1].toUpperCase();
                if (c === 'OFF' || c === 'COL_NORMAL' || c === '0')
                    lineColor = 'normal';
                else if (c === 'COL_HEADING' || c === '1')
                    lineColor = 'heading';
                else if (c === 'COL_TOTAL' || c === '3')
                    lineColor = 'total';
                else if (c === 'COL_KEY' || c === '4')
                    lineColor = 'key';
                else if (c === 'COL_POSITIVE' || c === '5')
                    lineColor = 'positive';
                else if (c === 'COL_NEGATIVE' || c === '6')
                    lineColor = 'negative';
                else if (c === 'COL_GROUP' || c === '7')
                    lineColor = 'group';
                if (inlineColorM[2])
                    lineInt = inlineColorM[2].toUpperCase() !== 'OFF';
            }
            const val = expr ? this.evalExpression(expr, scope, self) : '';
            const formatted = formatValueForOutput(val);
            this.output.push(formatted);
            this.screen.listLines.push({
                kind: lineColor === 'heading' ? 'header' : 'text',
                text: formatted,
                color: lineColor,
                intensified: lineInt,
                lineNo: line,
            });
            return;
        }
        // Inline declaration: DATA(lv_x) = <expr> or FINAL(lv_x) = <expr>
        const inlineMatch = t.match(/^(?:DATA|FINAL)\(\s*(\w+)\s*\)\s*=\s*(.+)$/i);
        if (inlineMatch) {
            scope[inlineMatch[1].toLowerCase()] = this.evalExpression(inlineMatch[2], scope, self);
            return;
        }
        // STATICS declaration (persists across calls of the same method/form)
        const staticsMatch = t.match(/^STATICS\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i);
        if (staticsMatch) {
            const varName = staticsMatch[1].toLowerCase();
            if (!this.staticVars[this.currentCallableKey]) {
                this.staticVars[this.currentCallableKey] = Object.create(null);
            }
            const bucket = this.staticVars[this.currentCallableKey];
            if (!scope['__staticNames__']) {
                scope['__staticNames__'] = new Set();
            }
            scope['__staticNames__'].add(varName);
            scope['__staticBucket__'] = bucket;
            if (!(varName in bucket)) {
                if (staticsMatch[2])
                    bucket[varName] = [];
                else if (staticsMatch[4])
                    bucket[varName] = null;
                else {
                    const typeName = staticsMatch[5];
                    bucket[varName] = staticsMatch[6]
                        ? this.evalExpression(staticsMatch[6], scope, self)
                        : this.createDefaultForType(typeName);
                }
            }
            return;
        }
        // DATA / CONSTANTS declaration
        const declMatch = t.match(/^(?:DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i);
        if (declMatch) {
            const varName = declMatch[1].toLowerCase();
            if (declMatch[2]) {
                scope[varName] = [];
            }
            else if (declMatch[4]) {
                scope[varName] = null;
            }
            else {
                const typeName = declMatch[5];
                scope[varName] = declMatch[6]
                    ? this.evalExpression(declMatch[6], scope, self)
                    : this.createDefaultForType(typeName);
            }
            return;
        }
        // CREATE OBJECT <var> [TYPE <cls>] [EXPORTING ...]
        const createObjMatch = t.match(/^CREATE\s+OBJECT\s+(\w+)(?:\s+TYPE\s+(\w+))?(?:\s+EXPORTING\s+(.+))?$/i);
        if (createObjMatch) {
            const varName = createObjMatch[1].toLowerCase();
            const clsName = (createObjMatch[2] || varName).toLowerCase();
            const args = createObjMatch[3] ? this.parseNamedArgs(createObjMatch[3], scope, self) : {};
            scope[varName] = this.instantiateClass(clsName, args, scope, self);
            return;
        }
        // APPEND INITIAL LINE TO <itab> ASSIGNING [FIELD-SYMBOL(]<fs>[)]
        const appendInitMatch = t.match(/^APPEND\s+INITIAL\s+LINE\s+TO\s+([\w><-]+)(?:\s+ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))?$/i);
        if (appendInitMatch) {
            const target = this.resolveVariable(appendInitMatch[1], scope, self);
            if (!Array.isArray(target)) {
                throw new Error(`No se puede ejecutar APPEND INITIAL LINE: ${appendInitMatch[1]} no es una tabla interna (línea ${line}).`);
            }
            const newRow = {};
            const newIdx = target.length;
            target.push(newRow);
            this.sy.tabix = newIdx + 1;
            const fsName = appendInitMatch[2] || appendInitMatch[3];
            if (fsName) {
                scope[`<${fsName.toLowerCase()}>`] = {
                    __fieldSymbol: true,
                    assigned: true,
                    get: () => target[newIdx],
                    set: (nv) => {
                        target[newIdx] = nv;
                    },
                };
            }
            return;
        }
        // COLLECT <wa> INTO <itab>
        const collectMatch = t.match(/^COLLECT\s+(.+?)\s+INTO\s+([\w><-]+)$/i);
        if (collectMatch) {
            const wa = this.evalExpression(collectMatch[1], scope, self);
            const target = this.resolveVariable(collectMatch[2], scope, self);
            if (!Array.isArray(target)) {
                throw new Error(`COLLECT requiere una tabla interna (línea ${line}).`);
            }
            if (isPlainRecord(wa)) {
                const keyFields = Object.keys(wa).filter((k) => typeof wa[k] !== 'number');
                const numFields = Object.keys(wa).filter((k) => typeof wa[k] === 'number');
                const existingIdx = target.findIndex((row) => isPlainRecord(row) && keyFields.every((k) => row[k] === wa[k]));
                if (existingIdx >= 0) {
                    const existing = target[existingIdx];
                    for (const nf of numFields) {
                        existing[nf] = Number(existing[nf] ?? 0) + Number(wa[nf] ?? 0);
                    }
                    this.sy.tabix = existingIdx + 1;
                }
                else {
                    target.push({ ...wa });
                    this.sy.tabix = target.length;
                }
            }
            else {
                target.push(wa);
                this.sy.tabix = target.length;
            }
            this.sy.subrc = 0;
            return;
        }
        // APPEND LINES OF <src> [FROM n1] [TO n2] TO <dst>
        const appendLinesMatch = t.match(/^APPEND\s+LINES\s+OF\s+([\w><-]+)(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?\s+TO\s+([\w><-]+)$/i);
        if (appendLinesMatch) {
            const src = this.resolveVariable(appendLinesMatch[1], scope, self);
            const dst = this.resolveVariable(appendLinesMatch[4], scope, self);
            if (!Array.isArray(src) || !Array.isArray(dst)) {
                throw new Error(`APPEND LINES OF requiere tablas internas (línea ${line}).`);
            }
            const fromIdx = appendLinesMatch[2] ? Math.max(0, Number(this.evalExpression(appendLinesMatch[2], scope, self)) - 1) : 0;
            const toIdx = appendLinesMatch[3] ? Math.min(src.length, Number(this.evalExpression(appendLinesMatch[3], scope, self))) : src.length;
            for (let k = fromIdx; k < toIdx; k++) {
                const row = src[k];
                dst.push(isPlainRecord(row) ? { ...row } : row);
            }
            this.sy.tabix = dst.length;
            return;
        }
        // APPEND <expr> TO <itab>
        const appendMatch = t.match(/^APPEND\s+(.+?)\s+TO\s+([\w><-]+)$/i);
        if (appendMatch) {
            const val = this.evalExpression(appendMatch[1], scope, self);
            const target = this.resolveVariable(appendMatch[2], scope, self);
            if (!Array.isArray(target)) {
                throw new Error(`No se puede ejecutar APPEND: ${appendMatch[2]} no es una tabla interna (línea ${line}).`);
            }
            target.push(isPlainRecord(val) ? { ...val } : val);
            this.sy.tabix = target.length;
            return;
        }
        // INSERT LINES OF <src> [FROM n1] [TO n2] INTO [TABLE] <dst> [INDEX idx]
        const insertLinesMatch = t.match(/^INSERT\s+LINES\s+OF\s+([\w><-]+)(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?\s+INTO\s+(?:TABLE\s+)?([\w><-]+)(?:\s+INDEX\s+(.+))?$/i);
        if (insertLinesMatch) {
            const src = this.resolveVariable(insertLinesMatch[1], scope, self);
            const dst = this.resolveVariable(insertLinesMatch[4], scope, self);
            if (!Array.isArray(src) || !Array.isArray(dst)) {
                throw new Error(`INSERT LINES OF requiere tablas internas (línea ${line}).`);
            }
            const fromIdx = insertLinesMatch[2] ? Math.max(0, Number(this.evalExpression(insertLinesMatch[2], scope, self)) - 1) : 0;
            const toIdx = insertLinesMatch[3] ? Math.min(src.length, Number(this.evalExpression(insertLinesMatch[3], scope, self))) : src.length;
            const slice = src.slice(fromIdx, toIdx).map((row) => (isPlainRecord(row) ? { ...row } : row));
            if (insertLinesMatch[5]) {
                const idx = Math.max(0, Number(this.evalExpression(insertLinesMatch[5], scope, self)) - 1);
                dst.splice(idx, 0, ...slice);
            }
            else {
                dst.push(...slice);
            }
            this.sy.subrc = 0;
            return;
        }
        // INSERT <wa> INTO TABLE <itab> [INDEX <n>]
        const insertItabMatch = t.match(/^INSERT\s+(.+?)\s+INTO\s+(?:TABLE\s+)?([\w><-]+)(?:\s+INDEX\s+(.+))?$/i);
        if (insertItabMatch && !/^INSERT\s+(zlab_\w+)\s+FROM\b/i.test(t)) {
            const val = this.evalExpression(insertItabMatch[1], scope, self);
            const target = this.resolveVariable(insertItabMatch[2], scope, self);
            if (!Array.isArray(target)) {
                throw new Error(`No se puede ejecutar INSERT INTO: ${insertItabMatch[2]} no es una tabla interna (línea ${line}).`);
            }
            const cloned = isPlainRecord(val) ? { ...val } : val;
            if (insertItabMatch[3]) {
                const idx = Math.max(0, Number(this.evalExpression(insertItabMatch[3], scope, self)) - 1);
                target.splice(idx, 0, cloned);
            }
            else {
                target.push(cloned);
            }
            this.sy.subrc = 0;
            return;
        }
        // MODIFY <sql_table> FROM @<wa>
        if (/^MODIFY\s+(zlab_\w+)\s+FROM\s+/i.test(t)) {
            this.executeSqlModify(t, scope, self);
            return;
        }
        // MODIFY <itab> FROM <wa> [INDEX <n>]
        const modItabMatch = t.match(/^MODIFY\s+([\w><-]+)\s+FROM\s+([\w><-]+)(?:\s+INDEX\s+(.+))?$/i);
        if (modItabMatch) {
            const target = this.resolveVariable(modItabMatch[1], scope, self);
            if (!Array.isArray(target))
                throw new Error(`MODIFY requiere una tabla interna (línea ${line}).`);
            const wa = this.evalExpression(modItabMatch[2], scope, self);
            const idx = modItabMatch[3] ? Number(this.evalExpression(modItabMatch[3], scope, self)) - 1 : this.sy.tabix - 1;
            if (idx >= 0 && idx < target.length) {
                target[idx] = isPlainRecord(wa) ? { ...wa } : wa;
                this.sy.subrc = 0;
            }
            else {
                this.sy.subrc = 4;
            }
            return;
        }
        // DESCRIBE TABLE <itab> LINES <var>
        const descTabMatch = t.match(/^DESCRIBE\s+TABLE\s+([\w><-]+)\s+LINES\s+([\w><-]+)$/i);
        if (descTabMatch) {
            const target = this.resolveVariable(descTabMatch[1], scope, self);
            this.assignTarget(descTabMatch[2], Array.isArray(target) ? target.length : 0, scope, self);
            return;
        }
        // SORT <itab> [BY <f1> [ASC|DESC] ...]
        const sortMatch = t.match(/^SORT\s+([\w><-]+)(?:\s+BY\s+(.+))?$/i);
        if (sortMatch) {
            const target = this.resolveVariable(sortMatch[1], scope, self);
            if (!Array.isArray(target))
                throw new Error(`SORT requiere una tabla interna (línea ${line}).`);
            const specs = [];
            if (sortMatch[2]) {
                const tokens = sortMatch[2].trim().split(/\s+/);
                for (let k = 0; k < tokens.length; k++) {
                    const up = tokens[k].toUpperCase();
                    if (up === 'ASCENDING' || up === 'DESCENDING')
                        continue;
                    const nextUp = tokens[k + 1]?.toUpperCase();
                    specs.push({ field: tokens[k].toLowerCase(), desc: nextUp === 'DESCENDING' });
                }
            }
            target.sort((a, b) => {
                if (specs.length === 0) {
                    if (typeof a === 'number' && typeof b === 'number')
                        return a - b;
                    return String(a ?? '').localeCompare(String(b ?? ''));
                }
                for (const sp of specs) {
                    const va = isPlainRecord(a) ? a[sp.field] : a;
                    const vb = isPlainRecord(b) ? b[sp.field] : b;
                    let cmp = 0;
                    if (typeof va === 'number' && typeof vb === 'number')
                        cmp = va - vb;
                    else
                        cmp = String(va ?? '').localeCompare(String(vb ?? ''));
                    if (cmp !== 0)
                        return sp.desc ? -cmp : cmp;
                }
                return 0;
            });
            return;
        }
        // DELETE ADJACENT DUPLICATES FROM <itab> [COMPARING <fields>]
        const delDupMatch = t.match(/^DELETE\s+ADJACENT\s+DUPLICATES\s+FROM\s+([\w><-]+)(?:\s+COMPARING\s+(.+))?$/i);
        if (delDupMatch) {
            const target = this.resolveVariable(delDupMatch[1], scope, self);
            if (!Array.isArray(target))
                throw new Error(`DELETE ADJACENT DUPLICATES requiere una tabla interna (línea ${line}).`);
            const fields = delDupMatch[2] && !/^ALL\s+FIELDS$/i.test(delDupMatch[2].trim())
                ? delDupMatch[2]
                    .trim()
                    .split(/\s+/)
                    .map((f) => f.toLowerCase())
                : null;
            const deduped = [];
            for (const row of target) {
                const prev = deduped[deduped.length - 1];
                let same = false;
                if (prev !== undefined) {
                    if (fields && isPlainRecord(row) && isPlainRecord(prev)) {
                        same = fields.every((f) => row[f] === prev[f]);
                    }
                    else {
                        same = JSON.stringify(row) === JSON.stringify(prev);
                    }
                }
                if (!same)
                    deduped.push(row);
            }
            this.assignTarget(delDupMatch[1], deduped, scope, self);
            this.sy.subrc = deduped.length < target.length ? 0 : 4;
            return;
        }
        // DELETE FROM <sql_table> [WHERE <cond>]
        if (/^DELETE\s+FROM\s+/i.test(t)) {
            this.executeSqlDelete(t, scope, self);
            return;
        }
        // DELETE <itab> INDEX <n>
        const delIdxMatch = t.match(/^DELETE\s+([\w><-]+)\s+INDEX\s+(.+)$/i);
        if (delIdxMatch) {
            const target = this.resolveVariable(delIdxMatch[1], scope, self);
            if (!Array.isArray(target))
                throw new Error(`DELETE INDEX requiere una tabla interna (línea ${line}).`);
            const idx = Number(this.evalExpression(delIdxMatch[2], scope, self)) - 1;
            if (idx >= 0 && idx < target.length) {
                target.splice(idx, 1);
                this.sy.subrc = 0;
            }
            else {
                this.sy.subrc = 4;
            }
            return;
        }
        // DELETE <itab> WHERE <cond>
        const delItabMatch = t.match(/^DELETE\s+([\w><-]+)\s+WHERE\s+(.+)$/i);
        if (delItabMatch) {
            const target = this.resolveVariable(delItabMatch[1], scope, self);
            if (!Array.isArray(target))
                throw new Error(`DELETE WHERE requiere una tabla interna (línea ${line}).`);
            const kept = target.filter((row) => {
                if (!isPlainRecord(row))
                    return true;
                return !this.evalCondition(delItabMatch[2], Object.assign(Object.create(scope), row), self);
            });
            this.sy.subrc = kept.length < target.length ? 0 : 4;
            this.assignTarget(delItabMatch[1], kept, scope, self);
            return;
        }
        // READ TABLE <itab> supports both clause orderings and optional BINARY SEARCH:
        //   READ TABLE itab INTO/ASSIGNING/TRANSPORTING ... INDEX/WITH KEY ... [BINARY SEARCH]
        //   READ TABLE itab INDEX/WITH KEY ... INTO/ASSIGNING/TRANSPORTING ... [BINARY SEARCH]
        const hasBinarySearch = /\s+BINARY\s+SEARCH$/i.test(t);
        const readStmtClean = hasBinarySearch ? t.replace(/\s+BINARY\s+SEARCH$/i, '').trim() : t;
        const readTabMatchA = readStmtClean.match(/^READ\s+TABLE\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)|(TRANSPORTING\s+NO\s+FIELDS))\s+(?:INDEX\s+(.+)|WITH\s+(?:TABLE\s+)?KEY\s+(.+))$/i);
        const readTabMatchB = !readTabMatchA
            ? readStmtClean.match(/^READ\s+TABLE\s+([\w><-]+)\s+(?:INDEX\s+(.+?)|WITH\s+(?:TABLE\s+)?KEY\s+(.+?))\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)|(TRANSPORTING\s+NO\s+FIELDS))$/i)
            : null;
        if (readTabMatchA || readTabMatchB) {
            const tabExpr = readTabMatchA ? readTabMatchA[1] : readTabMatchB[1];
            const target = this.resolveVariable(tabExpr, scope, self);
            if (!Array.isArray(target))
                throw new Error(`READ TABLE requiere una tabla interna (línea ${line}).`);
            const intoVar = (readTabMatchA ? readTabMatchA[2] || readTabMatchA[3] : readTabMatchB[4] || readTabMatchB[5])?.toLowerCase();
            const fsName = (readTabMatchA ? readTabMatchA[4] || readTabMatchA[5] : readTabMatchB[6] || readTabMatchB[7])?.toLowerCase();
            const indexExpr = readTabMatchA ? readTabMatchA[7] : readTabMatchB[2];
            const keyExpr = readTabMatchA ? readTabMatchA[8] : readTabMatchB[3];
            let foundIdx = -1;
            if (indexExpr) {
                const idx = Number(this.evalExpression(indexExpr, scope, self)) - 1;
                if (idx >= 0 && idx < target.length)
                    foundIdx = idx;
            }
            else if (keyExpr) {
                const cleanKeyExpr = keyExpr.replace(/\s+BINARY\s+SEARCH\b/gi, '').trim();
                const singleEqM = hasBinarySearch ? cleanKeyExpr.match(/^(\w+)\s*=\s*(.+)$/) : null;
                if (hasBinarySearch && singleEqM && !/\s+AND\s+/i.test(cleanKeyExpr)) {
                    const kCol = singleEqM[1].toLowerCase();
                    const kVal = this.evalExpression(singleEqM[2], scope, self);
                    let isSortedAsc = true;
                    for (let si = 1; si < target.length; si++) {
                        const prev = isPlainRecord(target[si - 1]) ? target[si - 1][kCol] : undefined;
                        const curr = isPlainRecord(target[si]) ? target[si][kCol] : undefined;
                        if (typeof prev === 'number' && typeof curr === 'number') {
                            if (prev > curr) {
                                isSortedAsc = false;
                                break;
                            }
                        }
                        else if (String(prev ?? '') > String(curr ?? '')) {
                            isSortedAsc = false;
                            break;
                        }
                    }
                    if (!isSortedAsc) {
                        const warnMsg = `[AVISO SAP REAL] READ TABLE ${tabExpr.toUpperCase()} ... BINARY SEARCH ejecutado sobre tabla NO ordenada por ${kCol.toUpperCase()}: en SAP real puede devolver sy-subrc = 4 aunque el registro exista. Ordena primero con SORT ${tabExpr} BY ${kCol}.`;
                        this.output.push(warnMsg);
                        this.screen.messages.push({ text: warnMsg, type: 'W', line });
                    }
                    let lo = 0;
                    let hi = target.length - 1;
                    while (lo <= hi) {
                        const mid = (lo + hi) >> 1;
                        const row = target[mid];
                        const midVal = isPlainRecord(row) ? row[kCol] : undefined;
                        const cmp = typeof midVal === 'number' && typeof kVal === 'number'
                            ? midVal - kVal
                            : String(midVal ?? '').localeCompare(String(kVal ?? ''));
                        if (cmp === 0) {
                            foundIdx = mid;
                            break;
                        }
                        else if (cmp < 0) {
                            lo = mid + 1;
                        }
                        else {
                            hi = mid - 1;
                        }
                    }
                }
                else {
                    const condNorm = cleanKeyExpr.replace(/\s+(?=\w+\s*=)/g, ' AND ');
                    foundIdx = target.findIndex((row) => isPlainRecord(row) && this.evalCondition(condNorm, Object.assign(Object.create(scope), row), self));
                }
            }
            if (foundIdx >= 0) {
                this.sy.tabix = foundIdx + 1;
                this.sy.subrc = 0;
                const found = target[foundIdx];
                if (intoVar) {
                    scope[intoVar] = isPlainRecord(found) ? { ...found } : found;
                }
                else if (fsName) {
                    const rowIdx = foundIdx;
                    scope[`<${fsName}>`] = {
                        __fieldSymbol: true,
                        assigned: true,
                        get: () => target[rowIdx],
                        set: (nv) => {
                            target[rowIdx] = nv;
                        },
                    };
                }
            }
            else {
                this.sy.subrc = 4;
                if (fsName) {
                    scope[`<${fsName}>`] = {
                        __fieldSymbol: true,
                        assigned: false,
                        get: () => undefined,
                        set: () => {
                            throw new Error(`Field-symbol <${fsName.toUpperCase()}> no asignado.`);
                        },
                    };
                }
            }
            return;
        }
        // String statements: CONCATENATE, SPLIT, FIND, REPLACE, TRANSLATE, CONDENSE, SHIFT
        if (/^CONCATENATE\s+/i.test(t)) {
            const m = t.match(/^CONCATENATE\s+(.+?)\s+INTO\s+([\w><-]+)(?:\s+SEPARATED\s+BY\s+(.+))?$/i);
            if (m) {
                const sep = m[3] ? String(this.evalExpression(m[3], scope, self)) : '';
                const pieces = this.splitWhitespaceArgs(m[1]).map((p) => String(this.evalExpression(p, scope, self) ?? ''));
                this.assignTarget(m[2], pieces.join(sep), scope, self);
                this.sy.subrc = 0;
                return;
            }
        }
        if (/^SPLIT\s+/i.test(t)) {
            const tabM = t.match(/^SPLIT\s+(.+?)\s+AT\s+(.+?)\s+INTO\s+TABLE\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
            if (tabM) {
                const src = String(this.evalExpression(tabM[1], scope, self) ?? '');
                const sep = String(this.evalExpression(tabM[2], scope, self) ?? '');
                const target = (tabM[3] || tabM[4]).toLowerCase();
                scope[target] = src.split(sep);
                this.sy.subrc = 0;
                return;
            }
            const varsM = t.match(/^SPLIT\s+(.+?)\s+AT\s+(.+?)\s+INTO\s+(.+)$/i);
            if (varsM) {
                const src = String(this.evalExpression(varsM[1], scope, self) ?? '');
                const sep = String(this.evalExpression(varsM[2], scope, self) ?? '');
                const parts = src.split(sep);
                const targets = varsM[3].trim().split(/\s+/);
                for (let k = 0; k < targets.length; k++) {
                    const val = k === targets.length - 1 ? parts.slice(k).join(sep) : parts[k] ?? '';
                    this.assignTarget(targets[k], val, scope, self);
                }
                this.sy.subrc = 0;
                return;
            }
        }
        if (/^TRANSLATE\s+/i.test(t)) {
            const m = t.match(/^TRANSLATE\s+([\w><-]+)\s+TO\s+(UPPER|LOWER)\s+CASE$/i);
            if (m) {
                const cur = String(this.resolveVariable(m[1], scope, self) ?? '');
                this.assignTarget(m[1], m[2].toUpperCase() === 'UPPER' ? cur.toUpperCase() : cur.toLowerCase(), scope, self);
                return;
            }
        }
        if (/^CONDENSE\s+/i.test(t)) {
            const m = t.match(/^CONDENSE\s+([\w><-]+)(\s+NO-GAPS)?$/i);
            if (m) {
                const cur = String(this.resolveVariable(m[1], scope, self) ?? '');
                const res = m[2] ? cur.replace(/\s+/g, '') : cur.trim().replace(/\s+/g, ' ');
                this.assignTarget(m[1], res, scope, self);
                return;
            }
        }
        if (/^SHIFT\s+/i.test(t)) {
            const m = t.match(/^SHIFT\s+([\w><-]+)(?:\s+BY\s+(.+?)\s+PLACES)?(?:\s+(LEFT|RIGHT))?$/i);
            if (m) {
                const cur = String(this.resolveVariable(m[1], scope, self) ?? '');
                const places = m[2] ? Number(this.evalExpression(m[2], scope, self)) : 1;
                const dir = (m[3] || 'LEFT').toUpperCase();
                const res = dir === 'LEFT' ? cur.slice(places) : cur.slice(0, Math.max(0, cur.length - places));
                this.assignTarget(m[1], res, scope, self);
                return;
            }
        }
        if (/^REPLACE\s+/i.test(t)) {
            const m = t.match(/^REPLACE\s+(ALL\s+OCCURRENCES\s+OF\s+|FIRST\s+OCCURRENCE\s+OF\s+)?(.+?)\s+IN\s+([\w><-]+)\s+WITH\s+(.+)$/i);
            if (m) {
                const all = Boolean(m[1] && /ALL/i.test(m[1]));
                const pat = String(this.evalExpression(m[2], scope, self) ?? '');
                const cur = String(this.resolveVariable(m[3], scope, self) ?? '');
                const repl = String(this.evalExpression(m[4], scope, self) ?? '');
                const next = all ? cur.split(pat).join(repl) : cur.replace(pat, repl);
                this.sy.subrc = next !== cur ? 0 : 4;
                this.assignTarget(m[3], next, scope, self);
                return;
            }
        }
        if (/^FIND\s+/i.test(t)) {
            const m = t.match(/^FIND\s+(ALL\s+OCCURRENCES\s+OF\s+|FIRST\s+OCCURRENCE\s+OF\s+)?(.+?)\s+IN\s+(.+?)(?:\s+MATCH\s+COUNT\s+([\w><-]+))?(?:\s+MATCH\s+OFFSET\s+([\w><-]+))?$/i);
            if (m) {
                const pat = String(this.evalExpression(m[2], scope, self) ?? '');
                const src = String(this.evalExpression(m[3], scope, self) ?? '');
                const idx = src.indexOf(pat);
                let count = 0;
                if (pat.length > 0) {
                    let pos = 0;
                    while ((pos = src.indexOf(pat, pos)) !== -1) {
                        count++;
                        pos += pat.length;
                    }
                }
                this.sy.subrc = count > 0 ? 0 : 4;
                this.sy.fdpos = idx >= 0 ? idx : src.length;
                if (m[4])
                    this.assignTarget(m[4], count, scope, self);
                if (m[5])
                    this.assignTarget(m[5], idx >= 0 ? idx : 0, scope, self);
                return;
            }
        }
        // REFRESH <itab>
        const refreshMatch = t.match(/^REFRESH\s+([\w><-]+)$/i);
        if (refreshMatch) {
            this.assignTarget(refreshMatch[1], [], scope, self);
            return;
        }
        // MOVE-CORRESPONDING <src> TO <dst> [KEEPING TARGET LINES]
        const moveCorrMatch = t.match(/^MOVE-CORRESPONDING\s+([\w><-]+)\s+TO\s+([\w><-]+)(\s+KEEPING\s+TARGET\s+LINES)?$/i);
        if (moveCorrMatch) {
            const src = this.resolveVariable(moveCorrMatch[1], scope, self);
            const dst = this.resolveVariable(moveCorrMatch[2], scope, self);
            const keepLines = Boolean(moveCorrMatch[3]);
            if (Array.isArray(src)) {
                const baseArr = keepLines && Array.isArray(dst) ? [...dst] : [];
                for (const r of src) {
                    baseArr.push(isPlainRecord(r) ? { ...r } : r);
                }
                this.assignTarget(moveCorrMatch[2], baseArr, scope, self);
            }
            else if (isPlainRecord(src)) {
                const merged = isPlainRecord(dst) ? { ...dst } : {};
                for (const [k, v] of Object.entries(src)) {
                    if (!isPlainRecord(dst) || Object.keys(dst).length === 0 || k in dst) {
                        merged[k] = v;
                    }
                }
                this.assignTarget(moveCorrMatch[2], merged, scope, self);
            }
            return;
        }
        // CLEAR / FREE
        const clearMatch = t.match(/^(?:CLEAR|FREE)\s+([\w><-]+)$/i);
        if (clearMatch) {
            const current = this.resolveVariable(clearMatch[1], scope, self);
            if (Array.isArray(current))
                this.assignTarget(clearMatch[1], [], scope, self);
            else if (typeof current === 'number')
                this.assignTarget(clearMatch[1], 0, scope, self);
            else if (typeof current === 'boolean')
                this.assignTarget(clearMatch[1], false, scope, self);
            else if (isPlainRecord(current)) {
                const cleared = {};
                for (const k of Object.keys(current))
                    cleared[k] = typeof current[k] === 'number' ? 0 : '';
                this.assignTarget(clearMatch[1], cleared, scope, self);
            }
            else {
                this.assignTarget(clearMatch[1], '', scope, self);
            }
            return;
        }
        // Simulated ABAP SQL: SELECT / INSERT / UPDATE
        if (/^SELECT\b/i.test(t)) {
            this.executeSqlSelect(t, scope, self);
            return;
        }
        if (/^INSERT\s+(zlab_\w+)\s+FROM\s+/i.test(t)) {
            this.executeSqlInsert(t, scope, self);
            return;
        }
        if (/^UPDATE\s+(zlab_\w+)\s+SET\s+/i.test(t)) {
            this.executeSqlUpdate(t, scope, self);
            return;
        }
        // Compound assignment: lv_x += 1, lv_x -= 1, lv_x *= 2, lv_x /= 2, lv_s &&= 'x'
        const compoundMatch = t.match(/^([\w><-]+)\s*(\+=|-=|\*=|\/=|&&=)\s*(.+)$/);
        if (compoundMatch) {
            const cur = this.resolveVariable(compoundMatch[1], scope, self);
            const rhs = this.evalExpression(compoundMatch[3], scope, self);
            const op = compoundMatch[2];
            let next;
            if (op === '+=')
                next = Number(cur ?? 0) + Number(rhs);
            else if (op === '-=')
                next = Number(cur ?? 0) - Number(rhs);
            else if (op === '*=')
                next = Number(cur ?? 0) * Number(rhs);
            else if (op === '/=') {
                if (Number(rhs) === 0)
                    throw new AbapException('cx_sy_zerodivide', 'División entre cero.');
                next = Number(cur ?? 0) / Number(rhs);
            }
            else {
                next = String(cur ?? '') + String(rhs ?? '');
            }
            this.assignTarget(compoundMatch[1], next, scope, self);
            return;
        }
        // CALL METHOD ...
        if (/^CALL\s+METHOD\s+/i.test(t)) {
            this.evalCallMethodStatement(t, scope, self);
            return;
        }
        // Standalone method call (including chained calls like NEW zcl_x( )->run( ) or lo_a->get_b( )->do( ))
        if (this.looksLikeStandaloneCall(t)) {
            this.evalExpression(t, scope, self);
            return;
        }
        // Legacy COMPUTE lhs = rhs
        if (/^COMPUTE\s+/i.test(t)) {
            const rest = t.replace(/^COMPUTE\s+/i, '');
            const eq = findTopLevelChar(rest, '=');
            if (eq > 0) {
                this.assignTarget(rest.slice(0, eq).trim(), this.evalExpression(rest.slice(eq + 1).trim(), scope, self), scope, self);
                return;
            }
        }
        // Standard Assignment: lhs = rhs
        const eqIdx = findTopLevelChar(t, '=');
        if (eqIdx > 0 && t[eqIdx - 1] !== '<' && t[eqIdx - 1] !== '>' && t[eqIdx + 1] !== '>') {
            const lhs = t.slice(0, eqIdx).trim();
            const rhs = t.slice(eqIdx + 1).trim();
            const val = this.evalExpression(rhs, scope, self);
            this.assignTarget(lhs, val, scope, self);
            return;
        }
        // Legacy MOVE / ADD / SUBTRACT / MULTIPLY / DIVIDE
        const moveMatch = t.match(/^MOVE\s+(.+?)\s+TO\s+([\w><-]+)$/i);
        if (moveMatch) {
            this.assignTarget(moveMatch[2], this.evalExpression(moveMatch[1], scope, self), scope, self);
            return;
        }
        const addMatch = t.match(/^ADD\s+(.+?)\s+TO\s+([\w><-]+)$/i);
        if (addMatch) {
            const cur = Number(this.resolveVariable(addMatch[2], scope, self) ?? 0);
            this.assignTarget(addMatch[2], cur + Number(this.evalExpression(addMatch[1], scope, self)), scope, self);
            return;
        }
        const subMatch = t.match(/^SUBTRACT\s+(.+?)\s+FROM\s+([\w><-]+)$/i);
        if (subMatch) {
            const cur = Number(this.resolveVariable(subMatch[2], scope, self) ?? 0);
            this.assignTarget(subMatch[2], cur - Number(this.evalExpression(subMatch[1], scope, self)), scope, self);
            return;
        }
        const mulMatch = t.match(/^MULTIPLY\s+([\w><-]+)\s+BY\s+(.+)$/i);
        if (mulMatch) {
            const cur = Number(this.resolveVariable(mulMatch[1], scope, self) ?? 0);
            this.assignTarget(mulMatch[1], cur * Number(this.evalExpression(mulMatch[2], scope, self)), scope, self);
            return;
        }
        const divMatch = t.match(/^DIVIDE\s+([\w><-]+)\s+BY\s+(.+)$/i);
        if (divMatch) {
            const cur = Number(this.resolveVariable(divMatch[1], scope, self) ?? 0);
            const divisor = Number(this.evalExpression(divMatch[2], scope, self));
            if (divisor === 0)
                throw new AbapException('cx_sy_zerodivide', 'División entre cero.');
            this.assignTarget(divMatch[1], cur / divisor, scope, self);
            return;
        }
        throw new Error(`Sentencia no soportada o error de sintaxis en línea ${line}: "${t}"`);
    }
    looksLikeStandaloneCall(t) {
        if (!t.endsWith(')'))
            return false;
        // Check that there is no top-level '=' assignment before the call
        const eqIdx = findTopLevelChar(t, '=');
        if (eqIdx > 0 && t[eqIdx + 1] !== '>') {
            // Could be '=' inside =>, or genuine assignment lhs = obj->m()
            return false;
        }
        return /(?:->|=>)[\w~]+\s*\([\s\S]*\)$/.test(t);
    }
    splitWhitespaceArgs(str) {
        const res = [];
        let cur = '';
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (inTemplate && ch === '\\' && i + 1 < str.length) {
                cur += ch + str[i + 1];
                i++;
                continue;
            }
            if (ch === "'" && !inTemplate)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle)
                inTemplate = !inTemplate;
            else if (!inSingle && !inTemplate) {
                if (ch === '(' || ch === '[')
                    depth++;
                else if (ch === ')' || ch === ']')
                    depth = Math.max(0, depth - 1);
                else if (/\s/.test(ch) && depth === 0) {
                    if (cur.trim())
                        res.push(cur.trim());
                    cur = '';
                    continue;
                }
            }
            cur += ch;
        }
        if (cur.trim())
            res.push(cur.trim());
        return res;
    }
    executePerform(formName, rest, callerScope, self, line) {
        const form = this.forms[formName];
        if (!form)
            throw new Error(`Subrutina FORM ${formName.toUpperCase()} no definida (línea ${line}).`);
        const usingVals = [];
        const changingTargets = [];
        const sections = rest.split(/\b(USING|CHANGING)\b/i);
        let kind = null;
        for (const part of sections) {
            const up = part.trim().toUpperCase();
            if (up === 'USING' || up === 'CHANGING') {
                kind = up;
                continue;
            }
            if (!kind || !part.trim())
                continue;
            const items = this.splitWhitespaceArgs(part);
            if (kind === 'USING')
                usingVals.push(...items);
            else
                changingTargets.push(...items);
        }
        const localScope = Object.create(null);
        for (let k = 0; k < form.usingParams.length; k++) {
            localScope[form.usingParams[k]] =
                k < usingVals.length ? this.evalExpression(usingVals[k], callerScope, self) : '';
        }
        for (let k = 0; k < form.changingParams.length; k++) {
            localScope[form.changingParams[k]] =
                k < changingTargets.length ? this.evalExpression(changingTargets[k], callerScope, self) : '';
        }
        const prevCallable = this.currentCallableKey;
        this.currentCallableKey = `form:${formName}`;
        this.pushCallFrame(`FORM ${formName.toUpperCase()}`, 'FORM', line);
        const formPerfStart = performance.now();
        const formStepsStart = this.steps;
        try {
            this.executeNodes(form.body, localScope, self);
        }
        finally {
            this.recordProfiler(`FORM ${formName.toUpperCase()}`, 'FORM', performance.now() - formPerfStart, this.steps - formStepsStart);
            this.popCallFrame();
            this.currentCallableKey = prevCallable;
        }
        for (let k = 0; k < form.changingParams.length; k++) {
            if (k < changingTargets.length) {
                this.assignTarget(changingTargets[k], localScope[form.changingParams[k]], callerScope, self);
            }
        }
    }
    evalCallMethodStatement(t, scope, self) {
        const m = t.match(/^CALL\s+METHOD\s+([\w><\/-]+)(->|=>)([\w~]+)(.*)$/i);
        if (!m)
            throw new Error(`Sintaxis CALL METHOD inválida: ${t}`);
        const target = m[1];
        const op = m[2];
        const methodName = m[3].toLowerCase();
        const rest = (m[4] ?? '').trim();
        const binding = this.parseMethodCallBindings(rest, scope, self);
        const ret = this.dispatchMethodCall(target, op, methodName, binding, scope, self);
        if (binding.receivingTarget) {
            this.assignTarget(binding.receivingTarget, ret, scope, self);
        }
    }
    executeSqlSelect(t, scope, self) {
        const sqlStart = performance.now();
        const isSingle = /^SELECT\s+SINGLE\b/i.test(t);
        const isDistinct = /^SELECT\s+DISTINCT\b/i.test(t);
        const fromMatch = t.match(/\bFROM\s+(\w+)(?:\s+AS\s+(\w+))?/i);
        if (!fromMatch)
            throw new Error(`SELECT requiere cláusula FROM: ${t}`);
        const baseTableName = fromMatch[1].toLowerCase();
        const baseAlias = fromMatch[2]?.toLowerCase();
        if (!(baseTableName in this.db)) {
            const available = Object.keys(this.db)
                .map((k) => k.toUpperCase())
                .join(', ');
            throw new Error(`Tabla o Open CDS View "${String(baseTableName).toUpperCase()}" no existe en el repositorio sintético. Fuentes disponibles: ${available}.`);
        }
        const colsMatch = t.match(/^SELECT\s+(?:SINGLE\s+|DISTINCT\s+)?([\s\S]+?)\s+FROM\b/i);
        const colsRaw = colsMatch ? colsMatch[1].trim() : '*';
        const intoAppending = /\bAPPENDING\s+TABLE\b/i.test(t);
        const intoTableMatch = t.match(/\b(?:INTO|APPENDING)\s+TABLE\s+@?(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
        const intoSingleMatch = !intoTableMatch ? t.match(/\bINTO\s+@?(?:DATA\(\s*(\w+)\s*\)|(\w+))/i) : null;
        const targetVar = (intoTableMatch?.[1] ||
            intoTableMatch?.[2] ||
            intoSingleMatch?.[1] ||
            intoSingleMatch?.[2])?.toLowerCase();
        if (!targetVar)
            throw new Error(`SELECT requiere cláusula INTO [TABLE] @DATA(...): ${t}`);
        // Support INNER JOIN and LEFT [OUTER] JOIN
        const joinMatch = t.match(/\b(LEFT\s+(?:OUTER\s+)?|INNER\s+)?JOIN\s+(\w+)(?:\s+AS\s+(\w+))?\s+ON\s+([\w~]+)\s*=\s*([\w~]+)/i);
        let rows;
        if (joinMatch) {
            const isLeftJoin = Boolean(joinMatch[1] && /^LEFT\b/i.test(joinMatch[1]));
            const joinTable = joinMatch[2].toLowerCase();
            const joinAlias = joinMatch[3]?.toLowerCase() || joinTable;
            if (!(joinTable in this.db)) {
                throw new Error(`Tabla JOIN "${joinTable.toUpperCase()}" no existe en la BD sintética.`);
            }
            const leftKey = joinMatch[4].toLowerCase().split('~').pop();
            const rightKey = joinMatch[5].toLowerCase().split('~').pop();
            const rightSampleCols = this.db[joinTable].length > 0 ? Object.keys(this.db[joinTable][0]) : [];
            rows = [];
            for (const lr of this.db[baseTableName]) {
                let matchedAny = false;
                for (const rr of this.db[joinTable]) {
                    const lv = lr[leftKey] ?? lr[rightKey];
                    const rv = rr[rightKey] ?? rr[leftKey];
                    if (lv !== undefined && rv !== undefined && String(lv) === String(rv)) {
                        matchedAny = true;
                        const combined = { ...rr, ...lr };
                        if (baseAlias) {
                            for (const [k, v] of Object.entries(lr))
                                combined[`${baseAlias}~${k}`] = v;
                        }
                        for (const [k, v] of Object.entries(rr))
                            combined[`${joinAlias}~${k}`] = v;
                        rows.push(combined);
                    }
                }
                if (isLeftJoin && !matchedAny) {
                    const combined = { ...lr };
                    for (const col of rightSampleCols) {
                        if (!(col in combined))
                            combined[col] = '';
                        combined[`${joinAlias}~${col}`] = '';
                    }
                    if (baseAlias) {
                        for (const [k, v] of Object.entries(lr))
                            combined[`${baseAlias}~${k}`] = v;
                    }
                    rows.push(combined);
                }
            }
        }
        else {
            rows = this.db[baseTableName].map((r) => {
                const copy = { ...r };
                if (baseAlias) {
                    for (const [k, v] of Object.entries(r))
                        copy[`${baseAlias}~${k}`] = v;
                }
                return copy;
            });
        }
        // FOR ALL ENTRIES IN @<itab>
        const faeMatch = t.match(/\bFOR\s+ALL\s+ENTRIES\s+IN\s+@?([\w><-]+)\b/i);
        const whereMatch = t.match(/\bWHERE\s+([\s\S]+?)(?=\bGROUP\s+BY\b|\bHAVING\b|\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i);
        const groupByMatch = t.match(/\bGROUP\s+BY\s+([\s\S]+?)(?=\bHAVING\b|\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i);
        const havingMatch = t.match(/\bHAVING\s+([\s\S]+?)(?=\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i);
        const orderMatch = t.match(/\bORDER\s+BY\s+([\w~]+)(?:\s+(ASCENDING|DESCENDING))?/i);
        const limitMatch = t.match(/\bUP\s+TO\s+(\d+)\s+ROWS\b/i);
        if (faeMatch) {
            const driverName = faeMatch[1].toLowerCase();
            const driverTable = this.resolveVariable(faeMatch[1], scope, self);
            if (!Array.isArray(driverTable) || driverTable.length === 0) {
                // Authentic SAP ABAP behavior: FOR ALL ENTRIES with an empty driver table
                // ignores the WHERE clause and reads ALL rows from the database table!
                const warnText = `[AVISO SAP REAL] FOR ALL ENTRIES IN ${driverName.toUpperCase()} ejecutado con tabla vacía: en SAP real se ignora el WHERE y se leen TODAS las filas de ${baseTableName.toUpperCase()} (${rows.length} filas). Protege siempre con: IF ${driverName} IS NOT INITIAL.`;
                this.output.push(warnText);
                this.screen.messages.push({ text: warnText, type: 'W', line: this.currentLine });
            }
            else {
                const cleanWhere = whereMatch ? whereMatch[1].replace(/@(\w+)/g, '$1').trim() : '';
                const matchedMap = new Map();
                for (const drvRow of driverTable) {
                    this.tick(this.currentLine);
                    const drvScope = Object.create(scope);
                    drvScope[driverName] = drvRow;
                    for (const row of rows) {
                        const evalScope = Object.assign(Object.create(drvScope), row);
                        if (!cleanWhere || this.evalCondition(cleanWhere, evalScope, self)) {
                            const key = JSON.stringify(row);
                            if (!matchedMap.has(key))
                                matchedMap.set(key, row);
                        }
                    }
                }
                rows = Array.from(matchedMap.values());
            }
        }
        else if (whereMatch) {
            const cleanWhere = whereMatch[1].replace(/@(\w+)/g, '$1').trim();
            rows = rows.filter((row) => this.evalCondition(cleanWhere, Object.assign(Object.create(scope), row), self));
        }
        const computeSqlAggregate = (fn, colExpr, subset) => {
            const upperFn = fn.toUpperCase();
            const distinctM = colExpr.match(/^DISTINCT\s+([\w~]+)$/i);
            const col = (distinctM ? distinctM[1] : colExpr).toLowerCase();
            if (upperFn === 'COUNT') {
                if (distinctM) {
                    return new Set(subset.map((r) => String(r[col] ?? r[col.split('~').pop()] ?? ''))).size;
                }
                return subset.length;
            }
            if (subset.length === 0)
                return 0;
            const nums = subset.map((r) => Number(r[col] ?? r[col.split('~').pop()] ?? 0));
            if (upperFn === 'SUM')
                return Number(nums.reduce((a, b) => a + b, 0).toFixed(6));
            if (upperFn === 'AVG')
                return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
            if (upperFn === 'MIN')
                return Math.min(...nums);
            if (upperFn === 'MAX')
                return Math.max(...nums);
            return 0;
        };
        // GROUP BY + optional HAVING
        if (groupByMatch) {
            const groupCols = groupByMatch[1]
                .split(/[\s,]+/)
                .map((c) => c.trim().toLowerCase())
                .filter(Boolean);
            const groups = new Map();
            for (const r of rows) {
                const gKey = JSON.stringify(groupCols.map((c) => r[c] ?? r[c.split('~').pop()] ?? ''));
                if (!groups.has(gKey))
                    groups.set(gKey, []);
                groups.get(gKey).push(r);
            }
            const selectedParts = splitTopLevelCommas(colsRaw);
            let groupedRows = [];
            for (const [, gRows] of groups) {
                const outRow = {};
                const first = gRows[0];
                for (const rawPart of selectedParts) {
                    const aggProj = rawPart.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([^)]+)\s*\)(?:\s+AS\s+(\w+))?$/i);
                    if (aggProj) {
                        const dst = (aggProj[3] || aggProj[1]).toLowerCase();
                        outRow[dst] = computeSqlAggregate(aggProj[1], aggProj[2].trim(), gRows);
                    }
                    else {
                        const aliasM = rawPart.match(/^([\w~]+)(?:\s+AS\s+(\w+))?$/i);
                        if (aliasM) {
                            const srcKey = aliasM[1].toLowerCase();
                            const dstKey = (aliasM[2] || srcKey.split('~').pop()).toLowerCase();
                            outRow[dstKey] = first[srcKey] ?? first[srcKey.split('~').pop()] ?? '';
                        }
                    }
                }
                if (havingMatch) {
                    // Replace inline aggregates in HAVING (e.g. COUNT( * ) > 1 or SUM( amount ) > 500)
                    const resolvedHaving = havingMatch[1]
                        .replace(/@(\w+)/g, '$1')
                        .replace(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([^)]+)\s*\)/gi, (_, fn, arg) => String(computeSqlAggregate(fn, String(arg).trim(), gRows)));
                    if (!this.evalCondition(resolvedHaving, Object.assign(Object.create(scope), outRow), self)) {
                        continue;
                    }
                }
                groupedRows.push(outRow);
            }
            if (orderMatch) {
                const col = orderMatch[1].toLowerCase();
                const desc = orderMatch[2]?.toUpperCase() === 'DESCENDING';
                groupedRows.sort((a, b) => {
                    const va = a[col] ?? a[col.split('~').pop()];
                    const vb = b[col] ?? b[col.split('~').pop()];
                    if (typeof va === 'number' && typeof vb === 'number')
                        return desc ? vb - va : va - vb;
                    return desc
                        ? String(vb ?? '').localeCompare(String(va ?? ''))
                        : String(va ?? '').localeCompare(String(vb ?? ''));
                });
            }
            if (limitMatch)
                groupedRows = groupedRows.slice(0, Number(limitMatch[1]));
            if (intoAppending && Array.isArray(scope[targetVar])) {
                scope[targetVar].push(...groupedRows);
            }
            else {
                scope[targetVar] = groupedRows;
            }
            this.sy.subrc = groupedRows.length > 0 ? 0 : 4;
            this.sy.dbcnt = groupedRows.length;
            this.recordSqlTrace('SELECT', baseTableName, groupedRows.length, performance.now() - sqlStart, t);
            return;
        }
        // Aggregate scalar query without GROUP BY: SELECT COUNT( * ) / SUM( col ) / AVG( col ) / MIN( col ) / MAX( col )
        const aggMatch = colsRaw.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([^)]+)\s*\)$/i);
        if (aggMatch) {
            const fn = aggMatch[1].toUpperCase();
            const aggResult = computeSqlAggregate(fn, aggMatch[2].trim(), rows);
            scope[targetVar] = aggResult;
            this.sy.subrc = rows.length > 0 || fn === 'COUNT' ? 0 : 4;
            this.sy.dbcnt = rows.length;
            this.recordSqlTrace('SELECT', baseTableName, rows.length, performance.now() - sqlStart, t);
            return;
        }
        if (orderMatch) {
            const col = orderMatch[1].toLowerCase();
            const desc = orderMatch[2]?.toUpperCase() === 'DESCENDING';
            rows.sort((a, b) => {
                const va = a[col] ?? a[col.split('~').pop()];
                const vb = b[col] ?? b[col.split('~').pop()];
                if (typeof va === 'number' && typeof vb === 'number')
                    return desc ? vb - va : va - vb;
                return desc
                    ? String(vb ?? '').localeCompare(String(va ?? ''))
                    : String(va ?? '').localeCompare(String(vb ?? ''));
            });
        }
        const selectedCols = colsRaw === '*'
            ? null
            : colsRaw
                .split(',')
                .map((c) => c.trim())
                .filter(Boolean);
        if (selectedCols) {
            rows = rows.map((r) => {
                const proj = {};
                for (const rawCol of selectedCols) {
                    const aliasM = rawCol.match(/^([\w~]+)\s+AS\s+(\w+)$/i);
                    const srcKey = (aliasM ? aliasM[1] : rawCol).toLowerCase();
                    const dstKey = (aliasM ? aliasM[2] : srcKey.split('~').pop()).toLowerCase();
                    const val = srcKey in r ? r[srcKey] : r[srcKey.split('~').pop()];
                    if (val !== undefined)
                        proj[dstKey] = val;
                }
                return proj;
            });
        }
        else if (baseAlias) {
            rows = rows.map((r) => {
                const clean = {};
                for (const [k, v] of Object.entries(r)) {
                    if (!k.includes('~'))
                        clean[k] = v;
                }
                return clean;
            });
        }
        if (isDistinct) {
            const seen = new Set();
            rows = rows.filter((r) => {
                const k = JSON.stringify(r);
                if (seen.has(k))
                    return false;
                seen.add(k);
                return true;
            });
        }
        if (limitMatch) {
            rows = rows.slice(0, Number(limitMatch[1]));
        }
        if (isSingle || intoSingleMatch) {
            if (rows.length > 0) {
                scope[targetVar] = rows[0];
                this.sy.subrc = 0;
                this.sy.dbcnt = 1;
            }
            else {
                scope[targetVar] = {};
                this.sy.subrc = 4;
                this.sy.dbcnt = 0;
            }
        }
        else {
            if (intoAppending && Array.isArray(scope[targetVar])) {
                scope[targetVar].push(...rows);
            }
            else {
                scope[targetVar] = rows;
            }
            this.sy.subrc = rows.length > 0 ? 0 : 4;
            this.sy.dbcnt = rows.length;
        }
        this.recordSqlTrace('SELECT', baseTableName, this.sy.dbcnt, performance.now() - sqlStart, t);
    }
    executeSqlInsert(t, scope, self) {
        const sqlStart = performance.now();
        const m = t.match(/^INSERT\s+(\w+)\s+FROM\s+@?([\w><-]+)$/i);
        if (!m)
            throw new Error(`Sintaxis INSERT SQL inválida: ${t}`);
        const tableName = m[1].toLowerCase();
        if (!(tableName in this.db))
            throw new Error(`Tabla sintética desconocida: ${tableName}`);
        const val = this.resolveVariable(m[2], scope, self);
        if (!isPlainRecord(val))
            throw new Error(`INSERT SQL requiere una estructura de registro.`);
        this.db[tableName].push({ ...val });
        this.sy.subrc = 0;
        this.sy.dbcnt = 1;
        this.recordSqlTrace('INSERT', tableName, 1, performance.now() - sqlStart, t);
    }
    executeSqlModify(t, scope, self) {
        const sqlStart = performance.now();
        const m = t.match(/^MODIFY\s+(\w+)\s+FROM\s+@?([\w><-]+)$/i);
        if (!m)
            throw new Error(`Sintaxis MODIFY SQL inválida: ${t}`);
        const tableName = m[1].toLowerCase();
        if (!(tableName in this.db))
            throw new Error(`Tabla sintética desconocida: ${tableName}`);
        const val = this.resolveVariable(m[2], scope, self);
        if (!isPlainRecord(val))
            throw new Error(`MODIFY SQL requiere una estructura de registro.`);
        const pkMap = {
            zlab_orders: 'order_id',
            zlab_products: 'product_id',
            zlab_customers: 'customer_id',
        };
        const pk = pkMap[tableName] || Object.keys(val)[0];
        const pkVal = pk ? val[pk] : undefined;
        const existingIdx = pk && pkVal !== undefined ? this.db[tableName].findIndex((r) => String(r[pk]) === String(pkVal)) : -1;
        if (existingIdx >= 0) {
            this.db[tableName][existingIdx] = { ...this.db[tableName][existingIdx], ...val };
        }
        else {
            this.db[tableName].push({ ...val });
        }
        this.sy.subrc = 0;
        this.sy.dbcnt = 1;
        this.recordSqlTrace('MODIFY', tableName, 1, performance.now() - sqlStart, t);
    }
    executeSqlUpdate(t, scope, self) {
        const sqlStart = performance.now();
        const m = t.match(/^UPDATE\s+(\w+)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
        if (!m)
            throw new Error(`Sintaxis UPDATE SQL inválida: ${t}`);
        const tableName = m[1].toLowerCase();
        if (!(tableName in this.db))
            throw new Error(`Tabla sintética desconocida: ${tableName}`);
        const setRaw = m[2].replace(/@(\w+)/g, '$1');
        const assignments = this.parseNamedArgs(setRaw, scope, self);
        const whereClause = m[3]?.replace(/@(\w+)/g, '$1');
        let updated = 0;
        for (const row of this.db[tableName]) {
            if (!whereClause || this.evalCondition(whereClause, Object.assign(Object.create(scope), row), self)) {
                for (const [col, val] of Object.entries(assignments)) {
                    row[col] = val;
                }
                updated++;
            }
        }
        this.sy.dbcnt = updated;
        this.sy.subrc = updated > 0 ? 0 : 4;
        this.recordSqlTrace('UPDATE', tableName, updated, performance.now() - sqlStart, t);
    }
    executeSqlDelete(t, scope, self) {
        const sqlStart = performance.now();
        const m = t.match(/^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
        if (!m)
            throw new Error(`Sintaxis DELETE SQL inválida: ${t}`);
        const tableName = m[1].toLowerCase();
        if (!(tableName in this.db))
            throw new Error(`Tabla sintética desconocida: ${tableName}`);
        const whereClause = m[2]?.replace(/@(\w+)/g, '$1');
        const before = this.db[tableName].length;
        if (whereClause) {
            this.db[tableName] = this.db[tableName].filter((row) => !this.evalCondition(whereClause, Object.assign(Object.create(scope), row), self));
        }
        else {
            this.db[tableName] = [];
        }
        const deleted = before - this.db[tableName].length;
        this.sy.dbcnt = deleted;
        this.sy.subrc = deleted > 0 ? 0 : 4;
        this.recordSqlTrace('DELETE', tableName, deleted, performance.now() - sqlStart, t);
    }
    // ============================================================================
    // SE91 MESSAGE CLASS RESOLVER, PFCG AUTHORITY-CHECK & RAP EML EXECUTORS
    // ============================================================================
    formatMessageTemplate(className, number, withValues) {
        const clsUpper = className.trim().toUpperCase();
        const numPad = number.trim().replace(/\D/g, '').padStart(3, '0').slice(-3);
        const msgClass = this.messageClasses.find((c) => c.name.toUpperCase() === clsUpper);
        const entry = msgClass?.messages.find((m) => m.number === numPad);
        let template = entry ? entry.text : `Mensaje ${clsUpper} ${numPad}${withValues.length ? ': ' + withValues.join(' ') : ''}`;
        // Replace numbered placeholders &1..&4 first
        for (let i = 0; i < 4; i++) {
            const val = withValues[i] ?? '';
            template = template.replace(new RegExp(`&${i + 1}`, 'g'), val);
        }
        // Replace remaining positional '&' placeholders sequentially
        let posIdx = 0;
        template = template.replace(/&(?!\d)/g, () => withValues[posIdx++] ?? '');
        return template.trim();
    }
    executeMessageStatement(t, scope, self, line) {
        let working = t.trim();
        let intoTarget = null;
        const intoM = working.match(/\s+INTO\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
        if (intoM) {
            intoTarget = (intoM[1] || intoM[2]).trim();
            working = working.slice(0, intoM.index).trim();
        }
        let msgType = 'I';
        let msgText = '';
        // Form 1: MESSAGE ID <cls> TYPE <t> NUMBER <nnn> [WITH v1 v2 v3 v4]
        const idMatch = working.match(/^MESSAGE\s+ID\s+(.+?)\s+TYPE\s+(.+?)\s+NUMBER\s+(.+?)(?:\s+WITH\s+([\s\S]+))?$/i);
        // Form 2: MESSAGE <t><nnn>(<cls>) [WITH v1 v2 v3 v4]
        const shortMatch = !idMatch
            ? working.match(/^MESSAGE\s+([SIWEA])(\d{3})\(\s*(\w+)\s*\)(?:\s+WITH\s+([\s\S]+))?$/i)
            : null;
        if (idMatch) {
            const clsVal = String(this.evalExpression(idMatch[1], scope, self) ?? '');
            const rawType = String(this.evalExpression(idMatch[2], scope, self) ?? 'I').toUpperCase();
            msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I');
            const numVal = String(this.evalExpression(idMatch[3], scope, self) ?? '000');
            const withArgs = idMatch[4]
                ? this.splitWhitespaceArgs(idMatch[4]).map((a) => formatValueForOutput(this.evalExpression(a, scope, self)))
                : [];
            msgText = this.formatMessageTemplate(clsVal, numVal, withArgs);
        }
        else if (shortMatch) {
            const rawType = shortMatch[1].toUpperCase();
            msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I');
            const numVal = shortMatch[2];
            const clsVal = shortMatch[3];
            const withArgs = shortMatch[4]
                ? this.splitWhitespaceArgs(shortMatch[4]).map((a) => formatValueForOutput(this.evalExpression(a, scope, self)))
                : [];
            msgText = this.formatMessageTemplate(clsVal, numVal, withArgs);
        }
        else {
            const textMatch = working.match(/^MESSAGE\s+(.+?)\s+TYPE\s+(.+)$/i);
            if (!textMatch) {
                throw new Error(`Sintaxis MESSAGE no reconocida (línea ${line}): ${t}`);
            }
            msgText = formatValueForOutput(this.evalExpression(textMatch[1], scope, self));
            const rawType = String(this.evalExpression(textMatch[2], scope, self) ?? 'I').toUpperCase();
            msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I');
        }
        if (intoTarget) {
            if (intoM?.[1]) {
                scope[intoTarget.toLowerCase()] = msgText;
            }
            else {
                this.assignTarget(intoTarget, msgText, scope, self);
            }
            this.sy.subrc = 0;
            return;
        }
        this.screen.messages.push({ text: msgText, type: msgType, line });
        this.output.push(`[MESSAGE ${msgType}] ${msgText}`);
        if (msgType === 'E' || msgType === 'A') {
            this.haltProgram = true;
        }
    }
    executeAuthorityCheck(t, scope, self, line) {
        const objM = t.match(/^AUTHORITY-CHECK\s+OBJECT\s+('[^']+'|\w+)([\s\S]*)$/i);
        if (!objM) {
            throw new Error(`Sintaxis AUTHORITY-CHECK inválida (línea ${line}): ${t}`);
        }
        const rawObj = objM[1].startsWith("'")
            ? objM[1].slice(1, -1)
            : String(this.evalExpression(objM[1], scope, self) ?? '');
        const objName = rawObj.trim().toUpperCase();
        const rest = objM[2] || '';
        // Parse all ID <field> (FIELD <val> | DUMMY) pairs
        const idPairs = [];
        const idRx = /\bID\s+('[^']+'|\w+)\s+(?:(DUMMY)|FIELD\s+('[^']+'|[\w><-]+(?:\([^)]*\))?))/gi;
        let m;
        while ((m = idRx.exec(rest)) !== null) {
            const fRaw = m[1].startsWith("'") ? m[1].slice(1, -1) : String(this.evalExpression(m[1], scope, self) ?? '');
            const fName = fRaw.trim().toUpperCase();
            if (m[2]) {
                idPairs.push({ field: fName, dummy: true });
            }
            else {
                const vRaw = m[3].startsWith("'") ? m[3].slice(1, -1) : String(this.evalExpression(m[3], scope, self) ?? '');
                idPairs.push({ field: fName, value: vRaw.trim().toUpperCase(), dummy: false });
            }
        }
        const profile = this.authProfile;
        const rule = profile.rules.find((r) => r.objectName.toUpperCase() === objName);
        const checkedSummary = idPairs
            .map((p) => (p.dummy ? `${p.field}=DUMMY` : `${p.field}=${p.value ?? ''}`))
            .join(', ');
        let subrc = 0;
        let reason = `Autorizado por perfil ${profile.id}`;
        if (!rule) {
            subrc = 12;
            reason = `Objeto ${objName} no asignado al perfil ${profile.id} (sy-subrc = 12)`;
        }
        else {
            for (const pair of idPairs) {
                if (pair.dummy)
                    continue;
                const allowed = rule.fields[pair.field];
                if (!allowed || allowed.length === 0) {
                    subrc = 4;
                    reason = `Campo ${pair.field} sin valores asignados en ${objName} para ${profile.id}`;
                    break;
                }
                const ok = allowed.includes('*') || allowed.includes(pair.value ?? '');
                if (!ok) {
                    subrc = 4;
                    reason = `Valor ${pair.field}='${pair.value ?? ''}' denegado (permitido: ${allowed.join(', ')})`;
                    break;
                }
            }
        }
        this.sy.subrc = subrc;
        if (this.authTrace.length < 100) {
            this.authTrace.push({
                id: this.authTrace.length + 1,
                line,
                timestamp: new Date().toISOString(),
                profileId: profile.id,
                objectName: objName,
                checkedFields: checkedSummary || '(sin campos)',
                sySubrc: subrc,
                status: subrc === 0 ? 'OK' : 'DENIED',
                reason,
            });
        }
    }
    resolveEmlTarget(entityName) {
        const lower = entityName.trim().toLowerCase();
        const bdef = this.bdefs.find((b) => b.active && (b.entityName.toLowerCase() === lower || b.persistentTable.toLowerCase() === lower));
        const tableName = bdef ? bdef.persistentTable.toLowerCase() : lower;
        if (!(tableName in this.db)) {
            throw new Error(`Entidad RAP "${entityName.toUpperCase()}" (tabla ${tableName.toUpperCase()}) no encontrada en BD sintética.`);
        }
        const pkField = tableName === 'zlab_orders'
            ? 'order_id'
            : tableName === 'zlab_products'
                ? 'product_id'
                : tableName === 'zlab_customers'
                    ? 'customer_id'
                    : Object.keys(this.db[tableName][0] || { id: '' })[0];
        return { bdef, tableName, pkField };
    }
    executeEmlRead(t, scope, self) {
        const t0 = performance.now();
        const m = t.match(/^READ\s+ENTITIES\s+OF\s+(\w+)(?:\s+IN\s+LOCAL\s+MODE)?\s+ENTITY\s+(\w+)\s+(ALL\s+FIELDS|FIELDS\s*\(([^)]*)\))\s+WITH\s+([\s\S]+?)\s+RESULT\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))(?:\s+FAILED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+)))?$/i);
        if (!m) {
            throw new Error(`Sintaxis READ ENTITIES inválida (línea ${this.currentLine}): ${t}`);
        }
        const entityName = m[1].toLowerCase();
        const fieldsListRaw = m[4];
        const keysExpr = m[5].trim();
        const resultVar = (m[6] || m[7]).toLowerCase();
        const failedVar = (m[8] || m[9])?.toLowerCase();
        const { tableName, pkField } = this.resolveEmlTarget(entityName);
        const keysVal = this.evalExpression(keysExpr, scope, self);
        const keyRows = Array.isArray(keysVal) ? keysVal : isPlainRecord(keysVal) ? [keysVal] : [];
        const projCols = fieldsListRaw
            ? fieldsListRaw
                .split(/[\s,]+/)
                .map((c) => c.trim().toLowerCase())
                .filter(Boolean)
            : null;
        const results = [];
        const failed = [];
        const sourceRows = this.db[tableName] || [];
        if (keyRows.length === 0) {
            for (const row of sourceRows) {
                results.push({ ...row });
            }
        }
        else {
            for (const kRow of keyRows) {
                if (!isPlainRecord(kRow))
                    continue;
                const kVal = kRow[pkField] ?? Object.values(kRow)[0];
                const found = sourceRows.find((r) => String(r[pkField]) === String(kVal));
                if (found) {
                    if (projCols) {
                        const proj = { [pkField]: found[pkField] };
                        for (const col of projCols) {
                            if (col in found)
                                proj[col] = found[col];
                        }
                        results.push(proj);
                    }
                    else {
                        results.push({ ...found });
                    }
                }
                else {
                    failed.push({ [pkField]: String(kVal ?? ''), fail_cause: 'NOT_FOUND' });
                }
            }
        }
        scope[resultVar] = results;
        if (failedVar)
            scope[failedVar] = failed;
        this.sy.dbcnt = results.length;
        this.sy.subrc = results.length > 0 ? 0 : 4;
        this.recordSqlTrace('EML', entityName, results.length, performance.now() - t0, t);
    }
    executeEmlModify(t, scope, self) {
        const t0 = performance.now();
        // Extract optional trailing RESULT / MAPPED / FAILED / REPORTED clauses
        let body = t.trim();
        const extractClause = (kw) => {
            const rx = new RegExp(`\\s+${kw}\\s+(?:DATA\\(\\s*(\\w+)\\s*\\)|(\\w+))(?=\\s+(?:RESULT|MAPPED|FAILED|REPORTED)\\b|$)`, 'i');
            const cm = body.match(rx);
            if (!cm)
                return undefined;
            body = (body.slice(0, cm.index) + body.slice((cm.index ?? 0) + cm[0].length)).trim();
            return (cm[1] || cm[2]).toLowerCase();
        };
        const reportedVar = extractClause('REPORTED');
        const failedVar = extractClause('FAILED');
        const mappedVar = extractClause('MAPPED');
        const resultVar = extractClause('RESULT');
        const headM = body.match(/^MODIFY\s+ENTITIES\s+OF\s+(\w+)(?:\s+IN\s+LOCAL\s+MODE)?\s+ENTITY\s+(\w+)\s+([\s\S]+)$/i);
        if (!headM) {
            throw new Error(`Sintaxis MODIFY ENTITIES inválida (línea ${this.currentLine}): ${t}`);
        }
        const entityName = headM[1].toLowerCase();
        const opClause = headM[3].trim();
        const { bdef, tableName, pkField } = this.resolveEmlTarget(entityName);
        const mapped = [];
        const failed = [];
        const reported = [];
        const actionResults = [];
        let affected = 0;
        const createM = opClause.match(/^CREATE(?:\s+AUTO\s+FILL\s+CID)?(?:\s+FIELDS\s*\([^)]*\))?\s+WITH\s+([\s\S]+)$/i);
        const updateM = !createM ? opClause.match(/^UPDATE(?:\s+FIELDS\s*\([^)]*\))?\s+WITH\s+([\s\S]+)$/i) : null;
        const deleteM = !createM && !updateM ? opClause.match(/^DELETE\s+FROM\s+([\s\S]+)$/i) : null;
        const execM = !createM && !updateM && !deleteM ? opClause.match(/^EXECUTE\s+(\w+)\s+FROM\s+([\s\S]+)$/i) : null;
        if (createM) {
            if (bdef && !bdef.operations.includes('create')) {
                throw new Error(`BDEF ${bdef.name.toUpperCase()} no permite operación CREATE.`);
            }
            const val = this.evalExpression(createM[1], scope, self);
            const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
            for (const r of rows) {
                if (!isPlainRecord(r))
                    continue;
                const rec = {};
                for (const [k, v] of Object.entries(r)) {
                    if (k === '%cid' || k === '%control')
                        continue;
                    rec[k.toLowerCase()] = v;
                }
                if (bdef?.validations.includes('validateAmount') && 'net_amount' in rec && Number(rec.net_amount) <= 0) {
                    failed.push({ [pkField]: String(rec[pkField] ?? ''), fail_cause: 'VALIDATION_FAILED' });
                    reported.push({
                        [pkField]: String(rec[pkField] ?? ''),
                        severity: 'E',
                        message: this.formatMessageTemplate('ZLAB_MSG', '003', [String(rec.net_amount)]),
                    });
                    continue;
                }
                if (!rec[pkField]) {
                    rec[pkField] = `ORD-${Math.floor(2000 + this.steps % 7900)}`;
                }
                if (tableName === 'zlab_orders') {
                    if (!rec.customer_id)
                        rec.customer_id = 'CUST-01';
                    if (!rec.product_id)
                        rec.product_id = 'PRD-100';
                    if (!rec.quantity)
                        rec.quantity = 1;
                    if (!rec.currency)
                        rec.currency = 'EUR';
                    if (!rec.status)
                        rec.status = 'PENDING';
                    if (!rec.created_on)
                        rec.created_on = new Date().toISOString().slice(0, 10);
                }
                const existingIdx = this.db[tableName].findIndex((x) => String(x[pkField]) === String(rec[pkField]));
                if (existingIdx >= 0)
                    this.db[tableName][existingIdx] = rec;
                else
                    this.db[tableName].push(rec);
                mapped.push({ [pkField]: rec[pkField], cid: String(r['%cid'] ?? '') });
                affected++;
            }
        }
        else if (updateM) {
            if (bdef && !bdef.operations.includes('update')) {
                throw new Error(`BDEF ${bdef.name.toUpperCase()} no permite operación UPDATE.`);
            }
            const val = this.evalExpression(updateM[1], scope, self);
            const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
            for (const r of rows) {
                if (!isPlainRecord(r))
                    continue;
                const keyVal = String(r[pkField] ?? '');
                const existingIdx = this.db[tableName].findIndex((x) => String(x[pkField]) === keyVal);
                if (existingIdx < 0) {
                    failed.push({ [pkField]: keyVal, fail_cause: 'NOT_FOUND' });
                    reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '006', [entityName.toUpperCase(), keyVal]) });
                    continue;
                }
                const merged = { ...this.db[tableName][existingIdx] };
                for (const [k, v] of Object.entries(r)) {
                    if (k.startsWith('%'))
                        continue;
                    merged[k.toLowerCase()] = v;
                }
                if (bdef?.validations.includes('validateAmount') && 'net_amount' in merged && Number(merged.net_amount) <= 0) {
                    failed.push({ [pkField]: keyVal, fail_cause: 'VALIDATION_FAILED' });
                    reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '003', [String(merged.net_amount)]) });
                    continue;
                }
                this.db[tableName][existingIdx] = merged;
                affected++;
            }
        }
        else if (deleteM) {
            if (bdef && !bdef.operations.includes('delete')) {
                throw new Error(`BDEF ${bdef.name.toUpperCase()} no permite operación DELETE.`);
            }
            const val = this.evalExpression(deleteM[1], scope, self);
            const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
            for (const r of rows) {
                if (!isPlainRecord(r))
                    continue;
                const keyVal = String(r[pkField] ?? Object.values(r)[0] ?? '');
                const before = this.db[tableName].length;
                this.db[tableName] = this.db[tableName].filter((x) => String(x[pkField]) !== keyVal);
                if (this.db[tableName].length < before) {
                    affected++;
                }
                else {
                    failed.push({ [pkField]: keyVal, fail_cause: 'NOT_FOUND' });
                }
            }
        }
        else if (execM) {
            const actName = execM[1];
            if (bdef && !bdef.actions.some((a) => a.toLowerCase() === actName.toLowerCase())) {
                throw new Error(`Acción RAP "${actName}" no declarada en BDEF ${bdef.name.toUpperCase()}.`);
            }
            const val = this.evalExpression(execM[2], scope, self);
            const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
            for (const r of rows) {
                if (!isPlainRecord(r))
                    continue;
                const keyVal = String(r[pkField] ?? Object.values(r)[0] ?? '');
                const existingIdx = this.db[tableName].findIndex((x) => String(x[pkField]) === keyVal);
                if (existingIdx < 0) {
                    failed.push({ [pkField]: keyVal, fail_cause: 'NOT_FOUND' });
                    reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '006', [entityName.toUpperCase(), keyVal]) });
                    continue;
                }
                const rec = { ...this.db[tableName][existingIdx] };
                if (actName.toLowerCase() === 'approveorder') {
                    if (bdef?.validations.includes('validateAmount') && Number(rec.net_amount) <= 0) {
                        failed.push({ [pkField]: keyVal, fail_cause: 'VALIDATION_FAILED' });
                        reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '003', [String(rec.net_amount)]) });
                        continue;
                    }
                    rec.status = 'APPROVED';
                    reported.push({ [pkField]: keyVal, severity: 'S', message: this.formatMessageTemplate('ZLAB_MSG', '004', [keyVal, actName]) });
                }
                else if (actName.toLowerCase() === 'cancelorder') {
                    rec.status = 'CANCELLED';
                    reported.push({ [pkField]: keyVal, severity: 'S', message: this.formatMessageTemplate('ZLAB_MSG', '005', [keyVal, this.sy.uname]) });
                }
                else {
                    rec.status = actName.toUpperCase().slice(0, 12);
                }
                this.db[tableName][existingIdx] = rec;
                actionResults.push(rec);
                affected++;
            }
        }
        else {
            throw new Error(`Operación MODIFY ENTITIES no soportada (usa CREATE, UPDATE, DELETE o EXECUTE): ${opClause}`);
        }
        if (mappedVar)
            scope[mappedVar] = mapped;
        if (failedVar)
            scope[failedVar] = failed;
        if (reportedVar)
            scope[reportedVar] = reported;
        if (resultVar)
            scope[resultVar] = actionResults;
        this.sy.dbcnt = affected;
        this.sy.subrc = failed.length === 0 ? 0 : 4;
        this.recordSqlTrace('EML', entityName, affected, performance.now() - t0, t);
    }
    assignTarget(target, val, scope, self) {
        const clean = target.trim();
        // Data reference dereference: lr_ref->* or lr_ref->*-field
        const drefFieldM = clean.match(/^(.+?)->\*(?:-(\w+))?$/);
        if (drefFieldM) {
            const refObj = this.resolveVariable(drefFieldM[1].trim(), scope, self);
            if (!isDataRef(refObj)) {
                throw new Error(`Referencia de datos no asignada: ${clean} (línea ${this.currentLine}).`);
            }
            if (drefFieldM[2]) {
                const cur = refObj.get();
                if (isPlainRecord(cur)) {
                    cur[drefFieldM[2].toLowerCase()] = val;
                }
                else {
                    refObj.set({ [drefFieldM[2].toLowerCase()]: val });
                }
            }
            else {
                refObj.set(val);
            }
            return;
        }
        // Object attribute: me->mv_x or lo_obj->mv_x
        if (clean.includes('->')) {
            const idx = clean.lastIndexOf('->');
            const objExpr = clean.slice(0, idx).trim();
            const attr = clean.slice(idx + 2).trim().toLowerCase();
            const obj = objExpr.toLowerCase() === 'me' ? self : this.resolveVariable(objExpr, scope, self);
            if (isAbapObject(obj)) {
                obj.attrs[attr] = val;
                return;
            }
        }
        // Static class attribute: zcl_foo=>sv_count
        if (clean.includes('=>')) {
            const [clsName, attr] = clean.split('=>');
            const def = this.classes[clsName.trim().toLowerCase()];
            if (def) {
                def.staticAttrs[attr.trim().toLowerCase()] = val;
                return;
            }
        }
        // Field-symbol assignment: <fs> or <fs>-field
        const fsFieldMatch = clean.match(/^<(\w+)>(?:-(\w+))?$/);
        if (fsFieldMatch) {
            const fsKey = `<${fsFieldMatch[1].toLowerCase()}>`;
            const ref = scope[fsKey];
            if (!isFieldSymbol(ref) || !ref.assigned) {
                throw new Error(`Field-symbol ${fsKey.toUpperCase()} no está asignado (línea ${this.currentLine}).`);
            }
            if (fsFieldMatch[2]) {
                const cur = ref.get();
                if (isPlainRecord(cur)) {
                    cur[fsFieldMatch[2].toLowerCase()] = val;
                    return;
                }
            }
            else {
                ref.set(val);
                return;
            }
        }
        // Struct field access: ls_row-field
        if (clean.includes('-')) {
            const dashIdx = clean.indexOf('-');
            const base = clean.slice(0, dashIdx).toLowerCase();
            const field = clean.slice(dashIdx + 1).toLowerCase();
            const staticNames = scope['__staticNames__'];
            const staticBucket = scope['__staticBucket__'];
            if (staticNames?.has(base) && staticBucket) {
                if (!isPlainRecord(staticBucket[base]))
                    staticBucket[base] = {};
                staticBucket[base][field] = val;
                return;
            }
            if (base in scope) {
                if (!isPlainRecord(scope[base]))
                    scope[base] = {};
                scope[base][field] = val;
                return;
            }
            if (self && base in self.attrs) {
                if (!isPlainRecord(self.attrs[base]))
                    self.attrs[base] = {};
                self.attrs[base][field] = val;
                return;
            }
            scope[base] = { [field]: val };
            return;
        }
        const key = clean.toLowerCase();
        const staticNames = scope['__staticNames__'];
        const staticBucket = scope['__staticBucket__'];
        if (staticNames?.has(key) && staticBucket) {
            staticBucket[key] = val;
            return;
        }
        // If inside an instance method and key is an instance attribute (not shadowed by local var), update instance attr!
        if (self && !(key in scope) && key in self.attrs) {
            self.attrs[key] = val;
            return;
        }
        scope[key] = val;
    }
    resolveVariable(expr, scope, self) {
        const clean = expr.trim();
        const lower = clean.toLowerCase();
        if (lower === 'abap_true')
            return true;
        if (lower === 'abap_false')
            return false;
        if (lower === 'abap_undefined')
            return '-';
        if (lower === 'space')
            return ' ';
        if (lower === 'me')
            return self;
        // Substring offset/length access: var+off(len), var+off, var(len)
        const offsetMatch = clean.match(/^([a-zA-Z_<][\w><-]*)(?:\+([^(]+?))?(?:\(([^)]+)\))$/);
        const offsetOnlyMatch = !offsetMatch ? clean.match(/^([a-zA-Z_<][\w><-]*)\+([^\s+]+)$/) : null;
        if (offsetMatch && (offsetMatch[2] !== undefined || offsetMatch[3] !== undefined)) {
            const baseVal = this.resolveVariable(offsetMatch[1], scope, self);
            if (baseVal !== undefined) {
                const str = formatValueForOutput(baseVal);
                const off = offsetMatch[2] !== undefined ? Number(this.evalExpression(offsetMatch[2], scope, self)) : 0;
                const len = offsetMatch[3] !== undefined ? Number(this.evalExpression(offsetMatch[3], scope, self)) : str.length - off;
                if (off < 0 || len < 0 || off > str.length) {
                    throw new AbapException('cx_sy_range_out_of_bounds', `Offset/longitud fuera de rango en ${clean}.`);
                }
                return str.substring(off, off + len);
            }
        }
        if (offsetOnlyMatch) {
            const baseVal = this.resolveVariable(offsetOnlyMatch[1], scope, self);
            if (baseVal !== undefined) {
                const str = formatValueForOutput(baseVal);
                const off = Number(this.evalExpression(offsetOnlyMatch[2], scope, self));
                if (off < 0 || off > str.length) {
                    throw new AbapException('cx_sy_range_out_of_bounds', `Offset fuera de rango en ${clean}.`);
                }
                return str.substring(off);
            }
        }
        if (lower.startsWith('sy-')) {
            const k = lower.slice(3);
            return this.sy[k] ?? '';
        }
        // Standard clean-room public utility constants
        if (lower.startsWith('cl_abap_char_utilities=>')) {
            const cName = lower.slice('cl_abap_char_utilities=>'.length);
            if (cName === 'newline')
                return '\n';
            if (cName === 'cr_lf')
                return '\r\n';
            if (cName === 'horizontal_tab')
                return '\t';
            if (cName === 'backspace')
                return '\b';
            if (cName === 'form_feed')
                return '\f';
            if (cName === 'vertical_tab')
                return '\v';
        }
        if (lower.startsWith('cl_abap_format=>')) {
            const fName = lower.slice('cl_abap_format=>'.length);
            if (fName === 'e_html_text' || fName === 'e_html_attr')
                return 'HTML';
            if (fName === 'e_xml_text' || fName === 'e_xml_attr')
                return 'XML';
            if (fName === 'e_json_string')
                return 'JSON';
            if (fName === 'e_url' || fName === 'e_url_full' || fName === 'e_uri')
                return 'URL';
            if (fName === 'e_string_ml')
                return 'STRING_ML';
        }
        if (lower.startsWith('cl_abap_math=>')) {
            const mName = lower.slice('cl_abap_math=>'.length);
            if (mName === 'min_int4')
                return -2147483648;
            if (mName === 'max_int4')
                return 2147483647;
            if (mName === 'min_int2')
                return -32768;
            if (mName === 'max_int2')
                return 32767;
            if (mName === 'min_int1')
                return 0;
            if (mName === 'max_int1')
                return 255;
        }
        // Data reference dereference: lr_ref->* or lr_ref->*-field
        const drefReadM = clean.match(/^(.+?)->\*(?:-(\w+))?$/);
        if (drefReadM) {
            const refObj = this.resolveVariable(drefReadM[1].trim(), scope, self);
            if (isDataRef(refObj)) {
                const inner = refObj.get();
                if (drefReadM[2])
                    return isPlainRecord(inner) ? inner[drefReadM[2].toLowerCase()] : undefined;
                return inner;
            }
            return undefined;
        }
        // Field-symbol lookup: <fs> or <fs>-field
        const fsMatch = clean.match(/^<(\w+)>(?:-(\w+))?$/);
        if (fsMatch) {
            const fsKey = `<${fsMatch[1].toLowerCase()}>`;
            const ref = scope[fsKey] ?? this.globalScope[fsKey];
            if (!isFieldSymbol(ref) || !ref.assigned)
                return undefined;
            const base = ref.get();
            if (fsMatch[2]) {
                if (isAbapGroup(base) && isPlainRecord(base.key))
                    return base.key[fsMatch[2].toLowerCase()];
                return isPlainRecord(base) ? base[fsMatch[2].toLowerCase()] : undefined;
            }
            return base;
        }
        // Object attribute access: lo_obj->mv_attr or me->mv_attr
        if (clean.includes('->')) {
            const idx = clean.lastIndexOf('->');
            const lhs = clean.slice(0, idx).trim();
            const attr = clean.slice(idx + 2).trim().toLowerCase();
            const obj = lhs.toLowerCase() === 'me' ? self : this.resolveVariable(lhs, scope, self);
            if (isAbapObject(obj)) {
                return obj.attrs[attr];
            }
            return undefined;
        }
        // Static attribute access: zcl_foo=>mc_rate
        if (clean.includes('=>')) {
            const [clsName, attr] = clean.split('=>');
            const def = this.classes[clsName.trim().toLowerCase()];
            if (def)
                return def.staticAttrs[attr.trim().toLowerCase()];
            return undefined;
        }
        // Table expression: lt_orders[ 1 ] or lt_orders[ 1 ]-order_id or lt_orders[ sku = 'A' ]-precio
        const tabIdxMatch = clean.match(/^(\w+)\[\s*(.+?)\s*\](?:-(\w+))?$/);
        if (tabIdxMatch) {
            const found = this.lookupTableExpression(tabIdxMatch[1], tabIdxMatch[2], scope, self);
            if (found.index >= 0) {
                const row = found.row;
                if (tabIdxMatch[3] && isPlainRecord(row))
                    return row[tabIdxMatch[3].toLowerCase()];
                return row;
            }
            throw new AbapException('cx_sy_itab_line_not_found', `Línea no encontrada en tabla interna ${tabIdxMatch[1].toUpperCase()} (${tabIdxMatch[2]}).`);
        }
        // Struct or Group field access: ls_item-amount / ls_grp-status
        if (clean.includes('-')) {
            const dashIdx = clean.indexOf('-');
            const base = clean.slice(0, dashIdx);
            const field = clean.slice(dashIdx + 1).toLowerCase();
            const obj = this.resolveVariable(base, scope, self);
            if (isAbapGroup(obj)) {
                if (isPlainRecord(obj.key))
                    return obj.key[field];
                return undefined;
            }
            if (isPlainRecord(obj))
                return obj[field];
        }
        const staticNames = scope['__staticNames__'];
        const staticBucket = scope['__staticBucket__'];
        if (staticNames?.has(lower) && staticBucket && lower in staticBucket) {
            return unwrapValue(staticBucket[lower]);
        }
        if (lower in scope)
            return unwrapValue(scope[lower]);
        if (self && lower in self.attrs)
            return unwrapValue(self.attrs[lower]);
        if (lower in this.globalScope)
            return unwrapValue(this.globalScope[lower]);
        return undefined;
    }
    lookupTableExpression(tableName, keyExpr, scope, self) {
        const arr = this.resolveVariable(tableName, scope, self);
        if (!Array.isArray(arr)) {
            throw new Error(`${tableName.toUpperCase()} no es una tabla interna.`);
        }
        const trimmedKey = keyExpr.trim();
        if (findTopLevelChar(trimmedKey, '=') >= 0) {
            const condNorm = trimmedKey.replace(/\s+(?=\w+\s*=)/g, ' AND ');
            const idx = arr.findIndex((row) => isPlainRecord(row) && this.evalCondition(condNorm, Object.assign(Object.create(scope), row), self));
            return idx >= 0 ? { index: idx + 1, row: arr[idx] } : { index: -1, row: undefined };
        }
        const idx = Number(this.evalExpression(trimmedKey, scope, self)) - 1;
        if (idx >= 0 && idx < arr.length) {
            return { index: idx + 1, row: arr[idx] };
        }
        return { index: -1, row: undefined };
    }
    evalExpression(raw, scope, self) {
        const expr = raw.trim();
        if (!expr)
            return '';
        // Parenthesized expression
        if (expr.startsWith('(') && expr.endsWith(')') && this.isBalancedWrapper(expr, '(', ')')) {
            return this.evalExpression(expr.slice(1, -1), scope, self);
        }
        // String template: |Hola { lv_name }|
        if (expr.startsWith('|') && expr.endsWith('|') && this.isSingleStringTemplate(expr)) {
            return this.evalStringTemplate(expr.slice(1, -1), scope, self);
        }
        // Single-quoted or backtick literal
        if (expr.startsWith("'") && expr.endsWith("'") && this.isSingleQuotedLiteral(expr)) {
            return expr.slice(1, -1).replace(/''/g, "'");
        }
        if (expr.startsWith('`') && expr.endsWith('`') && this.isSingleBacktickLiteral(expr)) {
            return expr.slice(1, -1).replace(/``/g, '`');
        }
        // COND #( [LET ... IN] WHEN ... THEN ... ELSE ... )
        if (/^COND\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalCondExpression(expr, scope, self);
        }
        // SWITCH #( [LET ... IN] val WHEN ... THEN ... ELSE ... )
        if (/^SWITCH\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalSwitchExpression(expr, scope, self);
        }
        // REDUCE #( [LET ... IN] INIT ... FOR ... NEXT ... )
        if (/^REDUCE\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalReduceExpression(expr, scope, self);
        }
        // FILTER #( lt WHERE ... )
        if (/^FILTER\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalFilterExpression(expr, scope, self);
        }
        // CONV type( [LET ... IN] expr )
        if (/^CONV\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalConvExpression(expr, scope, self);
        }
        // EXACT type( expr ) — lossless conversion
        if (/^EXACT\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalExactExpression(expr, scope, self);
        }
        // CAST type( expr ) — runtime checked object downcast/upcast
        if (/^CAST\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalCastExpression(expr, scope, self);
        }
        // REF #( var ) / REF type( var ) — create DataRef
        if (/^REF\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalRefExpression(expr, scope, self);
        }
        // CORRESPONDING #( [BASE ( ... )] src [MAPPING ...] [EXCEPT ...] )
        if (/^CORRESPONDING\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalCorrespondingExpression(expr, scope, self);
        }
        // VALUE #( [LET ... IN] ... )
        if (/^VALUE\s+(?:#|\w+)\s*\(/i.test(expr) && expr.endsWith(')') && this.isBalancedCallSuffix(expr)) {
            return this.evalValueExpression(expr, scope, self);
        }
        // String concatenation &&
        const concatParts = this.splitTopLevelOperator(expr, '&&');
        if (concatParts.length > 1) {
            return concatParts.map((p) => String(this.evalExpression(p, scope, self) ?? '')).join('');
        }
        // Bitwise operators: BIT-OR, BIT-XOR, BIT-AND, BIT-NOT
        for (const bitOp of ['BIT-OR', 'BIT-XOR', 'BIT-AND']) {
            const bParts = splitTopLevelKeywordStatic(expr, bitOp);
            if (bParts.length > 1) {
                let acc = this.evalExpression(bParts[0], scope, self);
                for (let k = 1; k < bParts.length; k++) {
                    acc = this.applyBitwiseBinary(bitOp, acc, this.evalExpression(bParts[k], scope, self));
                }
                return acc;
            }
        }
        if (/^BIT-NOT\s+/i.test(expr)) {
            const operand = this.evalExpression(expr.replace(/^BIT-NOT\s+/i, ''), scope, self);
            return this.applyBitwiseNot(operand);
        }
        // Arithmetic + and - (lowest arithmetic precedence)
        const addSplit = this.splitRightmostAddSub(expr);
        if (addSplit) {
            const left = Number(this.evalExpression(addSplit.left, scope, self));
            const right = Number(this.evalExpression(addSplit.right, scope, self));
            return addSplit.op === '+' ? left + right : left - right;
        }
        // Arithmetic *, /, DIV, MOD
        const mulSplit = this.splitRightmostMulDiv(expr);
        if (mulSplit) {
            const left = Number(this.evalExpression(mulSplit.left, scope, self));
            const right = Number(this.evalExpression(mulSplit.right, scope, self));
            if ((mulSplit.op === '/' || mulSplit.op === 'DIV' || mulSplit.op === 'MOD') && right === 0) {
                throw new AbapException('cx_sy_zerodivide', 'División entre cero detectada.');
            }
            if (mulSplit.op === '*')
                return left * right;
            if (mulSplit.op === '/')
                return Number((left / right).toFixed(6));
            if (mulSplit.op === 'DIV')
                return Math.trunc(left / right);
            if (mulSplit.op === 'MOD')
                return left % right;
        }
        // Power **
        const powParts = this.splitTopLevelOperator(expr, '**');
        if (powParts.length === 2) {
            const base = Number(this.evalExpression(powParts[0], scope, self));
            const exp = Number(this.evalExpression(powParts[1], scope, self));
            return Math.pow(base, exp);
        }
        // Unary + or -
        if (/^-\s*\S/.test(expr) && !/^-\d+(\.\d+)?$/.test(expr)) {
            return -Number(this.evalExpression(expr.slice(1), scope, self));
        }
        if (/^\+\s*\S/.test(expr)) {
            return Number(this.evalExpression(expr.slice(1), scope, self));
        }
        // Numeric literal
        if (/^-?\d+(\.\d+)?$/.test(expr)) {
            return Number(expr);
        }
        // Chained or direct method call: <any_expr>->method( args ) or Class=>method( args )
        const chainedCall = this.parseTrailingMethodCall(expr);
        if (chainedCall) {
            const binding = this.parseMethodCallBindings(chainedCall.rawArgs, scope, self);
            const ret = this.dispatchMethodCall(chainedCall.targetExpr, chainedCall.op, chainedCall.methodName, binding, scope, self);
            if (binding.receivingTarget) {
                this.assignTarget(binding.receivingTarget, ret, scope, self);
            }
            return ret;
        }
        // NEW zcl_class( ... ) (standalone, not chained)
        const newMatch = expr.match(/^NEW\s+(\w+)\s*\(([\s\S]*)\)$/i);
        if (newMatch && this.isBalancedCallSuffix(expr)) {
            const args = this.parseNamedArgs(newMatch[2], scope, self);
            return this.instantiateClass(newMatch[1].toLowerCase(), args, scope, self);
        }
        // Built-in function: lines( lt_x ), to_upper( lv_s ), etc. (skip if identifier is a variable for var(len) syntax!)
        const fnMatch = expr.match(/^(\w+)\s*\(([\s\S]*)\)$/);
        if (fnMatch && this.isBalancedCallSuffix(expr)) {
            const candidateName = fnMatch[1].toLowerCase();
            const isExistingVar = candidateName in scope ||
                (self !== null && candidateName in self.attrs) ||
                candidateName in this.globalScope;
            if (!isExistingVar || this.isBuiltinFunctionName(candidateName)) {
                return this.evalBuiltinFunction(candidateName, fnMatch[2], scope, self);
            }
        }
        // Variable / Constant / Field lookup (including var(len) and var+off(len))
        const resolved = this.resolveVariable(expr, scope, self);
        if (resolved !== undefined)
            return resolved;
        throw new Error(`Variable o expresión no reconocida en línea ${this.currentLine}: "${expr}"`);
    }
    applyBitwiseBinary(op, left, right) {
        if (typeof left === 'string' && typeof right === 'string' && /^[0-9a-fA-F]+$/.test(left) && /^[0-9a-fA-F]+$/.test(right)) {
            const maxLen = Math.max(left.length, right.length);
            const a = BigInt('0x' + left.padEnd(maxLen, '0'));
            const b = BigInt('0x' + right.padEnd(maxLen, '0'));
            const r = op === 'BIT-AND' ? a & b : op === 'BIT-OR' ? a | b : a ^ b;
            return r.toString(16).toUpperCase().padStart(maxLen, '0');
        }
        const a = Math.trunc(Number(left ?? 0));
        const b = Math.trunc(Number(right ?? 0));
        if (op === 'BIT-AND')
            return a & b;
        if (op === 'BIT-OR')
            return a | b;
        return a ^ b;
    }
    applyBitwiseNot(val) {
        if (typeof val === 'string' && /^[0-9a-fA-F]+$/.test(val)) {
            let out = '';
            for (let i = 0; i < val.length; i++) {
                out += (15 - parseInt(val[i], 16)).toString(16).toUpperCase();
            }
            return out;
        }
        return ~Math.trunc(Number(val ?? 0));
    }
    extractLetScope(body, scope, self) {
        if (!/^LET\s+/i.test(body))
            return { rest: body, evalScope: scope };
        const inIdx = findTopLevelKeywordIndex(body, 'IN', 3);
        if (inIdx < 0)
            return { rest: body, evalScope: scope };
        const letPart = body.slice(3, inIdx).trim();
        const rest = body.slice(inIdx + 2).trim();
        const childScope = Object.create(scope);
        const tokens = this.findNamedArgPositions(letPart);
        for (let k = 0; k < tokens.length; k++) {
            const valStart = tokens[k].eqIndex + 1;
            const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : letPart.length;
            const valExpr = letPart.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
            childScope[tokens[k].name] = this.evalExpression(valExpr, childScope, self);
        }
        return { rest, evalScope: childScope };
    }
    evalRefExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const inner = expr.slice(start + 1, -1).trim();
        const isSimpleTarget = /^[a-zA-Z_<][\w><-]*$/.test(inner);
        if (isSimpleTarget) {
            return {
                __abapDataRef: true,
                get: () => this.resolveVariable(inner, scope, self),
                set: (nv) => this.assignTarget(inner, nv, scope, self),
            };
        }
        let boxed = this.evalExpression(inner, scope, self);
        return {
            __abapDataRef: true,
            get: () => boxed,
            set: (nv) => {
                boxed = nv;
            },
        };
    }
    evalCastExpression(expr, scope, self) {
        const m = expr.match(/^CAST\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
        if (!m)
            throw new Error(`Sintaxis CAST inválida: ${expr}`);
        const targetType = m[1].toLowerCase();
        const val = this.evalExpression(m[2], scope, self);
        if (val === null || val === undefined)
            return null;
        if (targetType === '#')
            return val;
        if (isAbapObject(val)) {
            if (!this.isInstanceOf(val.className, targetType)) {
                throw new AbapException('cx_sy_move_cast_error', `Error de cast dinámico: instancia ${val.className.toUpperCase()} no es compatible con ${targetType.toUpperCase()}.`);
            }
            return val;
        }
        throw new AbapException('cx_sy_move_cast_error', `CAST requiere una referencia a objeto válida para ${targetType.toUpperCase()}.`);
    }
    evalExactExpression(expr, scope, self) {
        const m = expr.match(/^EXACT\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
        if (!m)
            throw new Error(`Sintaxis EXACT inválida: ${expr}`);
        const targetType = m[1].toLowerCase();
        const val = this.evalExpression(m[2], scope, self);
        if (targetType === 'i' || targetType === 'int1' || targetType === 'int2' || targetType === 'int4' || targetType === 'int8') {
            const str = String(val ?? '').trim();
            const num = Number(val);
            if (str === '' || Number.isNaN(num) || !Number.isInteger(num)) {
                throw new AbapException('cx_sy_conversion_error', `EXACT ${targetType.toUpperCase()}: pérdida de precisión o valor no entero ("${val}").`);
            }
            return num;
        }
        if (targetType === 'p' || targetType === 'f' || targetType === 'decfloat16' || targetType === 'decfloat34') {
            const str = String(val ?? '').trim();
            const num = Number(val);
            if (str === '' || Number.isNaN(num)) {
                throw new AbapException('cx_sy_conversion_error', `EXACT ${targetType.toUpperCase()}: valor no numérico ("${val}").`);
            }
            return num;
        }
        return val;
    }
    evalCorrespondingExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        let body = expr.slice(start + 1, -1).trim();
        let baseObj = null;
        const baseM = body.match(/^BASE\s*\(([\s\S]+?)\)\s+([\s\S]+)$/i);
        if (baseM) {
            const bv = this.evalExpression(baseM[1], scope, self);
            if (Array.isArray(bv))
                baseObj = bv.map((r) => (isPlainRecord(r) ? { ...r } : r));
            else if (isPlainRecord(bv))
                baseObj = { ...bv };
            body = baseM[2].trim();
        }
        const mapIdx = findTopLevelKeywordIndex(body, 'MAPPING', 0);
        const excIdx = findTopLevelKeywordIndex(body, 'EXCEPT', 0);
        const firstClause = [mapIdx, excIdx].filter((x) => x >= 0).sort((a, b) => a - b)[0] ?? body.length;
        const srcExpr = body.slice(0, firstClause).trim();
        const mappingPairs = {};
        const exceptFields = new Set();
        if (mapIdx >= 0) {
            const mapEnd = excIdx > mapIdx ? excIdx : body.length;
            const mapChunk = body.slice(mapIdx + 7, mapEnd).trim();
            const rawMap = this.parseRawNamedTargets(mapChunk);
            for (const [dst, src] of Object.entries(rawMap)) {
                mappingPairs[dst.toLowerCase()] = src.toLowerCase();
            }
        }
        if (excIdx >= 0) {
            const excEnd = mapIdx > excIdx ? mapIdx : body.length;
            const excChunk = body.slice(excIdx + 6, excEnd).trim();
            for (const f of excChunk.split(/[\s,]+/).filter(Boolean)) {
                exceptFields.add(f.toLowerCase());
            }
        }
        const srcVal = this.evalExpression(srcExpr, scope, self);
        const mapRow = (row, base) => {
            const out = base ? { ...base } : {};
            for (const [k, v] of Object.entries(row)) {
                if (!exceptFields.has(k.toLowerCase()))
                    out[k] = v;
            }
            for (const [dstField, srcField] of Object.entries(mappingPairs)) {
                if (!exceptFields.has(dstField) && srcField in row) {
                    out[dstField] = row[srcField];
                }
            }
            return out;
        };
        if (Array.isArray(srcVal)) {
            const prefix = Array.isArray(baseObj) ? baseObj : [];
            return [...prefix, ...srcVal.map((r) => (isPlainRecord(r) ? mapRow(r) : r))];
        }
        if (isPlainRecord(srcVal)) {
            return mapRow(srcVal, isPlainRecord(baseObj) ? baseObj : undefined);
        }
        return srcVal;
    }
    isBalancedCallSuffix(expr) {
        const openIdx = expr.indexOf('(');
        if (openIdx < 0)
            return false;
        return findBalancedClose(expr, openIdx, '(', ')') === expr.length - 1;
    }
    parseTrailingMethodCall(expr) {
        if (!expr.endsWith(')'))
            return null;
        // Walk backwards from final ')' to find matching '('
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        let inBacktick = false;
        let openIdx = -1;
        for (let i = expr.length - 1; i >= 0; i--) {
            const ch = expr[i];
            if (ch === "'" && !inTemplate && !inBacktick)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle && !inBacktick && expr[i - 1] !== '\\')
                inTemplate = !inTemplate;
            else if (ch === '`' && !inSingle && !inTemplate)
                inBacktick = !inBacktick;
            else if (!inSingle && !inTemplate && !inBacktick) {
                if (ch === ')')
                    depth++;
                else if (ch === '(') {
                    depth--;
                    if (depth === 0) {
                        openIdx = i;
                        break;
                    }
                }
            }
        }
        if (openIdx <= 0)
            return null;
        const beforeParen = expr.slice(0, openIdx).trimEnd();
        const callHead = beforeParen.match(/([\s\S]+?)(->|=>)([\w~]+)$/);
        if (!callHead)
            return null;
        return {
            targetExpr: callHead[1].trim(),
            op: callHead[2],
            methodName: callHead[3].toLowerCase(),
            rawArgs: expr.slice(openIdx + 1, -1),
        };
    }
    isBalancedWrapper(s, open, close) {
        return findBalancedClose(s, 0, open, close) === s.length - 1;
    }
    isSingleQuotedLiteral(s) {
        for (let i = 1; i < s.length - 1; i++) {
            if (s[i] === "'") {
                if (s[i + 1] === "'") {
                    i++;
                    continue;
                }
                return false;
            }
        }
        return true;
    }
    isSingleBacktickLiteral(s) {
        for (let i = 1; i < s.length - 1; i++) {
            if (s[i] === '`') {
                if (s[i + 1] === '`') {
                    i++;
                    continue;
                }
                return false;
            }
        }
        return true;
    }
    isSingleStringTemplate(s) {
        let braceDepth = 0;
        for (let i = 1; i < s.length - 1; i++) {
            if (s[i] === '\\' && i + 1 < s.length - 1) {
                i++;
                continue;
            }
            if (s[i] === '{')
                braceDepth++;
            else if (s[i] === '}')
                braceDepth = Math.max(0, braceDepth - 1);
            else if (s[i] === '|' && braceDepth === 0)
                return false;
        }
        return true;
    }
    evalStringTemplate(inner, scope, self) {
        let out = '';
        let i = 0;
        while (i < inner.length) {
            if (inner[i] === '\\' && i + 1 < inner.length) {
                const next = inner[i + 1];
                if (next === 'n')
                    out += '\n';
                else if (next === 't')
                    out += '\t';
                else if (next === 'r')
                    out += '\r';
                else
                    out += next; // \|, \{, \}, \\
                i += 2;
                continue;
            }
            if (inner[i] === '{') {
                let depth = 1;
                let j = i + 1;
                let inSingle = false;
                while (j < inner.length && depth > 0) {
                    if (inner[j] === "'")
                        inSingle = !inSingle;
                    else if (!inSingle) {
                        if (inner[j] === '{')
                            depth++;
                        else if (inner[j] === '}')
                            depth--;
                    }
                    j++;
                }
                const subRaw = inner.slice(i + 1, j - 1).trim();
                out += this.evalTemplateEmbeddedExpr(subRaw, scope, self);
                i = j;
            }
            else {
                out += inner[i];
                i++;
            }
        }
        return out;
    }
    evalTemplateEmbeddedExpr(raw, scope, self) {
        // Detect optional ABAP formatting options after the expression: DECIMALS = 2, CASE = UPPER, WIDTH = 6, PAD = '0', ALIGN = RIGHT, DATE = ISO, TIME = ISO, ALPHA = OUT
        const optRegex = /\s+(DECIMALS|CASE|WIDTH|PAD|ALIGN|DATE|TIME|ALPHA|NUMBER)\s*=\s*/i;
        const firstOptIdx = raw.search(optRegex);
        if (firstOptIdx < 0) {
            const val = this.evalExpression(raw, scope, self);
            return formatValueForOutput(val);
        }
        const exprPart = raw.slice(0, firstOptIdx).trim();
        const optsPart = raw.slice(firstOptIdx).trim();
        const val = this.evalExpression(exprPart, scope, self);
        let formatted = formatValueForOutput(val);
        const optMatches = [...optsPart.matchAll(/\b(DECIMALS|CASE|WIDTH|PAD|ALIGN|DATE|TIME|ALPHA|NUMBER)\s*=\s*('[^']*'|\w+)/gi)];
        const opts = {};
        for (const om of optMatches) {
            opts[om[1].toUpperCase()] = om[2].replace(/^'|'$/g, '');
        }
        if (opts.DECIMALS !== undefined && !Number.isNaN(Number(val))) {
            formatted = Number(val).toFixed(Number(opts.DECIMALS));
        }
        if (opts.DATE?.toUpperCase() === 'ISO' && /^\d{8}$/.test(formatted)) {
            formatted = `${formatted.slice(0, 4)}-${formatted.slice(4, 6)}-${formatted.slice(6, 8)}`;
        }
        if (opts.TIME?.toUpperCase() === 'ISO' && /^\d{6}$/.test(formatted)) {
            formatted = `${formatted.slice(0, 2)}:${formatted.slice(2, 4)}:${formatted.slice(4, 6)}`;
        }
        if (opts.ALPHA?.toUpperCase() === 'OUT') {
            formatted = formatted.replace(/^0+(?=\d)/, '');
        }
        if (opts.CASE?.toUpperCase() === 'UPPER')
            formatted = formatted.toUpperCase();
        else if (opts.CASE?.toUpperCase() === 'LOWER')
            formatted = formatted.toLowerCase();
        if (opts.WIDTH !== undefined) {
            const w = Number(opts.WIDTH);
            const pad = opts.PAD ?? ' ';
            const align = (opts.ALIGN || 'LEFT').toUpperCase();
            if (align === 'RIGHT')
                formatted = formatted.padStart(w, pad);
            else if (align === 'CENTER') {
                const diff = Math.max(0, w - formatted.length);
                const left = Math.floor(diff / 2);
                formatted = pad.repeat(left) + formatted + pad.repeat(diff - left);
            }
            else {
                formatted = formatted.padEnd(w, pad);
            }
        }
        return formatted;
    }
    evalCondExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const rawBody = expr.slice(start + 1, -1).trim();
        const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
        let pos = 0;
        while (pos < body.length) {
            const whenIdx = findTopLevelKeywordIndex(body, 'WHEN', pos);
            if (whenIdx < 0)
                break;
            const thenIdx = findTopLevelKeywordIndex(body, 'THEN', whenIdx + 4);
            if (thenIdx < 0)
                break;
            const nextWhen = findTopLevelKeywordIndex(body, 'WHEN', thenIdx + 4);
            const nextElse = findTopLevelKeywordIndex(body, 'ELSE', thenIdx + 4);
            let endIdx = body.length;
            if (nextWhen >= 0 && nextWhen < endIdx)
                endIdx = nextWhen;
            if (nextElse >= 0 && nextElse < endIdx)
                endIdx = nextElse;
            const condStr = body.slice(whenIdx + 4, thenIdx).trim();
            const valStr = body.slice(thenIdx + 4, endIdx).trim();
            if (this.evalCondition(condStr, evalScope, self)) {
                return this.evalExpression(valStr, evalScope, self);
            }
            pos = endIdx;
        }
        const elseIdx = findTopLevelKeywordIndex(body, 'ELSE', 0);
        if (elseIdx >= 0) {
            return this.evalExpression(body.slice(elseIdx + 4).trim(), evalScope, self);
        }
        return '';
    }
    evalSwitchExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const rawBody = expr.slice(start + 1, -1).trim();
        const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
        const firstWhen = findTopLevelKeywordIndex(body, 'WHEN', 0);
        if (firstWhen < 0)
            return '';
        const targetVal = this.evalExpression(body.slice(0, firstWhen).trim(), evalScope, self);
        let pos = firstWhen;
        while (pos < body.length) {
            const whenIdx = findTopLevelKeywordIndex(body, 'WHEN', pos);
            if (whenIdx < 0)
                break;
            const thenIdx = findTopLevelKeywordIndex(body, 'THEN', whenIdx + 4);
            if (thenIdx < 0)
                break;
            const nextWhen = findTopLevelKeywordIndex(body, 'WHEN', thenIdx + 4);
            const nextElse = findTopLevelKeywordIndex(body, 'ELSE', thenIdx + 4);
            let endIdx = body.length;
            if (nextWhen >= 0 && nextWhen < endIdx)
                endIdx = nextWhen;
            if (nextElse >= 0 && nextElse < endIdx)
                endIdx = nextElse;
            const candStr = body.slice(whenIdx + 4, thenIdx).trim();
            const valStr = body.slice(thenIdx + 4, endIdx).trim();
            const candidate = this.evalExpression(candStr, evalScope, self);
            if (this.compareValues(targetVal, candidate, '=')) {
                return this.evalExpression(valStr, evalScope, self);
            }
            pos = endIdx;
        }
        const elseIdx = findTopLevelKeywordIndex(body, 'ELSE', firstWhen);
        return elseIdx >= 0 ? this.evalExpression(body.slice(elseIdx + 4).trim(), evalScope, self) : '';
    }
    evalConvExpression(expr, scope, self) {
        const m = expr.match(/^CONV\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
        if (!m)
            return '';
        const targetType = m[1].toLowerCase();
        const { rest, evalScope } = this.extractLetScope(m[2].trim(), scope, self);
        const val = this.evalExpression(rest, evalScope, self);
        if (targetType === 'string' || targetType === 'c')
            return formatValueForOutput(val);
        if (targetType === 'i' || targetType === 'int4' || targetType === 'int8') {
            const n = Math.trunc(Number(val));
            if (Number.isNaN(n))
                throw new AbapException('cx_sy_conversion_no_number', `No se puede convertir "${val}" a entero.`);
            return n;
        }
        if (targetType === 'p' || targetType === 'f' || targetType === 'decfloat34' || targetType === 'decfloat16') {
            const n = Number(val);
            if (Number.isNaN(n))
                throw new AbapException('cx_sy_conversion_no_number', `No se puede convertir "${val}" a número.`);
            return n;
        }
        if (targetType === 'abap_bool' || targetType === 'xsdboolean')
            return Boolean(val);
        return val;
    }
    evalFilterExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const body = expr.slice(start + 1, -1).trim();
        const m = body.match(/^([\w><-]+)\s+WHERE\s+([\s\S]+)$/i);
        if (!m)
            throw new Error(`Sintaxis FILTER inválida: ${expr}`);
        const arr = this.resolveVariable(m[1], scope, self);
        if (!Array.isArray(arr))
            throw new Error(`FILTER requiere una tabla interna: ${m[1]}`);
        return arr
            .filter((row) => isPlainRecord(row) && this.evalCondition(m[2], Object.assign(Object.create(scope), row), self))
            .map((row) => (isPlainRecord(row) ? { ...row } : row));
    }
    evalReduceExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const rawBody = expr.slice(start + 1, -1).trim();
        const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
        const initIdx = findTopLevelKeywordIndex(body, 'INIT', 0);
        const forIdx = findTopLevelKeywordIndex(body, 'FOR', initIdx + 4);
        const nextIdx = findTopLevelKeywordIndex(body, 'NEXT', forIdx + 3);
        if (initIdx < 0 || forIdx < 0 || nextIdx < 0) {
            throw new Error(`Sintaxis REDUCE inválida (requiere INIT ... FOR ... NEXT ...): ${expr}`);
        }
        const initPart = body.slice(initIdx + 4, forIdx).trim();
        const forPart = body.slice(forIdx + 3, nextIdx).trim();
        const nextPart = body.slice(nextIdx + 4).trim();
        const localScope = Object.create(evalScope);
        const initAssignments = this.parseNamedArgs(initPart, evalScope, self);
        const initVars = Object.keys(initAssignments);
        for (const [k, v] of Object.entries(initAssignments)) {
            localScope[k] = v;
        }
        const runStep = () => {
            this.tick(this.currentLine);
            const nextUpdates = this.parseNamedArgs(nextPart, localScope, self);
            for (const [k, v] of Object.entries(nextUpdates)) {
                localScope[k] = v;
            }
        };
        this.iterateForClause(forPart, localScope, self, runStep);
        return initVars.length > 0 ? localScope[initVars[0]] : 0;
    }
    iterateForClause(forClause, localScope, self, onIter) {
        // Form 1: FOR <var> IN <itab> [WHERE ( <cond> )]
        const inMatch = forClause.match(/^(\w+)\s+IN\s+([\w><-]+)(?:\s+WHERE\s+\(([\s\S]+)\))?$/i);
        if (inMatch) {
            const iterVar = inMatch[1].toLowerCase();
            const arr = this.resolveVariable(inMatch[2], localScope, self);
            if (!Array.isArray(arr))
                throw new Error(`FOR IN requiere una tabla interna: ${inMatch[2]}`);
            const whereCond = inMatch[3]?.trim();
            for (const row of arr) {
                this.tick(this.currentLine);
                if (whereCond && isPlainRecord(row)) {
                    if (!this.evalCondition(whereCond, Object.assign(Object.create(localScope), row), self))
                        continue;
                }
                localScope[iterVar] = isPlainRecord(row) ? { ...row } : row;
                onIter();
            }
            return;
        }
        // Form 2: FOR <var> = <start> [THEN <step>] (UNTIL|WHILE) <cond>
        const rangeMatch = forClause.match(/^(\w+)\s*=\s*([\s\S]+?)(?:\s+THEN\s+([\s\S]+?))?\s+(UNTIL|WHILE)\s+([\s\S]+)$/i);
        if (rangeMatch) {
            const iterVar = rangeMatch[1].toLowerCase();
            let cur = Number(this.evalExpression(rangeMatch[2], localScope, self));
            const thenExpr = rangeMatch[3]?.trim();
            const mode = rangeMatch[4].toUpperCase();
            const condExpr = rangeMatch[5].trim();
            while (true) {
                this.tick(this.currentLine);
                localScope[iterVar] = cur;
                const condVal = this.evalCondition(condExpr, localScope, self);
                if (mode === 'UNTIL' ? condVal : !condVal)
                    break;
                onIter();
                cur = thenExpr ? Number(this.evalExpression(thenExpr, localScope, self)) : cur + 1;
            }
            return;
        }
        throw new Error(`Cláusula FOR no reconocida: ${forClause}`);
    }
    evalValueExpression(expr, scope, self) {
        const start = expr.indexOf('(');
        const rawBody = expr.slice(start + 1, -1).trim();
        if (!rawBody)
            return [];
        const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
        scope = evalScope;
        // Optional table expression: VALUE #( lt_tab[ key = val ] OPTIONAL ) or DEFAULT ...
        const optTabMatch = body.match(/^(\w+)\[\s*(.+?)\s*\](?:-(\w+))?\s+(?:OPTIONAL|DEFAULT\s+([\s\S]+))$/i);
        if (optTabMatch) {
            const found = this.lookupTableExpression(optTabMatch[1], optTabMatch[2], scope, self);
            if (found.index >= 0) {
                return optTabMatch[3] && isPlainRecord(found.row) ? found.row[optTabMatch[3].toLowerCase()] : found.row;
            }
            if (optTabMatch[4])
                return this.evalExpression(optTabMatch[4], scope, self);
            return optTabMatch[3] ? '' : {};
        }
        // Optional BASE <itab> prefix
        let rows = [];
        let rest = body;
        const baseMatch = rest.match(/^BASE\s+([\w><-]+)\s+([\s\S]*)$/i);
        if (baseMatch) {
            const baseVal = this.resolveVariable(baseMatch[1], scope, self);
            if (Array.isArray(baseVal)) {
                rows = baseVal.map((r) => (isPlainRecord(r) ? { ...r } : r));
            }
            else if (isPlainRecord(baseVal)) {
                const extra = this.parseNamedArgs(baseMatch[2], scope, self);
                return { ...baseVal, ...extra };
            }
            rest = baseMatch[2].trim();
        }
        // Table comprehension: VALUE #( [BASE lt] FOR ... ( ... ) )
        if (/^FOR\s+/i.test(rest)) {
            // Find the trailing parenthesized row constructor
            const lastClose = rest.lastIndexOf(')');
            if (lastClose > 0) {
                let depth = 0;
                let openRow = -1;
                for (let k = lastClose; k >= 0; k--) {
                    if (rest[k] === ')')
                        depth++;
                    else if (rest[k] === '(') {
                        depth--;
                        if (depth === 0) {
                            openRow = k;
                            break;
                        }
                    }
                }
                if (openRow > 0) {
                    const forClause = rest.slice(3, openRow).trim();
                    const rowInner = rest.slice(openRow + 1, lastClose).trim();
                    const localScope = Object.create(scope);
                    this.iterateForClause(forClause, localScope, self, () => {
                        if (findTopLevelChar(rowInner, '=') >= 0) {
                            rows.push(this.parseNamedArgs(rowInner, localScope, self));
                        }
                        else {
                            rows.push(this.evalExpression(rowInner, localScope, self));
                        }
                    });
                    return rows;
                }
            }
        }
        // Table constructor: ( f1 = v1 f2 = v2 ) ( f1 = v3 f2 = v4 )
        if (rest.startsWith('(')) {
            let i = 0;
            while (i < rest.length) {
                if (rest[i] === '(') {
                    const closeIdx = findBalancedClose(rest, i, '(', ')');
                    if (closeIdx < 0)
                        break;
                    const rowInner = rest.slice(i + 1, closeIdx).trim();
                    if (findTopLevelChar(rowInner, '=') >= 0) {
                        rows.push(this.parseNamedArgs(rowInner, scope, self));
                    }
                    else {
                        rows.push(this.evalExpression(rowInner, scope, self));
                    }
                    i = closeIdx + 1;
                }
                else {
                    i++;
                }
            }
            return rows;
        }
        if (baseMatch && !rest)
            return rows;
        // Struct constructor: field1 = val1 field2 = val2
        return this.parseNamedArgs(rest, scope, self);
    }
    parseMethodCallBindings(rawArgs, scope, self) {
        const binding = this.emptyCallBinding();
        const trimmed = rawArgs.trim();
        if (!trimmed)
            return binding;
        // Check for explicit parameter direction keywords at top level
        const hasDir = findTopLevelKeywordIndex(trimmed, 'EXPORTING') >= 0 ||
            findTopLevelKeywordIndex(trimmed, 'IMPORTING') >= 0 ||
            findTopLevelKeywordIndex(trimmed, 'CHANGING') >= 0 ||
            findTopLevelKeywordIndex(trimmed, 'RECEIVING') >= 0;
        if (!hasDir) {
            if (findTopLevelChar(trimmed, '=') >= 0) {
                binding.importing = this.parseNamedArgs(trimmed, scope, self);
            }
            else {
                binding.positional = this.evalExpression(trimmed, scope, self);
                binding.hasPositional = true;
            }
            return binding;
        }
        // Split top-level EXPORTING / IMPORTING / CHANGING / RECEIVING sections
        const markers = [];
        for (const kw of ['EXPORTING', 'IMPORTING', 'CHANGING', 'RECEIVING']) {
            let pos = 0;
            while (pos < trimmed.length) {
                const idx = findTopLevelKeywordIndex(trimmed, kw, pos);
                if (idx < 0)
                    break;
                markers.push({ kind: kw, idx, len: kw.length });
                pos = idx + kw.length;
            }
        }
        markers.sort((a, b) => a.idx - b.idx);
        for (let k = 0; k < markers.length; k++) {
            const start = markers[k].idx + markers[k].len;
            const end = k + 1 < markers.length ? markers[k + 1].idx : trimmed.length;
            const chunk = trimmed.slice(start, end).trim();
            if (!chunk)
                continue;
            if (markers[k].kind === 'EXPORTING') {
                Object.assign(binding.importing, this.parseNamedArgs(chunk, scope, self));
            }
            else if (markers[k].kind === 'IMPORTING') {
                const pairs = this.parseRawNamedTargets(chunk);
                for (const [param, targetExpr] of Object.entries(pairs)) {
                    // Support inline DATA(lv_res) in IMPORTING
                    const inlineM = targetExpr.match(/^DATA\(\s*(\w+)\s*\)$/i);
                    binding.exportingTargets[param] = inlineM ? inlineM[1].toLowerCase() : targetExpr;
                }
            }
            else if (markers[k].kind === 'CHANGING') {
                const pairs = this.parseRawNamedTargets(chunk);
                for (const [param, targetExpr] of Object.entries(pairs)) {
                    binding.changingTargets[param] = {
                        target: targetExpr,
                        value: this.evalExpression(targetExpr, scope, self),
                    };
                }
            }
            else if (markers[k].kind === 'RECEIVING') {
                const pairs = this.parseRawNamedTargets(chunk);
                const firstTarget = Object.values(pairs)[0];
                if (firstTarget) {
                    const inlineM = firstTarget.match(/^DATA\(\s*(\w+)\s*\)$/i);
                    binding.receivingTarget = inlineM ? inlineM[1].toLowerCase() : firstTarget;
                }
            }
        }
        return binding;
    }
    parseRawNamedTargets(argStr) {
        const result = {};
        const str = argStr.trim();
        if (!str)
            return result;
        const tokens = this.findNamedArgPositions(str);
        for (let k = 0; k < tokens.length; k++) {
            const valStart = tokens[k].eqIndex + 1;
            const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
            result[tokens[k].name] = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
        }
        return result;
    }
    findNamedArgPositions(str) {
        const tokens = [];
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        let inBacktick = false;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (inTemplate && ch === '\\' && i + 1 < str.length) {
                i++;
                continue;
            }
            if (ch === "'" && !inTemplate && !inBacktick)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle && !inBacktick)
                inTemplate = !inTemplate;
            else if (ch === '`' && !inSingle && !inTemplate)
                inBacktick = !inBacktick;
            else if (!inSingle && !inTemplate && !inBacktick) {
                if (ch === '(' || ch === '[')
                    depth++;
                else if (ch === ')' || ch === ']')
                    depth = Math.max(0, depth - 1);
                else if (ch === '=' && depth === 0 && str[i - 1] !== '<' && str[i - 1] !== '>' && str[i + 1] !== '>') {
                    const before = str.slice(0, i);
                    const idMatch = before.match(/(\w+)\s*$/);
                    if (idMatch) {
                        tokens.push({
                            name: idMatch[1].toLowerCase(),
                            eqIndex: i,
                            startIndex: i - idMatch[0].length,
                        });
                    }
                }
            }
        }
        return tokens;
    }
    parseNamedArgs(argStr, scope, self) {
        const result = {};
        const str = argStr.trim();
        if (!str)
            return result;
        const tokens = this.findNamedArgPositions(str);
        for (let k = 0; k < tokens.length; k++) {
            const valStart = tokens[k].eqIndex + 1;
            const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
            const valExpr = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
            result[tokens[k].name] = this.evalExpression(valExpr, scope, self);
        }
        return result;
    }
    parseKeyValueAssignments(argStr) {
        const pairs = [];
        const str = argStr.trim();
        if (!str)
            return pairs;
        const tokens = this.findNamedArgPositions(str);
        for (let k = 0; k < tokens.length; k++) {
            const valStart = tokens[k].eqIndex + 1;
            const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
            const valExpr = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
            pairs.push([tokens[k].name, valExpr]);
        }
        return pairs;
    }
    isBuiltinFunctionName(name) {
        const builtins = new Set([
            'xsdbool', 'boolc', 'line_exists', 'line_index', 'lines',
            'strlen', 'numofchar', 'charlen', 'xstrlen',
            'to_upper', 'to_lower', 'to_mixed', 'from_mixed', 'condense', 'reverse', 'repeat',
            'substring', 'substring_after', 'substring_before', 'substring_from', 'substring_to',
            'segment', 'insert', 'shift_left', 'shift_right', 'translate', 'escape',
            'replace', 'find', 'find_end', 'find_any_of', 'find_any_not_of',
            'count', 'count_any_of', 'count_any_not_of',
            'contains', 'contains_any_of', 'contains_any_not_of',
            'matches', 'match', 'distance', 'concat_lines_of', 'cmax', 'cmin',
            'abs', 'sign', 'ceil', 'floor', 'trunc', 'frac', 'sqrt', 'ipow', 'nmax', 'nmin', 'round', 'rescale',
            'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'exp', 'log', 'log10',
            'bit_not', 'bit_and', 'bit_or', 'bit_xor',
            'utclong_current', 'utclong_add', 'utclong_diff',
        ]);
        return builtins.has(name);
    }
    compileSafeRegex(rawPattern, flags) {
        const pattern = String(rawPattern ?? '');
        if (pattern.length > 256) {
            throw new AbapException('cx_sy_regex', 'La expresión regular supera el límite seguro de 256 caracteres.');
        }
        // Reject nested quantifiers prone to catastrophic backtracking (ReDoS)
        if (/\([^)]*[+*?][^)]*\)\s*[+*{]|\(\?[^)]*[+*][^)]*\)\s*[+*{]|([+*?])\1/.test(pattern)) {
            throw new AbapException('cx_sy_regex', 'Expresión regular rechazada por cuantificadores anidados no seguros.');
        }
        try {
            return new RegExp(pattern, flags);
        }
        catch (e) {
            throw new AbapException('cx_sy_regex', `Expresión regular inválida: ${pattern} (${e instanceof Error ? e.message : ''})`);
        }
    }
    findAllMatches(s, args) {
        const off = Math.max(0, Number(args['off'] ?? 0));
        const caseSensitive = args['case'] === undefined ? true : Boolean(args['case']);
        const regexRaw = args['regex'] ?? args['pcre'];
        const slice = s.slice(off);
        const matches = [];
        if (regexRaw !== undefined) {
            const rx = this.compileSafeRegex(regexRaw, caseSensitive ? 'g' : 'gi');
            const MAX_REGEX_MATCHES = 5000;
            let m;
            while ((m = rx.exec(slice)) !== null) {
                matches.push({ start: off + m.index, end: off + m.index + m[0].length, text: m[0] });
                if (matches.length >= MAX_REGEX_MATCHES)
                    break;
                if (m[0].length === 0)
                    rx.lastIndex++;
            }
            return matches;
        }
        const sub = String(args['sub'] ?? '');
        if (!sub)
            return matches;
        const hay = caseSensitive ? slice : slice.toLowerCase();
        const needle = caseSensitive ? sub : sub.toLowerCase();
        let pos = 0;
        while ((pos = hay.indexOf(needle, pos)) !== -1) {
            matches.push({ start: off + pos, end: off + pos + sub.length, text: slice.slice(pos, pos + sub.length) });
            pos += Math.max(1, sub.length);
        }
        return matches;
    }
    pickOccurrence(items, occRaw) {
        const occ = occRaw === undefined ? 1 : Number(occRaw);
        if (occ === 0 || items.length === 0)
            return undefined;
        if (occ > 0)
            return items[occ - 1];
        return items[items.length + occ];
    }
    evalBuiltinFunction(name, rawArgs, scope, self) {
        // Predicate functions that take special syntax directly
        if (name === 'xsdbool') {
            return this.evalCondition(rawArgs.trim(), scope, self);
        }
        if (name === 'boolc') {
            return this.evalCondition(rawArgs.trim(), scope, self) ? 'X' : ' ';
        }
        if (name === 'line_exists' || name === 'line_index') {
            const m = rawArgs.trim().match(/^(\w+)\[\s*(.+?)\s*\]$/);
            if (!m)
                throw new Error(`Sintaxis ${name}() requiere expresión de tabla lt_tab[ ... ].`);
            const found = this.lookupTableExpression(m[1], m[2], scope, self);
            return name === 'line_exists' ? found.index > 0 : Math.max(0, found.index);
        }
        const binding = this.parseMethodCallBindings(rawArgs, scope, self);
        const args = binding.importing;
        const val = binding.hasPositional ? binding.positional : args['val'] ?? args['table'];
        switch (name) {
            // String length & inspection
            case 'strlen':
                return String(val ?? '').length;
            case 'numofchar':
                return String(val ?? '').replace(/\s+$/, '').length;
            case 'charlen': {
                const s = String(val ?? '');
                return s.length > 0 ? 1 : 0;
            }
            case 'xstrlen': {
                const s = String(val ?? '');
                if (/^[0-9a-fA-F]+$/.test(s))
                    return Math.ceil(s.length / 2);
                return new TextEncoder().encode(s).length;
            }
            // Case & formatting
            case 'to_upper':
                return String(val ?? '').toUpperCase();
            case 'to_lower':
                return String(val ?? '').toLowerCase();
            case 'to_mixed': {
                const s = String(val ?? '').toLowerCase();
                const sep = String(args['sep'] ?? '_');
                const min = Number(args['min'] ?? 1);
                return s
                    .split(sep)
                    .map((p, idx) => (idx < min ? p : p.charAt(0).toUpperCase() + p.slice(1)))
                    .join('');
            }
            case 'from_mixed': {
                const s = String(val ?? '');
                const sep = String(args['sep'] ?? '_');
                const caseOpt = String(args['case'] ?? 'A');
                const snake = s.replace(/([a-z0-9])([A-Z])/g, `$1${sep}$2`);
                return caseOpt === 'a' ? snake.toLowerCase() : snake.toUpperCase();
            }
            case 'condense': {
                const s = String(val ?? '');
                const del = args['del'] !== undefined ? String(args['del']) : ' ';
                const from = args['from'] !== undefined ? String(args['from']) : ' ';
                const to = args['to'] !== undefined ? String(args['to']) : ' ';
                let out = s;
                if (del) {
                    const escDel = del.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    out = out.replace(new RegExp(`^[${escDel}]+|[${escDel}]+$`, 'g'), '');
                }
                if (from) {
                    const escFrom = from.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    out = out.replace(new RegExp(`[${escFrom}]+`, 'g'), to);
                }
                return out;
            }
            case 'reverse':
                return String(val ?? '').split('').reverse().join('');
            case 'repeat': {
                const base = String(val ?? '');
                const occ = Math.max(0, Math.trunc(Number(args['occ'] ?? 1)));
                if (base.length * occ > 100000) {
                    throw new AbapException('cx_sy_strg_par_val', 'repeat() supera el límite seguro de 100.000 caracteres.');
                }
                return base.repeat(occ);
            }
            case 'insert': {
                const s = String(val ?? '');
                const sub = String(args['sub'] ?? '');
                const off = Math.max(0, Math.min(s.length, Number(args['off'] ?? 0)));
                return s.slice(0, off) + sub + s.slice(off);
            }
            case 'shift_left': {
                const s = String(val ?? '');
                if (args['circular'] !== undefined) {
                    const c = Number(args['circular']) % (s.length || 1);
                    return s.slice(c) + s.slice(0, c);
                }
                if (args['sub'] !== undefined) {
                    const sub = String(args['sub']);
                    let res = s;
                    while (sub && res.startsWith(sub))
                        res = res.slice(sub.length);
                    return res;
                }
                const places = Number(args['places'] ?? 1);
                return s.slice(Math.max(0, places));
            }
            case 'shift_right': {
                const s = String(val ?? '');
                if (args['circular'] !== undefined) {
                    const c = Number(args['circular']) % (s.length || 1);
                    return s.slice(s.length - c) + s.slice(0, s.length - c);
                }
                if (args['sub'] !== undefined) {
                    const sub = String(args['sub']);
                    let res = s;
                    while (sub && res.endsWith(sub))
                        res = res.slice(0, res.length - sub.length);
                    return res;
                }
                const places = Number(args['places'] ?? 1);
                return s.slice(0, Math.max(0, s.length - Math.max(0, places)));
            }
            case 'translate': {
                const s = String(val ?? '');
                const from = String(args['from'] ?? '');
                const to = String(args['to'] ?? '');
                let out = '';
                for (const ch of s) {
                    const idx = from.indexOf(ch);
                    out += idx >= 0 ? to[idx] ?? '' : ch;
                }
                return out;
            }
            case 'escape': {
                const s = String(val ?? '');
                const fmt = String(args['format'] ?? 'HTML').toUpperCase();
                if (fmt === 'URL')
                    return encodeURIComponent(s);
                if (fmt === 'JSON')
                    return JSON.stringify(s).slice(1, -1);
                if (fmt === 'XML' || fmt === 'HTML') {
                    return s
                        .replace(/&/g, '&amp;')
                        .replace(/</g, '&lt;')
                        .replace(/>/g, '&gt;')
                        .replace(/"/g, '&quot;')
                        .replace(/'/g, '&#39;');
                }
                return s;
            }
            case 'segment': {
                const s = String(val ?? '');
                const index = Number(args['index'] ?? 1);
                const sep = args['sep'] !== undefined ? String(args['sep']) : undefined;
                const spaceChars = args['space'] !== undefined ? String(args['space']) : undefined;
                let parts;
                if (sep !== undefined) {
                    parts = s.split(sep);
                }
                else if (spaceChars !== undefined) {
                    const esc = spaceChars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    parts = s.split(new RegExp(`[${esc}]`));
                }
                else {
                    parts = s.split(' ');
                }
                const targetIdx = index > 0 ? index - 1 : parts.length + index;
                if (targetIdx < 0 || targetIdx >= parts.length) {
                    throw new AbapException('cx_sy_strg_par_val', `Índice de segment() fuera de rango: ${index}.`);
                }
                return parts[targetIdx];
            }
            // Table lines
            case 'lines':
                return Array.isArray(val) ? val.length : 0;
            // Numeric, Math, Trig, Log, Rounding
            case 'abs':
                return Math.abs(Number(val ?? 0));
            case 'sign':
                return Math.sign(Number(val ?? 0));
            case 'ceil':
                return Math.ceil(Number(val ?? 0));
            case 'floor':
                return Math.floor(Number(val ?? 0));
            case 'trunc':
                return Math.trunc(Number(val ?? 0));
            case 'frac': {
                const n = Number(val ?? 0);
                return Number((n - Math.trunc(n)).toFixed(6));
            }
            case 'sqrt':
                return Math.sqrt(Number(val ?? 0));
            case 'ipow':
                return Math.pow(Number(args['base'] ?? val ?? 0), Number(args['exp'] ?? 0));
            case 'sin':
                return Math.sin(Number(val ?? 0));
            case 'cos':
                return Math.cos(Number(val ?? 0));
            case 'tan':
                return Math.tan(Number(val ?? 0));
            case 'asin':
                return Math.asin(Number(val ?? 0));
            case 'acos':
                return Math.acos(Number(val ?? 0));
            case 'atan':
                return Math.atan(Number(val ?? 0));
            case 'sinh':
                return Math.sinh(Number(val ?? 0));
            case 'cosh':
                return Math.cosh(Number(val ?? 0));
            case 'tanh':
                return Math.tanh(Number(val ?? 0));
            case 'exp':
                return Math.exp(Number(val ?? 0));
            case 'log':
                return Math.log(Number(val ?? 1));
            case 'log10':
                return Math.log10(Number(val ?? 1));
            case 'nmax': {
                const vals = Object.entries(args)
                    .filter(([k]) => k.startsWith('val'))
                    .map(([, v]) => Number(v));
                return Math.max(...vals);
            }
            case 'nmin': {
                const vals = Object.entries(args)
                    .filter(([k]) => k.startsWith('val'))
                    .map(([, v]) => Number(v));
                return Math.min(...vals);
            }
            case 'cmax': {
                const vals = Object.entries(args)
                    .filter(([k]) => k.startsWith('val'))
                    .map(([, v]) => String(v ?? ''));
                return vals.sort((a, b) => a.localeCompare(b))[vals.length - 1] ?? '';
            }
            case 'cmin': {
                const vals = Object.entries(args)
                    .filter(([k]) => k.startsWith('val'))
                    .map(([, v]) => String(v ?? ''));
                return vals.sort((a, b) => a.localeCompare(b))[0] ?? '';
            }
            case 'round':
            case 'rescale': {
                const dec = Number(args['dec'] ?? 0);
                const factor = Math.pow(10, dec);
                return Math.round(Number(val ?? 0) * factor) / factor;
            }
            // Substring & search / regex functions
            case 'substring': {
                const s = String(val ?? '');
                const off = Number(args['off'] ?? 0);
                const len = args['len'] !== undefined ? Number(args['len']) : s.length - off;
                return s.substring(off, off + len);
            }
            case 'substring_after': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                if (!picked)
                    return '';
                const rest = s.slice(picked.end);
                return args['len'] !== undefined ? rest.slice(0, Number(args['len'])) : rest;
            }
            case 'substring_before': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                if (!picked)
                    return '';
                const prefix = s.slice(0, picked.start);
                return args['len'] !== undefined ? prefix.slice(Math.max(0, prefix.length - Number(args['len']))) : prefix;
            }
            case 'substring_from': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                if (!picked)
                    return '';
                const rest = s.slice(picked.start);
                return args['len'] !== undefined ? rest.slice(0, Number(args['len'])) : rest;
            }
            case 'substring_to': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                if (!picked)
                    return '';
                const prefix = s.slice(0, picked.end);
                return args['len'] !== undefined ? prefix.slice(Math.max(0, prefix.length - Number(args['len']))) : prefix;
            }
            case 'replace': {
                const s = String(val ?? '');
                const withStr = String(args['with'] ?? '');
                const occ = args['occ'] === undefined ? 1 : Number(args['occ']);
                const caseSensitive = args['case'] === undefined ? true : Boolean(args['case']);
                const regexRaw = args['regex'] ?? args['pcre'];
                if (regexRaw !== undefined) {
                    const flags = (occ === 0 ? 'g' : '') + (caseSensitive ? '' : 'i');
                    const rx = this.compileSafeRegex(regexRaw, flags);
                    if (occ === 0 || occ === 1)
                        return s.replace(rx, withStr);
                    const all = this.findAllMatches(s, args);
                    const picked = this.pickOccurrence(all, occ);
                    return picked ? s.slice(0, picked.start) + withStr + s.slice(picked.end) : s;
                }
                const sub = String(args['sub'] ?? '');
                if (!sub)
                    return s;
                if (occ === 0) {
                    const rx = new RegExp(sub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), caseSensitive ? 'g' : 'gi');
                    return s.replace(rx, withStr);
                }
                const all = this.findAllMatches(s, args);
                const picked = this.pickOccurrence(all, occ);
                return picked ? s.slice(0, picked.start) + withStr + s.slice(picked.end) : s;
            }
            case 'find': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                return picked ? picked.start : -1;
            }
            case 'find_end': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                return picked ? picked.end : -1;
            }
            case 'match': {
                const s = String(val ?? '');
                const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
                return picked ? picked.text : '';
            }
            case 'count': {
                const s = String(val ?? '');
                return this.findAllMatches(s, args).length;
            }
            case 'contains': {
                const s = String(val ?? '');
                return this.findAllMatches(s, args).length > 0;
            }
            case 'find_any_of':
            case 'find_any_not_of':
            case 'count_any_of':
            case 'count_any_not_of':
            case 'contains_any_of':
            case 'contains_any_not_of': {
                const s = String(val ?? '');
                const sub = String(args['sub'] ?? '');
                const off = Math.max(0, Number(args['off'] ?? 0));
                const isNot = name.includes('_not_');
                const positions = [];
                for (let idx = off; idx < s.length; idx++) {
                    const inSet = sub.includes(s[idx]);
                    if (isNot ? !inSet : inSet)
                        positions.push(idx);
                }
                if (name.startsWith('count_'))
                    return positions.length;
                if (name.startsWith('contains_'))
                    return positions.length > 0;
                const picked = this.pickOccurrence(positions, args['occ']);
                return picked !== undefined ? picked : -1;
            }
            case 'matches': {
                const s = String(val ?? '');
                const regex = String(args['regex'] ?? args['pcre'] ?? '');
                const caseSensitive = args['case'] === undefined ? true : Boolean(args['case']);
                return this.compileSafeRegex(`^(?:${regex})$`, caseSensitive ? '' : 'i').test(s);
            }
            case 'distance': {
                const a = String(args['val1'] ?? val ?? '');
                const b = String(args['val2'] ?? '');
                if (a.length > 2000 || b.length > 2000) {
                    throw new AbapException('cx_sy_strg_par_val', 'distance() supera el límite seguro de 2.000 caracteres por cadena.');
                }
                const m = a.length;
                const n = b.length;
                const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
                for (let i = 0; i <= m; i++)
                    dp[i][0] = i;
                for (let j = 0; j <= n; j++)
                    dp[0][j] = j;
                for (let i = 1; i <= m; i++) {
                    for (let j = 1; j <= n; j++) {
                        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
                        dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
                    }
                }
                const dist = dp[m][n];
                return args['max'] !== undefined ? Math.min(dist, Number(args['max'])) : dist;
            }
            case 'concat_lines_of': {
                const arr = Array.isArray(val) ? val : [];
                const sep = String(args['sep'] ?? ' ');
                return arr.map((x) => formatValueForOutput(x)).join(sep);
            }
            // Bitwise functions
            case 'bit_not':
                return this.applyBitwiseNot(val);
            case 'bit_and':
                return this.applyBitwiseBinary('BIT-AND', args['val1'] ?? val, args['val2']);
            case 'bit_or':
                return this.applyBitwiseBinary('BIT-OR', args['val1'] ?? val, args['val2']);
            case 'bit_xor':
                return this.applyBitwiseBinary('BIT-XOR', args['val1'] ?? val, args['val2']);
            // UTC timestamp functions (ABAP UTCLONG)
            case 'utclong_current':
                return new Date().toISOString();
            case 'utclong_add': {
                const base = new Date(String(val ?? new Date().toISOString()));
                const deltaMs = (Number(args['days'] ?? 0) * 86400 +
                    Number(args['hours'] ?? 0) * 3600 +
                    Number(args['minutes'] ?? 0) * 60 +
                    Number(args['seconds'] ?? 0)) *
                    1000;
                return new Date(base.getTime() + deltaMs).toISOString();
            }
            case 'utclong_diff': {
                const high = new Date(String(args['high'] ?? new Date().toISOString())).getTime();
                const low = new Date(String(args['low'] ?? new Date().toISOString())).getTime();
                return Number(((high - low) / 1000).toFixed(6));
            }
            default:
                throw new Error(`Función integrada no soportada en línea ${this.currentLine}: ${name}( ... )`);
        }
    }
    instantiateClass(className, args, scope, self) {
        const def = this.classes[className.toLowerCase()];
        if (!def) {
            throw new Error(`Clase no definida: ${className.toUpperCase()}`);
        }
        const attrs = Object.create(null);
        const chain = [];
        const visited = new Set();
        let cur = def;
        while (cur && !visited.has(cur.name)) {
            visited.add(cur.name);
            chain.unshift(cur);
            cur = cur.parent ? this.classes[cur.parent] : undefined;
        }
        for (const c of chain) {
            for (const [k, v] of Object.entries(c.instanceAttrs)) {
                attrs[k] = Array.isArray(v) ? [...v] : isPlainRecord(v) ? { ...v } : v;
            }
        }
        const obj = {
            __abapObject: true,
            className: def.name,
            attrs,
        };
        const ctor = def.methods['constructor'] ?? this.findInheritedMethod(def.parent, 'constructor');
        if (ctor) {
            const binding = this.emptyCallBinding();
            binding.importing = args;
            this.invokeMethod(def, obj, 'constructor', binding, scope, self);
        }
        else if (self === null && Object.keys(args).length > 0) {
            Object.assign(obj.attrs, args);
        }
        return obj;
    }
    dispatchMethodCall(targetExpr, op, methodName, binding, scope, self) {
        const lowerTarget = targetExpr.toLowerCase();
        // Built-in output: cl_demo_output=>display / write / write_text / begin_section / line & out->write
        if (lowerTarget === 'cl_demo_output') {
            if (methodName === 'line') {
                this.output.push('------------------------------------------------------------');
                this.screen.listLines.push({ kind: 'uline', lineNo: this.currentLine });
                return undefined;
            }
            if (methodName === 'begin_section' || methodName === 'next_section') {
                const title = binding.hasPositional ? binding.positional : binding.importing['title'] ?? Object.values(binding.importing)[0];
                const heading = `=== ${formatValueForOutput(title)} ===`;
                this.output.push(heading);
                this.screen.listLines.push({ kind: 'header', text: formatValueForOutput(title), color: 'heading', intensified: true, lineNo: this.currentLine });
                return undefined;
            }
            if (methodName === 'display' || methodName === 'write' || methodName === 'write_text' || methodName === 'write_data') {
                if (methodName === 'display' && !binding.hasPositional && Object.keys(binding.importing).length === 0) {
                    return undefined;
                }
                const val = binding.hasPositional
                    ? binding.positional
                    : binding.importing['data'] ?? binding.importing['text'] ?? Object.values(binding.importing)[0];
                const formatted = formatValueForOutput(val);
                this.output.push(formatted);
                if (Array.isArray(val) && val.length > 0 && isPlainRecord(val[0])) {
                    this.registerAlvTable('Tabla de salida (CL_DEMO_OUTPUT)', val, 'DEMO_OUTPUT');
                }
                else {
                    this.screen.listLines.push({ kind: 'text', text: formatted, color: 'normal', lineNo: this.currentLine });
                }
                return undefined;
            }
        }
        if (lowerTarget === 'out' && methodName === 'write') {
            const val = binding.hasPositional
                ? binding.positional
                : binding.importing['data'] ?? Object.values(binding.importing)[0];
            const heading = binding.importing['name'] !== undefined ? String(binding.importing['name']) : '';
            const formatted = formatValueForOutput(val);
            if (heading) {
                this.output.push(`[${heading}] ${formatted}`);
            }
            else {
                this.output.push(formatted);
            }
            if (Array.isArray(val) && val.length > 0 && isPlainRecord(val[0])) {
                this.registerAlvTable(heading || 'Tabla de salida (ABAP Cloud Console)', val, 'DEMO_OUTPUT');
            }
            else {
                this.screen.listLines.push({
                    kind: 'text',
                    text: heading ? `[${heading}] ${formatted}` : formatted,
                    color: 'normal',
                    lineNo: this.currentLine,
                });
            }
            return {
                __abapObject: true,
                className: 'if_oo_adt_classrun_out',
                attrs: Object.create(null),
            };
        }
        // Clean-Room Educational Open ALV Grid: cl_salv_table=>factory & zcl_open_alv=>display
        if (lowerTarget === 'cl_salv_table' && op === '=>' && methodName === 'factory') {
            const tblVal = binding.changingTargets['t_table']?.value ??
                binding.importing['t_table'] ??
                (binding.hasPositional ? binding.positional : []);
            const salvObj = {
                __abapObject: true,
                className: 'cl_salv_table',
                attrs: Object.assign(Object.create(null), {
                    _table: Array.isArray(tblVal) ? tblVal : [],
                    _title: this.screen.titlebar || 'Listado ALV Educativo (OpenABAP Clean-Room)',
                }),
            };
            if (binding.exportingTargets['r_salv_table']) {
                this.assignTarget(binding.exportingTargets['r_salv_table'], salvObj, scope, self);
            }
            return salvObj;
        }
        if (lowerTarget === 'zcl_open_alv' && op === '=>' && methodName === 'display') {
            const tblVal = binding.importing['it_data'] ?? binding.importing['data'] ?? (binding.hasPositional ? binding.positional : []);
            const title = String(binding.importing['iv_title'] ?? binding.importing['title'] ?? 'Listado Open ALV');
            this.registerAlvTable(title, tblVal, 'OPEN_ALV');
            this.output.push(`[OpenALV] Grid "${title}" generado con ${Array.isArray(tblVal) ? tblVal.length : 0} filas (ver pestaña Pantalla / Listado).`);
            return undefined;
        }
        // Built-in ABAP Unit assertions (supports preferred-parameter positional call like assert_true( lv_ok ))
        if (lowerTarget === 'cl_abap_unit_assert') {
            const assertArgs = binding.hasPositional && binding.importing['act'] === undefined
                ? { ...binding.importing, act: binding.positional }
                : binding.importing;
            return this.handleUnitAssert(methodName, assertArgs);
        }
        // Built-in clean-room UUID generator: cl_system_uuid
        if (lowerTarget === 'cl_system_uuid' && op === '=>') {
            const bytes = new Uint8Array(16);
            if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
                crypto.getRandomValues(bytes);
            }
            else {
                for (let i = 0; i < 16; i++)
                    bytes[i] = Math.floor(Math.random() * 256);
            }
            bytes[6] = (bytes[6] & 0x0f) | 0x40;
            bytes[8] = (bytes[8] & 0x3f) | 0x80;
            const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            if (methodName === 'create_uuid_c36_static') {
                return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
            }
            if (methodName === 'create_uuid_c32_static' || methodName === 'create_uuid_x16_static') {
                return hex;
            }
        }
        // Built-in clean-room PRNG: cl_abap_random_int
        if (lowerTarget === 'cl_abap_random_int' && op === '=>' && methodName === 'create') {
            const seed = Math.abs(Math.trunc(Number(binding.importing['seed'] ?? Date.now()))) || 1;
            const min = Math.trunc(Number(binding.importing['min'] ?? 0));
            const max = Math.trunc(Number(binding.importing['max'] ?? 2147483647));
            return {
                __abapObject: true,
                className: 'cl_abap_random_int',
                attrs: Object.assign(Object.create(null), { _seed: seed, _min: min, _max: max }),
            };
        }
        // Built-in clean-room JSON serializer/deserializer: /ui2/cl_json
        if (lowerTarget === '/ui2/cl_json' && op === '=>') {
            if (methodName === 'serialize') {
                const data = binding.hasPositional ? binding.positional : binding.importing['data'];
                return JSON.stringify(data ?? null);
            }
            if (methodName === 'deserialize') {
                const jsonStr = String(binding.importing['json'] ?? '');
                let parsed = null;
                if (jsonStr) {
                    try {
                        parsed = JSON.parse(jsonStr, (key, value) => key === '__proto__' || key === 'constructor' || key === 'prototype' ? undefined : value);
                    }
                    catch (e) {
                        throw new AbapException('cx_sy_conversion_error', `JSON inválido en /ui2/cl_json=>deserialize (${e instanceof Error ? e.message : ''})`);
                    }
                }
                if (binding.changingTargets['data']) {
                    this.assignTarget(binding.changingTargets['data'].target, parsed, scope, self);
                }
                return parsed;
            }
        }
        // Built-in clean-room UTF-8 codepage utility: cl_abap_codepage
        if (lowerTarget === 'cl_abap_codepage' && op === '=>') {
            if (methodName === 'convert_to') {
                const src = String(binding.hasPositional ? binding.positional : binding.importing['source'] ?? '');
                const bytes = new TextEncoder().encode(src);
                return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
            }
            if (methodName === 'convert_from') {
                const hex = String(binding.hasPositional ? binding.positional : binding.importing['source'] ?? '').replace(/\s+/g, '');
                const bytes = new Uint8Array(Math.floor(hex.length / 2));
                for (let i = 0; i < bytes.length; i++) {
                    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
                }
                return new TextDecoder().decode(bytes);
            }
        }
        // Static class call: zcl_foo=>bar( )
        if (op === '=>') {
            const def = this.classes[lowerTarget];
            if (!def)
                throw new Error(`Clase no definida: ${targetExpr.toUpperCase()}`);
            return this.invokeMethod(def, null, methodName, binding, scope, self);
        }
        // super->method( )
        if (lowerTarget === 'super' && self) {
            const curDef = this.classes[self.className];
            const parentDef = curDef?.parent ? this.classes[curDef.parent] : undefined;
            if (!parentDef)
                throw new Error(`La clase ${self.className.toUpperCase()} no tiene superclase.`);
            return this.invokeMethod(parentDef, self, methodName, binding, scope, self);
        }
        // Instance method call (supports chained expressions like NEW zcl_x( )->run( ) or lo_a->get_b( )->do( )!)
        const obj = lowerTarget === 'me' ? self : this.evalExpression(targetExpr, scope, self);
        if (!isAbapObject(obj)) {
            throw new Error(`Referencia nula o no es un objeto: ${targetExpr}->${methodName}`);
        }
        // Built-in PRNG instance method
        if (obj.className === 'cl_abap_random_int' && methodName === 'get_next') {
            const nextSeed = (Number(obj.attrs['_seed']) * 1664525 + 1013904223) >>> 0;
            obj.attrs['_seed'] = nextSeed;
            const min = Number(obj.attrs['_min'] ?? 0);
            const max = Number(obj.attrs['_max'] ?? 100);
            const span = Math.max(1, max - min + 1);
            return min + (nextSeed % span);
        }
        // Clean-Room Educational ALV instance methods (cl_salv_table)
        if (obj.className === 'cl_salv_table') {
            if (methodName === 'get_functions' ||
                methodName === 'get_display_settings' ||
                methodName === 'get_columns' ||
                methodName === 'get_selections' ||
                methodName === 'get_sorts' ||
                methodName === 'get_aggregations') {
                return obj;
            }
            if (methodName === 'set_list_header') {
                const hdr = binding.hasPositional ? binding.positional : binding.importing['value'] ?? Object.values(binding.importing)[0];
                obj.attrs['_title'] = formatValueForOutput(hdr);
                return obj;
            }
            if (methodName === 'set_all' ||
                methodName === 'set_optimize' ||
                methodName === 'set_striped_pattern' ||
                methodName === 'set_selection_mode') {
                return obj;
            }
            if (methodName === 'display') {
                const rows = obj.attrs['_table'];
                const title = String(obj.attrs['_title'] ?? 'Listado ALV Educativo (OpenABAP)');
                this.registerAlvTable(title, rows, 'SALV');
                this.output.push(`[OpenALV / SALV] Grid "${title}" renderizado con ${Array.isArray(rows) ? rows.length : 0} filas (ver pestaña Pantalla / Listado).`);
                return undefined;
            }
        }
        // Built-in exception get_text()
        if (methodName === 'get_text') {
            return String(obj.attrs['text'] ?? obj.attrs['mv_message'] ?? `Excepción ${obj.className.toUpperCase()}`);
        }
        const def = this.classes[obj.className];
        if (!def)
            throw new Error(`Definición no encontrada para ${obj.className.toUpperCase()}`);
        return this.invokeMethod(def, obj, methodName, binding, scope, self);
    }
    handleUnitAssert(methodName, args) {
        this.currentTestAssertions++;
        const act = args['act'];
        const exp = args['exp'];
        const msg = args['msg'] ? String(args['msg']) : undefined;
        switch (methodName) {
            case 'assert_equals': {
                const match = act === exp ||
                    (typeof act === 'number' && typeof exp === 'number' && Math.abs(act - exp) < 1e-6) ||
                    JSON.stringify(act) === JSON.stringify(exp);
                if (!match) {
                    throw new AssertionFailureError(msg ?? `assert_equals falló: se esperaba ${formatValueForOutput(exp)} pero se obtuvo ${formatValueForOutput(act)}`, formatValueForOutput(exp), formatValueForOutput(act));
                }
                return;
            }
            case 'assert_differs': {
                const match = act === exp ||
                    (typeof act === 'number' && typeof exp === 'number' && Math.abs(act - exp) < 1e-6) ||
                    JSON.stringify(act) === JSON.stringify(exp);
                if (match) {
                    throw new AssertionFailureError(msg ?? `assert_differs falló: ambos valores son iguales (${formatValueForOutput(act)}).`, `!= ${formatValueForOutput(exp)}`, formatValueForOutput(act));
                }
                return;
            }
            case 'assert_true':
                if (!act) {
                    throw new AssertionFailureError(msg ?? 'assert_true falló: se esperaba abap_true.', 'abap_true', String(act));
                }
                return;
            case 'assert_false':
                if (act) {
                    throw new AssertionFailureError(msg ?? 'assert_false falló: se esperaba abap_false.', 'abap_false', String(act));
                }
                return;
            case 'assert_initial':
                if (!isInitialValue(act)) {
                    throw new AssertionFailureError(msg ?? `assert_initial falló: se esperaba valor inicial pero se obtuvo ${formatValueForOutput(act)}.`, 'inicial', formatValueForOutput(act));
                }
                return;
            case 'assert_not_initial':
                if (isInitialValue(act)) {
                    throw new AssertionFailureError(msg ?? 'assert_not_initial falló: el valor es inicial/vacío.', 'no inicial', 'inicial');
                }
                return;
            case 'assert_bound':
                if (!isAbapObject(act) && !isDataRef(act)) {
                    throw new AssertionFailureError(msg ?? 'assert_bound falló: la referencia no apunta a una instancia.', 'bound', 'null');
                }
                return;
            case 'assert_not_bound':
                if (isAbapObject(act) || isDataRef(act)) {
                    throw new AssertionFailureError(msg ?? 'assert_not_bound falló: la referencia apunta a una instancia.', 'not bound', 'bound');
                }
                return;
            case 'assert_char_cp':
                if (!this.compareValues(act, exp, 'CP')) {
                    throw new AssertionFailureError(msg ?? `assert_char_cp falló: "${formatValueForOutput(act)}" no coincide con el patrón "${formatValueForOutput(exp)}".`, formatValueForOutput(exp), formatValueForOutput(act));
                }
                return;
            case 'assert_char_np':
                if (!this.compareValues(act, exp, 'NP')) {
                    throw new AssertionFailureError(msg ?? `assert_char_np falló: "${formatValueForOutput(act)}" coincide con el patrón prohibido "${formatValueForOutput(exp)}".`, `NP ${formatValueForOutput(exp)}`, formatValueForOutput(act));
                }
                return;
            case 'assert_number_between': {
                const lower = Number(args['lower'] ?? 0);
                const upper = Number(args['upper'] ?? 0);
                const num = Number(args['number'] ?? act ?? 0);
                if (num < lower || num > upper) {
                    throw new AssertionFailureError(msg ?? `assert_number_between falló: ${num} no está entre ${lower} y ${upper}.`, `[${lower}..${upper}]`, String(num));
                }
                return;
            }
            case 'assert_subrc': {
                const expectedSubrc = exp !== undefined ? Number(exp) : 0;
                const actualSubrc = act !== undefined ? Number(act) : this.sy.subrc;
                if (actualSubrc !== expectedSubrc) {
                    throw new AssertionFailureError(msg ?? `assert_subrc falló: se esperaba sy-subrc=${expectedSubrc} pero fue ${actualSubrc}.`, String(expectedSubrc), String(actualSubrc));
                }
                return;
            }
            case 'fail':
                throw new AssertionFailureError(msg ?? 'Prueba marcada como fallida mediante cl_abap_unit_assert=>fail.');
            default:
                throw new Error(`Método de aserción no soportado: cl_abap_unit_assert=>${methodName}`);
        }
    }
    invokeMethod(cls, instance, methodName, binding, callerScope, callerSelf) {
        let method = cls.methods[methodName];
        if (!method) {
            const foundKey = Object.keys(cls.methods).find((k) => k.endsWith(`~${methodName}`));
            if (foundKey)
                method = cls.methods[foundKey];
        }
        if (!method) {
            method = this.findInheritedMethod(cls.parent, methodName);
        }
        if (!method) {
            throw new Error(`Método ${methodName.toUpperCase()} no encontrado en clase ${cls.name.toUpperCase()}.`);
        }
        const localScope = Object.create(null);
        let returningParam;
        for (const p of method.params) {
            if (p.kind === 'IMPORTING') {
                if (p.name in binding.importing) {
                    localScope[p.name] = binding.importing[p.name];
                }
                else if (binding.hasPositional && method.params.filter((x) => x.kind === 'IMPORTING').length === 1) {
                    localScope[p.name] = binding.positional;
                }
                else if (p.defaultVal !== undefined) {
                    localScope[p.name] = this.evalExpression(p.defaultVal, callerScope, instance);
                }
                else {
                    localScope[p.name] = this.createDefaultForType(p.typeName);
                }
            }
            else if (p.kind === 'RETURNING') {
                returningParam = p.name;
                localScope[p.name] = this.createDefaultForType(p.typeName);
            }
            else if (p.kind === 'CHANGING') {
                if (p.name in binding.changingTargets) {
                    localScope[p.name] = binding.changingTargets[p.name].value;
                }
                else if (p.name in binding.importing) {
                    localScope[p.name] = binding.importing[p.name];
                }
                else {
                    localScope[p.name] = this.createDefaultForType(p.typeName);
                }
            }
            else {
                // EXPORTING
                localScope[p.name] = this.createDefaultForType(p.typeName);
            }
        }
        for (const [k, v] of Object.entries(binding.importing)) {
            if (!(k in localScope)) {
                localScope[k] = v;
            }
        }
        const prevCallable = this.currentCallableKey;
        this.currentCallableKey = `${cls.name}:${methodName}`;
        this.pushCallFrame(`METHOD ${cls.name.toUpperCase()}=>${methodName.toUpperCase()}`, 'METHOD', this.currentLine);
        const methodPerfStart = performance.now();
        const methodStepsStart = this.steps;
        try {
            this.executeNodes(method.body, localScope, instance);
        }
        finally {
            this.recordProfiler(`${cls.name.toUpperCase()}=>${methodName.toUpperCase()}`, 'METHOD', performance.now() - methodPerfStart, this.steps - methodStepsStart);
            this.popCallFrame();
            this.currentCallableKey = prevCallable;
        }
        // Write back EXPORTING parameters to caller's IMPORTING targets
        for (const [paramName, targetExpr] of Object.entries(binding.exportingTargets)) {
            this.assignTarget(targetExpr, localScope[paramName], callerScope, callerSelf);
        }
        // Write back CHANGING parameters to caller's CHANGING targets
        for (const [paramName, info] of Object.entries(binding.changingTargets)) {
            this.assignTarget(info.target, localScope[paramName], callerScope, callerSelf);
        }
        return returningParam ? localScope[returningParam] : undefined;
    }
    evalCondition(raw, scope, self) {
        const cond = raw.trim();
        if (!cond)
            return false;
        if (cond.startsWith('(') && cond.endsWith(')') && this.isBalancedWrapper(cond, '(', ')')) {
            return this.evalCondition(cond.slice(1, -1), scope, self);
        }
        // EQUIV (lowest logical precedence)
        const equivParts = splitTopLevelKeywordStatic(cond, 'EQUIV');
        if (equivParts.length === 2) {
            return this.evalCondition(equivParts[0], scope, self) === this.evalCondition(equivParts[1], scope, self);
        }
        const orParts = splitTopLevelKeywordStatic(cond, 'OR');
        if (orParts.length > 1) {
            return orParts.some((p) => this.evalCondition(p, scope, self));
        }
        // Handle BETWEEN before splitting AND (since BETWEEN a AND b contains AND)
        const betweenMatch = cond.match(/^(.+?)\s+(NOT\s+)?BETWEEN\s+(.+?)\s+AND\s+(.+)$/i);
        if (betweenMatch && findTopLevelKeywordIndex(betweenMatch[1], 'AND') < 0) {
            const val = this.evalExpression(betweenMatch[1], scope, self);
            const low = this.evalExpression(betweenMatch[3], scope, self);
            const high = this.evalExpression(betweenMatch[4], scope, self);
            const inside = this.compareValues(val, low, '>=') && this.compareValues(val, high, '<=');
            return betweenMatch[2] ? !inside : inside;
        }
        const andParts = splitTopLevelKeywordStatic(cond, 'AND');
        if (andParts.length > 1) {
            return andParts.every((p) => this.evalCondition(p, scope, self));
        }
        if (/^NOT\s+/i.test(cond)) {
            return !this.evalCondition(cond.replace(/^NOT\s+/i, ''), scope, self);
        }
        // <obj> IS [NOT] INSTANCE OF <cls_or_intf>
        const isInstanceMatch = cond.match(/^(.+?)\s+IS\s+(NOT\s+)?INSTANCE\s+OF\s+(\w+)$/i);
        if (isInstanceMatch) {
            const val = this.evalExpression(isInstanceMatch[1], scope, self);
            const ok = isAbapObject(val) && this.isInstanceOf(val.className, isInstanceMatch[3]);
            return isInstanceMatch[2] ? !ok : ok;
        }
        // <fs> IS [NOT] ASSIGNED
        const isAssignedMatch = cond.match(/^<(\w+)>\s+IS\s+(NOT\s+)?ASSIGNED$/i);
        if (isAssignedMatch) {
            const fsKey = `<${isAssignedMatch[1].toLowerCase()}>`;
            const ref = scope[fsKey] ?? this.globalScope[fsKey];
            const assigned = isFieldSymbol(ref) && ref.assigned;
            return isAssignedMatch[2] ? !assigned : assigned;
        }
        const isInitMatch = cond.match(/^(.+?)\s+IS\s+(NOT\s+)?INITIAL$/i);
        if (isInitMatch) {
            const val = this.evalExpression(isInitMatch[1], scope, self);
            const init = isInitialValue(val);
            return isInitMatch[2] ? !init : init;
        }
        const isBoundMatch = cond.match(/^(.+?)\s+IS\s+(NOT\s+)?BOUND$/i);
        if (isBoundMatch) {
            const val = this.evalExpression(isBoundMatch[1], scope, self);
            const bound = isAbapObject(val) || isDataRef(val);
            return isBoundMatch[2] ? !bound : bound;
        }
        // SQL / ABAP IN ( 'A', 'B' )
        const inListMatch = cond.match(/^(.+?)\s+(NOT\s+)?IN\s*\(([\s\S]+)\)$/i);
        if (inListMatch) {
            const lhs = this.evalExpression(inListMatch[1], scope, self);
            const candidates = splitTopLevelCommas(inListMatch[3]).map((c) => this.evalExpression(c, scope, self));
            const matched = candidates.some((c) => this.compareValues(lhs, c, '='));
            return inListMatch[2] ? !matched : matched;
        }
        // ABAP SELECT-OPTIONS / RANGE TABLE: <expr> [NOT] IN [@]<range_tab>
        const inRangeMatch = cond.match(/^(.+?)\s+(NOT\s+)?IN\s+@?(\w+)$/i);
        if (inRangeMatch) {
            const lhs = this.evalExpression(inRangeMatch[1], scope, self);
            const rangeVal = this.resolveVariable(inRangeMatch[3], scope, self);
            if (Array.isArray(rangeVal)) {
                const matched = this.evalRangeMatch(lhs, rangeVal);
                return inRangeMatch[2] ? !matched : matched;
            }
        }
        // SQL LIKE 'ORD%'
        const likeMatch = cond.match(/^(.+?)\s+(NOT\s+)?LIKE\s+(.+)$/i);
        if (likeMatch) {
            const lhs = String(this.evalExpression(likeMatch[1], scope, self) ?? '');
            const patRaw = String(this.evalExpression(likeMatch[3], scope, self) ?? '');
            const rx = patRaw
                .slice(0, 256)
                .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
                .replace(/%+/g, '.*')
                .replace(/_/g, '.');
            const matched = new RegExp(`^${rx}$`, 'i').test(lhs);
            return likeMatch[2] ? !matched : matched;
        }
        const ops = [
            '<>',
            '<=',
            '>=',
            '=',
            '<',
            '>',
            'EQ',
            'NE',
            'LT',
            'GT',
            'LE',
            'GE',
            'CO',
            'CN',
            'CA',
            'NA',
            'CS',
            'NS',
            'CP',
            'NP',
        ];
        for (const op of ops) {
            const parts = /^[A-Z]+$/.test(op)
                ? splitTopLevelKeywordStatic(cond, op)
                : this.splitTopLevelOperator(cond, op);
            if (parts.length === 2) {
                const left = this.evalExpression(parts[0], scope, self);
                const right = this.evalExpression(parts[1], scope, self);
                return this.compareValues(left, right, op);
            }
        }
        const truthy = this.evalExpression(cond, scope, self);
        return Boolean(truthy) && truthy !== '';
    }
    compareValues(left, right, op) {
        const l = unwrapValue(left);
        const r = unwrapValue(right);
        const numLeft = typeof l === 'number' ? l : Number(l);
        const numRight = typeof r === 'number' ? r : Number(r);
        const bothNum = typeof l === 'number' || typeof r === 'number'
            ? !Number.isNaN(numLeft) && !Number.isNaN(numRight) && l !== '' && r !== '' && typeof l !== 'boolean' && typeof r !== 'boolean'
            : false;
        const sLeft = String(l ?? '');
        const sRight = String(r ?? '');
        switch (op) {
            case '=':
            case 'EQ':
                if (typeof l === 'boolean' && typeof r === 'boolean')
                    return l === r;
                return bothNum ? numLeft === numRight : sLeft === sRight;
            case '<>':
            case 'NE':
                if (typeof l === 'boolean' && typeof r === 'boolean')
                    return l !== r;
                return bothNum ? numLeft !== numRight : sLeft !== sRight;
            case '<':
            case 'LT':
                return bothNum ? numLeft < numRight : sLeft < sRight;
            case '>':
            case 'GT':
                return bothNum ? numLeft > numRight : sLeft > sRight;
            case '<=':
            case 'LE':
                return bothNum ? numLeft <= numRight : sLeft <= sRight;
            case '>=':
            case 'GE':
                return bothNum ? numLeft >= numRight : sLeft >= sRight;
            case 'CO':
                return [...sLeft].every((ch) => sRight.includes(ch));
            case 'CN':
                return ![...sLeft].every((ch) => sRight.includes(ch));
            case 'CA':
                return [...sLeft].some((ch) => sRight.includes(ch));
            case 'NA':
                return ![...sLeft].some((ch) => sRight.includes(ch));
            case 'CS':
                return sLeft.toLowerCase().includes(sRight.toLowerCase());
            case 'NS':
                return !sLeft.toLowerCase().includes(sRight.toLowerCase());
            case 'CP': {
                const pat = sRight
                    .slice(0, 256)
                    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
                    .replace(/\*+/g, '.*')
                    .replace(/\+/g, '.');
                return new RegExp(`^${pat}$`, 'i').test(sLeft);
            }
            case 'NP': {
                const pat = sRight
                    .slice(0, 256)
                    .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
                    .replace(/\*+/g, '.*')
                    .replace(/\+/g, '.');
                return !new RegExp(`^${pat}$`, 'i').test(sLeft);
            }
            default:
                return false;
        }
    }
    splitTopLevelOperator(str, op) {
        const parts = [];
        let cur = '';
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        let inBacktick = false;
        for (let i = 0; i < str.length; i++) {
            const ch = str[i];
            if (inTemplate && ch === '\\' && i + 1 < str.length) {
                cur += ch + str[i + 1];
                i++;
                continue;
            }
            if (ch === "'" && !inTemplate && !inBacktick)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle && !inBacktick)
                inTemplate = !inTemplate;
            else if (ch === '`' && !inSingle && !inTemplate)
                inBacktick = !inBacktick;
            else if (!inSingle && !inTemplate && !inBacktick) {
                if (ch === '(' || ch === '[')
                    depth++;
                else if (ch === ')' || ch === ']')
                    depth = Math.max(0, depth - 1);
                else if (depth === 0 && str.slice(i, i + op.length) === op) {
                    if (op === '=' && (str[i - 1] === '<' || str[i - 1] === '>' || str[i + 1] === '>')) {
                        cur += ch;
                        continue;
                    }
                    if (op === '<' && (str[i + 1] === '=' || str[i + 1] === '>' || /^<\w+>/.test(str.slice(i)))) {
                        cur += ch;
                        continue;
                    }
                    if (op === '>' && (str[i + 1] === '=' || str[i - 1] === '-' || str[i - 1] === '=' || /\w>$/.test(cur + ch))) {
                        cur += ch;
                        continue;
                    }
                    parts.push(cur.trim());
                    cur = '';
                    i += op.length - 1;
                    continue;
                }
            }
            cur += ch;
        }
        if (cur.trim() || parts.length > 0)
            parts.push(cur.trim());
        return parts;
    }
    splitRightmostAddSub(str) {
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        let inBacktick = false;
        for (let i = str.length - 1; i >= 1; i--) {
            const ch = str[i];
            if (ch === "'" && !inTemplate && !inBacktick)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle && !inBacktick && str[i - 1] !== '\\')
                inTemplate = !inTemplate;
            else if (ch === '`' && !inSingle && !inTemplate)
                inBacktick = !inBacktick;
            else if (!inSingle && !inTemplate && !inBacktick) {
                if (ch === ')' || ch === ']')
                    depth++;
                else if (ch === '(' || ch === '[')
                    depth = Math.max(0, depth - 1);
                else if (depth === 0 && (ch === '+' || ch === '-')) {
                    const prev = str[i - 1];
                    const next = str[i + 1] ?? '';
                    // Never split object arrow '->' or structure component access 'ls_a-field' or '<fs>-field'
                    if (ch === '-' && next === '>')
                        continue;
                    if (ch === '-' && /[\w>]/.test(prev) && /\w/.test(next))
                        continue;
                    const leftTrim = str.slice(0, i).trimEnd();
                    // Never split ABAP substring offset syntax like sy-datum+0(4) or lv_str+2
                    if (ch === '+' && prev !== ' ' && next !== ' ' && /(?:^|[\s(])[a-zA-Z_<][\w>-]*$/.test(leftTrim)) {
                        continue;
                    }
                    // Never treat unary sign right after another operator as binary
                    if (!leftTrim || /[+\-*/(=<>]$/.test(leftTrim))
                        continue;
                    if (prev === ' ' || next === ' ' || ch === '+') {
                        return { left: leftTrim, op: ch, right: str.slice(i + 1).trim() };
                    }
                }
            }
        }
        return null;
    }
    splitRightmostMulDiv(str) {
        let depth = 0;
        let inSingle = false;
        let inTemplate = false;
        let inBacktick = false;
        for (let i = str.length - 1; i >= 1; i--) {
            const ch = str[i];
            if (ch === "'" && !inTemplate && !inBacktick)
                inSingle = !inSingle;
            else if (ch === '|' && !inSingle && !inBacktick && str[i - 1] !== '\\')
                inTemplate = !inTemplate;
            else if (ch === '`' && !inSingle && !inTemplate)
                inBacktick = !inBacktick;
            else if (!inSingle && !inTemplate && !inBacktick) {
                if (ch === ')' || ch === ']')
                    depth++;
                else if (ch === '(' || ch === '[')
                    depth = Math.max(0, depth - 1);
                else if (depth === 0) {
                    // Avoid splitting power operator '**' or data ref dereference '->*'
                    if (ch === '*' && (str[i - 1] === '*' || str[i + 1] === '*' || (str[i - 1] === '>' && str[i - 2] === '-')))
                        continue;
                    if (ch === '*' || ch === '/') {
                        const leftTrim = str.slice(0, i).trimEnd();
                        const rightTrim = str.slice(i + 1).trim();
                        // Never split ABAP namespace prefixes like /ui2/cl_json
                        if (ch === '/' && str[i - 1] !== ' ' && (str[i + 1] ?? '') !== ' ' && /(?:^|[\s(])\/[a-zA-Z0-9_]+$/.test(leftTrim)) {
                            continue;
                        }
                        if (leftTrim && rightTrim) {
                            return { left: leftTrim, op: ch, right: rightTrim };
                        }
                    }
                    if (i >= 4 && str[i] === ' ' && str[i - 4] === ' ') {
                        const word = str.slice(i - 3, i).toUpperCase();
                        if (word === 'DIV' || word === 'MOD') {
                            return { left: str.slice(0, i - 4).trim(), op: word, right: str.slice(i + 1).trim() };
                        }
                    }
                }
            }
        }
        return null;
    }
    evalRangeMatch(val, rangeTable) {
        // Authentic ABAP semantics: an empty SELECT-OPTIONS / RANGE table matches ALL values
        if (rangeTable.length === 0)
            return true;
        const includes = [];
        const excludes = [];
        for (const r of rangeTable) {
            if (!isPlainRecord(r))
                continue;
            const sign = String(r.sign ?? 'I').toUpperCase();
            if (sign === 'E')
                excludes.push(r);
            else
                includes.push(r);
        }
        const matchOne = (entry) => {
            const opt = String(entry.option ?? 'EQ').toUpperCase();
            const low = entry.low ?? '';
            const high = entry.high ?? '';
            switch (opt) {
                case 'EQ':
                    return this.compareValues(val, low, '=');
                case 'NE':
                    return !this.compareValues(val, low, '=');
                case 'GT':
                    return this.compareValues(val, low, '>');
                case 'GE':
                    return this.compareValues(val, low, '>=');
                case 'LT':
                    return this.compareValues(val, low, '<');
                case 'LE':
                    return this.compareValues(val, low, '<=');
                case 'BT':
                    return this.compareValues(val, low, '>=') && this.compareValues(val, high, '<=');
                case 'NB':
                    return !(this.compareValues(val, low, '>=') && this.compareValues(val, high, '<='));
                case 'CP':
                    return this.compareValues(val, low, 'CP');
                case 'NP':
                    return !this.compareValues(val, low, 'CP');
                default:
                    return this.compareValues(val, low, '=');
            }
        };
        const included = includes.length === 0 ? true : includes.some(matchOne);
        const excluded = excludes.some(matchOne);
        return included && !excluded;
    }
}
function executeAbapSandbox(code, options = {}) {
    const runtime = new AbapRuntime(options.database ?? (0, database_1.createSeedDatabase)());
    return runtime.run(code, {
        mode: options.mode ?? 'run',
        repositorySources: options.repositorySources,
        debugMode: options.debugMode,
        breakpointLines: options.breakpointLines,
        selectionInputs: options.selectionInputs,
        skipSelectionScreen: options.skipSelectionScreen,
        ucomm: options.ucomm,
        messageClasses: options.messageClasses,
        bdefs: options.bdefs,
        authProfile: options.authProfile,
    });
}

  }
  };

  var __cache = {};

  function __require(id) {
    if (__cache[id]) {
      return __cache[id].exports;
    }
    var factory = __modules[id];
    if (!factory) {
      throw new Error("Módulo interno OpenABAP no encontrado: " + id);
    }
    var mod = { exports: {} };
    __cache[id] = mod;
    factory(__require, mod.exports, mod);
    return mod.exports;
  }

  var databaseMod = __require("./database");
  var linterMod = __require("./linter");
  var cdsMod = __require("./cds");
  var workbenchMod = __require("./workbench");
  var examplesMod = __require("./examples");
  var interpreterMod = __require("./interpreter");

  // ---------------------------------------------------------------------------
  // Per-student persistent browser state (localStorage) for DDIC, CDS, SRVB, CTS & SQL
  // ---------------------------------------------------------------------------
  var _hydrated = false;

  function safeJsonParse(raw) {
    return JSON.parse(raw, function (key, value) {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return undefined;
      }
      return value;
    });
  }

  function hydrateBrowserState() {
    if (_hydrated) { return; }
    _hydrated = true;
    try {
      if (typeof window === "undefined" || !window.localStorage) { return; }
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw || raw.length > 2 * 1024 * 1024) { return; }
      var saved = safeJsonParse(raw);
      if (!saved || typeof saved !== "object") { return; }
      if (saved.database && typeof saved.database === "object" && !Array.isArray(saved.database)) {
        databaseMod.setLiveDatabase(saved.database);
      }
      if (
        Array.isArray(saved.ddicTables) &&
        Array.isArray(saved.cdsViews) &&
        Array.isArray(saved.serviceBindings) &&
        Array.isArray(saved.transports)
      ) {
        globalThis.__openabapWorkbench = {
          ddicTables: saved.ddicTables.slice(0, 50),
          domains: Array.isArray(saved.domains) && saved.domains.length > 0
            ? saved.domains.slice(0, 60)
            : JSON.parse(JSON.stringify(workbenchMod.DEFAULT_DOMAINS)),
          dataElements: Array.isArray(saved.dataElements) && saved.dataElements.length > 0
            ? saved.dataElements.slice(0, 80)
            : JSON.parse(JSON.stringify(workbenchMod.DEFAULT_DATA_ELEMENTS)),
          messageClasses: Array.isArray(saved.messageClasses) && saved.messageClasses.length > 0
            ? saved.messageClasses.slice(0, 30)
            : JSON.parse(JSON.stringify(workbenchMod.DEFAULT_MESSAGE_CLASSES)),
          cdsViews: saved.cdsViews.slice(0, 50),
          bdefs: Array.isArray(saved.bdefs) && saved.bdefs.length > 0
            ? saved.bdefs.slice(0, 40)
            : JSON.parse(JSON.stringify(workbenchMod.DEFAULT_BDEFS)),
          serviceBindings: saved.serviceBindings.slice(0, 50),
          authProfiles: Array.isArray(saved.authProfiles) && saved.authProfiles.length > 0
            ? saved.authProfiles.slice(0, 20)
            : JSON.parse(JSON.stringify(workbenchMod.DEFAULT_AUTH_PROFILES)),
          activeAuthProfileId: typeof saved.activeAuthProfileId === "string" && saved.activeAuthProfileId
            ? saved.activeAuthProfileId
            : "Z_DEV_FULL",
          authCheckLogs: Array.isArray(saved.authCheckLogs) ? saved.authCheckLogs.slice(0, 80) : [],
          transports: saved.transports.slice(0, 50)
        };
      }
    } catch (_err) {
      // Ignore malformed storage and keep clean seed fixtures
    }
  }

  function persistBrowserState() {
    try {
      if (typeof window === "undefined" || !window.localStorage) { return; }
      var snap = workbenchMod.getWorkbenchSnapshot();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 2,
        ddicTables: snap.ddicTables,
        domains: snap.domains,
        dataElements: snap.dataElements,
        messageClasses: snap.messageClasses,
        cdsViews: snap.cdsViews,
        bdefs: snap.bdefs,
        serviceBindings: snap.serviceBindings,
        authProfiles: snap.authProfiles,
        activeAuthProfileId: snap.activeAuthProfileId,
        authCheckLogs: snap.authCheckLogs,
        transports: snap.transports,
        database: snap.database
      }));
    } catch (_err) {
      // Ignore storage quota / restricted iframe errors
    }
  }

  function clearPersistedBrowserState() {
    try {
      if (typeof window !== "undefined" && window.localStorage) {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch (_err) {}
  }

  function materializeWithCds(baseDb, cdsViews) {
    var cloned = databaseMod.cloneDatabase(baseDb || databaseMod.getLiveDatabase());
    var views = Array.isArray(cdsViews) && cdsViews.length > 0
      ? cdsViews
      : workbenchMod.getLiveCdsViews();
    var cdsNames = {};
    for (var i = 0; i < views.length; i++) {
      var v = views[i];
      if (!v || !v.active || !v.sourceCode) { continue; }
      try {
        var preview = cdsMod.evaluateCdsView(v.sourceCode, cloned);
        if (preview && preview.success) {
          var key = String(v.name || "").toLowerCase();
          cloned[key] = preview.rows || [];
          cdsNames[key] = true;
        }
      } catch (_e) {
        // Ignore individual CDS view evaluation errors so ABAP program can still execute
      }
    }
    return { dbWithCds: cloned, cdsNames: cdsNames };
  }

  function stripVirtualCds(snapshot, cdsNames) {
    var physical = {};
    var keys = Object.keys(snapshot || {});
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i];
      if (!cdsNames[k.toLowerCase()]) {
        physical[k] = snapshot[k];
      }
    }
    return physical;
  }

  function applySimpleODataFilter(rows, filter, strictQuotes) {
    var trimmed = String(filter || "").trim().slice(0, 256);
    if (!trimmed) { return { ok: true, rows: rows }; }
    var m = strictQuotes
      ? trimmed.match(/^(\w+)\s+(eq|ne|gt|ge|lt|le)\s+('([^']*)'|(\d+(?:\.\d+)?))$/i)
      : trimmed.match(/^(\w+)\s+(eq|ne|gt|ge|lt|le)\s+(.+)$/i);
    if (!m) {
      return {
        ok: false,
        error: {
          code: "INVALID_FILTER",
          message: "Formato de $filter soportado: <campo> (eq|ne|gt|ge|lt|le) <valor>. Ejemplo: status eq 'APPROVED'"
        }
      };
    }
    var field = m[1].toLowerCase();
    var op = m[2].toLowerCase();
    var rawVal = strictQuotes
      ? (m[4] !== undefined ? m[4] : Number(m[5]))
      : m[3].trim().replace(/^'|'$/g, "");
    var numVal = typeof rawVal === "number" ? rawVal : Number(rawVal);

    var filtered = rows.filter(function (row) {
      if (!Object.prototype.hasOwnProperty.call(row, field)) { return false; }
      var actual = row[field];
      if (actual === undefined) { return false; }
      var isNum = (typeof rawVal === "number") || (typeof actual === "number" && !Number.isNaN(numVal));
      if (isNum) {
        var nActual = Number(actual);
        if (op === "eq") { return nActual === numVal; }
        if (op === "ne") { return nActual !== numVal; }
        if (op === "gt") { return nActual > numVal; }
        if (op === "ge") { return nActual >= numVal; }
        if (op === "lt") { return nActual < numVal; }
        if (op === "le") { return nActual <= numVal; }
      } else {
        var sActual = String(actual).toLowerCase();
        var sTarget = String(rawVal).toLowerCase();
        if (op === "eq") { return sActual === sTarget; }
        if (op === "ne") { return sActual !== sTarget; }
        if (op === "gt") { return String(actual) > String(rawVal); }
        if (op === "ge") { return String(actual) >= String(rawVal); }
        if (op === "lt") { return String(actual) < String(rawVal); }
        if (op === "le") { return String(actual) <= String(rawVal); }
      }
      return false;
    });
    return { ok: true, rows: filtered };
  }

  function sortODataRows(rows, orderby) {
    var trimmed = String(orderby || "").trim().slice(0, 80);
    if (!trimmed) { return rows; }
    var parts = trimmed.split(/\s+/);
    var col = (parts[0] || "").toLowerCase();
    var desc = (parts[1] || "").toLowerCase() === "desc";
    return rows.slice().sort(function (a, b) {
      var va = Object.prototype.hasOwnProperty.call(a, col) ? a[col] : undefined;
      var vb = Object.prototype.hasOwnProperty.call(b, col) ? b[col] : undefined;
      if (typeof va === "number" && typeof vb === "number") { return desc ? vb - va : va - vb; }
      return desc
        ? String(vb === undefined || vb === null ? "" : vb).localeCompare(String(va === undefined || va === null ? "" : va))
        : String(va === undefined || va === null ? "" : va).localeCompare(String(vb === undefined || vb === null ? "" : vb));
    });
  }

  function mergeRepositoryObjects(userObjects) {
    var aBuiltins = (examplesMod.SANDBOX_EXAMPLES || []).map(function (ex) {
      return {
        id: ex.id || "",
        name: ex.name || "",
        objectType: ex.objectType || "PROG",
        packageName: ex.packageName || "ZLAB_CORE",
        code: typeof ex.code === "string" ? ex.code : "",
        custom: false,
        storage: "builtin"
      };
    });

    if (!Array.isArray(userObjects) || userObjects.length === 0) {
      return aBuiltins;
    }

    var merged = aBuiltins.slice();
    var byId = Object.create(null);
    var byName = Object.create(null);
    for (var i = 0; i < merged.length; i++) {
      if (merged[i].id) { byId[merged[i].id] = i; }
      if (merged[i].name) { byName[String(merged[i].name).toLowerCase()] = i; }
    }

    for (var u = 0; u < userObjects.length; u++) {
      var raw = userObjects[u];
      if (!raw || typeof raw !== "object" || typeof raw.code !== "string" || !raw.code.trim()) {
        continue;
      }
      var norm = {
        id: String(raw.id || ""),
        name: String(raw.name || raw.techName || ("z_local_" + (u + 1))),
        objectType: String(raw.objectType || "PROG").toUpperCase(),
        packageName: String(raw.packageName || "$TMP").toUpperCase(),
        code: raw.code,
        custom: true,
        storage: "indexeddb"
      };
      var matchIdx = -1;
      if (norm.id && Object.prototype.hasOwnProperty.call(byId, norm.id)) {
        matchIdx = byId[norm.id];
      } else if (Object.prototype.hasOwnProperty.call(byName, norm.name.toLowerCase())) {
        matchIdx = byName[norm.name.toLowerCase()];
      }
      if (matchIdx >= 0) {
        merged[matchIdx] = norm;
      } else {
        byId[norm.id] = merged.length;
        byName[norm.name.toLowerCase()] = merged.length;
        merged.push(norm);
      }
    }
    return merged;
  }

  function runAtcCheckInBrowser(userObjects) {
    hydrateBrowserState();
    var db = databaseMod.getLiveDatabase();
    var dbWithCds = workbenchMod.buildDatabaseWithMaterializedCds(db);
    var aAllObjects = mergeRepositoryObjects(userObjects);
    var userObjectsChecked = aAllObjects.filter(function (o) { return o.storage === "indexeddb"; }).length;
    var repoSources = aAllObjects
      .filter(function (e) { return e.objectType === "CLAS" || e.objectType === "INTF" || e.objectType === "INCL" || e.objectType === "FUGR"; })
      .map(function (e) { return e.code; });

    var totalLintErrors = 0;
    var totalLintWarnings = 0;
    var totalTestsPassed = 0;
    var totalTestsFailed = 0;
    var details = [];

    var views = workbenchMod.getLiveCdsViews();
    for (var i = 0; i < views.length; i++) {
      var view = views[i];
      var res = cdsMod.evaluateCdsView(view.sourceCode, db);
      details.push({
        object: "DDLS " + view.name.toUpperCase(),
        check: "Validación Open CDS",
        status: res.success ? "OK" : "ERROR",
        detail: res.success
          ? (res.rows.length + " filas materializadas en " + res.durationMs + " ms")
          : (res.error || "Error CDS")
      });
    }

    for (var j = 0; j < aAllObjects.length; j++) {
      var ex = aAllObjects[j];
      var originSuffix = ex.storage === "indexeddb" ? " [SE80 Local]" : "";
      var objLabel = (ex.objectType || "PROG") + " " + ex.name.toUpperCase() + originSuffix;
      var issues = linterMod.lintAbapCode(ex.code);
      var errs = issues.filter(function (x) { return x.severity === "error"; }).length;
      var warns = issues.filter(function (x) { return x.severity === "warning"; }).length;
      totalLintErrors += errs;
      totalLintWarnings += warns;
      details.push({
        object: objLabel,
        check: "Clean ABAP / Cumplimiento Legal",
        status: errs > 0 ? "ERROR" : (warns > 0 ? "WARN" : "OK"),
        detail: errs + " errores, " + warns + " avisos"
      });

      if (ex.code.indexOf("FOR TESTING") !== -1) {
        var runRes = interpreterMod.executeAbapSandbox(ex.code, {
          mode: "test",
          database: dbWithCds,
          repositorySources: repoSources
        });
        var passed = runRes.unitTests.filter(function (t) { return t.status === "passed"; }).length;
        var failed = runRes.unitTests.filter(function (t) { return t.status === "failed"; }).length;
        var hasRuntimeErr = !runRes.success && runRes.errors && runRes.errors.length > 0;
        if (hasRuntimeErr && failed === 0) {
          failed = 1;
        }
        totalTestsPassed += passed;
        totalTestsFailed += failed;
        details.push({
          object: objLabel,
          check: "ABAP Unit Suite",
          status: (failed > 0 || hasRuntimeErr) ? "ERROR" : "OK",
          detail: hasRuntimeErr
            ? ("Error ejecutando tests: " + runRes.errors[0].message)
            : (passed + "/" + (passed + failed) + " pruebas unitarias aprobadas (" + runRes.durationMs + " ms)")
        });
      }
    }

    var readyToRelease = totalLintErrors === 0 && totalTestsFailed === 0 && !details.some(function (d) { return d.status === "ERROR"; });
    return {
      success: true,
      readyToRelease: readyToRelease,
      summary: {
        totalLintErrors: totalLintErrors,
        totalLintWarnings: totalLintWarnings,
        totalTestsPassed: totalTestsPassed,
        totalTestsFailed: totalTestsFailed,
        userObjectsChecked: userObjectsChecked,
        checkedAt: new Date().toISOString()
      },
      details: details
    };
  }

  return {
    execute: function (opts) {
      hydrateBrowserState();
      var o = opts || {};
      var action = String(o.action || "run");
      var code = typeof o.code === "string" ? o.code : "";
      var repoSources = Array.isArray(o.repositorySources)
        ? o.repositorySources.filter(function (s) { return typeof s === "string" && s.trim().length > 0; })
        : [];

      if (action === "format") {
        return {
          action: "format",
          formattedCode: linterMod.formatAbapCode(code)
        };
      }

      if (action === "lint") {
        return {
          action: "lint",
          lintIssues: linterMod.lintAbapCode(code),
          timestamp: new Date().toISOString()
        };
      }

      if (action === "seed") {
        var seeded = databaseMod.resetLiveDatabase();
        persistBrowserState();
        return {
          action: action,
          databaseSnapshot: seeded,
          timestamp: new Date().toISOString()
        };
      }

      if (action === "reset") {
        clearPersistedBrowserState();
        var wb = workbenchMod.resetWorkbenchState();
        return {
          action: action,
          databaseSnapshot: wb.database,
          workbenchSnapshot: wb,
          timestamp: new Date().toISOString()
        };
      }

      var baseDb = o.database && typeof o.database === "object"
        ? o.database
        : databaseMod.getLiveDatabase();
      var mat = materializeWithCds(baseDb, o.cdsViews);

      var mode = action === "test" ? "test" : "run";
      var result = interpreterMod.executeAbapSandbox(code, {
        mode: mode,
        database: mat.dbWithCds,
        repositorySources: repoSources,
        debugMode: Boolean(o.debugMode),
        breakpointLines: Array.isArray(o.breakpointLines) ? o.breakpointLines : [],
        selectionInputs: o.selectionInputs && typeof o.selectionInputs === "object" ? o.selectionInputs : undefined,
        skipSelectionScreen: Boolean(o.skipSelectionScreen),
        ucomm: typeof o.ucomm === "string" ? o.ucomm : undefined,
        messageClasses: workbenchMod.getLiveMessageClasses(),
        bdefs: workbenchMod.getLiveBdefs(),
        authProfile: workbenchMod.getActiveAuthProfile()
      });

      if (Array.isArray(result.authTrace) && result.authTrace.length > 0) {
        workbenchMod.recordAuthCheckLogs(result.authTrace);
        persistBrowserState();
      }

      result.databaseSnapshot = stripVirtualCds(result.databaseSnapshot, mat.cdsNames);
      if (o.persistSql !== false && mode === "run" && result.success && result.databaseSnapshot) {
        databaseMod.setLiveDatabase(result.databaseSnapshot);
        persistBrowserState();
      }
      return result;
    },

    resetDatabase: function () {
      hydrateBrowserState();
      var fresh = databaseMod.resetLiveDatabase();
      persistBrowserState();
      return fresh;
    },

    syncDatabaseSnapshot: function (dbSnapshot) {
      hydrateBrowserState();
      if (dbSnapshot && typeof dbSnapshot === "object") {
        databaseMod.setLiveDatabase(dbSnapshot);
        persistBrowserState();
      }
    },

    getWorkbenchSnapshot: function () {
      hydrateBrowserState();
      var snap = workbenchMod.getWorkbenchSnapshot();
      var db = databaseMod.getLiveDatabase();
      var firstView = snap.cdsViews[0];
      return {
        ddicTables: snap.ddicTables,
        domains: snap.domains,
        dataElements: snap.dataElements,
        messageClasses: snap.messageClasses,
        cdsViews: snap.cdsViews,
        bdefs: snap.bdefs,
        serviceBindings: snap.serviceBindings,
        authProfiles: snap.authProfiles,
        activeAuthProfileId: snap.activeAuthProfileId,
        authCheckLogs: snap.authCheckLogs,
        transports: snap.transports,
        database: snap.database,
        initialCdsPreview: firstView ? cdsMod.evaluateCdsView(firstView.sourceCode, db) : null,
        metadataXml: workbenchMod.generateODataV4MetadataXml()
      };
    },

    workbenchAction: function (body) {
      hydrateBrowserState();
      try {
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          return { ok: false, status: 400, data: { error: "El cuerpo de la acción debe ser un objeto válido." } };
        }
        var action = typeof body.action === "string" ? body.action : "";

        if (action === "reset") {
          clearPersistedBrowserState();
          var snapReset = workbenchMod.resetWorkbenchState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Workbench OpenABAP restaurado al estado limpio.",
              workbench: snapReset,
              metadataXml: workbenchMod.generateODataV4MetadataXml()
            }
          };
        }

        if (action === "create_table") {
          var created = workbenchMod.createCustomDdicTable(body.tableDef, body.seedRow);
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Tabla transparente " + created.name.toUpperCase() + " activada en DDIC y registrada en orden de transporte.",
              table: created,
              workbench: workbenchMod.getWorkbenchSnapshot(),
              metadataXml: workbenchMod.generateODataV4MetadataXml()
            }
          };
        }

        if (action === "upsert_row") {
          var tblName = String(body.tableName || "");
          var saved = workbenchMod.upsertDdicRow(tblName, body.row || {});
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Registro guardado en " + tblName.toUpperCase() + ".",
              row: saved,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "delete_row") {
          var delTbl = String(body.tableName || "");
          var keyVal = String(body.keyValue || "");
          var deleted = workbenchMod.removeDdicRow(delTbl, keyVal);
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: deleted,
              message: deleted
                ? ("Registro " + keyVal + " eliminado de " + delTbl.toUpperCase() + ".")
                : ("No se encontró el registro " + keyVal + "."),
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "preview_cds") {
          var preview = cdsMod.evaluateCdsView(String(body.sourceCode || ""), databaseMod.getLiveDatabase());
          return {
            ok: true,
            status: 200,
            data: {
              success: preview.success,
              preview: preview
            }
          };
        }

        if (action === "activate_cds") {
          var activated = workbenchMod.saveAndActivateCdsView({
            name: body.name,
            packageName: body.packageName,
            title: body.title,
            description: body.description,
            sourceCode: String(body.sourceCode || "")
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Open CDS View " + activated.view.name.toUpperCase() + " activada y disponible para SELECT ABAP y OData v4.",
              view: activated.view,
              preview: activated.preview,
              workbench: workbenchMod.getWorkbenchSnapshot(),
              metadataXml: workbenchMod.generateODataV4MetadataXml()
            }
          };
        }

        if (action === "create_binding") {
          var binding = workbenchMod.createServiceBinding({
            name: String(body.name || ""),
            entityName: String(body.entityName || ""),
            sourceType: body.sourceType === "TABL" ? "TABL" : "DDLS",
            packageName: body.packageName,
            description: body.description
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Service Binding " + binding.name + " publicado en " + binding.endpoint + ".",
              binding: binding,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "check_transport") {
          return {
            ok: true,
            status: 200,
            data: runAtcCheckInBrowser(body.userObjects)
          };
        }

        if (action === "release_transport") {
          var trId = String(body.transportId || "ZLABK900001");
          var released = workbenchMod.releaseTransportRequest(trId);
          persistBrowserState();
          var wbSnap = workbenchMod.getWorkbenchSnapshot();
          var aMergedObjects = mergeRepositoryObjects(body.userObjects);
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Orden de transporte " + released.id + " liberada con " + released.objects.length + " objetos Workbench y " + aMergedObjects.length + " objetos fuente.",
              transport: released,
              workbench: wbSnap,
              exportBundle: {
                schema: "openabap-lab/transport-bundle/v1",
                format: "abapGit-compatible-clean-room",
                license: "Apache-2.0",
                disclaimer: "Este entorno no es SAP, no está afiliado a SAP y no sustituye un sistema SAP licenciado.",
                transport: released,
                ddicTables: wbSnap.ddicTables,
                cdsViews: wbSnap.cdsViews,
                serviceBindings: wbSnap.serviceBindings,
                programsAndClasses: aMergedObjects.map(function (e) {
                  return {
                    objectType: e.objectType || "PROG",
                    packageName: e.packageName || "ZLAB_CORE",
                    name: e.name,
                    storage: e.storage || "builtin",
                    code: e.code
                  };
                })
              }
            }
          };
        }

        if (action === "create_domain") {
          var dom = workbenchMod.createDdicDomain(body.domainDef || {});
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Dominio DDIC " + dom.name + " activado con " + dom.fixedValues.length + " valores fijos.",
              domain: dom,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "create_data_element") {
          var dtel = workbenchMod.createDdicDataElement(body.dataElementDef || {});
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Elemento de datos " + dtel.name + " activado (dominio " + dtel.domainName + ").",
              dataElement: dtel,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "upsert_message") {
          var msgCls = workbenchMod.upsertMessageEntry({
            className: String(body.className || "ZLAB_MSG"),
            number: String(body.number || "001"),
            text: String(body.text || ""),
            packageName: body.packageName,
            description: body.description
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Mensaje guardado en clase SE91 " + msgCls.name + ".",
              messageClass: msgCls,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "activate_bdef") {
          var bdef = workbenchMod.saveAndActivateBdef({
            sourceCode: String(body.sourceCode || ""),
            packageName: body.packageName,
            description: body.description
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Behavior Definition (BDEF) " + bdef.name.toUpperCase() + " activado (acciones: " + (bdef.actions.join(", ") || "ninguna") + ").",
              bdef: bdef,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "execute_bdef_action") {
          var bdefRes = workbenchMod.executeBdefAction({
            entityName: String(body.entityName || ""),
            operation: body.operation,
            actionName: body.actionName,
            keyValue: body.keyValue,
            payload: body.payload
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: bdefRes.ok,
              message: bdefRes.message,
              row: bdefRes.row,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "set_auth_profile") {
          var prof = workbenchMod.setActiveAuthProfile(String(body.profileId || "Z_DEV_FULL"));
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Perfil PFCG activo cambiado a " + prof.id + " (" + prof.roleTitle + ").",
              profile: prof,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "save_auth_rule") {
          var updatedProf = workbenchMod.updateAuthProfileRule({
            profileId: String(body.profileId || "Z_DEV_FULL"),
            objectName: String(body.objectName || ""),
            description: body.description,
            fields: body.fields || {}
          });
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Regla de autorización actualizada en perfil " + updatedProf.id + ".",
              profile: updatedProf,
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        if (action === "clear_auth_log") {
          workbenchMod.clearAuthCheckLogs();
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              success: true,
              message: "Log SU53 limpiado.",
              workbench: workbenchMod.getWorkbenchSnapshot()
            }
          };
        }

        return { ok: false, status: 400, data: { error: "Acción workbench no reconocida: " + action } };
      } catch (err) {
        return {
          ok: false,
          status: 400,
          data: { error: err instanceof Error ? err.message : "Error en OpenABAP Workbench." }
        };
      }
    },

    odataOrders: function (method, params, body) {
      hydrateBrowserState();
      var m = String(method || "GET").toUpperCase();
      var q = params || {};

      if (m === "GET") {
        var rows = (databaseMod.getLiveDatabase().zlab_orders || []).map(function (r) { return Object.assign({}, r); });
        if (q.$filter && String(q.$filter).trim()) {
          var fRes = applySimpleODataFilter(rows, q.$filter, true);
          if (!fRes.ok) {
            return { ok: false, status: 400, data: { error: fRes.error } };
          }
          rows = fRes.rows;
        }
        if (q.$orderby && String(q.$orderby).trim()) {
          rows = sortODataRows(rows, q.$orderby);
        }
        var totalCount = rows.length;
        if (q.$top) {
          var top = Math.min(100, Math.max(1, parseInt(q.$top, 10) || 10));
          rows = rows.slice(0, top);
        }
        var payload = {
          "@odata.context": "odata/v4/$metadata#Orders",
          "@openabap.disclaimer": "Servicio OData v4 abierto (motor local navegador) con datos sintéticos; no afiliado a SAP.",
          "@openabap.runtime": "browser-emulated"
        };
        if (String(q.$count) === "true") {
          payload["@odata.count"] = totalCount;
        }
        payload.value = rows;
        return { ok: true, status: 200, data: payload };
      }

      if (m === "POST") {
        try {
          var b = body || {};
          var orderId = String(b.order_id || ("ORD-" + Math.floor(2000 + Math.random() * 7999))).trim().slice(0, 24);
          var customerId = String(b.customer_id || "CUST-001").trim().slice(0, 24);
          var productId = String(b.product_id || "PRD-101").trim().slice(0, 24);
          var quantity = Number(b.quantity !== undefined ? b.quantity : 1);
          var netAmount = Number(b.net_amount !== undefined ? b.net_amount : 0);
          var status = String(b.status || "DRAFT").toUpperCase();

          if (!/^ORD-[A-Z0-9-]+$/i.test(orderId)) {
            return { ok: false, status: 400, data: { error: { code: "VALIDATION_ERROR", message: "order_id debe seguir el patrón sintético ORD-XXXX." } } };
          }
          if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000) {
            return { ok: false, status: 400, data: { error: { code: "VALIDATION_ERROR", message: "quantity debe estar entre 1 y 10000." } } };
          }
          if (!Number.isFinite(netAmount) || netAmount < 0 || netAmount > 10000000) {
            return { ok: false, status: 400, data: { error: { code: "VALIDATION_ERROR", message: "net_amount inválido." } } };
          }
          if (["DRAFT", "PENDING", "APPROVED", "CANCELLED"].indexOf(status) === -1) {
            return { ok: false, status: 400, data: { error: { code: "VALIDATION_ERROR", message: "status debe ser DRAFT, PENDING, APPROVED o CANCELLED." } } };
          }

          var created = databaseMod.insertOrderRow({
            order_id: orderId,
            customer_id: customerId,
            product_id: productId,
            quantity: quantity,
            net_amount: netAmount,
            currency: "EUR",
            status: status,
            created_on: new Date().toISOString().slice(0, 10)
          });
          persistBrowserState();
          return {
            ok: true,
            status: 201,
            data: Object.assign({
              "@odata.context": "odata/v4/$metadata#Orders/$entity",
              "@openabap.runtime": "browser-emulated"
            }, created)
          };
        } catch (err) {
          return { ok: false, status: 400, data: { error: { code: "BAD_REQUEST", message: err instanceof Error ? err.message : "Error creando pedido." } } };
        }
      }

      if (m === "DELETE") {
        if (String(q.reset) === "true") {
          var freshDb = databaseMod.resetLiveDatabase();
          persistBrowserState();
          return {
            ok: true,
            status: 200,
            data: {
              message: "Tabla sintética zlab_orders restaurada al estado inicial.",
              count: (freshDb.zlab_orders || []).length,
              database: freshDb
            }
          };
        }
        var delId = q.order_id;
        if (!delId) {
          return { ok: false, status: 400, data: { error: { code: "MISSING_ID", message: "Especifica ?order_id=ORD-XXXX o ?reset=true." } } };
        }
        var removed = databaseMod.deleteOrderRow(String(delId));
        persistBrowserState();
        if (!removed) {
          return { ok: false, status: 404, data: { error: { code: "NOT_FOUND", message: "Pedido sintético " + delId + " no encontrado." } } };
        }
        return { ok: true, status: 200, data: { deleted: delId } };
      }

      return { ok: false, status: 405, data: { error: { code: "METHOD_NOT_ALLOWED", message: "Método no soportado." } } };
    },

    odataEntity: function (entityName, method, params, body) {
      hydrateBrowserState();
      var m = String(method || "GET").toUpperCase();
      var q = params || {};
      var sName = String(entityName || "").trim();
      if (!/^[a-zA-Z0-9_]{3,32}$/.test(sName)) {
        return { ok: false, status: 400, data: { error: { code: "INVALID_ENTITY_NAME", message: "Identificador de entidad OData inválido." } } };
      }

      if (m === "POST") {
        try {
          var saved = workbenchMod.upsertDdicRow(sName, body || {});
          persistBrowserState();
          return {
            ok: true,
            status: 201,
            data: Object.assign({
              "@odata.context": "odata/v4/$metadata#" + encodeURIComponent(sName.toLowerCase()) + "/$entity",
              "@openabap.runtime": "browser-emulated"
            }, saved)
          };
        } catch (err) {
          return { ok: false, status: 400, data: { error: { code: "OPENABAP_WRITE_ERROR", message: err instanceof Error ? err.message : "Error escribiendo entidad." } } };
        }
      }

      try {
        var res = workbenchMod.queryEntityRows(sName);
        var rows = res.rows;
        if (q.$search && String(q.$search).trim()) {
          var sq = String(q.$search).trim().slice(0, 128).toLowerCase();
          rows = rows.filter(function (r) {
            return Object.values(r).some(function (v) { return String(v).toLowerCase().indexOf(sq) !== -1; });
          });
        }
        if (q.$filter && String(q.$filter).trim()) {
          var fr = applySimpleODataFilter(rows, q.$filter, false);
          if (fr.ok) { rows = fr.rows; }
        }
        if (q.$orderby && String(q.$orderby).trim()) {
          rows = sortODataRows(rows, q.$orderby);
        }
        var total = rows.length;
        if (q.$top && !Number.isNaN(Number(q.$top))) {
          var cap = Math.min(100, Math.max(0, Math.floor(Number(q.$top))));
          rows = rows.slice(0, cap);
        }
        var payload = {
          "@odata.context": "odata/v4/$metadata#" + encodeURIComponent(res.entityName),
          "@openabap.sourceType": res.sourceType,
          "@openabap.columns": res.columns,
          "@openabap.runtime": "browser-emulated",
          value: rows
        };
        if (String(q.$count) === "true") {
          payload["@odata.count"] = total;
        }
        return { ok: true, status: 200, data: payload };
      } catch (err) {
        return {
          ok: false,
          status: 404,
          data: { error: { code: "OPENABAP_ENTITY_NOT_FOUND", message: err instanceof Error ? err.message : "Entidad no encontrada" } }
        };
      }
    },

    odataMetadataXml: function () {
      hydrateBrowserState();
      return workbenchMod.generateODataV4MetadataXml();
    }
  };
});
