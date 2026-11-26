import type { CdsPreviewResult, CdsViewDef, SqlRow, SyntheticDatabase } from './types';

/**
 * Motor clean-room Open CDS View Entities (Apache-2.0).
 * Parsea y evalúa vistas declarativas DEFINE VIEW ENTITY ... AS SELECT FROM ...
 * directamente sobre la base de datos sintética ZLAB_*.
 * Sin componentes ni gramáticas propietarias de SAP.
 */

export const DEFAULT_CDS_VIEWS: CdsViewDef[] = [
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

interface CdsJoinClause {
  type: 'inner' | 'left';
  table: string;
  alias: string;
  leftExpr: string;
  rightExpr: string;
}

interface CdsFieldProjection {
  expr: string;
  alias: string;
  isKey: boolean;
}

interface ParsedCdsView {
  viewName: string;
  baseTable: string;
  baseAlias: string;
  joins: CdsJoinClause[];
  fields: CdsFieldProjection[];
  whereClause?: string;
  groupByFields: string[];
  annotations: Record<string, string>;
}

function stripCdsComments(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('\n')
    .map((line) => line.replace(/\/\/.*$/, ''))
    .join('\n');
}

function splitTopLevelCommas(input: string): string[] {
  const parts: string[] = [];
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
      if (ch === '(') depth++;
      else if (ch === ')') depth = Math.max(0, depth - 1);
      else if (ch === ',' && depth === 0) {
        if (cur.trim()) parts.push(cur.trim());
        cur = '';
        continue;
      }
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

const MAX_CDS_SOURCE_BYTES = 16 * 1024;
const MAX_CDS_JOIN_ROWS = 2000;

function utf8ByteLength(str: string): number {
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  return str.length;
}

export function parseCdsView(sourceCode: string): ParsedCdsView {
  if (typeof sourceCode !== 'string' || utf8ByteLength(sourceCode) > MAX_CDS_SOURCE_BYTES) {
    throw new Error('El código fuente Open CDS supera el límite seguro de 16 KB.');
  }
  const clean = stripCdsComments(sourceCode);
  const annotations: Record<string, string> = {};
  const annRegex = /@([\w.]+)\s*:\s*([^\n]+)/g;
  let annM: RegExpExecArray | null;
  while ((annM = annRegex.exec(clean)) !== null) {
    annotations[annM[1]] = annM[2].trim().replace(/^'|'$/g, '');
  }

  const bodyOnly = clean.replace(/^\s*@[^\n]+$/gm, '').trim();

  const headerMatch = bodyOnly.match(
    /define\s+(?:root\s+)?view(?:\s+entity)?\s+(\w+)\s+as\s+select\s+from\s+(\w+)(?:\s+as\s+(\w+))?([\s\S]*?)\{([\s\S]*?)\}([\s\S]*)$/i
  );
  if (!headerMatch) {
    throw new Error(
      'Sintaxis Open CDS inválida. Usa: DEFINE VIEW ENTITY <nombre> AS SELECT FROM <tabla> { campo1, campo2 }.'
    );
  }

  const viewName = headerMatch[1].toLowerCase();
  const baseTable = headerMatch[2].toLowerCase();
  const baseAlias = (headerMatch[3] || baseTable).toLowerCase();
  const joinBlock = (headerMatch[4] || '').trim();
  const selectListRaw = (headerMatch[5] || '').trim();
  const trailing = (headerMatch[6] || '').trim();

  // Parse joins
  const joins: CdsJoinClause[] = [];
  const joinRegex =
    /(inner|left\s+outer|left)\s+join\s+(\w+)(?:\s+as\s+(\w+))?\s+on\s+([\w.]+)\s*=\s*([\w.]+)/gi;
  let jm: RegExpExecArray | null;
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
  const fields: CdsFieldProjection[] = rawFields.map((raw) => {
    let f = raw.replace(/^\s*@[^\n]+\n?/gm, '').trim();
    const isKey = /^key\s+/i.test(f);
    if (isKey) f = f.replace(/^key\s+/i, '').trim();

    const asMatch = f.match(/^([\s\S]+?)\s+as\s+(\w+)$/i);
    if (asMatch) {
      return {
        expr: asMatch[1].trim(),
        alias: asMatch[2].trim().toLowerCase(),
        isKey,
      };
    }

    const simpleCol = f.includes('.') ? f.split('.').pop()! : f;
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
  let whereClause: string | undefined;
  let groupByFields: string[] = [];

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

function resolveField(row: Record<string, string | number | boolean>, token: string): string | number | boolean {
  const clean = token.trim().toLowerCase();
  if (Object.prototype.hasOwnProperty.call(row, clean)) return row[clean];
  if (clean.includes('.')) {
    const bare = clean.split('.').pop()!;
    if (Object.prototype.hasOwnProperty.call(row, bare)) return row[bare];
  }
  return '';
}

function evalScalarExpr(expr: string, row: Record<string, string | number | boolean>): string | number | boolean {
  const t = expr.trim();

  // String literal
  if (/^'[^']*'$/.test(t)) return t.slice(1, -1);
  // Number literal
  if (/^-?\d+(?:\.\d+)?$/.test(t)) return Number(t);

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
    let wm: RegExpExecArray | null;
    while ((wm = whenRegex.exec(whenPart)) !== null) {
      const condExpr = wm[1].trim();
      const thenExpr = wm[2].trim();
      if (switchTargetExpr) {
        const cmpVal = evalScalarExpr(condExpr, row);
        if (String(switchTargetVal) === String(cmpVal)) {
          return evalScalarExpr(thenExpr, row);
        }
      } else if (evalCdsCondition(condExpr, row)) {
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
    if (mulDiv[2] === '*') return Number((l * r).toFixed(2));
    return r === 0 ? 0 : Number((l / r).toFixed(2));
  }

  // Field lookup
  return resolveField(row, t);
}

function evalCdsCondition(cond: string, row: Record<string, string | number | boolean>): boolean {
  const t = cond.trim();
  const orParts = t.split(/\s+or\s+/i);
  if (orParts.length > 1) return orParts.some((p) => evalCdsCondition(p, row));

  const andParts = t.split(/\s+and\s+/i);
  if (andParts.length > 1) return andParts.every((p) => evalCdsCondition(p, row));

  const m = t.match(/^(.+?)\s*(<>|!=|>=|<=|=|>|<)\s*(.+)$/);
  if (!m) return Boolean(evalScalarExpr(t, row));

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

export function evaluateCdsView(sourceCode: string, db: SyntheticDatabase): CdsPreviewResult {
  const start = performance.now();
  try {
    const parsed = parseCdsView(sourceCode);
    const baseRows = db[parsed.baseTable];
    if (!Array.isArray(baseRows)) {
      throw new Error(
        `Fuente "${parsed.baseTable.toUpperCase()}" no encontrada en el Diccionario DDIC sintético.`
      );
    }

    // Build combined rows with alias-prefixed keys
    let workingRows: Record<string, string | number | boolean>[] = baseRows.map((row) => {
      const combined: Record<string, string | number | boolean> = { ...row };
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
      const nextRows: Record<string, string | number | boolean>[] = [];
      for (const leftRow of workingRows) {
        let matched = false;
        for (const rightRaw of joinTable) {
          const rightScoped: Record<string, string | number | boolean> = {};
          for (const [k, v] of Object.entries(rightRaw)) {
            rightScoped[`${join.alias}.${k.toLowerCase()}`] = v;
            rightScoped[k.toLowerCase()] = v;
          }
          const lVal = resolveField(leftRow, join.leftExpr) || resolveField(rightScoped, join.leftExpr);
          const rVal = resolveField(rightScoped, join.rightExpr) || resolveField(leftRow, join.rightExpr);
          if (String(lVal) === String(rVal)) {
            matched = true;
            const merged: Record<string, string | number | boolean> = { ...leftRow };
            for (const [k, v] of Object.entries(rightRaw)) {
              merged[`${join.alias}.${k.toLowerCase()}`] = v;
              if (!Object.prototype.hasOwnProperty.call(merged, k.toLowerCase())) merged[k.toLowerCase()] = v;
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
      workingRows = workingRows.filter((r) => evalCdsCondition(parsed.whereClause!, r));
    }

    const hasAggregates = parsed.fields.some((f) =>
      /^(count|sum|avg|min|max)\s*\(/i.test(f.expr)
    );

    const outputRows: SqlRow[] = [];

    if (parsed.groupByFields.length > 0 || hasAggregates) {
      const groups = new Map<string, Record<string, string | number | boolean>[]>();
      for (const row of workingRows) {
        const gKey = parsed.groupByFields
          .map((gf) => String(resolveField(row, gf)))
          .join('||');
        const list = groups.get(gKey) || [];
        list.push(row);
        groups.set(gKey, list);
      }

      for (const groupRows of groups.values()) {
        const outRow: SqlRow = {};
        for (const field of parsed.fields) {
          const aggM = field.expr.match(/^(count|sum|avg|min|max)\s*\(\s*([^)]+)\s*\)$/i);
          if (aggM) {
            const fn = aggM[1].toLowerCase();
            const arg = aggM[2].trim();
            if (fn === 'count') {
              outRow[field.alias] = groupRows.length;
            } else {
              const vals = groupRows.map((gr) => Number(evalScalarExpr(arg, gr)) || 0);
              if (fn === 'sum') outRow[field.alias] = Number(vals.reduce((a, b) => a + b, 0).toFixed(2));
              else if (fn === 'avg')
                outRow[field.alias] = vals.length
                  ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2))
                  : 0;
              else if (fn === 'min') outRow[field.alias] = vals.length ? Math.min(...vals) : 0;
              else if (fn === 'max') outRow[field.alias] = vals.length ? Math.max(...vals) : 0;
            }
          } else {
            outRow[field.alias] = evalScalarExpr(field.expr, groupRows[0]);
          }
        }
        outputRows.push(outRow);
      }
    } else {
      for (const row of workingRows) {
        const outRow: SqlRow = {};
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
  } catch (err) {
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
