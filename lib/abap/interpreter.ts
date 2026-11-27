import type {
  AuthCheckLogEntry,
  AuthProfileDef,
  BdefDef,
  BreakpointSnapshot,
  CallStackFrame,
  DebugTraceStep,
  DebugVariable,
  ExecutionResult,
  MessageClassDef,
  ProfilerEntry,
  ScreenAlvTable,
  ScreenListLine,
  ScreenMessage,
  ScreenOutputState,
  SelectionFieldDef,
  SqlRow,
  SqlTraceEntry,
  SyntheticDatabase,
  UnitTestCaseResult,
} from './types';
import { cloneDatabase, createSeedDatabase } from './database';
import { lintAbapCode } from './linter';
import { DEFAULT_AUTH_PROFILES, DEFAULT_BDEFS, DEFAULT_MESSAGE_CLASSES } from './workbench';

const MAX_STEPS = 25000;
const MAX_DURATION_MS = 1000;
const MAX_DEBUG_TRACE_STEPS = 1500;

interface ParsedStatement {
  line: number;
  text: string;
}

type AstNode =
  | { kind: 'simple'; line: number; text: string }
  | { kind: 'if'; line: number; branches: Array<{ cond: string | null; body: AstNode[] }> }
  | { kind: 'case'; line: number; expr: string; branches: Array<{ values: string[] | null; body: AstNode[] }> }
  | {
      kind: 'case_type';
      line: number;
      expr: string;
      branches: Array<{ typeName: string | null; intoVar?: string; body: AstNode[] }>;
    }
  | { kind: 'do'; line: number; timesExpr: string | null; body: AstNode[] }
  | { kind: 'while'; line: number; cond: string; body: AstNode[] }
  | {
      kind: 'loop';
      line: number;
      tableExpr: string;
      targetVar: string;
      isAssigning: boolean;
      whereClause?: string;
      fromExpr?: string;
      toExpr?: string;
      body: AstNode[];
    }
  | {
      kind: 'loop_group';
      line: number;
      tableExpr: string;
      rowVar: string;
      isAssigningRow: boolean;
      whereClause?: string;
      groupSpec: string;
      groupVar: string;
      groupDesc: boolean;
      body: AstNode[];
    }
  | {
      kind: 'loop_at_group';
      line: number;
      groupExpr: string;
      targetVar: string;
      isAssigning: boolean;
      whereClause?: string;
      body: AstNode[];
    }
  | {
      kind: 'try';
      line: number;
      tryBody: AstNode[];
      catches: Array<{ excClasses: string[]; intoVar?: string; body: AstNode[] }>;
      cleanupBody: AstNode[];
    };

interface MethodParamDef {
  name: string;
  kind: 'IMPORTING' | 'EXPORTING' | 'CHANGING' | 'RETURNING';
  typeName: string;
  defaultVal?: string;
}

interface MethodDef {
  name: string;
  isStatic: boolean;
  isTesting: boolean;
  params: MethodParamDef[];
  forEvent?: { eventName: string; senderClass: string };
  body: AstNode[];
}

interface FormDef {
  name: string;
  usingParams: string[];
  changingParams: string[];
  body: AstNode[];
}

interface ClassDef {
  name: string;
  parent?: string;
  interfaces: string[];
  isTesting: boolean;
  instanceAttrs: Record<string, unknown>;
  staticAttrs: Record<string, unknown>;
  methods: Record<string, MethodDef>;
  aliases?: Record<string, string>;
  events?: Record<string, MethodParamDef[]>;
}

interface AbapObject {
  __abapObject: true;
  className: string;
  attrs: Record<string, unknown>;
}

interface DataRef {
  __abapDataRef: true;
  get: () => unknown;
  set: (v: unknown) => void;
}

interface AbapGroup {
  __abapGroup: true;
  key: unknown;
  members: unknown[];
}

interface EventHandlerReg {
  senderClass: string;
  eventName: string;
  senderInstance: AbapObject | null;
  handlerObj: AbapObject | null;
  handlerClass: string;
  handlerMethod: string;
}

interface FieldSymbolRef {
  __fieldSymbol: true;
  assigned: boolean;
  get: () => unknown;
  set: (v: unknown) => void;
}

interface ParsedCallBinding {
  importing: Record<string, unknown>; // caller EXPORTING -> callee IMPORTING
  exportingTargets: Record<string, string>; // caller IMPORTING param = targetVar
  changingTargets: Record<string, { target: string; value: unknown }>;
  receivingTarget?: string;
  positional?: unknown;
  hasPositional: boolean;
}

class AbapException extends Error {
  exceptionClass: string;
  obj: AbapObject;

  constructor(exceptionClass: string, message: string, extraAttrs: Record<string, unknown> = {}) {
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
  constructor(public kind: 'EXIT' | 'CONTINUE' | 'RETURN' | 'RETRY') {}
}

class QuotaExceededError extends Error {}

class AssertionFailureError extends Error {
  expected?: string;
  actual?: string;
  constructor(message: string, expected?: string, actual?: string) {
    super(message);
    this.expected = expected;
    this.actual = actual;
  }
}

function isAbapObject(val: unknown): val is AbapObject {
  return typeof val === 'object' && val !== null && '__abapObject' in val && (val as AbapObject).__abapObject === true;
}

function isDataRef(val: unknown): val is DataRef {
  return typeof val === 'object' && val !== null && '__abapDataRef' in val && (val as DataRef).__abapDataRef === true;
}

function isAbapGroup(val: unknown): val is AbapGroup {
  return typeof val === 'object' && val !== null && '__abapGroup' in val && (val as AbapGroup).__abapGroup === true;
}

function isFieldSymbol(val: unknown): val is FieldSymbolRef {
  return typeof val === 'object' && val !== null && '__fieldSymbol' in val && (val as FieldSymbolRef).__fieldSymbol === true;
}

function isPlainRecord(val: unknown): val is Record<string, unknown> {
  return (
    typeof val === 'object' &&
    val !== null &&
    !Array.isArray(val) &&
    !isAbapObject(val) &&
    !isDataRef(val) &&
    !isAbapGroup(val) &&
    !isFieldSymbol(val)
  );
}

function unwrapValue(val: unknown): unknown {
  if (isFieldSymbol(val)) {
    return val.assigned ? val.get() : undefined;
  }
  return val;
}

function formatLiveDatum(now: Date): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

function formatLiveUzeit(now: Date): string {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  const s = String(now.getSeconds()).padStart(2, '0');
  return `${h}${m}${s}`;
}

function stripCommentsAndSplitStatements(code: string): ParsedStatement[] {
  const lines = code.replace(/\r\n/g, '\n').split('\n');
  const statements: ParsedStatement[] = [];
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
        if (buffer.trim() === '') startLine = lineNum;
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
        if (buffer.trim() === '') startLine = lineNum;
        buffer += ch;
        j++;
        continue;
      }

      if (ch === '|' && !inSingle && !inBacktick) {
        inTemplate = !inTemplate;
        if (buffer.trim() === '') startLine = lineNum;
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

function splitTopLevelCommas(str: string): string[] {
  const parts: string[] = [];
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
    if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
    else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
    else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
    else if (!inSingle && !inTemplate && !inBacktick) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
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

function expandChainedStatements(raw: ParsedStatement[]): ParsedStatement[] {
  const result: ParsedStatement[] = [];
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
      if (
        [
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
        ].some((kw) => upperPrefix === kw || upperPrefix.startsWith(kw + ' '))
      ) {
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

function findTopLevelChar(str: string, target: string): number {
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
    if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
    else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
    else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
    else if (!inSingle && !inTemplate && !inBacktick) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
      else if (ch === target && depth === 0) return i;
    }
  }
  return -1;
}

function findMatchingEnd(
  stmts: ParsedStatement[],
  startIdx: number,
  openPattern: RegExp,
  closePattern: RegExp
): number {
  let depth = 0;
  for (let i = startIdx; i < stmts.length; i++) {
    const t = stmts[i].text.trim();
    if (openPattern.test(t)) depth++;
    else if (closePattern.test(t)) {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function defaultValueForType(typeName: string): unknown {
  const t = typeName.toLowerCase().trim();
  if (
    t === 'i' ||
    t === 'int1' ||
    t === 'int2' ||
    t === 'int4' ||
    t === 'int8' ||
    t === 'f' ||
    t === 'p' ||
    t.startsWith('p ') ||
    t === 'decfloat16' ||
    t === 'decfloat34'
  ) {
    return 0;
  }
  if (t === 'abap_bool' || t === 'xsdboolean' || t === 'boolean') return false;
  if (t === 'string' || t === 'c' || t.startsWith('c ') || t === 'd' || t === 't' || t === 'n' || t === 'xstring') {
    return '';
  }
  if (t.includes('table of')) return [];
  return '';
}

function isInitialValue(val: unknown): boolean {
  const v = unwrapValue(val);
  if (v === null || v === undefined) return true;
  if (typeof v === 'string') return v === '';
  if (typeof v === 'number') return v === 0;
  if (typeof v === 'boolean') return v === false;
  if (Array.isArray(v)) return v.length === 0;
  if (isAbapObject(v) || isDataRef(v)) return false;
  if (isAbapGroup(v)) return isInitialValue(v.key);
  if (isPlainRecord(v)) return Object.values(v).every((item) => isInitialValue(item));
  return false;
}

function formatValueForOutput(val: unknown): string {
  const v = unwrapValue(val);
  if (v === null || v === undefined) return '';
  if (typeof v === 'boolean') return v ? 'X' : '';
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') return v;
  if (Array.isArray(v)) {
    if (v.length === 0) return '[] (tabla interna vacía)';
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

function compileBlock(stmts: ParsedStatement[]): AstNode[] {
  const nodes: AstNode[] = [];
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
      if (endIdx < 0) throw new Error(`Falta ENDIF para el bloque IF en línea ${stmt.line}.`);
      const block = stmts.slice(i, endIdx + 1);
      const rawBranches: Array<{ cond: string | null; stmts: ParsedStatement[] }> = [];
      let curBranch: { cond: string | null; stmts: ParsedStatement[] } = {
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
        } else if (/^ENDIF\b/i.test(st)) {
          depth--;
          curBranch.stmts.push(s);
        } else if (depth === 0 && /^ELSEIF\s+/i.test(st)) {
          rawBranches.push(curBranch);
          curBranch = { cond: st.replace(/^ELSEIF\s+/i, ''), stmts: [] };
        } else if (depth === 0 && /^ELSE$/i.test(st)) {
          rawBranches.push(curBranch);
          curBranch = { cond: null, stmts: [] };
        } else {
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
      if (endIdx < 0) throw new Error(`Falta ENDCASE para CASE TYPE OF en línea ${stmt.line}.`);
      const block = stmts.slice(i, endIdx + 1);
      const rawBranches: Array<{ typeName: string | null; intoVar?: string; stmts: ParsedStatement[] }> = [];
      let curBranch: { typeName: string | null; intoVar?: string; stmts: ParsedStatement[] } | null = null;
      let depth = 0;
      for (let k = 1; k < block.length - 1; k++) {
        const s = block[k];
        const st = s.text.trim();
        if (/^CASE\b/i.test(st)) {
          depth++;
          curBranch?.stmts.push(s);
        } else if (/^ENDCASE\b/i.test(st)) {
          depth--;
          curBranch?.stmts.push(s);
        } else if (depth === 0 && /^WHEN\s+OTHERS$/i.test(st)) {
          if (curBranch) rawBranches.push(curBranch);
          curBranch = { typeName: null, stmts: [] };
        } else if (depth === 0 && /^WHEN\s+TYPE\s+/i.test(st)) {
          if (curBranch) rawBranches.push(curBranch);
          const wtM = st.match(/^WHEN\s+TYPE\s+(\w+)(?:\s+INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+)))?$/i);
          curBranch = {
            typeName: (wtM?.[1] ?? '').toLowerCase(),
            intoVar: (wtM?.[2] || wtM?.[3])?.toLowerCase(),
            stmts: [],
          };
        } else {
          curBranch?.stmts.push(s);
        }
      }
      if (curBranch) rawBranches.push(curBranch);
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
      if (endIdx < 0) throw new Error(`Falta ENDCASE para CASE en línea ${stmt.line}.`);
      const block = stmts.slice(i, endIdx + 1);
      const rawBranches: Array<{ values: string[] | null; stmts: ParsedStatement[] }> = [];
      let curBranch: { values: string[] | null; stmts: ParsedStatement[] } | null = null;
      let depth = 0;
      for (let k = 1; k < block.length - 1; k++) {
        const s = block[k];
        const st = s.text.trim();
        if (/^CASE\b/i.test(st)) {
          depth++;
          curBranch?.stmts.push(s);
        } else if (/^ENDCASE\b/i.test(st)) {
          depth--;
          curBranch?.stmts.push(s);
        } else if (depth === 0 && /^WHEN\s+OTHERS$/i.test(st)) {
          if (curBranch) rawBranches.push(curBranch);
          curBranch = { values: null, stmts: [] };
        } else if (depth === 0 && /^WHEN\s+/i.test(st)) {
          if (curBranch) rawBranches.push(curBranch);
          const rawSpec = st.replace(/^WHEN\s+/i, '').trim();
          const byOr = splitTopLevelKeywordStatic(rawSpec, 'OR');
          const allVals: string[] = [];
          for (const part of byOr) {
            for (const c of splitTopLevelCommas(part)) {
              if (c.trim()) allVals.push(c.trim());
            }
          }
          curBranch = { values: allVals, stmts: [] };
        } else {
          curBranch?.stmts.push(s);
        }
      }
      if (curBranch) rawBranches.push(curBranch);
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
      if (endIdx < 0) throw new Error(`Falta ENDDO para DO en línea ${stmt.line}.`);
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
      if (endIdx < 0) throw new Error(`Falta ENDWHILE para WHILE en línea ${stmt.line}.`);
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
      if (endIdx < 0) throw new Error(`Falta ENDLOOP para LOOP AT GROUP en línea ${stmt.line}.`);
      const gm = t.match(
        /^LOOP\s+AT\s+GROUP\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+WHERE\s+(.+))?$/i
      );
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
      if (endIdx < 0) throw new Error(`Falta ENDLOOP para LOOP AT GROUP BY en línea ${stmt.line}.`);
      const lgm = t.match(
        /^LOOP\s+AT\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+WHERE\s+([\s\S]+?))?\s+GROUP\s+BY\s+([\s\S]+?)(?:\s+(ASCENDING|DESCENDING))?(?:\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)))?$/i
      );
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
      if (endIdx < 0) throw new Error(`Falta ENDLOOP para LOOP AT en línea ${stmt.line}.`);
      const m = t.match(
        /^LOOP\s+AT\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?(?:\s+WHERE\s+(.+))?$/i
      );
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
      if (endIdx < 0) throw new Error(`Falta ENDTRY para TRY en línea ${stmt.line}.`);
      const inner = stmts.slice(i + 1, endIdx);
      const tryStmts: ParsedStatement[] = [];
      const catches: Array<{ excClasses: string[]; intoVar?: string; stmts: ParsedStatement[] }> = [];
      const cleanupStmts: ParsedStatement[] = [];
      let section: 'try' | 'catch' | 'cleanup' = 'try';
      let depth = 0;

      for (const s of inner) {
        const st = s.text.trim();
        if (/^TRY$/i.test(st)) depth++;
        else if (/^ENDTRY$/i.test(st)) depth--;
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
        } else if (depth === 0 && /^CLEANUP$/i.test(st)) {
          section = 'cleanup';
          continue;
        }
        if (section === 'try') tryStmts.push(s);
        else if (section === 'catch') catches[catches.length - 1].stmts.push(s);
        else cleanupStmts.push(s);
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

function splitTopLevelKeywordStatic(str: string, keyword: string): string[] {
  const parts: string[] = [];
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
    if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
    else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
    else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
    else if (!inSingle && !inTemplate && !inBacktick) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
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
  if (cur.trim() || parts.length > 0) parts.push(cur.trim());
  return parts;
}

function findTopLevelKeywordIndex(str: string, keyword: string, fromIndex = 0): number {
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
    if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
    else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
    else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
    else if (!inSingle && !inTemplate && !inBacktick) {
      if (ch === '(' || ch === '[') depth++;
      else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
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

function findBalancedClose(str: string, openIdx: number, openCh: string, closeCh: string): number {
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
    if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
    else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
    else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
    else if (!inSingle && !inTemplate && !inBacktick) {
      if (ch === openCh) depth++;
      else if (ch === closeCh) {
        depth--;
        if (depth === 0) return i;
      }
    }
  }
  return -1;
}

class FunctionRaiseSignal {
  constructor(public exceptionName: string) {}
}

interface FunctionDef {
  name: string;
  body: AstNode[];
}

class AbapRuntime {
  output: string[] = [];
  errors: ExecutionResult['errors'] = [];
  unitTests: UnitTestCaseResult[] = [];
  breakpoints: BreakpointSnapshot[] = [];
  debugTrace: DebugTraceStep[] = [];
  debugMode = false;
  breakpointLines: Set<number> = new Set();
  callStack: CallStackFrame[] = [];
  db: SyntheticDatabase;
  committedDb: SyntheticDatabase;
  classes: Record<string, ClassDef> = Object.create(null);
  interfaces: Record<string, ClassDef> = Object.create(null);
  forms: Record<string, FormDef> = Object.create(null);
  functions: Record<string, FunctionDef> = Object.create(null);
  includes: Record<string, string> = Object.create(null);
  structTypes: Record<string, Record<string, unknown>> = Object.create(null);
  scalarTypes: Record<string, string> = Object.create(null);
  tableTypes: Set<string> = new Set();
  globalScope: Record<string, unknown> = Object.create(null);
  staticVars: Record<string, Record<string, unknown>> = Object.create(null);
  currentCallableKey = '__main__';
  eventHandlers: EventHandlerReg[] = [];
  screen: ScreenOutputState = {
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
  selectionFields: Record<string, SelectionFieldDef> = Object.create(null);
  currentBlockId?: string;
  currentBlockTitle?: string;
  currentListColor: ScreenListLine['color'] = 'normal';
  currentListIntensified = false;
  topOfPageNodes: AstNode[] = [];
  topOfPageRendered = false;
  haltProgram = false;
  reportName = 'OPENABAP_REPORT';
  sy: {
    subrc: number;
    dbcnt: number;
    index: number;
    tabix: number;
    datum: string;
    uzeit: string;
    uname: string;
    langu: string;
    mandt: string;
    fdpos: number;
    ucomm: string;
  };
  steps = 0;
  startPerf = 0;
  currentTestAssertions = 0;
  currentLine = 1;
  messageClasses: MessageClassDef[] = DEFAULT_MESSAGE_CLASSES;
  bdefs: BdefDef[] = DEFAULT_BDEFS;
  authProfile: AuthProfileDef = DEFAULT_AUTH_PROFILES[0];
  sqlTrace: SqlTraceEntry[] = [];
  authTrace: AuthCheckLogEntry[] = [];
  profilerMap: Map<string, { unit: string; kind: ProfilerEntry['kind']; calls: number; steps: number; totalMs: number }> =
    new Map();

  constructor(seedDb?: SyntheticDatabase) {
    const now = new Date();
    this.db = seedDb ? cloneDatabase(seedDb) : createSeedDatabase();
    this.committedDb = cloneDatabase(this.db);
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

  private registerBuiltinExceptions() {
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

  private tick(line?: number) {
    if (line !== undefined) this.currentLine = line;
    this.steps++;
    if (this.steps > MAX_STEPS) {
      throw new QuotaExceededError(
        `Cuota de ejecución excedida: máximo ${MAX_STEPS} pasos permitidos en el sandbox aislado (línea ${this.currentLine}).`
      );
    }
    if ((this.steps & 255) === 0 && performance.now() - this.startPerf > MAX_DURATION_MS) {
      throw new QuotaExceededError(
        `Tiempo límite de ejecución excedido (${MAX_DURATION_MS} ms). Verifica posibles bucles infinitos.`
      );
    }
  }

  private captureVariables(scope: Record<string, unknown>): DebugVariable[] {
    const vars: DebugVariable[] = [];
    for (const [key, raw] of Object.entries(scope)) {
      if (key.startsWith('__')) continue;
      let val = raw;
      if (val && typeof val === 'object' && '__fieldSymbol' in (val as Record<string, unknown>)) {
        const fs = val as FieldSymbolRef;
        vars.push({
          name: key.toUpperCase(),
          abapType: 'FIELD-SYMBOL',
          valuePreview: fs.assigned ? formatValueForOutput(fs.get()).slice(0, 140) : '<UNASSIGNED>',
        });
        continue;
      }
      if (Array.isArray(val)) {
        const sample = val.length > 0 ? formatValueForOutput(val[0]).slice(0, 110) : '[]';
        const previewRows: Array<Record<string, unknown>> = val.slice(0, 50).map((item, idx) => {
          if (isPlainRecord(item)) {
            const flat: Record<string, unknown> = { '#': idx + 1 };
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
      } else if (isDataRef(val)) {
        vars.push({
          name: key.toUpperCase(),
          abapType: 'REF TO DATA',
          valuePreview: `->* = ${formatValueForOutput(val.get()).slice(0, 120)}`,
        });
      } else if (isAbapGroup(val)) {
        const memberRows: Array<Record<string, unknown>> = val.members.slice(0, 50).map((item, idx) => {
          if (isPlainRecord(item)) {
            const flat: Record<string, unknown> = { '#': idx + 1 };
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
      } else if (val && typeof val === 'object' && '__abapObject' in (val as Record<string, unknown>)) {
        const obj = val as AbapObject;
        const attrRows: Array<Record<string, unknown>> = Object.entries(obj.attrs).map(([ck, cv], idx) => ({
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
      } else if (isPlainRecord(val)) {
        const compRows: Array<Record<string, unknown>> = Object.entries(val).map(([ck, cv], idx) => ({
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
      } else if (typeof val === 'number') {
        vars.push({
          name: key.toUpperCase(),
          abapType: Number.isInteger(val) ? 'I' : 'P / F',
          valuePreview: String(val),
        });
      } else if (typeof val === 'boolean') {
        vars.push({
          name: key.toUpperCase(),
          abapType: 'ABAP_BOOL',
          valuePreview: val ? 'X (abap_true)' : '  (abap_false)',
        });
      } else {
        vars.push({
          name: key.toUpperCase(),
          abapType: 'STRING',
          valuePreview: String(val ?? '').slice(0, 140),
        });
      }
    }
    return vars.slice(0, 40);
  }

  preloadRepositorySource(sourceCode: string) {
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
        } else {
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
        } else {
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
        const endIdx = findMatchingEnd(
          statements,
          i,
          /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i,
          /^ENDCLASS\b/i
        );
        if (endIdx >= 0) {
          const headerRest = classDefMatch[2] ?? '';
          const isTesting = /\bFOR\s+TESTING\b/i.test(headerRest);
          // Do not run unit tests from preloaded external repository classes when running a report
          if (!isTesting) {
            this.parseClassDefinition(
              classDefMatch[1],
              headerRest,
              statements.slice(i + 1, endIdx)
            );
          }
          i = endIdx + 1;
          continue;
        }
      }

      const classImplMatch = t.match(/^CLASS\s+(\w+)\s+IMPLEMENTATION\b/i);
      if (classImplMatch) {
        const endIdx = findMatchingEnd(
          statements,
          i,
          /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i,
          /^ENDCLASS\b/i
        );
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

  private expandIncludes(statements: ParsedStatement[], depth = 0, seen: Set<string> = new Set()): ParsedStatement[] {
    if (depth > 8) return statements;
    const expanded: ParsedStatement[] = [];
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

  run(
    code: string,
    options: {
      mode: 'run' | 'test';
      repositorySources?: string[];
      debugMode?: boolean;
      breakpointLines?: number[];
      selectionInputs?: Record<string, unknown>;
      skipSelectionScreen?: boolean;
      ucomm?: string;
      messageClasses?: MessageClassDef[];
      bdefs?: BdefDef[];
      authProfile?: AuthProfileDef;
    }
  ): ExecutionResult {
    this.startPerf = performance.now();
    this.committedDb = cloneDatabase(this.db);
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
    const lintIssues = lintAbapCode(code);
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
          } catch {
            // Ignore malformed external repo object so active program still runs
          }
        }
      }
    }
    const statements = this.expandIncludes(stripCommentsAndSplitStatements(code));
    // Automatically enable trace capture when explicit BREAK-POINT or user breakpoints exist
    if (
      !this.debugMode &&
      (this.breakpointLines.size > 0 || statements.some((st) => /^BREAK-POINT\b/i.test(st.text.trim())))
    ) {
      this.debugMode = true;
    }

    try {
      const executableStmts: ParsedStatement[] = [];
      const activeClassNames: string[] = [];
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
          const structName = t.match(/^TYPES\s+BEGIN\s+OF\s+(\w+)$/i)![1].toLowerCase();
          const template: Record<string, unknown> = Object.create(null);
          i++;
          while (i < statements.length && !/^TYPES\s+END\s+OF\b/i.test(statements[i].text.trim())) {
            const fm = statements[i].text.trim().match(/^TYPES\s+(\w+)\s+TYPE\s+(\w+)/i);
            if (fm) template[fm[1].toLowerCase()] = defaultValueForType(fm[2]);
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
          const endIdx = findMatchingEnd(
            statements,
            i,
            /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i,
            /^ENDCLASS\b/i
          );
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
          const endIdx = findMatchingEnd(
            statements,
            i,
            /^CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)\b/i,
            /^ENDCLASS\b/i
          );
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
          if (!clsDef || clsDef.isTesting) continue;
          const implementsClassrun =
            clsDef.interfaces.includes('if_oo_adt_classrun') ||
            Boolean(clsDef.methods['if_oo_adt_classrun~main']);
          if (implementsClassrun) {
            const consoleOut: AbapObject = {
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
    } catch (err) {
      if (err instanceof QuotaExceededError) {
        this.errors.push({ message: err.message, type: 'quota', line: this.currentLine });
      } else if (err instanceof AbapException) {
        this.errors.push({
          message: `Excepción no capturada ${err.exceptionClass.toUpperCase()}: ${err.message}`,
          type: 'exception',
          line: this.currentLine,
        });
      } else if (err instanceof Error) {
        this.errors.push({ message: err.message, type: 'runtime', line: this.currentLine });
      }
    }

    if (this.debugMode && this.debugTrace.length > 0) {
      const lastTrace = this.debugTrace[this.debugTrace.length - 1];
      this.recordDebugStep(
        this.currentLine || lastTrace.line,
        'END-OF-PROGRAM (Estado final en memoria)',
        this.globalScope,
        false,
        null
      );

      // Snap any editor line breakpoints placed on comments/blank lines/headers to the nearest executable step
      for (const bpLine of this.breakpointLines) {
        const hasExact = this.debugTrace.some((st) => st.line === bpLine);
        if (!hasExact) {
          const snapped =
            this.debugTrace.find((st) => st.line >= bpLine) ??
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
    const profilerEntries: ProfilerEntry[] = [];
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
      databaseSnapshot: cloneDatabase(this.db),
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

  private recordProfiler(unit: string, kind: ProfilerEntry['kind'], elapsedMs: number, stepDelta: number) {
    const key = `${kind}:${unit}`;
    const existing = this.profilerMap.get(key);
    if (existing) {
      existing.calls++;
      existing.steps += Math.max(0, stepDelta);
      existing.totalMs += Math.max(0, elapsedMs);
    } else if (this.profilerMap.size < 80) {
      this.profilerMap.set(key, {
        unit,
        kind,
        calls: 1,
        steps: Math.max(0, stepDelta),
        totalMs: Math.max(0, elapsedMs),
      });
    }
  }

  private recordSqlTrace(
    operation: SqlTraceEntry['operation'],
    tableName: string,
    rowsAffected: number,
    elapsedMs: number,
    preview: string
  ) {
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
    this.recordProfiler(
      `${operation} ${tableName.toUpperCase()}`,
      operation === 'EML' ? 'EML' : 'SQL',
      elapsedMs,
      Math.max(1, rowsAffected)
    );
  }

  private pushCallFrame(label: string, kind: CallStackFrame['kind'], line: number) {
    this.callStack.push({
      index: this.callStack.length + 1,
      label,
      kind,
      line,
    });
  }

  private popCallFrame() {
    if (this.callStack.length > 0) {
      this.callStack.pop();
    }
  }

  private recordDebugStep(
    line: number,
    statement: string,
    scope: Record<string, unknown>,
    explicitBp = false,
    self: AbapObject | null = null
  ) {
    if (!this.debugMode || this.debugTrace.length >= MAX_DEBUG_TRACE_STEPS) return;
    const topFrame = this.callStack[this.callStack.length - 1];
    const isBp = explicitBp || this.breakpointLines.has(line);
    const globalVars = this.captureVariables(this.globalScope);
    let localScopeToCapture = scope;
    if (self && self.attrs && Object.keys(self.attrs).length > 0) {
      const merged: Record<string, unknown> = Object.create(null);
      if (scope !== this.globalScope) {
        Object.assign(merged, scope);
      }
      for (const [ak, av] of Object.entries(self.attrs)) {
        merged[`me->${ak}`] = av;
      }
      localScopeToCapture = merged;
    }
    const localVars =
      localScopeToCapture === this.globalScope ? [] : this.captureVariables(localScopeToCapture);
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

  private executeReportLifecycle(
    stmts: ParsedStatement[],
    options: {
      mode: 'run' | 'test';
      selectionInputs?: Record<string, unknown>;
      skipSelectionScreen?: boolean;
    }
  ) {
    type BucketName =
      | 'PRE'
      | 'INITIALIZATION'
      | 'AT_SEL_OUTPUT'
      | 'AT_SEL'
      | 'START_OF_SELECTION'
      | 'END_OF_SELECTION'
      | 'TOP_OF_PAGE';

    const buckets: Record<BucketName, ParsedStatement[]> = {
      PRE: [],
      INITIALIZATION: [],
      AT_SEL_OUTPUT: [],
      AT_SEL: [],
      START_OF_SELECTION: [],
      END_OF_SELECTION: [],
      TOP_OF_PAGE: [],
    };

    let hasExplicitEvents = false;
    let activeBucket: BucketName = 'PRE';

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
    const declStmts: ParsedStatement[] = [];
    const mainStmts: ParsedStatement[] = [];
    const isDeclOrSelStmt = (txt: string): boolean =>
      /^(TABLES|TYPES|DATA(?!\()|CONSTANTS|FIELD-SYMBOLS|PARAMETERS?|SELECT-OPTIONS|SELECTION-SCREEN|RANGES)\b/i.test(
        txt.trim()
      );

    if (hasExplicitEvents) {
      for (const s of buckets.PRE) {
        if (isDeclOrSelStmt(s.text)) declStmts.push(s);
        else mainStmts.push(s);
      }
    } else {
      let seenSelection = false;
      for (const s of buckets.PRE) {
        if (/^(PARAMETERS?|SELECT-OPTIONS|SELECTION-SCREEN)\b/i.test(s.text.trim())) {
          seenSelection = true;
          declStmts.push(s);
        } else if (!seenSelection && isDeclOrSelStmt(s.text)) {
          declStmts.push(s);
        } else {
          mainStmts.push(s);
        }
      }
    }

    // Phase 1: Declarations & Selection Screen metadata
    if (declStmts.length > 0) {
      this.pushCallFrame(`LOAD-OF-PROGRAM (${this.reportName})`, 'EVENT', declStmts[0].line);
      try {
        this.executeNodes(compileBlock(declStmts), this.globalScope, null);
      } finally {
        this.popCallFrame();
      }
    }

    // Phase 2: INITIALIZATION & AT SELECTION-SCREEN OUTPUT
    if (buckets.INITIALIZATION.length > 0 && !this.haltProgram) {
      this.pushCallFrame('EVENT INITIALIZATION', 'EVENT', buckets.INITIALIZATION[0].line);
      try {
        this.executeNodes(compileBlock(buckets.INITIALIZATION), this.globalScope, null);
      } finally {
        this.popCallFrame();
      }
    }
    if (buckets.AT_SEL_OUTPUT.length > 0 && !this.haltProgram) {
      this.pushCallFrame('EVENT AT SELECTION-SCREEN OUTPUT', 'EVENT', buckets.AT_SEL_OUTPUT[0].line);
      try {
        this.executeNodes(compileBlock(buckets.AT_SEL_OUTPUT), this.globalScope, null);
      } finally {
        this.popCallFrame();
      }
    }

    // Capture computed defaults for Selection Screen
    if (this.screen.hasSelectionScreen) {
      this.syncSelectionValuesFromScope();

      // Pause to display Selection Screen if user has not submitted inputs yet
      if (
        options.mode !== 'test' &&
        !options.skipSelectionScreen &&
        !options.selectionInputs
      ) {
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
            const rawIn =
              options.selectionInputs[fDef.name] !== undefined
                ? options.selectionInputs[fDef.name]
                : options.selectionInputs[fKey];
            const rawEmpty =
              typeof rawIn === 'string' && rawIn.trim() === '';
            const v = this.globalScope[fKey];
            const empty =
              rawEmpty ||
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
      } finally {
        this.popCallFrame();
      }
    }

    // Phase 4: START-OF-SELECTION (or main executable body)
    const startBody = [...mainStmts, ...buckets.START_OF_SELECTION];
    if (startBody.length > 0 && !this.haltProgram) {
      this.pushCallFrame('EVENT START-OF-SELECTION', 'EVENT', startBody[0].line);
      try {
        this.executeNodes(compileBlock(startBody), this.globalScope, null);
      } finally {
        this.popCallFrame();
      }
    }

    // Phase 5: END-OF-SELECTION
    if (buckets.END_OF_SELECTION.length > 0 && !this.haltProgram) {
      this.pushCallFrame('EVENT END-OF-SELECTION', 'EVENT', buckets.END_OF_SELECTION[0].line);
      try {
        this.executeNodes(compileBlock(buckets.END_OF_SELECTION), this.globalScope, null);
      } finally {
        this.popCallFrame();
      }
    }
  }

  private syncSelectionValuesFromScope() {
    const out: Record<string, unknown> = Object.create(null);
    for (const [key, def] of Object.entries(this.selectionFields)) {
      const val = this.globalScope[key];
      if (def.kind === 'select_option') {
        const arr = Array.isArray(val) ? val : [];
        const first = arr[0] as Record<string, unknown> | undefined;
        out[def.name] = {
          sign: first ? String(first.sign ?? 'I') : 'I',
          option: first ? String(first.option ?? (first.high ? 'BT' : 'EQ')) : 'EQ',
          low: first ? String(first.low ?? '') : '',
          high: first ? String(first.high ?? '') : '',
        };
      } else if (def.asCheckbox || def.radioGroup) {
        out[def.name] = Boolean(val === true || val === 'X' || val === 'x');
      } else {
        out[def.name] = val !== undefined && val !== null ? String(val) : '';
      }
    }
    this.screen.selectionValues = out;
  }

  private applySelectionInputsToScope(inputs: Record<string, unknown>) {
    for (const [key, def] of Object.entries(this.selectionFields)) {
      const incoming = inputs[def.name] !== undefined ? inputs[def.name] : inputs[key];
      if (incoming === undefined) continue;
      if (def.kind === 'select_option') {
        if (Array.isArray(incoming)) {
          this.globalScope[key] = incoming;
        } else if (isPlainRecord(incoming)) {
          const low = String(incoming.low ?? '').trim();
          const high = String(incoming.high ?? '').trim();
          const sign = String(incoming.sign ?? 'I').toUpperCase() === 'E' ? 'E' : 'I';
          let option = String(incoming.option ?? '').toUpperCase();
          if (!low && !high) {
            this.globalScope[key] = [];
          } else {
            if (!option) {
              option = high ? 'BT' : low.includes('*') ? 'CP' : 'EQ';
            }
            const parsedLow = this.coerceSelectionScalar(low, def.dataType, def.lowerCase);
            const parsedHigh = high ? this.coerceSelectionScalar(high, def.dataType, def.lowerCase) : '';
            this.globalScope[key] = [{ sign, option, low: parsedLow, high: parsedHigh }];
          }
        }
      } else if (def.asCheckbox || def.radioGroup) {
        this.globalScope[key] = Boolean(incoming === true || incoming === 'X' || incoming === 'x');
      } else {
        this.globalScope[key] = this.coerceSelectionScalar(String(incoming ?? ''), def.dataType, def.lowerCase);
      }
    }
  }

  private coerceSelectionScalar(raw: string, dataType: string, lowerCase?: boolean): unknown {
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

  private registerAlvTable(title: string, rawRows: unknown, source: ScreenAlvTable['source']) {
    const arr = Array.isArray(rawRows) ? rawRows : [];
    const colSet = new Set<string>();
    const normalizedRows: Array<Record<string, unknown>> = [];
    for (const item of arr) {
      if (isPlainRecord(item)) {
        const clean: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(item)) {
          const upper = k.toUpperCase();
          colSet.add(upper);
          clean[upper] = v === null || v === undefined || typeof v === 'object' ? formatValueForOutput(v) : v;
        }
        normalizedRows.push(clean);
      } else {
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

  private ensureTopOfPage() {
    if (this.topOfPageRendered || this.topOfPageNodes.length === 0) return;
    this.topOfPageRendered = true;
    const prevColor = this.currentListColor;
    this.currentListColor = 'heading';
    this.pushCallFrame('EVENT TOP-OF-PAGE', 'EVENT', this.topOfPageNodes[0].line);
    try {
      this.executeNodes(this.topOfPageNodes, this.globalScope, null);
    } finally {
      this.popCallFrame();
      this.currentListColor = prevColor;
    }
  }

  private parseFormDefinition(rawName: string, headerRest: string, body: ParsedStatement[]) {
    const name = rawName.toLowerCase();
    const usingParams: string[] = [];
    const changingParams: string[] = [];

    const sections = headerRest.split(/\b(USING|CHANGING)\b/i);
    let kind: 'USING' | 'CHANGING' | null = null;
    for (const part of sections) {
      const up = part.trim().toUpperCase();
      if (up === 'USING' || up === 'CHANGING') {
        kind = up;
        continue;
      }
      if (!kind || !part.trim()) continue;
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
          if (kind === 'USING') usingParams.push(pName);
          else changingParams.push(pName);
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

  private parseClassDefinition(rawName: string, headerRest: string, body: ParsedStatement[]) {
    const name = rawName.toLowerCase();
    const parentMatch = headerRest.match(/\bINHERITING\s+FROM\s+(\w+)/i);
    const isTesting = /\bFOR\s+TESTING\b/i.test(headerRest);

    const def: ClassDef = this.classes[name] ?? {
      name,
      parent: parentMatch ? parentMatch[1].toLowerCase() : undefined,
      interfaces: [],
      isTesting,
      instanceAttrs: Object.create(null),
      staticAttrs: Object.create(null),
      methods: Object.create(null),
    };
    if (parentMatch) def.parent = parentMatch[1].toLowerCase();
    if (isTesting) def.isTesting = true;

    for (const stmt of body) {
      const t = stmt.text.trim();
      if (/^(PUBLIC|PROTECTED|PRIVATE)\s+SECTION$/i.test(t)) continue;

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
            if (!def.events) def.events = Object.create(null);
            for (const [eKey, eVal] of Object.entries(iDef.events)) {
              def.events![`${ifaceName}~${eKey}`] = eVal;
            }
          }
        }
        continue;
      }

      const aliasMatch = t.match(/^ALIASES\s+(\w+)\s+FOR\s+([\w~]+)/i);
      if (aliasMatch) {
        const aliasName = aliasMatch[1].toLowerCase();
        const targetMember = aliasMatch[2].toLowerCase();
        if (!def.aliases) def.aliases = Object.create(null);
        def.aliases![aliasName] = targetMember;
        if (def.methods[targetMember]) {
          def.methods[aliasName] = def.methods[targetMember];
        }
        continue;
      }

      const dataMatch = t.match(
        /^(CLASS-DATA|DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i
      );
      if (dataMatch) {
        const kw = dataMatch[1].toUpperCase();
        const isStatic = kw === 'CLASS-DATA' || kw === 'CONSTANTS';
        const attrName = dataMatch[2].toLowerCase();
        let val: unknown;
        if (dataMatch[3]) val = [];
        else if (dataMatch[5]) val = null;
        else if (dataMatch[7]) val = this.evalExpression(dataMatch[7], this.globalScope, null);
        else val = this.createDefaultForType(dataMatch[6] || 'string');
        if (isStatic) def.staticAttrs[attrName] = val;
        else def.instanceAttrs[attrName] = val;
        continue;
      }

      const eventMatch = t.match(/^(CLASS-EVENTS|EVENTS)\s+(\w+)(.*)$/i);
      if (eventMatch) {
        if (!def.events) def.events = Object.create(null);
        const evName = eventMatch[2].toLowerCase();
        def.events![evName] = this.parseMethodSignature(eventMatch[3] ?? '');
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
        const fallbackIfaceMethod =
          mName.includes('~')
            ? this.interfaces[mName.split('~')[0]]?.methods[mName.split('~')[1]]
            : undefined;
        const params =
          isRedef && parsedParams.length === 0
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

  private parseInterfaceDefinition(rawName: string, body: ParsedStatement[]) {
    const name = rawName.toLowerCase();
    const def: ClassDef = {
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
      const dataMatch = t.match(
        /^(CLASS-DATA|DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i
      );
      if (dataMatch) {
        const kw = dataMatch[1].toUpperCase();
        const isStatic = kw === 'CLASS-DATA' || kw === 'CONSTANTS';
        const attrName = dataMatch[2].toLowerCase();
        let val: unknown;
        if (dataMatch[3]) val = [];
        else if (dataMatch[5]) val = null;
        else if (dataMatch[7]) val = this.evalExpression(dataMatch[7], this.globalScope, null);
        else val = this.createDefaultForType(dataMatch[6] || 'string');
        if (isStatic) def.staticAttrs[attrName] = val;
        else def.instanceAttrs[attrName] = val;
        continue;
      }
      const eventMatch = t.match(/^(CLASS-EVENTS|EVENTS)\s+(\w+)(.*)$/i);
      if (eventMatch) {
        if (!def.events) def.events = Object.create(null);
        def.events![eventMatch[2].toLowerCase()] = this.parseMethodSignature(eventMatch[3] ?? '');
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

  private parseMethodSignature(sig: string): MethodParamDef[] {
    const params: MethodParamDef[] = [];
    const cleaned = sig
      .replace(/\bFOR\s+TESTING\b/gi, '')
      .replace(/\bREDEFINITION\b/gi, '')
      .replace(/\bRAISING\s+[\w\s]+$/i, '')
      .trim();

    if (!cleaned) return params;

    const sections = cleaned.split(/\b(IMPORTING|EXPORTING|CHANGING|RETURNING)\b/i);
    let currentKind: MethodParamDef['kind'] | null = null;

    for (const part of sections) {
      const upper = part.trim().toUpperCase();
      if (upper === 'IMPORTING' || upper === 'EXPORTING' || upper === 'CHANGING' || upper === 'RETURNING') {
        currentKind = upper;
        continue;
      }
      if (!currentKind || !part.trim()) continue;

      const paramRegex =
        /(?:VALUE\(\s*(\w+)\s*\)|(\w+))\s+TYPE\s+(?:REF\s+TO\s+|(?:STANDARD|SORTED|HASHED)\s+TABLE\s+OF\s+)?(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?(?:\s+DEFAULT\s+('[^']*'|[^\s]+))?/gi;
      let match: RegExpExecArray | null;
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

  private parseClassImplementation(rawName: string, body: ParsedStatement[]) {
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
        const compiledMethod: MethodDef = {
          name: mName,
          isStatic: existing?.isStatic ?? false,
          isTesting: existing?.isTesting ?? false,
          params: existing?.params?.length ? existing.params : ifaceFallback?.params ?? [],
          forEvent: existing?.forEvent,
          body: compileBlock(body.slice(i + 1, endIdx)),
        };
        def.methods[mName] = compiledMethod;
        // Keep ALIASES in this class and inherited aliases synchronized with the implemented/redefined method
        let curCls: ClassDef | undefined = def;
        const visitedAlias = new Set<string>();
        while (curCls && !visitedAlias.has(curCls.name)) {
          visitedAlias.add(curCls.name);
          if (curCls.aliases) {
            for (const [aliasKey, targetKey] of Object.entries(curCls.aliases)) {
              if (targetKey === mName) {
                def.methods[aliasKey] = compiledMethod;
              } else if (aliasKey === mName) {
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

  private findInheritedMethod(parentName: string | undefined, methodName: string): MethodDef | undefined {
    let cur = parentName;
    const visited = new Set<string>();
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      const parentDef = this.classes[cur];
      if (!parentDef) break;
      if (parentDef.methods[methodName]) return parentDef.methods[methodName];
      cur = parentDef.parent;
    }
    return undefined;
  }

  private runUnitTests(testClasses: ClassDef[]) {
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
        } catch (err) {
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
          } else if (err instanceof Error) {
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

  private emptyCallBinding(): ParsedCallBinding {
    return {
      importing: {},
      exportingTargets: {},
      changingTargets: {},
      hasPositional: false,
    };
  }

  private createDefaultForType(typeName: string): unknown {
    const clean = typeName.toLowerCase().trim();
    if (this.tableTypes.has(clean)) return [];
    if (this.structTypes[clean]) return { ...this.structTypes[clean] };
    if (this.scalarTypes[clean]) return defaultValueForType(this.scalarTypes[clean]);
    return defaultValueForType(clean);
  }

  private executeNodes(
    nodes: AstNode[],
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ControlSignal | null {
    for (let i = 0; i < nodes.length; i++) {
      if (this.haltProgram) return new ControlSignal('RETURN');
      const node = nodes[i];
      this.tick(node.line);

      switch (node.kind) {
        case 'if': {
          this.recordDebugStep(node.line, `IF ${node.branches[0]?.cond ?? ''}`, scope, false, self);
          for (const br of node.branches) {
            if (br.cond === null || this.evalCondition(br.cond, scope, self)) {
              const sig = this.executeNodes(br.body, scope, self);
              if (sig) return sig;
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
              if (sig) return sig;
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
              if (sig) return sig;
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
              if (sig) return sig;
              break;
            }
            if (isAbapObject(objVal) && this.isInstanceOf(objVal.className, br.typeName)) {
              if (br.intoVar) scope[br.intoVar] = objVal;
              const sig = this.executeNodes(br.body, scope, self);
              if (sig) return sig;
              break;
            }
          }
          break;
        }

        case 'do': {
          const maxIter = node.timesExpr ? Number(this.evalExpression(node.timesExpr, scope, self)) : MAX_STEPS;
          const prevIndex = this.sy.index;
          for (let iter = 1; iter <= maxIter; iter++) {
            if (this.haltProgram) break;
            this.tick(node.line);
            this.sy.index = iter;
            this.recordDebugStep(
              node.line,
              node.timesExpr ? `DO ${node.timesExpr} TIMES (iter ${iter})` : `DO (iter ${iter})`,
              scope,
              false,
              self
            );
            const sig = this.executeNodes(node.body, scope, self);
            if (sig?.kind === 'EXIT') break;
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
            if (sig?.kind === 'EXIT') break;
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
          if (sig) return sig;
          break;
        }

        case 'loop_group': {
          this.recordDebugStep(node.line, `LOOP AT ${node.tableExpr} GROUP BY`, scope, false, self);
          const sig = this.executeLoopGroupNode(node, scope, self);
          if (sig) return sig;
          break;
        }

        case 'loop_at_group': {
          this.recordDebugStep(node.line, `LOOP AT GROUP ${node.groupExpr}`, scope, false, self);
          const sig = this.executeLoopAtGroupNode(node, scope, self);
          if (sig) return sig;
          break;
        }

        case 'try': {
          this.recordDebugStep(node.line, 'TRY', scope, false, self);
          const sig = this.executeTryNode(node, scope, self);
          if (sig) return sig;
          break;
        }

        case 'simple': {
          const t = node.text;
          if (/^REPORT\b/i.test(t) || /^START-OF-SELECTION\b/i.test(t)) break;
          const isExplicitBp = /^BREAK-POINT\b/i.test(t);
          this.recordDebugStep(node.line, t, scope, isExplicitBp, self);
          if (/^EXIT$/i.test(t)) return new ControlSignal('EXIT');
          if (/^CONTINUE$/i.test(t)) return new ControlSignal('CONTINUE');
          if (/^RETURN$/i.test(t)) return new ControlSignal('RETURN');
          if (/^RETRY$/i.test(t)) return new ControlSignal('RETRY');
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

  private executeLoopNode(
    node: Extract<AstNode, { kind: 'loop' }>,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ControlSignal | null {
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
        const fsRef: FieldSymbolRef = {
          __fieldSymbol: true,
          assigned: true,
          get: () => tableVal[rowIdx],
          set: (v: unknown) => {
            tableVal[rowIdx] = v;
          },
        };
        scope[node.targetVar] = fsRef;
      } else {
        scope[node.targetVar] = isPlainRecord(row) ? { ...row } : row;
      }

      const sig = this.executeNodes(node.body, scope, self);
      if (sig?.kind === 'EXIT') break;
      if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY') return sig;
    }

    this.sy.subrc = looped ? 0 : 4;
    return null;
  }

  private executeLoopGroupNode(
    node: Extract<AstNode, { kind: 'loop_group' }>,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ControlSignal | null {
    const tableVal = this.resolveVariable(node.tableExpr, scope, self);
    if (!Array.isArray(tableVal)) {
      throw new Error(`La variable ${node.tableExpr} no es una tabla interna en línea ${node.line}.`);
    }

    const groupsMap = new Map<string, { key: unknown; members: unknown[] }>();
    const specTrim = node.groupSpec.trim();
    const isStructKey = specTrim.startsWith('(') && specTrim.endsWith(')');
    const innerSpec = isStructKey ? specTrim.slice(1, -1).trim() : specTrim;

    for (let idx = 0; idx < tableVal.length; idx++) {
      this.tick(node.line);
      const row = tableVal[idx];
      if (node.whereClause) {
        const rowScope = isPlainRecord(row) ? Object.assign(Object.create(scope), row) : scope;
        if (!this.evalCondition(node.whereClause, rowScope, self)) continue;
      }
      const evalScope: Record<string, unknown> = Object.create(scope);
      evalScope[node.rowVar] = node.isAssigningRow
        ? ({
            __fieldSymbol: true,
            assigned: true,
            get: () => tableVal[idx],
            set: (v: unknown) => {
              tableVal[idx] = v;
            },
          } as FieldSymbolRef)
        : isPlainRecord(row)
          ? { ...row }
          : row;

      let keyVal: unknown;
      if (isStructKey && findTopLevelChar(innerSpec, '=') >= 0) {
        const keyObj: Record<string, unknown> = {};
        const tokens = this.findNamedArgPositions(innerSpec);
        for (let k = 0; k < tokens.length; k++) {
          const valStart = tokens[k].eqIndex + 1;
          const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : innerSpec.length;
          const valExpr = innerSpec.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
          if (/^GROUP\s+(SIZE|INDEX)$/i.test(valExpr)) {
            keyObj[tokens[k].name] = valExpr.toUpperCase();
          } else {
            keyObj[tokens[k].name] = this.evalExpression(valExpr, evalScope, self);
          }
        }
        keyVal = keyObj;
      } else {
        keyVal = this.evalExpression(innerSpec, evalScope, self);
      }

      const mapKey = JSON.stringify(
        isPlainRecord(keyVal)
          ? Object.fromEntries(
              Object.entries(keyVal).filter(([, v]) => v !== 'GROUP SIZE' && v !== 'GROUP INDEX')
            )
          : keyVal
      );
      if (!groupsMap.has(mapKey)) {
        groupsMap.set(mapKey, { key: isPlainRecord(keyVal) ? { ...keyVal } : keyVal, members: [] });
      }
      groupsMap.get(mapKey)!.members.push(row);
    }

    const groups = Array.from(groupsMap.values());
    if (node.groupDesc) groups.reverse();

    let looped = false;
    for (let gIdx = 0; gIdx < groups.length; gIdx++) {
      this.tick(node.line);
      looped = true;
      this.sy.tabix = gIdx + 1;
      const g = groups[gIdx];
      let finalKey = g.key;
      if (isPlainRecord(finalKey)) {
        const hydrated: Record<string, unknown> = { ...finalKey };
        for (const [k, v] of Object.entries(hydrated)) {
          if (v === 'GROUP SIZE') hydrated[k] = g.members.length;
          else if (v === 'GROUP INDEX') hydrated[k] = gIdx + 1;
        }
        finalKey = hydrated;
      }
      const grpObj: AbapGroup = { __abapGroup: true, key: finalKey, members: g.members };
      if (node.groupVar.startsWith('<') && node.groupVar.endsWith('>')) {
        scope[node.groupVar] = {
          __fieldSymbol: true,
          assigned: true,
          get: () => grpObj,
          set: () => {},
        } as FieldSymbolRef;
      } else {
        scope[node.groupVar] = grpObj;
      }
      const sig = this.executeNodes(node.body, scope, self);
      if (sig?.kind === 'EXIT') break;
      if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY') return sig;
    }

    this.sy.subrc = looped ? 0 : 4;
    return null;
  }

  private executeLoopAtGroupNode(
    node: Extract<AstNode, { kind: 'loop_at_group' }>,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ControlSignal | null {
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
        if (!this.evalCondition(node.whereClause, rowScope, self)) continue;
      }
      looped = true;
      this.sy.tabix = idx + 1;
      if (node.isAssigning) {
        const rowIdx = idx;
        scope[node.targetVar] = {
          __fieldSymbol: true,
          assigned: true,
          get: () => grp.members[rowIdx],
          set: (v: unknown) => {
            grp.members[rowIdx] = v;
          },
        } as FieldSymbolRef;
      } else {
        scope[node.targetVar] = isPlainRecord(row) ? { ...row } : row;
      }
      const sig = this.executeNodes(node.body, scope, self);
      if (sig?.kind === 'EXIT') break;
      if (sig?.kind === 'RETURN' || sig?.kind === 'RETRY') return sig;
    }
    this.sy.subrc = looped ? 0 : 4;
    return null;
  }

  private executeTryNode(
    node: Extract<AstNode, { kind: 'try' }>,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ControlSignal | null {
    while (true) {
      this.tick(node.line);
      try {
        const sig = this.executeNodes(node.tryBody, scope, self);
        if (node.cleanupBody.length > 0) this.executeNodes(node.cleanupBody, scope, self);
        return sig;
      } catch (err) {
        if (err instanceof AbapException) {
          const matched = node.catches.find((c) =>
            c.excClasses.some((ec) => this.isInstanceOf(err.exceptionClass, ec))
          );
          if (matched) {
            if (matched.intoVar) {
              scope[matched.intoVar] = err.obj;
            }
            const sig = this.executeNodes(matched.body, scope, self);
            if (sig?.kind === 'RETRY') {
              continue;
            }
            if (node.cleanupBody.length > 0) this.executeNodes(node.cleanupBody, scope, self);
            return sig;
          }
        }
        if (node.cleanupBody.length > 0) this.executeNodes(node.cleanupBody, scope, self);
        throw err;
      }
    }
  }

  private parseStructType(text: string) {
    const beginMatch = text.match(/^TYPES\s*:?\s*BEGIN\s+OF\s+(\w+)\s*,(.*),\s*END\s+OF\s+\1$/i);
    if (!beginMatch) return;
    const structName = beginMatch[1].toLowerCase();
    const fieldsRaw = splitTopLevelCommas(beginMatch[2]);
    const template: Record<string, unknown> = Object.create(null);
    for (const f of fieldsRaw) {
      const fm = f.match(/^(\w+)\s+TYPE\s+(\w+)/i);
      if (fm) {
        template[fm[1].toLowerCase()] = defaultValueForType(fm[2]);
      }
    }
    this.structTypes[structName] = template;
  }

  private isInstanceOf(actualClass: string, targetClass: string): boolean {
    let cur: string | undefined = actualClass.toLowerCase();
    const target = targetClass.toLowerCase();
    const visited = new Set<string>();
    while (cur && !visited.has(cur)) {
      visited.add(cur);
      if (cur === target) return true;
      const def: ClassDef | undefined = this.classes[cur];
      if (def?.interfaces.includes(target)) return true;
      cur = def?.parent;
    }
    return target === 'cx_root' && actualClass.toLowerCase().startsWith('cx_');
  }

  private executeSingleStatement(
    t: string,
    scope: Record<string, unknown>,
    self: AbapObject | null,
    line: number
  ) {
    // Fast-path for direct assignments & compound assignments (hot path inside loops)
    const fastAssign = t.match(/^([a-zA-Z_<][\w><*-]*)\s*(\+=|-=|\*=|\/=|&&=|=)\s*([\s\S]+)$/);
    if (fastAssign && !(fastAssign[2] === '=' && fastAssign[3].startsWith('>'))) {
      const lhs = fastAssign[1];
      const op = fastAssign[2];
      const rhsVal = this.evalExpression(fastAssign[3], scope, self);
      if (op === '=') {
        this.assignTarget(lhs, rhsVal, scope, self);
      } else {
        const curVal = this.resolveVariable(lhs, scope, self);
        let nextVal: unknown;
        if (op === '+=') nextVal = Number(curVal ?? 0) + Number(rhsVal);
        else if (op === '-=') nextVal = Number(curVal ?? 0) - Number(rhsVal);
        else if (op === '*=') nextVal = Number(curVal ?? 0) * Number(rhsVal);
        else if (op === '/=') {
          const d = Number(rhsVal);
          if (d === 0) throw new AbapException('cx_sy_zerodivide', 'División entre cero en asignación /=');
          nextVal = Number(curVal ?? 0) / d;
        } else {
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
      const wa: Record<string, unknown> = Object.create(null);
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
          } else {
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
      const rangeTable: Array<Record<string, unknown>> = [];
      if (defRangeM) {
        const lowVal = this.evalExpression(defRangeM[1], scope, self);
        defLow = String(lowVal ?? '');
        if (defRangeM[2]) {
          const highVal = this.evalExpression(defRangeM[2], scope, self);
          defHigh = String(highVal ?? '');
          defOption = 'BT';
          rangeTable.push({ sign: 'I', option: 'BT', low: lowVal, high: highVal });
        } else {
          defOption = defLow.includes('*') ? 'CP' : 'EQ';
          rangeTable.push({ sign: 'I', option: defOption, low: lowVal, high: '' });
        }
      }
      this.globalScope[sName] = rangeTable;
      this.screen.hasSelectionScreen = true;
      const fieldDef: SelectionFieldDef = {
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
        let initVal: unknown;
        if (defM) {
          initVal = this.evalExpression(defM[1], scope, self);
          if (asCheckbox || radioGroup) {
            initVal = initVal === true || initVal === 'X' || initVal === 'x';
          }
        } else if (asCheckbox) {
          initVal = false;
        } else if (radioGroup) {
          // First radio button in a group defaults to selected (authentic ABAP behavior)
          const hasExistingInGroup = Object.values(this.selectionFields).some((f) => f.radioGroup === radioGroup);
          initVal = !hasExistingInGroup;
        } else {
          initVal = this.createDefaultForType(pType);
        }
        this.globalScope[pName] = initVal;
        this.screen.hasSelectionScreen = true;
        const fieldDef: SelectionFieldDef = {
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
        if (c === 'OFF' || c === 'COL_NORMAL' || c === 'COL_BACKGROUND' || c === '0') this.currentListColor = 'normal';
        else if (c === 'COL_HEADING' || c === '1') this.currentListColor = 'heading';
        else if (c === 'COL_TOTAL' || c === '3') this.currentListColor = 'total';
        else if (c === 'COL_KEY' || c === '4') this.currentListColor = 'key';
        else if (c === 'COL_POSITIVE' || c === '5') this.currentListColor = 'positive';
        else if (c === 'COL_NEGATIVE' || c === '6') this.currentListColor = 'negative';
        else if (c === 'COL_GROUP' || c === '7') this.currentListColor = 'group';
      }
      if (/\bINTENSIFIED\s+OFF\b/i.test(t)) this.currentListIntensified = false;
      else if (/\bINTENSIFIED(?:\s+ON)?\b/i.test(t)) this.currentListIntensified = true;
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
      this.committedDb = cloneDatabase(this.db);
      this.sy.subrc = 0;
      this.recordSqlTrace('COMMIT', 'LUW', 0, performance.now() - t0, t);
      return;
    }
    if (/^ROLLBACK\s+WORK$/i.test(t)) {
      const t0 = performance.now();
      this.db = cloneDatabase(this.committedDb);
      this.sy.subrc = 0;
      this.recordSqlTrace('ROLLBACK', 'LUW', 0, performance.now() - t0, t);
      return;
    }

    // RAP EML: COMMIT ENTITIES / ROLLBACK ENTITIES
    if (/^COMMIT\s+ENTITIES\b/i.test(t)) {
      const t0 = performance.now();
      this.committedDb = cloneDatabase(this.db);
      this.sy.subrc = 0;
      const failM = t.match(/\bFAILED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
      const repM = t.match(/\bREPORTED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
      if (failM) scope[(failM[1] || failM[2]).toLowerCase()] = [];
      if (repM) scope[(repM[1] || repM[2]).toLowerCase()] = [];
      this.recordSqlTrace('COMMIT', 'RAP_LUW', 0, performance.now() - t0, t);
      return;
    }
    if (/^ROLLBACK\s+ENTITIES\b/i.test(t)) {
      const t0 = performance.now();
      this.db = cloneDatabase(this.committedDb);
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
        throw new Error(
          `Módulo de función propietario SAP '${fnUpper}' excluido por política clean-room y licencias SAP. Usa módulos Z_* propios (FUGR) o Open ALV (cl_salv_table).`
        );
      }

      const fnDef = this.functions[fnName];
      if (!fnDef) {
        throw new Error(
          `Módulo de función '${fnUpper}' no encontrado. Defínelo con FUNCTION ${fnName}. ... ENDFUNCTION. o guárdalo en un Grupo de Funciones (FUGR) del Navegador SE80.`
        );
      }

      const rest = callFnMatch[2] || '';
      const fnScope: Record<string, unknown> = Object.create(null);
      const importingTargets: Array<{ param: string; target: string }> = [];
      const changingTargets: Array<{ param: string; target: string }> = [];
      const exceptionsMap: Record<string, number> = Object.create(null);

      // Parse sections: EXPORTING / IMPORTING / CHANGING / TABLES / EXCEPTIONS
      const secRegex = /\b(EXPORTING|IMPORTING|CHANGING|TABLES|EXCEPTIONS)\b/gi;
      const matches: Array<{ kind: string; idx: number; end: number }> = [];
      let sm: RegExpExecArray | null;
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
          } else if (sec.kind === 'IMPORTING') {
            importingTargets.push({ param: pKey, target: exprStr });
            fnScope[pKey] = '';
          } else if (sec.kind === 'CHANGING' || sec.kind === 'TABLES') {
            fnScope[pKey] = this.evalExpression(exprStr, scope, self);
            changingTargets.push({ param: pKey, target: exprStr });
          } else if (sec.kind === 'EXCEPTIONS') {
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
      } catch (fnErr) {
        if (fnErr instanceof FunctionRaiseSignal) {
          const codeNum =
            exceptionsMap[fnErr.exceptionName] ??
            exceptionsMap['others'] ??
            undefined;
          if (codeNum !== undefined) {
            this.sy.subrc = codeNum;
          } else {
            throw new Error(
              `Excepción clásica '${fnErr.exceptionName.toUpperCase()}' lanzada en FUNCTION ${fnUpper} y no capturada en cláusula EXCEPTIONS.`
            );
          }
        } else {
          throw fnErr;
        }
      } finally {
        this.recordProfiler(`FUNCTION ${fnUpper}`, 'FUNCTION', performance.now() - fnPerfStart, this.steps - fnStepsStart);
        this.popCallFrame();
      }
      return;
    }

    // CALL SCREEN <num> (clean-room educational dialog screen)
    const callScreenMatch = t.match(/^CALL\s+SCREEN\s+(\d+|'[^']+')$/i);
    if (callScreenMatch) {
      const scrId = callScreenMatch[1].replace(/'/g, '').padStart(4, '0');
      const fields: Array<{ name: string; label: string; value: string; editable: boolean }> = [];
      for (const [k, v] of Object.entries(this.globalScope)) {
        if (k.startsWith('__') || k.startsWith('<') || Array.isArray(v) || isAbapObject(v) || isPlainRecord(v)) continue;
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
      } as FieldSymbolRef;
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
      } as FieldSymbolRef;
      return;
    }

    // ASSERT [FIELDS ...] [CONDITION] <cond>
    const assertMatch = t.match(/^ASSERT\s+(?:(?:ID\s+\w+\s+)?(?:FIELDS\s+.+?\s+)?CONDITION\s+)?([\s\S]+)$/i);
    if (assertMatch) {
      if (!this.evalCondition(assertMatch[1].trim(), scope, self)) {
        throw new AbapException(
          'cx_sy_assertion_failed',
          `Aserción fallida en línea ${line}: ${assertMatch[1].trim()}`
        );
      }
      return;
    }

    // GET TIME STAMP FIELD [DATA(]var[)]
    const getTsMatch = t.match(/^GET\s+TIME\s+STAMP\s+FIELD\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
    if (getTsMatch) {
      const now = new Date();
      const tsStr =
        String(now.getUTCFullYear()) +
        String(now.getUTCMonth() + 1).padStart(2, '0') +
        String(now.getUTCDate()).padStart(2, '0') +
        String(now.getUTCHours()).padStart(2, '0') +
        String(now.getUTCMinutes()).padStart(2, '0') +
        String(now.getUTCSeconds()).padStart(2, '0');
      const target = getTsMatch[1] ? getTsMatch[1].toLowerCase() : getTsMatch[2];
      if (getTsMatch[1]) scope[target] = Number(tsStr);
      else this.assignTarget(target, Number(tsStr), scope, self);
      return;
    }

    // GET RUN TIME FIELD [DATA(]var[)]
    const getRtMatch = t.match(/^GET\s+RUN\s+TIME\s+FIELD\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
    if (getRtMatch) {
      const micros = Math.max(1, Math.round((performance.now() - this.startPerf) * 1000));
      const target = getRtMatch[1] ? getRtMatch[1].toLowerCase() : getRtMatch[2];
      if (getRtMatch[1]) scope[target] = micros;
      else this.assignTarget(target, micros, scope, self);
      return;
    }

    // DESCRIBE FIELD <expr> [TYPE <tvar>] [LENGTH <lvar> [IN CHARACTER|BYTE MODE]]
    const descFieldMatch = t.match(
      /^DESCRIBE\s+FIELD\s+([\w><-]+)(?:\s+TYPE\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+)))?(?:\s+LENGTH\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))(?:\s+IN\s+(?:CHARACTER|BYTE)\s+MODE)?)?$/i
    );
    if (descFieldMatch && (descFieldMatch[2] || descFieldMatch[3] || descFieldMatch[4] || descFieldMatch[5])) {
      const fVal = this.resolveVariable(descFieldMatch[1], scope, self);
      let abapType = 'C';
      let fLen = 0;
      if (Array.isArray(fVal)) {
        abapType = 'h';
        fLen = fVal.length;
      } else if (isAbapObject(fVal)) {
        abapType = 'r';
        fLen = 8;
      } else if (isDataRef(fVal)) {
        abapType = 'l';
        fLen = 8;
      } else if (isPlainRecord(fVal)) {
        abapType = 'u';
        fLen = Object.keys(fVal).length;
      } else if (typeof fVal === 'number') {
        abapType = Number.isInteger(fVal) ? 'I' : 'P';
        fLen = Number.isInteger(fVal) ? 4 : 8;
      } else if (typeof fVal === 'boolean') {
        abapType = 'C';
        fLen = 1;
      } else {
        const s = String(fVal ?? '');
        abapType = 'g';
        fLen = s.length;
      }
      if (descFieldMatch[2]) scope[descFieldMatch[2].toLowerCase()] = abapType;
      else if (descFieldMatch[3]) this.assignTarget(descFieldMatch[3], abapType, scope, self);
      if (descFieldMatch[4]) scope[descFieldMatch[4].toLowerCase()] = fLen;
      else if (descFieldMatch[5]) this.assignTarget(descFieldMatch[5], fLen, scope, self);
      return;
    }

    // CREATE DATA <dref> TYPE <t> | LIKE <v>
    const createDataMatch = t.match(/^CREATE\s+DATA\s+([\w><-]+)\s+(?:TYPE\s+(?:(?:STANDARD|SORTED|HASHED)\s+(TABLE)\s+OF\s+(\w+)|(\w+))|LIKE\s+([\w><-]+))$/i);
    if (createDataMatch) {
      let boxVal: unknown;
      if (createDataMatch[2]) boxVal = [];
      else if (createDataMatch[4]) boxVal = this.createDefaultForType(createDataMatch[4]);
      else if (createDataMatch[5]) {
        const sample = this.resolveVariable(createDataMatch[5], scope, self);
        boxVal = Array.isArray(sample) ? [] : isPlainRecord(sample) ? { ...sample } : typeof sample === 'number' ? 0 : '';
      } else {
        boxVal = '';
      }
      const dref: DataRef = {
        __abapDataRef: true,
        get: () => boxVal,
        set: (nv: unknown) => {
          boxVal = nv;
        },
      };
      this.assignTarget(createDataMatch[1], dref, scope, self);
      return;
    }

    // SET HANDLER <handler> [FOR <sender|ALL INSTANCES>] [ACTIVATION <flag>]
    const setHandlerMatch = t.match(
      /^SET\s+HANDLER\s+([\w><-]+)(->|=>)(\w+)(?:\s+FOR\s+(ALL\s+INSTANCES|[\w><-]+))?(?:\s+ACTIVATION\s+(.+))?$/i
    );
    if (setHandlerMatch) {
      const targetExpr = setHandlerMatch[1];
      const op = setHandlerMatch[2];
      const handlerMethod = setHandlerMatch[3].toLowerCase();
      const forClause = setHandlerMatch[4]?.trim();
      const activation = setHandlerMatch[5]
        ? Boolean(this.evalExpression(setHandlerMatch[5], scope, self))
        : true;

      let handlerObj: AbapObject | null = null;
      let handlerClass = '';
      if (op === '=>') {
        handlerClass = targetExpr.toLowerCase();
      } else {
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

      let senderInstance: AbapObject | null = null;
      if (forClause && !/^ALL\s+INSTANCES$/i.test(forClause)) {
        const sObj = forClause.toLowerCase() === 'me' ? self : this.resolveVariable(forClause, scope, self);
        if (isAbapObject(sObj)) senderInstance = sObj;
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
      } else {
        this.eventHandlers = this.eventHandlers.filter(
          (h) =>
            !(
              h.handlerClass === handlerClass &&
              h.handlerMethod === handlerMethod &&
              h.handlerObj === handlerObj &&
              (senderInstance === null || h.senderInstance === senderInstance)
            )
        );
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
        if (reg.eventName !== evName) continue;
        if (reg.senderInstance !== null && reg.senderInstance !== self) continue;
        if (senderClass && !this.isInstanceOf(senderClass, reg.senderClass)) continue;
        const hDef = this.classes[reg.handlerClass];
        if (!hDef) continue;
        const binding = this.emptyCallBinding();
        binding.importing = { ...exportedArgs };
        if (self) binding.importing['sender'] = self;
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
            set: (nv: unknown) => dref.set(nv),
          } as FieldSymbolRef;
          this.sy.subrc = 0;
        } else {
          scope[fsKey] = {
            __fieldSymbol: true,
            assigned: false,
            get: () => undefined,
            set: () => {
              throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado.`);
            },
          } as FieldSymbolRef;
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
              set: (nv: unknown) => {
                arr[rIdx] = nv;
              },
            } as FieldSymbolRef;
            this.sy.subrc = 0;
          } else {
            scope[fsKey] = {
              __fieldSymbol: true,
              assigned: false,
              get: () => undefined,
              set: () => {
                throw new Error(`Field-symbol ${fsKey.toUpperCase()} no asignado.`);
              },
            } as FieldSymbolRef;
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
        set: (nv: unknown) => this.assignTarget(srcExpr, nv, scope, self),
      } as FieldSymbolRef;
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
      let lineColor: ScreenListLine['color'] = this.currentListColor;
      let lineInt = this.currentListIntensified;
      const inlineColorM = expr.match(/\s+COLOR\s+(COL_\w+|\d+|OFF)(?:\s+INTENSIFIED(?:\s+(ON|OFF))?)?$/i);
      if (inlineColorM) {
        expr = expr.slice(0, inlineColorM.index).trim();
        const c = inlineColorM[1].toUpperCase();
        if (c === 'OFF' || c === 'COL_NORMAL' || c === '0') lineColor = 'normal';
        else if (c === 'COL_HEADING' || c === '1') lineColor = 'heading';
        else if (c === 'COL_TOTAL' || c === '3') lineColor = 'total';
        else if (c === 'COL_KEY' || c === '4') lineColor = 'key';
        else if (c === 'COL_POSITIVE' || c === '5') lineColor = 'positive';
        else if (c === 'COL_NEGATIVE' || c === '6') lineColor = 'negative';
        else if (c === 'COL_GROUP' || c === '7') lineColor = 'group';
        if (inlineColorM[2]) lineInt = inlineColorM[2].toUpperCase() !== 'OFF';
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
    const staticsMatch = t.match(
      /^STATICS\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i
    );
    if (staticsMatch) {
      const varName = staticsMatch[1].toLowerCase();
      if (!this.staticVars[this.currentCallableKey]) {
        this.staticVars[this.currentCallableKey] = Object.create(null);
      }
      const bucket = this.staticVars[this.currentCallableKey];
      if (!scope['__staticNames__']) {
        scope['__staticNames__'] = new Set<string>();
      }
      (scope['__staticNames__'] as Set<string>).add(varName);
      scope['__staticBucket__'] = bucket;
      if (!(varName in bucket)) {
        if (staticsMatch[2]) bucket[varName] = [];
        else if (staticsMatch[4]) bucket[varName] = null;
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
    const declMatch = t.match(
      /^(?:DATA|CONSTANTS)\s+(\w+)\s+TYPE\s+(?:(?:(?:STANDARD|SORTED|HASHED)\s+)?(TABLE)\s+OF\s+(\w+)(?:\s+WITH\s+.*)?|REF\s+TO\s+(\w+)|(\w+)(?:\s+LENGTH\s+\d+)?(?:\s+DECIMALS\s+\d+)?)(?:\s+VALUE\s+(.+))?$/i
    );
    if (declMatch) {
      const varName = declMatch[1].toLowerCase();
      if (declMatch[2]) {
        scope[varName] = [];
      } else if (declMatch[4]) {
        scope[varName] = null;
      } else {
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
    const appendInitMatch = t.match(
      /^APPEND\s+INITIAL\s+LINE\s+TO\s+([\w><-]+)(?:\s+ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>))?$/i
    );
    if (appendInitMatch) {
      const target = this.resolveVariable(appendInitMatch[1], scope, self);
      if (!Array.isArray(target)) {
        throw new Error(`No se puede ejecutar APPEND INITIAL LINE: ${appendInitMatch[1]} no es una tabla interna (línea ${line}).`);
      }
      const newRow: Record<string, unknown> = {};
      const newIdx = target.length;
      target.push(newRow);
      this.sy.tabix = newIdx + 1;
      const fsName = appendInitMatch[2] || appendInitMatch[3];
      if (fsName) {
        scope[`<${fsName.toLowerCase()}>`] = {
          __fieldSymbol: true,
          assigned: true,
          get: () => target[newIdx],
          set: (nv: unknown) => {
            target[newIdx] = nv;
          },
        } as FieldSymbolRef;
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
        const existingIdx = target.findIndex(
          (row) => isPlainRecord(row) && keyFields.every((k) => row[k] === wa[k])
        );
        if (existingIdx >= 0) {
          const existing = target[existingIdx] as Record<string, unknown>;
          for (const nf of numFields) {
            existing[nf] = Number(existing[nf] ?? 0) + Number(wa[nf] ?? 0);
          }
          this.sy.tabix = existingIdx + 1;
        } else {
          target.push({ ...wa });
          this.sy.tabix = target.length;
        }
      } else {
        target.push(wa);
        this.sy.tabix = target.length;
      }
      this.sy.subrc = 0;
      return;
    }

    // APPEND LINES OF <src> [FROM n1] [TO n2] TO <dst>
    const appendLinesMatch = t.match(
      /^APPEND\s+LINES\s+OF\s+([\w><-]+)(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?\s+TO\s+([\w><-]+)$/i
    );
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
    const insertLinesMatch = t.match(
      /^INSERT\s+LINES\s+OF\s+([\w><-]+)(?:\s+FROM\s+([^\s]+))?(?:\s+TO\s+([^\s]+))?\s+INTO\s+(?:TABLE\s+)?([\w><-]+)(?:\s+INDEX\s+(.+))?$/i
    );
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
      } else {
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
      } else {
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
      if (!Array.isArray(target)) throw new Error(`MODIFY requiere una tabla interna (línea ${line}).`);
      const wa = this.evalExpression(modItabMatch[2], scope, self);
      const idx = modItabMatch[3] ? Number(this.evalExpression(modItabMatch[3], scope, self)) - 1 : this.sy.tabix - 1;
      if (idx >= 0 && idx < target.length) {
        target[idx] = isPlainRecord(wa) ? { ...wa } : wa;
        this.sy.subrc = 0;
      } else {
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
      if (!Array.isArray(target)) throw new Error(`SORT requiere una tabla interna (línea ${line}).`);
      const specs: Array<{ field: string; desc: boolean }> = [];
      if (sortMatch[2]) {
        const tokens = sortMatch[2].trim().split(/\s+/);
        for (let k = 0; k < tokens.length; k++) {
          const up = tokens[k].toUpperCase();
          if (up === 'ASCENDING' || up === 'DESCENDING') continue;
          const nextUp = tokens[k + 1]?.toUpperCase();
          specs.push({ field: tokens[k].toLowerCase(), desc: nextUp === 'DESCENDING' });
        }
      }
      target.sort((a, b) => {
        if (specs.length === 0) {
          if (typeof a === 'number' && typeof b === 'number') return a - b;
          return String(a ?? '').localeCompare(String(b ?? ''));
        }
        for (const sp of specs) {
          const va = isPlainRecord(a) ? a[sp.field] : a;
          const vb = isPlainRecord(b) ? b[sp.field] : b;
          let cmp = 0;
          if (typeof va === 'number' && typeof vb === 'number') cmp = va - vb;
          else cmp = String(va ?? '').localeCompare(String(vb ?? ''));
          if (cmp !== 0) return sp.desc ? -cmp : cmp;
        }
        return 0;
      });
      return;
    }

    // DELETE ADJACENT DUPLICATES FROM <itab> [COMPARING <fields>]
    const delDupMatch = t.match(/^DELETE\s+ADJACENT\s+DUPLICATES\s+FROM\s+([\w><-]+)(?:\s+COMPARING\s+(.+))?$/i);
    if (delDupMatch) {
      const target = this.resolveVariable(delDupMatch[1], scope, self);
      if (!Array.isArray(target)) throw new Error(`DELETE ADJACENT DUPLICATES requiere una tabla interna (línea ${line}).`);
      const fields =
        delDupMatch[2] && !/^ALL\s+FIELDS$/i.test(delDupMatch[2].trim())
          ? delDupMatch[2]
              .trim()
              .split(/\s+/)
              .map((f) => f.toLowerCase())
          : null;
      const deduped: unknown[] = [];
      for (const row of target) {
        const prev = deduped[deduped.length - 1];
        let same = false;
        if (prev !== undefined) {
          if (fields && isPlainRecord(row) && isPlainRecord(prev)) {
            same = fields.every((f) => row[f] === prev[f]);
          } else {
            same = JSON.stringify(row) === JSON.stringify(prev);
          }
        }
        if (!same) deduped.push(row);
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
      if (!Array.isArray(target)) throw new Error(`DELETE INDEX requiere una tabla interna (línea ${line}).`);
      const idx = Number(this.evalExpression(delIdxMatch[2], scope, self)) - 1;
      if (idx >= 0 && idx < target.length) {
        target.splice(idx, 1);
        this.sy.subrc = 0;
      } else {
        this.sy.subrc = 4;
      }
      return;
    }

    // DELETE <itab> WHERE <cond>
    const delItabMatch = t.match(/^DELETE\s+([\w><-]+)\s+WHERE\s+(.+)$/i);
    if (delItabMatch) {
      const target = this.resolveVariable(delItabMatch[1], scope, self);
      if (!Array.isArray(target)) throw new Error(`DELETE WHERE requiere una tabla interna (línea ${line}).`);
      const kept = target.filter((row) => {
        if (!isPlainRecord(row)) return true;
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
    const readTabMatchA = readStmtClean.match(
      /^READ\s+TABLE\s+([\w><-]+)\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)|(TRANSPORTING\s+NO\s+FIELDS))\s+(?:INDEX\s+(.+)|WITH\s+(?:TABLE\s+)?KEY\s+(.+))$/i
    );
    const readTabMatchB = !readTabMatchA
      ? readStmtClean.match(
          /^READ\s+TABLE\s+([\w><-]+)\s+(?:INDEX\s+(.+?)|WITH\s+(?:TABLE\s+)?KEY\s+(.+?))\s+(?:INTO\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))|ASSIGNING\s+(?:FIELD-SYMBOL\(\s*<(\w+)>\s*\)|<(\w+)>)|(TRANSPORTING\s+NO\s+FIELDS))$/i
        )
      : null;
    if (readTabMatchA || readTabMatchB) {
      const tabExpr = readTabMatchA ? readTabMatchA[1] : readTabMatchB![1];
      const target = this.resolveVariable(tabExpr, scope, self);
      if (!Array.isArray(target)) throw new Error(`READ TABLE requiere una tabla interna (línea ${line}).`);
      const intoVar = (readTabMatchA ? readTabMatchA[2] || readTabMatchA[3] : readTabMatchB![4] || readTabMatchB![5])?.toLowerCase();
      const fsName = (readTabMatchA ? readTabMatchA[4] || readTabMatchA[5] : readTabMatchB![6] || readTabMatchB![7])?.toLowerCase();
      const indexExpr = readTabMatchA ? readTabMatchA[7] : readTabMatchB![2];
      const keyExpr = readTabMatchA ? readTabMatchA[8] : readTabMatchB![3];
      let foundIdx = -1;

      if (indexExpr) {
        const idx = Number(this.evalExpression(indexExpr, scope, self)) - 1;
        if (idx >= 0 && idx < target.length) foundIdx = idx;
      } else if (keyExpr) {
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
              if (prev > curr) { isSortedAsc = false; break; }
            } else if (String(prev ?? '') > String(curr ?? '')) {
              isSortedAsc = false; break;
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
            const cmp =
              typeof midVal === 'number' && typeof kVal === 'number'
                ? midVal - kVal
                : String(midVal ?? '').localeCompare(String(kVal ?? ''));
            if (cmp === 0) {
              foundIdx = mid;
              break;
            } else if (cmp < 0) {
              lo = mid + 1;
            } else {
              hi = mid - 1;
            }
          }
        } else {
          const condNorm = cleanKeyExpr.replace(/\s+(?=\w+\s*=)/g, ' AND ');
          foundIdx = target.findIndex(
            (row) => isPlainRecord(row) && this.evalCondition(condNorm, Object.assign(Object.create(scope), row), self)
          );
        }
      }

      if (foundIdx >= 0) {
        this.sy.tabix = foundIdx + 1;
        this.sy.subrc = 0;
        const found = target[foundIdx];
        if (intoVar) {
          scope[intoVar] = isPlainRecord(found) ? { ...found } : found;
        } else if (fsName) {
          const rowIdx = foundIdx;
          scope[`<${fsName}>`] = {
            __fieldSymbol: true,
            assigned: true,
            get: () => target[rowIdx],
            set: (nv: unknown) => {
              target[rowIdx] = nv;
            },
          } as FieldSymbolRef;
        }
      } else {
        this.sy.subrc = 4;
        if (fsName) {
          scope[`<${fsName}>`] = {
            __fieldSymbol: true,
            assigned: false,
            get: () => undefined,
            set: () => {
              throw new Error(`Field-symbol <${fsName.toUpperCase()}> no asignado.`);
            },
          } as FieldSymbolRef;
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
      const m = t.match(
        /^FIND\s+(ALL\s+OCCURRENCES\s+OF\s+|FIRST\s+OCCURRENCE\s+OF\s+)?(.+?)\s+IN\s+(.+?)(?:\s+MATCH\s+COUNT\s+([\w><-]+))?(?:\s+MATCH\s+OFFSET\s+([\w><-]+))?$/i
      );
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
        if (m[4]) this.assignTarget(m[4], count, scope, self);
        if (m[5]) this.assignTarget(m[5], idx >= 0 ? idx : 0, scope, self);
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
      } else if (isPlainRecord(src)) {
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
      if (Array.isArray(current)) this.assignTarget(clearMatch[1], [], scope, self);
      else if (typeof current === 'number') this.assignTarget(clearMatch[1], 0, scope, self);
      else if (typeof current === 'boolean') this.assignTarget(clearMatch[1], false, scope, self);
      else if (isPlainRecord(current)) {
        const cleared: Record<string, unknown> = {};
        for (const k of Object.keys(current)) cleared[k] = typeof current[k] === 'number' ? 0 : '';
        this.assignTarget(clearMatch[1], cleared, scope, self);
      } else {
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
      let next: unknown;
      if (op === '+=') next = Number(cur ?? 0) + Number(rhs);
      else if (op === '-=') next = Number(cur ?? 0) - Number(rhs);
      else if (op === '*=') next = Number(cur ?? 0) * Number(rhs);
      else if (op === '/=') {
        if (Number(rhs) === 0) throw new AbapException('cx_sy_zerodivide', 'División entre cero.');
        next = Number(cur ?? 0) / Number(rhs);
      } else {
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
      if (divisor === 0) throw new AbapException('cx_sy_zerodivide', 'División entre cero.');
      this.assignTarget(divMatch[1], cur / divisor, scope, self);
      return;
    }

    throw new Error(`Sentencia no soportada o error de sintaxis en línea ${line}: "${t}"`);
  }

  private looksLikeStandaloneCall(t: string): boolean {
    if (!t.endsWith(')')) return false;
    // Check that there is no top-level '=' assignment before the call
    const eqIdx = findTopLevelChar(t, '=');
    if (eqIdx > 0 && t[eqIdx + 1] !== '>') {
      // Could be '=' inside =>, or genuine assignment lhs = obj->m()
      return false;
    }
    return /(?:->|=>)[\w~]+\s*\([\s\S]*\)$/.test(t);
  }

  private splitWhitespaceArgs(str: string): string[] {
    const res: string[] = [];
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
      if (ch === "'" && !inTemplate) inSingle = !inSingle;
      else if (ch === '|' && !inSingle) inTemplate = !inTemplate;
      else if (!inSingle && !inTemplate) {
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
        else if (/\s/.test(ch) && depth === 0) {
          if (cur.trim()) res.push(cur.trim());
          cur = '';
          continue;
        }
      }
      cur += ch;
    }
    if (cur.trim()) res.push(cur.trim());
    return res;
  }

  private executePerform(
    formName: string,
    rest: string,
    callerScope: Record<string, unknown>,
    self: AbapObject | null,
    line: number
  ) {
    const form = this.forms[formName];
    if (!form) throw new Error(`Subrutina FORM ${formName.toUpperCase()} no definida (línea ${line}).`);

    const usingVals: string[] = [];
    const changingTargets: string[] = [];
    const sections = rest.split(/\b(USING|CHANGING)\b/i);
    let kind: 'USING' | 'CHANGING' | null = null;
    for (const part of sections) {
      const up = part.trim().toUpperCase();
      if (up === 'USING' || up === 'CHANGING') {
        kind = up;
        continue;
      }
      if (!kind || !part.trim()) continue;
      const items = this.splitWhitespaceArgs(part);
      if (kind === 'USING') usingVals.push(...items);
      else changingTargets.push(...items);
    }

    const localScope: Record<string, unknown> = Object.create(null);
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
    } finally {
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

  private evalCallMethodStatement(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const m = t.match(/^CALL\s+METHOD\s+([\w><\/-]+)(->|=>)([\w~]+)(.*)$/i);
    if (!m) throw new Error(`Sintaxis CALL METHOD inválida: ${t}`);
    const target = m[1];
    const op = m[2] as '->' | '=>';
    const methodName = m[3].toLowerCase();
    const rest = (m[4] ?? '').trim();

    const binding = this.parseMethodCallBindings(rest, scope, self);
    const ret = this.dispatchMethodCall(target, op, methodName, binding, scope, self);
    if (binding.receivingTarget) {
      this.assignTarget(binding.receivingTarget, ret, scope, self);
    }
  }

  private executeSqlSelect(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const sqlStart = performance.now();
    const isSingle = /^SELECT\s+SINGLE\b/i.test(t);
    const isDistinct = /^SELECT\s+DISTINCT\b/i.test(t);
    const fromMatch = t.match(/\bFROM\s+(\w+)(?:\s+AS\s+(\w+))?/i);
    if (!fromMatch) throw new Error(`SELECT requiere cláusula FROM: ${t}`);
    const baseTableName: string = fromMatch[1].toLowerCase();
    const baseAlias = fromMatch[2]?.toLowerCase();

    if (!(baseTableName in this.db)) {
      const available = Object.keys(this.db)
        .map((k) => k.toUpperCase())
        .join(', ');
      throw new Error(
        `Tabla o Open CDS View "${String(baseTableName).toUpperCase()}" no existe en el repositorio sintético. Fuentes disponibles: ${available}.`
      );
    }

    const colsMatch = t.match(/^SELECT\s+(?:SINGLE\s+|DISTINCT\s+)?([\s\S]+?)\s+FROM\b/i);
    const colsRaw = colsMatch ? colsMatch[1].trim() : '*';

    const intoAppending = /\bAPPENDING\s+TABLE\b/i.test(t);
    const intoTableMatch = t.match(/\b(?:INTO|APPENDING)\s+TABLE\s+@?(?:DATA\(\s*(\w+)\s*\)|(\w+))/i);
    const intoSingleMatch = !intoTableMatch ? t.match(/\bINTO\s+@?(?:DATA\(\s*(\w+)\s*\)|(\w+))/i) : null;
    const targetVar = (
      intoTableMatch?.[1] ||
      intoTableMatch?.[2] ||
      intoSingleMatch?.[1] ||
      intoSingleMatch?.[2]
    )?.toLowerCase();
    if (!targetVar) throw new Error(`SELECT requiere cláusula INTO [TABLE] @DATA(...): ${t}`);

    // Support INNER JOIN and LEFT [OUTER] JOIN
    const joinMatch = t.match(
      /\b(LEFT\s+(?:OUTER\s+)?|INNER\s+)?JOIN\s+(\w+)(?:\s+AS\s+(\w+))?\s+ON\s+([\w~]+)\s*=\s*([\w~]+)/i
    );

    let rows: SqlRow[];
    if (joinMatch) {
      const isLeftJoin = Boolean(joinMatch[1] && /^LEFT\b/i.test(joinMatch[1]));
      const joinTable: string = joinMatch[2].toLowerCase();
      const joinAlias = joinMatch[3]?.toLowerCase() || joinTable;
      if (!(joinTable in this.db)) {
        throw new Error(`Tabla JOIN "${joinTable.toUpperCase()}" no existe en la BD sintética.`);
      }
      const leftKey = joinMatch[4].toLowerCase().split('~').pop()!;
      const rightKey = joinMatch[5].toLowerCase().split('~').pop()!;
      const rightSampleCols = this.db[joinTable].length > 0 ? Object.keys(this.db[joinTable][0]) : [];
      rows = [];
      for (const lr of this.db[baseTableName]) {
        let matchedAny = false;
        for (const rr of this.db[joinTable]) {
          const lv = lr[leftKey] ?? lr[rightKey];
          const rv = rr[rightKey] ?? rr[leftKey];
          if (lv !== undefined && rv !== undefined && String(lv) === String(rv)) {
            matchedAny = true;
            const combined: SqlRow = { ...rr, ...lr };
            if (baseAlias) {
              for (const [k, v] of Object.entries(lr)) combined[`${baseAlias}~${k}`] = v;
            }
            for (const [k, v] of Object.entries(rr)) combined[`${joinAlias}~${k}`] = v;
            rows.push(combined);
          }
        }
        if (isLeftJoin && !matchedAny) {
          const combined: SqlRow = { ...lr };
          for (const col of rightSampleCols) {
            if (!(col in combined)) combined[col] = '';
            combined[`${joinAlias}~${col}`] = '';
          }
          if (baseAlias) {
            for (const [k, v] of Object.entries(lr)) combined[`${baseAlias}~${k}`] = v;
          }
          rows.push(combined);
        }
      }
    } else {
      rows = this.db[baseTableName].map((r) => {
        const copy: SqlRow = { ...r };
        if (baseAlias) {
          for (const [k, v] of Object.entries(r)) copy[`${baseAlias}~${k}`] = v;
        }
        return copy;
      });
    }

    // FOR ALL ENTRIES IN @<itab>
    const faeMatch = t.match(/\bFOR\s+ALL\s+ENTRIES\s+IN\s+@?([\w><-]+)\b/i);
    const whereMatch = t.match(
      /\bWHERE\s+([\s\S]+?)(?=\bGROUP\s+BY\b|\bHAVING\b|\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i
    );
    const groupByMatch = t.match(
      /\bGROUP\s+BY\s+([\s\S]+?)(?=\bHAVING\b|\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i
    );
    const havingMatch = t.match(
      /\bHAVING\s+([\s\S]+?)(?=\bORDER\s+BY\b|\bUP\s+TO\b|\bINTO\b|\bAPPENDING\b|$)/i
    );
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
      } else {
        const cleanWhere = whereMatch ? whereMatch[1].replace(/@(\w+)/g, '$1').trim() : '';
        const matchedMap = new Map<string, SqlRow>();
        for (const drvRow of driverTable) {
          this.tick(this.currentLine);
          const drvScope: Record<string, unknown> = Object.create(scope);
          drvScope[driverName] = drvRow;
          for (const row of rows) {
            const evalScope = Object.assign(Object.create(drvScope), row);
            if (!cleanWhere || this.evalCondition(cleanWhere, evalScope, self)) {
              const key = JSON.stringify(row);
              if (!matchedMap.has(key)) matchedMap.set(key, row);
            }
          }
        }
        rows = Array.from(matchedMap.values());
      }
    } else if (whereMatch) {
      const cleanWhere = whereMatch[1].replace(/@(\w+)/g, '$1').trim();
      rows = rows.filter((row) => this.evalCondition(cleanWhere, Object.assign(Object.create(scope), row), self));
    }

    const computeSqlAggregate = (fn: string, colExpr: string, subset: SqlRow[]): number => {
      const upperFn = fn.toUpperCase();
      const distinctM = colExpr.match(/^DISTINCT\s+([\w~]+)$/i);
      const col = (distinctM ? distinctM[1] : colExpr).toLowerCase();
      if (upperFn === 'COUNT') {
        if (distinctM) {
          return new Set(subset.map((r) => String(r[col] ?? r[col.split('~').pop()!] ?? ''))).size;
        }
        return subset.length;
      }
      if (subset.length === 0) return 0;
      const nums = subset.map((r) => Number(r[col] ?? r[col.split('~').pop()!] ?? 0));
      if (upperFn === 'SUM') return Number(nums.reduce((a, b) => a + b, 0).toFixed(6));
      if (upperFn === 'AVG') return Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(2));
      if (upperFn === 'MIN') return Math.min(...nums);
      if (upperFn === 'MAX') return Math.max(...nums);
      return 0;
    };

    // GROUP BY + optional HAVING
    if (groupByMatch) {
      const groupCols = groupByMatch[1]
        .split(/[\s,]+/)
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const groups = new Map<string, SqlRow[]>();
      for (const r of rows) {
        const gKey = JSON.stringify(groupCols.map((c) => r[c] ?? r[c.split('~').pop()!] ?? ''));
        if (!groups.has(gKey)) groups.set(gKey, []);
        groups.get(gKey)!.push(r);
      }

      const selectedParts = splitTopLevelCommas(colsRaw);
      let groupedRows: SqlRow[] = [];
      for (const [, gRows] of groups) {
        const outRow: SqlRow = {};
        const first = gRows[0];
        for (const rawPart of selectedParts) {
          const aggProj = rawPart.match(/^(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([^)]+)\s*\)(?:\s+AS\s+(\w+))?$/i);
          if (aggProj) {
            const dst = (aggProj[3] || aggProj[1]).toLowerCase();
            outRow[dst] = computeSqlAggregate(aggProj[1], aggProj[2].trim(), gRows);
          } else {
            const aliasM = rawPart.match(/^([\w~]+)(?:\s+AS\s+(\w+))?$/i);
            if (aliasM) {
              const srcKey = aliasM[1].toLowerCase();
              const dstKey = (aliasM[2] || srcKey.split('~').pop()!).toLowerCase();
              outRow[dstKey] = first[srcKey] ?? first[srcKey.split('~').pop()!] ?? '';
            }
          }
        }
        if (havingMatch) {
          // Replace inline aggregates in HAVING (e.g. COUNT( * ) > 1 or SUM( amount ) > 500)
          const resolvedHaving = havingMatch[1]
            .replace(/@(\w+)/g, '$1')
            .replace(/\b(COUNT|SUM|AVG|MIN|MAX)\s*\(\s*([^)]+)\s*\)/gi, (_, fn, arg) =>
              String(computeSqlAggregate(fn, String(arg).trim(), gRows))
            );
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
          const va = a[col] ?? a[col.split('~').pop()!];
          const vb = b[col] ?? b[col.split('~').pop()!];
          if (typeof va === 'number' && typeof vb === 'number') return desc ? vb - va : va - vb;
          return desc
            ? String(vb ?? '').localeCompare(String(va ?? ''))
            : String(va ?? '').localeCompare(String(vb ?? ''));
        });
      }
      if (limitMatch) groupedRows = groupedRows.slice(0, Number(limitMatch[1]));

      if (intoAppending && Array.isArray(scope[targetVar])) {
        (scope[targetVar] as SqlRow[]).push(...groupedRows);
      } else {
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
        const va = a[col] ?? a[col.split('~').pop()!];
        const vb = b[col] ?? b[col.split('~').pop()!];
        if (typeof va === 'number' && typeof vb === 'number') return desc ? vb - va : va - vb;
        return desc
          ? String(vb ?? '').localeCompare(String(va ?? ''))
          : String(va ?? '').localeCompare(String(vb ?? ''));
      });
    }

    const selectedCols =
      colsRaw === '*'
        ? null
        : colsRaw
            .split(',')
            .map((c) => c.trim())
            .filter(Boolean);

    if (selectedCols) {
      rows = rows.map((r) => {
        const proj: SqlRow = {};
        for (const rawCol of selectedCols) {
          const aliasM = rawCol.match(/^([\w~]+)\s+AS\s+(\w+)$/i);
          const srcKey = (aliasM ? aliasM[1] : rawCol).toLowerCase();
          const dstKey = (aliasM ? aliasM[2] : srcKey.split('~').pop()!).toLowerCase();
          const val = srcKey in r ? r[srcKey] : r[srcKey.split('~').pop()!];
          if (val !== undefined) proj[dstKey] = val;
        }
        return proj;
      });
    } else if (baseAlias) {
      rows = rows.map((r) => {
        const clean: SqlRow = {};
        for (const [k, v] of Object.entries(r)) {
          if (!k.includes('~')) clean[k] = v;
        }
        return clean;
      });
    }

    if (isDistinct) {
      const seen = new Set<string>();
      rows = rows.filter((r) => {
        const k = JSON.stringify(r);
        if (seen.has(k)) return false;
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
      } else {
        scope[targetVar] = {};
        this.sy.subrc = 4;
        this.sy.dbcnt = 0;
      }
    } else {
      if (intoAppending && Array.isArray(scope[targetVar])) {
        (scope[targetVar] as SqlRow[]).push(...rows);
      } else {
        scope[targetVar] = rows;
      }
      this.sy.subrc = rows.length > 0 ? 0 : 4;
      this.sy.dbcnt = rows.length;
    }
    this.recordSqlTrace('SELECT', baseTableName, this.sy.dbcnt, performance.now() - sqlStart, t);
  }

  private executeSqlInsert(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const sqlStart = performance.now();
    const m = t.match(/^INSERT\s+(\w+)\s+FROM\s+@?([\w><-]+)$/i);
    if (!m) throw new Error(`Sintaxis INSERT SQL inválida: ${t}`);
    const tableName: string = m[1].toLowerCase();
    if (!(tableName in this.db)) throw new Error(`Tabla sintética desconocida: ${tableName}`);
    const val = this.resolveVariable(m[2], scope, self);
    if (!isPlainRecord(val)) throw new Error(`INSERT SQL requiere una estructura de registro.`);
    this.db[tableName].push({ ...(val as SqlRow) });
    this.sy.subrc = 0;
    this.sy.dbcnt = 1;
    this.recordSqlTrace('INSERT', tableName, 1, performance.now() - sqlStart, t);
  }

  private executeSqlModify(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const sqlStart = performance.now();
    const m = t.match(/^MODIFY\s+(\w+)\s+FROM\s+@?([\w><-]+)$/i);
    if (!m) throw new Error(`Sintaxis MODIFY SQL inválida: ${t}`);
    const tableName: string = m[1].toLowerCase();
    if (!(tableName in this.db)) throw new Error(`Tabla sintética desconocida: ${tableName}`);
    const val = this.resolveVariable(m[2], scope, self);
    if (!isPlainRecord(val)) throw new Error(`MODIFY SQL requiere una estructura de registro.`);
    const pkMap: Record<string, string> = {
      zlab_orders: 'order_id',
      zlab_products: 'product_id',
      zlab_customers: 'customer_id',
    };
    const pk = pkMap[tableName] || Object.keys(val)[0];
    const pkVal = pk ? val[pk] : undefined;
    const existingIdx =
      pk && pkVal !== undefined ? this.db[tableName].findIndex((r) => String(r[pk]) === String(pkVal)) : -1;
    if (existingIdx >= 0) {
      this.db[tableName][existingIdx] = { ...this.db[tableName][existingIdx], ...(val as SqlRow) };
    } else {
      this.db[tableName].push({ ...(val as SqlRow) });
    }
    this.sy.subrc = 0;
    this.sy.dbcnt = 1;
    this.recordSqlTrace('MODIFY', tableName, 1, performance.now() - sqlStart, t);
  }

  private executeSqlUpdate(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const sqlStart = performance.now();
    const m = t.match(/^UPDATE\s+(\w+)\s+SET\s+([\s\S]+?)(?:\s+WHERE\s+([\s\S]+))?$/i);
    if (!m) throw new Error(`Sintaxis UPDATE SQL inválida: ${t}`);
    const tableName: string = m[1].toLowerCase();
    if (!(tableName in this.db)) throw new Error(`Tabla sintética desconocida: ${tableName}`);

    const setRaw = m[2].replace(/@(\w+)/g, '$1');
    const assignments = this.parseNamedArgs(setRaw, scope, self);
    const whereClause = m[3]?.replace(/@(\w+)/g, '$1');

    let updated = 0;
    for (const row of this.db[tableName]) {
      if (!whereClause || this.evalCondition(whereClause, Object.assign(Object.create(scope), row), self)) {
        for (const [col, val] of Object.entries(assignments)) {
          row[col] = val as string | number | boolean;
        }
        updated++;
      }
    }
    this.sy.dbcnt = updated;
    this.sy.subrc = updated > 0 ? 0 : 4;
    this.recordSqlTrace('UPDATE', tableName, updated, performance.now() - sqlStart, t);
  }

  private executeSqlDelete(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const sqlStart = performance.now();
    const m = t.match(/^DELETE\s+FROM\s+(\w+)(?:\s+WHERE\s+(.+))?$/i);
    if (!m) throw new Error(`Sintaxis DELETE SQL inválida: ${t}`);
    const tableName: string = m[1].toLowerCase();
    if (!(tableName in this.db)) throw new Error(`Tabla sintética desconocida: ${tableName}`);
    const whereClause = m[2]?.replace(/@(\w+)/g, '$1');
    const before = this.db[tableName].length;
    if (whereClause) {
      this.db[tableName] = this.db[tableName].filter(
        (row) => !this.evalCondition(whereClause, Object.assign(Object.create(scope), row), self)
      );
    } else {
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

  private formatMessageTemplate(className: string, number: string, withValues: string[]): string {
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

  private executeMessageStatement(t: string, scope: Record<string, unknown>, self: AbapObject | null, line: number) {
    let working = t.trim();
    let intoTarget: string | null = null;
    const intoM = working.match(/\s+INTO\s+(?:DATA\(\s*(\w+)\s*\)|([\w><-]+))$/i);
    if (intoM) {
      intoTarget = (intoM[1] || intoM[2]).trim();
      working = working.slice(0, intoM.index).trim();
    }

    let msgType: ScreenMessage['type'] = 'I';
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
      msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I') as ScreenMessage['type'];
      const numVal = String(this.evalExpression(idMatch[3], scope, self) ?? '000');
      const withArgs = idMatch[4]
        ? this.splitWhitespaceArgs(idMatch[4]).map((a) => formatValueForOutput(this.evalExpression(a, scope, self)))
        : [];
      msgText = this.formatMessageTemplate(clsVal, numVal, withArgs);
    } else if (shortMatch) {
      const rawType = shortMatch[1].toUpperCase();
      msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I') as ScreenMessage['type'];
      const numVal = shortMatch[2];
      const clsVal = shortMatch[3];
      const withArgs = shortMatch[4]
        ? this.splitWhitespaceArgs(shortMatch[4]).map((a) => formatValueForOutput(this.evalExpression(a, scope, self)))
        : [];
      msgText = this.formatMessageTemplate(clsVal, numVal, withArgs);
    } else {
      const textMatch = working.match(/^MESSAGE\s+(.+?)\s+TYPE\s+(.+)$/i);
      if (!textMatch) {
        throw new Error(`Sintaxis MESSAGE no reconocida (línea ${line}): ${t}`);
      }
      msgText = formatValueForOutput(this.evalExpression(textMatch[1], scope, self));
      const rawType = String(this.evalExpression(textMatch[2], scope, self) ?? 'I').toUpperCase();
      msgType = (['S', 'I', 'W', 'E', 'A'].includes(rawType) ? rawType : 'I') as ScreenMessage['type'];
    }

    if (intoTarget) {
      if (intoM?.[1]) {
        scope[intoTarget.toLowerCase()] = msgText;
      } else {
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

  private executeAuthorityCheck(t: string, scope: Record<string, unknown>, self: AbapObject | null, line: number) {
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
    const idPairs: Array<{ field: string; value?: string; dummy: boolean }> = [];
    const idRx = /\bID\s+('[^']+'|\w+)\s+(?:(DUMMY)|FIELD\s+('[^']+'|[\w><-]+(?:\([^)]*\))?))/gi;
    let m: RegExpExecArray | null;
    while ((m = idRx.exec(rest)) !== null) {
      const fRaw = m[1].startsWith("'") ? m[1].slice(1, -1) : String(this.evalExpression(m[1], scope, self) ?? '');
      const fName = fRaw.trim().toUpperCase();
      if (m[2]) {
        idPairs.push({ field: fName, dummy: true });
      } else {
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
    } else {
      for (const pair of idPairs) {
        if (pair.dummy) continue;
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

  private resolveEmlTarget(entityName: string): {
    bdef?: BdefDef;
    tableName: string;
    pkField: string;
  } {
    const lower = entityName.trim().toLowerCase();
    const bdef = this.bdefs.find(
      (b) => b.active && (b.entityName.toLowerCase() === lower || b.persistentTable.toLowerCase() === lower)
    );
    const tableName = bdef ? bdef.persistentTable.toLowerCase() : lower;
    if (!(tableName in this.db)) {
      throw new Error(`Entidad RAP "${entityName.toUpperCase()}" (tabla ${tableName.toUpperCase()}) no encontrada en BD sintética.`);
    }
    const pkField =
      tableName === 'zlab_orders'
        ? 'order_id'
        : tableName === 'zlab_products'
          ? 'product_id'
          : tableName === 'zlab_customers'
            ? 'customer_id'
            : Object.keys(this.db[tableName][0] || { id: '' })[0];
    return { bdef, tableName, pkField };
  }

  private executeEmlRead(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const t0 = performance.now();
    const m = t.match(
      /^READ\s+ENTITIES\s+OF\s+(\w+)(?:\s+IN\s+LOCAL\s+MODE)?\s+ENTITY\s+(\w+)\s+(ALL\s+FIELDS|FIELDS\s*\(([^)]*)\))\s+WITH\s+([\s\S]+?)\s+RESULT\s+(?:DATA\(\s*(\w+)\s*\)|(\w+))(?:\s+FAILED\s+(?:DATA\(\s*(\w+)\s*\)|(\w+)))?$/i
    );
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

    const results: SqlRow[] = [];
    const failed: SqlRow[] = [];
    const sourceRows = this.db[tableName] || [];

    if (keyRows.length === 0) {
      for (const row of sourceRows) {
        results.push({ ...row });
      }
    } else {
      for (const kRow of keyRows) {
        if (!isPlainRecord(kRow)) continue;
        const kVal = kRow[pkField] ?? Object.values(kRow)[0];
        const found = sourceRows.find((r) => String(r[pkField]) === String(kVal));
        if (found) {
          if (projCols) {
            const proj: SqlRow = { [pkField]: found[pkField] };
            for (const col of projCols) {
              if (col in found) proj[col] = found[col];
            }
            results.push(proj);
          } else {
            results.push({ ...found });
          }
        } else {
          failed.push({ [pkField]: String(kVal ?? ''), fail_cause: 'NOT_FOUND' });
        }
      }
    }

    scope[resultVar] = results;
    if (failedVar) scope[failedVar] = failed;
    this.sy.dbcnt = results.length;
    this.sy.subrc = results.length > 0 ? 0 : 4;
    this.recordSqlTrace('EML', entityName, results.length, performance.now() - t0, t);
  }

  private executeEmlModify(t: string, scope: Record<string, unknown>, self: AbapObject | null) {
    const t0 = performance.now();
    // Extract optional trailing RESULT / MAPPED / FAILED / REPORTED clauses
    let body = t.trim();
    const extractClause = (kw: string): string | undefined => {
      const rx = new RegExp(`\\s+${kw}\\s+(?:DATA\\(\\s*(\\w+)\\s*\\)|(\\w+))(?=\\s+(?:RESULT|MAPPED|FAILED|REPORTED)\\b|$)`, 'i');
      const cm = body.match(rx);
      if (!cm) return undefined;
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

    const mapped: SqlRow[] = [];
    const failed: SqlRow[] = [];
    const reported: SqlRow[] = [];
    const actionResults: SqlRow[] = [];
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
        if (!isPlainRecord(r)) continue;
        const rec: SqlRow = {};
        for (const [k, v] of Object.entries(r)) {
          if (k === '%cid' || k === '%control') continue;
          rec[k.toLowerCase()] = v as string | number | boolean;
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
          if (!rec.customer_id) rec.customer_id = 'CUST-01';
          if (!rec.product_id) rec.product_id = 'PRD-100';
          if (!rec.quantity) rec.quantity = 1;
          if (!rec.currency) rec.currency = 'EUR';
          if (!rec.status) rec.status = 'PENDING';
          if (!rec.created_on) rec.created_on = new Date().toISOString().slice(0, 10);
        }
        const existingIdx = this.db[tableName].findIndex((x) => String(x[pkField]) === String(rec[pkField]));
        if (existingIdx >= 0) this.db[tableName][existingIdx] = rec;
        else this.db[tableName].push(rec);
        mapped.push({ [pkField]: rec[pkField], cid: String((r as Record<string, unknown>)['%cid'] ?? '') });
        affected++;
      }
    } else if (updateM) {
      if (bdef && !bdef.operations.includes('update')) {
        throw new Error(`BDEF ${bdef.name.toUpperCase()} no permite operación UPDATE.`);
      }
      const val = this.evalExpression(updateM[1], scope, self);
      const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
      for (const r of rows) {
        if (!isPlainRecord(r)) continue;
        const keyVal = String(r[pkField] ?? '');
        const existingIdx = this.db[tableName].findIndex((x) => String(x[pkField]) === keyVal);
        if (existingIdx < 0) {
          failed.push({ [pkField]: keyVal, fail_cause: 'NOT_FOUND' });
          reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '006', [entityName.toUpperCase(), keyVal]) });
          continue;
        }
        const merged: SqlRow = { ...this.db[tableName][existingIdx] };
        for (const [k, v] of Object.entries(r)) {
          if (k.startsWith('%')) continue;
          merged[k.toLowerCase()] = v as string | number | boolean;
        }
        if (bdef?.validations.includes('validateAmount') && 'net_amount' in merged && Number(merged.net_amount) <= 0) {
          failed.push({ [pkField]: keyVal, fail_cause: 'VALIDATION_FAILED' });
          reported.push({ [pkField]: keyVal, severity: 'E', message: this.formatMessageTemplate('ZLAB_MSG', '003', [String(merged.net_amount)]) });
          continue;
        }
        this.db[tableName][existingIdx] = merged;
        affected++;
      }
    } else if (deleteM) {
      if (bdef && !bdef.operations.includes('delete')) {
        throw new Error(`BDEF ${bdef.name.toUpperCase()} no permite operación DELETE.`);
      }
      const val = this.evalExpression(deleteM[1], scope, self);
      const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
      for (const r of rows) {
        if (!isPlainRecord(r)) continue;
        const keyVal = String(r[pkField] ?? Object.values(r)[0] ?? '');
        const before = this.db[tableName].length;
        this.db[tableName] = this.db[tableName].filter((x) => String(x[pkField]) !== keyVal);
        if (this.db[tableName].length < before) {
          affected++;
        } else {
          failed.push({ [pkField]: keyVal, fail_cause: 'NOT_FOUND' });
        }
      }
    } else if (execM) {
      const actName = execM[1];
      if (bdef && !bdef.actions.some((a) => a.toLowerCase() === actName.toLowerCase())) {
        throw new Error(`Acción RAP "${actName}" no declarada en BDEF ${bdef.name.toUpperCase()}.`);
      }
      const val = this.evalExpression(execM[2], scope, self);
      const rows = Array.isArray(val) ? val : isPlainRecord(val) ? [val] : [];
      for (const r of rows) {
        if (!isPlainRecord(r)) continue;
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
        } else if (actName.toLowerCase() === 'cancelorder') {
          rec.status = 'CANCELLED';
          reported.push({ [pkField]: keyVal, severity: 'S', message: this.formatMessageTemplate('ZLAB_MSG', '005', [keyVal, this.sy.uname]) });
        } else {
          rec.status = actName.toUpperCase().slice(0, 12);
        }
        this.db[tableName][existingIdx] = rec;
        actionResults.push(rec);
        affected++;
      }
    } else {
      throw new Error(`Operación MODIFY ENTITIES no soportada (usa CREATE, UPDATE, DELETE o EXECUTE): ${opClause}`);
    }

    if (mappedVar) scope[mappedVar] = mapped;
    if (failedVar) scope[failedVar] = failed;
    if (reportedVar) scope[reportedVar] = reported;
    if (resultVar) scope[resultVar] = actionResults;
    this.sy.dbcnt = affected;
    this.sy.subrc = failed.length === 0 ? 0 : 4;
    this.recordSqlTrace('EML', entityName, affected, performance.now() - t0, t);
  }

  private assignTarget(target: string, val: unknown, scope: Record<string, unknown>, self: AbapObject | null) {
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
        } else {
          refObj.set({ [drefFieldM[2].toLowerCase()]: val });
        }
      } else {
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
      } else {
        ref.set(val);
        return;
      }
    }

    // Struct field access: ls_row-field
    if (clean.includes('-')) {
      const dashIdx = clean.indexOf('-');
      const base = clean.slice(0, dashIdx).toLowerCase();
      const field = clean.slice(dashIdx + 1).toLowerCase();
      const staticNames = scope['__staticNames__'] as Set<string> | undefined;
      const staticBucket = scope['__staticBucket__'] as Record<string, unknown> | undefined;
      if (staticNames?.has(base) && staticBucket) {
        if (!isPlainRecord(staticBucket[base])) staticBucket[base] = {};
        (staticBucket[base] as Record<string, unknown>)[field] = val;
        return;
      }
      if (base in scope) {
        if (!isPlainRecord(scope[base])) scope[base] = {};
        (scope[base] as Record<string, unknown>)[field] = val;
        return;
      }
      if (self && base in self.attrs) {
        if (!isPlainRecord(self.attrs[base])) self.attrs[base] = {};
        (self.attrs[base] as Record<string, unknown>)[field] = val;
        return;
      }
      scope[base] = { [field]: val };
      return;
    }

    const key = clean.toLowerCase();
    const staticNames = scope['__staticNames__'] as Set<string> | undefined;
    const staticBucket = scope['__staticBucket__'] as Record<string, unknown> | undefined;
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

  private resolveVariable(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const clean = expr.trim();
    const lower = clean.toLowerCase();

    if (lower === 'abap_true') return true;
    if (lower === 'abap_false') return false;
    if (lower === 'abap_undefined') return '-';
    if (lower === 'space') return ' ';
    if (lower === 'me') return self;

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
      const k = lower.slice(3) as keyof typeof this.sy;
      return this.sy[k] ?? '';
    }

    // Standard clean-room public utility constants
    if (lower.startsWith('cl_abap_char_utilities=>')) {
      const cName = lower.slice('cl_abap_char_utilities=>'.length);
      if (cName === 'newline') return '\n';
      if (cName === 'cr_lf') return '\r\n';
      if (cName === 'horizontal_tab') return '\t';
      if (cName === 'backspace') return '\b';
      if (cName === 'form_feed') return '\f';
      if (cName === 'vertical_tab') return '\v';
    }
    if (lower.startsWith('cl_abap_format=>')) {
      const fName = lower.slice('cl_abap_format=>'.length);
      if (fName === 'e_html_text' || fName === 'e_html_attr') return 'HTML';
      if (fName === 'e_xml_text' || fName === 'e_xml_attr') return 'XML';
      if (fName === 'e_json_string') return 'JSON';
      if (fName === 'e_url' || fName === 'e_url_full' || fName === 'e_uri') return 'URL';
      if (fName === 'e_string_ml') return 'STRING_ML';
    }
    if (lower.startsWith('cl_abap_math=>')) {
      const mName = lower.slice('cl_abap_math=>'.length);
      if (mName === 'min_int4') return -2147483648;
      if (mName === 'max_int4') return 2147483647;
      if (mName === 'min_int2') return -32768;
      if (mName === 'max_int2') return 32767;
      if (mName === 'min_int1') return 0;
      if (mName === 'max_int1') return 255;
    }

    // Data reference dereference: lr_ref->* or lr_ref->*-field
    const drefReadM = clean.match(/^(.+?)->\*(?:-(\w+))?$/);
    if (drefReadM) {
      const refObj = this.resolveVariable(drefReadM[1].trim(), scope, self);
      if (isDataRef(refObj)) {
        const inner = refObj.get();
        if (drefReadM[2]) return isPlainRecord(inner) ? inner[drefReadM[2].toLowerCase()] : undefined;
        return inner;
      }
      return undefined;
    }

    // Field-symbol lookup: <fs> or <fs>-field
    const fsMatch = clean.match(/^<(\w+)>(?:-(\w+))?$/);
    if (fsMatch) {
      const fsKey = `<${fsMatch[1].toLowerCase()}>`;
      const ref = scope[fsKey] ?? this.globalScope[fsKey];
      if (!isFieldSymbol(ref) || !ref.assigned) return undefined;
      const base = ref.get();
      if (fsMatch[2]) {
        if (isAbapGroup(base) && isPlainRecord(base.key)) return base.key[fsMatch[2].toLowerCase()];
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
      if (def) return def.staticAttrs[attr.trim().toLowerCase()];
      return undefined;
    }

    // Table expression: lt_orders[ 1 ] or lt_orders[ 1 ]-order_id or lt_orders[ sku = 'A' ]-precio
    const tabIdxMatch = clean.match(/^(\w+)\[\s*(.+?)\s*\](?:-(\w+))?$/);
    if (tabIdxMatch) {
      const found = this.lookupTableExpression(tabIdxMatch[1], tabIdxMatch[2], scope, self);
      if (found.index >= 0) {
        const row = found.row;
        if (tabIdxMatch[3] && isPlainRecord(row)) return row[tabIdxMatch[3].toLowerCase()];
        return row;
      }
      throw new AbapException(
        'cx_sy_itab_line_not_found',
        `Línea no encontrada en tabla interna ${tabIdxMatch[1].toUpperCase()} (${tabIdxMatch[2]}).`
      );
    }

    // Struct or Group field access: ls_item-amount / ls_grp-status
    if (clean.includes('-')) {
      const dashIdx = clean.indexOf('-');
      const base = clean.slice(0, dashIdx);
      const field = clean.slice(dashIdx + 1).toLowerCase();
      const obj = this.resolveVariable(base, scope, self);
      if (isAbapGroup(obj)) {
        if (isPlainRecord(obj.key)) return obj.key[field];
        return undefined;
      }
      if (isPlainRecord(obj)) return obj[field];
    }

    const staticNames = scope['__staticNames__'] as Set<string> | undefined;
    const staticBucket = scope['__staticBucket__'] as Record<string, unknown> | undefined;
    if (staticNames?.has(lower) && staticBucket && lower in staticBucket) {
      return unwrapValue(staticBucket[lower]);
    }
    if (lower in scope) return unwrapValue(scope[lower]);
    if (self && lower in self.attrs) return unwrapValue(self.attrs[lower]);
    if (lower in this.globalScope) return unwrapValue(this.globalScope[lower]);

    return undefined;
  }

  private lookupTableExpression(
    tableName: string,
    keyExpr: string,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): { index: number; row: unknown } {
    const arr = this.resolveVariable(tableName, scope, self);
    if (!Array.isArray(arr)) {
      throw new Error(`${tableName.toUpperCase()} no es una tabla interna.`);
    }
    const trimmedKey = keyExpr.trim();
    if (findTopLevelChar(trimmedKey, '=') >= 0) {
      const condNorm = trimmedKey.replace(/\s+(?=\w+\s*=)/g, ' AND ');
      const idx = arr.findIndex(
        (row) => isPlainRecord(row) && this.evalCondition(condNorm, Object.assign(Object.create(scope), row), self)
      );
      return idx >= 0 ? { index: idx + 1, row: arr[idx] } : { index: -1, row: undefined };
    }
    const idx = Number(this.evalExpression(trimmedKey, scope, self)) - 1;
    if (idx >= 0 && idx < arr.length) {
      return { index: idx + 1, row: arr[idx] };
    }
    return { index: -1, row: undefined };
  }

  private evalExpression(raw: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const expr = raw.trim();
    if (!expr) return '';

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
    for (const bitOp of ['BIT-OR', 'BIT-XOR', 'BIT-AND'] as const) {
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
      if (mulSplit.op === '*') return left * right;
      if (mulSplit.op === '/') return Number((left / right).toFixed(6));
      if (mulSplit.op === 'DIV') return Math.trunc(left / right);
      if (mulSplit.op === 'MOD') return left % right;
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
      const ret = this.dispatchMethodCall(
        chainedCall.targetExpr,
        chainedCall.op,
        chainedCall.methodName,
        binding,
        scope,
        self
      );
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
      const isExistingVar =
        candidateName in scope ||
        (self !== null && candidateName in self.attrs) ||
        candidateName in this.globalScope;
      if (!isExistingVar || this.isBuiltinFunctionName(candidateName)) {
        return this.evalBuiltinFunction(candidateName, fnMatch[2], scope, self);
      }
    }

    // Variable / Constant / Field lookup (including var(len) and var+off(len))
    const resolved = this.resolveVariable(expr, scope, self);
    if (resolved !== undefined) return resolved;

    throw new Error(`Variable o expresión no reconocida en línea ${this.currentLine}: "${expr}"`);
  }

  private applyBitwiseBinary(op: 'BIT-OR' | 'BIT-XOR' | 'BIT-AND', left: unknown, right: unknown): unknown {
    if (typeof left === 'string' && typeof right === 'string' && /^[0-9a-fA-F]+$/.test(left) && /^[0-9a-fA-F]+$/.test(right)) {
      const maxLen = Math.max(left.length, right.length);
      const a = BigInt('0x' + left.padEnd(maxLen, '0'));
      const b = BigInt('0x' + right.padEnd(maxLen, '0'));
      const r = op === 'BIT-AND' ? a & b : op === 'BIT-OR' ? a | b : a ^ b;
      return r.toString(16).toUpperCase().padStart(maxLen, '0');
    }
    const a = Math.trunc(Number(left ?? 0));
    const b = Math.trunc(Number(right ?? 0));
    if (op === 'BIT-AND') return a & b;
    if (op === 'BIT-OR') return a | b;
    return a ^ b;
  }

  private applyBitwiseNot(val: unknown): unknown {
    if (typeof val === 'string' && /^[0-9a-fA-F]+$/.test(val)) {
      let out = '';
      for (let i = 0; i < val.length; i++) {
        out += (15 - parseInt(val[i], 16)).toString(16).toUpperCase();
      }
      return out;
    }
    return ~Math.trunc(Number(val ?? 0));
  }

  private extractLetScope(
    body: string,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): { rest: string; evalScope: Record<string, unknown> } {
    if (!/^LET\s+/i.test(body)) return { rest: body, evalScope: scope };
    const inIdx = findTopLevelKeywordIndex(body, 'IN', 3);
    if (inIdx < 0) return { rest: body, evalScope: scope };
    const letPart = body.slice(3, inIdx).trim();
    const rest = body.slice(inIdx + 2).trim();
    const childScope: Record<string, unknown> = Object.create(scope);
    const tokens = this.findNamedArgPositions(letPart);
    for (let k = 0; k < tokens.length; k++) {
      const valStart = tokens[k].eqIndex + 1;
      const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : letPart.length;
      const valExpr = letPart.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
      childScope[tokens[k].name] = this.evalExpression(valExpr, childScope, self);
    }
    return { rest, evalScope: childScope };
  }

  private evalRefExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): DataRef {
    const start = expr.indexOf('(');
    const inner = expr.slice(start + 1, -1).trim();
    const isSimpleTarget = /^[a-zA-Z_<][\w><-]*$/.test(inner);
    if (isSimpleTarget) {
      return {
        __abapDataRef: true,
        get: () => this.resolveVariable(inner, scope, self),
        set: (nv: unknown) => this.assignTarget(inner, nv, scope, self),
      };
    }
    let boxed = this.evalExpression(inner, scope, self);
    return {
      __abapDataRef: true,
      get: () => boxed,
      set: (nv: unknown) => {
        boxed = nv;
      },
    };
  }

  private evalCastExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const m = expr.match(/^CAST\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
    if (!m) throw new Error(`Sintaxis CAST inválida: ${expr}`);
    const targetType = m[1].toLowerCase();
    const val = this.evalExpression(m[2], scope, self);
    if (val === null || val === undefined) return null;
    if (targetType === '#') return val;
    if (isAbapObject(val)) {
      if (!this.isInstanceOf(val.className, targetType)) {
        throw new AbapException(
          'cx_sy_move_cast_error',
          `Error de cast dinámico: instancia ${val.className.toUpperCase()} no es compatible con ${targetType.toUpperCase()}.`
        );
      }
      return val;
    }
    throw new AbapException('cx_sy_move_cast_error', `CAST requiere una referencia a objeto válida para ${targetType.toUpperCase()}.`);
  }

  private evalExactExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const m = expr.match(/^EXACT\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
    if (!m) throw new Error(`Sintaxis EXACT inválida: ${expr}`);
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

  private evalCorrespondingExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const start = expr.indexOf('(');
    let body = expr.slice(start + 1, -1).trim();

    let baseObj: Record<string, unknown> | unknown[] | null = null;
    const baseM = body.match(/^BASE\s*\(([\s\S]+?)\)\s+([\s\S]+)$/i);
    if (baseM) {
      const bv = this.evalExpression(baseM[1], scope, self);
      if (Array.isArray(bv)) baseObj = bv.map((r) => (isPlainRecord(r) ? { ...r } : r));
      else if (isPlainRecord(bv)) baseObj = { ...bv };
      body = baseM[2].trim();
    }

    const mapIdx = findTopLevelKeywordIndex(body, 'MAPPING', 0);
    const excIdx = findTopLevelKeywordIndex(body, 'EXCEPT', 0);
    const firstClause = [mapIdx, excIdx].filter((x) => x >= 0).sort((a, b) => a - b)[0] ?? body.length;
    const srcExpr = body.slice(0, firstClause).trim();
    const mappingPairs: Record<string, string> = {};
    const exceptFields = new Set<string>();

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
    const mapRow = (row: Record<string, unknown>, base?: Record<string, unknown>): Record<string, unknown> => {
      const out: Record<string, unknown> = base ? { ...base } : {};
      for (const [k, v] of Object.entries(row)) {
        if (!exceptFields.has(k.toLowerCase())) out[k] = v;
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

  private isBalancedCallSuffix(expr: string): boolean {
    const openIdx = expr.indexOf('(');
    if (openIdx < 0) return false;
    return findBalancedClose(expr, openIdx, '(', ')') === expr.length - 1;
  }

  private parseTrailingMethodCall(
    expr: string
  ): { targetExpr: string; op: '->' | '=>'; methodName: string; rawArgs: string } | null {
    if (!expr.endsWith(')')) return null;

    // Walk backwards from final ')' to find matching '('
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    let openIdx = -1;
    for (let i = expr.length - 1; i >= 0; i--) {
      const ch = expr[i];
      if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
      else if (ch === '|' && !inSingle && !inBacktick && expr[i - 1] !== '\\') inTemplate = !inTemplate;
      else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
      else if (!inSingle && !inTemplate && !inBacktick) {
        if (ch === ')') depth++;
        else if (ch === '(') {
          depth--;
          if (depth === 0) {
            openIdx = i;
            break;
          }
        }
      }
    }
    if (openIdx <= 0) return null;

    const beforeParen = expr.slice(0, openIdx).trimEnd();
    const callHead = beforeParen.match(/([\s\S]+?)(->|=>)([\w~]+)$/);
    if (!callHead) return null;

    return {
      targetExpr: callHead[1].trim(),
      op: callHead[2] as '->' | '=>',
      methodName: callHead[3].toLowerCase(),
      rawArgs: expr.slice(openIdx + 1, -1),
    };
  }

  private isBalancedWrapper(s: string, open: string, close: string): boolean {
    return findBalancedClose(s, 0, open, close) === s.length - 1;
  }

  private isSingleQuotedLiteral(s: string): boolean {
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

  private isSingleBacktickLiteral(s: string): boolean {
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

  private isSingleStringTemplate(s: string): boolean {
    let braceDepth = 0;
    for (let i = 1; i < s.length - 1; i++) {
      if (s[i] === '\\' && i + 1 < s.length - 1) {
        i++;
        continue;
      }
      if (s[i] === '{') braceDepth++;
      else if (s[i] === '}') braceDepth = Math.max(0, braceDepth - 1);
      else if (s[i] === '|' && braceDepth === 0) return false;
    }
    return true;
  }

  private evalStringTemplate(inner: string, scope: Record<string, unknown>, self: AbapObject | null): string {
    let out = '';
    let i = 0;
    while (i < inner.length) {
      if (inner[i] === '\\' && i + 1 < inner.length) {
        const next = inner[i + 1];
        if (next === 'n') out += '\n';
        else if (next === 't') out += '\t';
        else if (next === 'r') out += '\r';
        else out += next; // \|, \{, \}, \\
        i += 2;
        continue;
      }

      if (inner[i] === '{') {
        let depth = 1;
        let j = i + 1;
        let inSingle = false;
        while (j < inner.length && depth > 0) {
          if (inner[j] === "'") inSingle = !inSingle;
          else if (!inSingle) {
            if (inner[j] === '{') depth++;
            else if (inner[j] === '}') depth--;
          }
          j++;
        }
        const subRaw = inner.slice(i + 1, j - 1).trim();
        out += this.evalTemplateEmbeddedExpr(subRaw, scope, self);
        i = j;
      } else {
        out += inner[i];
        i++;
      }
    }
    return out;
  }

  private evalTemplateEmbeddedExpr(raw: string, scope: Record<string, unknown>, self: AbapObject | null): string {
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
    const opts: Record<string, string> = {};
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
    if (opts.CASE?.toUpperCase() === 'UPPER') formatted = formatted.toUpperCase();
    else if (opts.CASE?.toUpperCase() === 'LOWER') formatted = formatted.toLowerCase();

    if (opts.WIDTH !== undefined) {
      const w = Number(opts.WIDTH);
      const pad = opts.PAD ?? ' ';
      const align = (opts.ALIGN || 'LEFT').toUpperCase();
      if (align === 'RIGHT') formatted = formatted.padStart(w, pad);
      else if (align === 'CENTER') {
        const diff = Math.max(0, w - formatted.length);
        const left = Math.floor(diff / 2);
        formatted = pad.repeat(left) + formatted + pad.repeat(diff - left);
      } else {
        formatted = formatted.padEnd(w, pad);
      }
    }

    return formatted;
  }

  private evalCondExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const start = expr.indexOf('(');
    const rawBody = expr.slice(start + 1, -1).trim();
    const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);

    let pos = 0;
    while (pos < body.length) {
      const whenIdx = findTopLevelKeywordIndex(body, 'WHEN', pos);
      if (whenIdx < 0) break;
      const thenIdx = findTopLevelKeywordIndex(body, 'THEN', whenIdx + 4);
      if (thenIdx < 0) break;

      const nextWhen = findTopLevelKeywordIndex(body, 'WHEN', thenIdx + 4);
      const nextElse = findTopLevelKeywordIndex(body, 'ELSE', thenIdx + 4);
      let endIdx = body.length;
      if (nextWhen >= 0 && nextWhen < endIdx) endIdx = nextWhen;
      if (nextElse >= 0 && nextElse < endIdx) endIdx = nextElse;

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

  private evalSwitchExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const start = expr.indexOf('(');
    const rawBody = expr.slice(start + 1, -1).trim();
    const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
    const firstWhen = findTopLevelKeywordIndex(body, 'WHEN', 0);
    if (firstWhen < 0) return '';
    const targetVal = this.evalExpression(body.slice(0, firstWhen).trim(), evalScope, self);

    let pos = firstWhen;
    while (pos < body.length) {
      const whenIdx = findTopLevelKeywordIndex(body, 'WHEN', pos);
      if (whenIdx < 0) break;
      const thenIdx = findTopLevelKeywordIndex(body, 'THEN', whenIdx + 4);
      if (thenIdx < 0) break;

      const nextWhen = findTopLevelKeywordIndex(body, 'WHEN', thenIdx + 4);
      const nextElse = findTopLevelKeywordIndex(body, 'ELSE', thenIdx + 4);
      let endIdx = body.length;
      if (nextWhen >= 0 && nextWhen < endIdx) endIdx = nextWhen;
      if (nextElse >= 0 && nextElse < endIdx) endIdx = nextElse;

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

  private evalConvExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const m = expr.match(/^CONV\s+(#|\w+)\s*\(([\s\S]*)\)$/i);
    if (!m) return '';
    const targetType = m[1].toLowerCase();
    const { rest, evalScope } = this.extractLetScope(m[2].trim(), scope, self);
    const val = this.evalExpression(rest, evalScope, self);
    if (targetType === 'string' || targetType === 'c') return formatValueForOutput(val);
    if (targetType === 'i' || targetType === 'int4' || targetType === 'int8') {
      const n = Math.trunc(Number(val));
      if (Number.isNaN(n)) throw new AbapException('cx_sy_conversion_no_number', `No se puede convertir "${val}" a entero.`);
      return n;
    }
    if (targetType === 'p' || targetType === 'f' || targetType === 'decfloat34' || targetType === 'decfloat16') {
      const n = Number(val);
      if (Number.isNaN(n)) throw new AbapException('cx_sy_conversion_no_number', `No se puede convertir "${val}" a número.`);
      return n;
    }
    if (targetType === 'abap_bool' || targetType === 'xsdboolean') return Boolean(val);
    return val;
  }

  private evalFilterExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const start = expr.indexOf('(');
    const body = expr.slice(start + 1, -1).trim();
    const m = body.match(/^([\w><-]+)\s+WHERE\s+([\s\S]+)$/i);
    if (!m) throw new Error(`Sintaxis FILTER inválida: ${expr}`);
    const arr = this.resolveVariable(m[1], scope, self);
    if (!Array.isArray(arr)) throw new Error(`FILTER requiere una tabla interna: ${m[1]}`);
    return arr
      .filter((row) => isPlainRecord(row) && this.evalCondition(m[2], Object.assign(Object.create(scope), row), self))
      .map((row) => (isPlainRecord(row) ? { ...row } : row));
  }

  private evalReduceExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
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

    const localScope: Record<string, unknown> = Object.create(evalScope);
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

  private iterateForClause(
    forClause: string,
    localScope: Record<string, unknown>,
    self: AbapObject | null,
    onIter: () => void
  ) {
    // Form 1: FOR <var> IN <itab> [WHERE ( <cond> )]
    const inMatch = forClause.match(/^(\w+)\s+IN\s+([\w><-]+)(?:\s+WHERE\s+\(([\s\S]+)\))?$/i);
    if (inMatch) {
      const iterVar = inMatch[1].toLowerCase();
      const arr = this.resolveVariable(inMatch[2], localScope, self);
      if (!Array.isArray(arr)) throw new Error(`FOR IN requiere una tabla interna: ${inMatch[2]}`);
      const whereCond = inMatch[3]?.trim();
      for (const row of arr) {
        this.tick(this.currentLine);
        if (whereCond && isPlainRecord(row)) {
          if (!this.evalCondition(whereCond, Object.assign(Object.create(localScope), row), self)) continue;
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
        if (mode === 'UNTIL' ? condVal : !condVal) break;
        onIter();
        cur = thenExpr ? Number(this.evalExpression(thenExpr, localScope, self)) : cur + 1;
      }
      return;
    }

    throw new Error(`Cláusula FOR no reconocida: ${forClause}`);
  }

  private evalValueExpression(expr: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    const start = expr.indexOf('(');
    const rawBody = expr.slice(start + 1, -1).trim();
    if (!rawBody) return [];
    const { rest: body, evalScope } = this.extractLetScope(rawBody, scope, self);
    scope = evalScope;

    // Optional table expression: VALUE #( lt_tab[ key = val ] OPTIONAL ) or DEFAULT ...
    const optTabMatch = body.match(/^(\w+)\[\s*(.+?)\s*\](?:-(\w+))?\s+(?:OPTIONAL|DEFAULT\s+([\s\S]+))$/i);
    if (optTabMatch) {
      const found = this.lookupTableExpression(optTabMatch[1], optTabMatch[2], scope, self);
      if (found.index >= 0) {
        return optTabMatch[3] && isPlainRecord(found.row) ? found.row[optTabMatch[3].toLowerCase()] : found.row;
      }
      if (optTabMatch[4]) return this.evalExpression(optTabMatch[4], scope, self);
      return optTabMatch[3] ? '' : {};
    }

    // Optional BASE <itab> prefix
    let rows: unknown[] = [];
    let rest = body;
    const baseMatch = rest.match(/^BASE\s+([\w><-]+)\s+([\s\S]*)$/i);
    if (baseMatch) {
      const baseVal = this.resolveVariable(baseMatch[1], scope, self);
      if (Array.isArray(baseVal)) {
        rows = baseVal.map((r) => (isPlainRecord(r) ? { ...r } : r));
      } else if (isPlainRecord(baseVal)) {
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
          if (rest[k] === ')') depth++;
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
          const localScope: Record<string, unknown> = Object.create(scope);
          this.iterateForClause(forClause, localScope, self, () => {
            if (findTopLevelChar(rowInner, '=') >= 0) {
              rows.push(this.parseNamedArgs(rowInner, localScope, self));
            } else {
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
          if (closeIdx < 0) break;
          const rowInner = rest.slice(i + 1, closeIdx).trim();
          if (findTopLevelChar(rowInner, '=') >= 0) {
            rows.push(this.parseNamedArgs(rowInner, scope, self));
          } else {
            rows.push(this.evalExpression(rowInner, scope, self));
          }
          i = closeIdx + 1;
        } else {
          i++;
        }
      }
      return rows;
    }

    if (baseMatch && !rest) return rows;

    // Struct constructor: field1 = val1 field2 = val2
    return this.parseNamedArgs(rest, scope, self);
  }

  private parseMethodCallBindings(
    rawArgs: string,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): ParsedCallBinding {
    const binding = this.emptyCallBinding();
    const trimmed = rawArgs.trim();
    if (!trimmed) return binding;

    // Check for explicit parameter direction keywords at top level
    const hasDir =
      findTopLevelKeywordIndex(trimmed, 'EXPORTING') >= 0 ||
      findTopLevelKeywordIndex(trimmed, 'IMPORTING') >= 0 ||
      findTopLevelKeywordIndex(trimmed, 'CHANGING') >= 0 ||
      findTopLevelKeywordIndex(trimmed, 'RECEIVING') >= 0;

    if (!hasDir) {
      if (findTopLevelChar(trimmed, '=') >= 0) {
        binding.importing = this.parseNamedArgs(trimmed, scope, self);
      } else {
        binding.positional = this.evalExpression(trimmed, scope, self);
        binding.hasPositional = true;
      }
      return binding;
    }

    // Split top-level EXPORTING / IMPORTING / CHANGING / RECEIVING sections
    const markers: Array<{ kind: string; idx: number; len: number }> = [];
    for (const kw of ['EXPORTING', 'IMPORTING', 'CHANGING', 'RECEIVING']) {
      let pos = 0;
      while (pos < trimmed.length) {
        const idx = findTopLevelKeywordIndex(trimmed, kw, pos);
        if (idx < 0) break;
        markers.push({ kind: kw, idx, len: kw.length });
        pos = idx + kw.length;
      }
    }
    markers.sort((a, b) => a.idx - b.idx);

    for (let k = 0; k < markers.length; k++) {
      const start = markers[k].idx + markers[k].len;
      const end = k + 1 < markers.length ? markers[k + 1].idx : trimmed.length;
      const chunk = trimmed.slice(start, end).trim();
      if (!chunk) continue;

      if (markers[k].kind === 'EXPORTING') {
        Object.assign(binding.importing, this.parseNamedArgs(chunk, scope, self));
      } else if (markers[k].kind === 'IMPORTING') {
        const pairs = this.parseRawNamedTargets(chunk);
        for (const [param, targetExpr] of Object.entries(pairs)) {
          // Support inline DATA(lv_res) in IMPORTING
          const inlineM = targetExpr.match(/^DATA\(\s*(\w+)\s*\)$/i);
          binding.exportingTargets[param] = inlineM ? inlineM[1].toLowerCase() : targetExpr;
        }
      } else if (markers[k].kind === 'CHANGING') {
        const pairs = this.parseRawNamedTargets(chunk);
        for (const [param, targetExpr] of Object.entries(pairs)) {
          binding.changingTargets[param] = {
            target: targetExpr,
            value: this.evalExpression(targetExpr, scope, self),
          };
        }
      } else if (markers[k].kind === 'RECEIVING') {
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

  private parseRawNamedTargets(argStr: string): Record<string, string> {
    const result: Record<string, string> = {};
    const str = argStr.trim();
    if (!str) return result;

    const tokens = this.findNamedArgPositions(str);
    for (let k = 0; k < tokens.length; k++) {
      const valStart = tokens[k].eqIndex + 1;
      const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
      result[tokens[k].name] = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
    }
    return result;
  }

  private findNamedArgPositions(str: string): Array<{ name: string; eqIndex: number; startIndex: number }> {
    const tokens: Array<{ name: string; eqIndex: number; startIndex: number }> = [];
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
      if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
      else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
      else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
      else if (!inSingle && !inTemplate && !inBacktick) {
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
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

  private parseNamedArgs(argStr: string, scope: Record<string, unknown>, self: AbapObject | null): Record<string, unknown> {
    const result: Record<string, unknown> = {};
    const str = argStr.trim();
    if (!str) return result;

    const tokens = this.findNamedArgPositions(str);
    for (let k = 0; k < tokens.length; k++) {
      const valStart = tokens[k].eqIndex + 1;
      const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
      const valExpr = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
      result[tokens[k].name] = this.evalExpression(valExpr, scope, self);
    }

    return result;
  }

  private parseKeyValueAssignments(argStr: string): Array<[string, string]> {
    const pairs: Array<[string, string]> = [];
    const str = argStr.trim();
    if (!str) return pairs;
    const tokens = this.findNamedArgPositions(str);
    for (let k = 0; k < tokens.length; k++) {
      const valStart = tokens[k].eqIndex + 1;
      const valEnd = k + 1 < tokens.length ? tokens[k + 1].startIndex : str.length;
      const valExpr = str.slice(valStart, valEnd).trim().replace(/,$/, '').trim();
      pairs.push([tokens[k].name, valExpr]);
    }
    return pairs;
  }

  private isBuiltinFunctionName(name: string): boolean {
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

  private compileSafeRegex(rawPattern: unknown, flags: string): RegExp {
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
    } catch (e) {
      throw new AbapException('cx_sy_regex', `Expresión regular inválida: ${pattern} (${e instanceof Error ? e.message : ''})`);
    }
  }

  private findAllMatches(
    s: string,
    args: Record<string, unknown>
  ): Array<{ start: number; end: number; text: string }> {
    const off = Math.max(0, Number(args['off'] ?? 0));
    const caseSensitive = args['case'] === undefined ? true : Boolean(args['case']);
    const regexRaw = args['regex'] ?? args['pcre'];
    const slice = s.slice(off);
    const matches: Array<{ start: number; end: number; text: string }> = [];

    if (regexRaw !== undefined) {
      const rx = this.compileSafeRegex(regexRaw, caseSensitive ? 'g' : 'gi');
      const MAX_REGEX_MATCHES = 5000;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(slice)) !== null) {
        matches.push({ start: off + m.index, end: off + m.index + m[0].length, text: m[0] });
        if (matches.length >= MAX_REGEX_MATCHES) break;
        if (m[0].length === 0) rx.lastIndex++;
      }
      return matches;
    }

    const sub = String(args['sub'] ?? '');
    if (!sub) return matches;
    const hay = caseSensitive ? slice : slice.toLowerCase();
    const needle = caseSensitive ? sub : sub.toLowerCase();
    let pos = 0;
    while ((pos = hay.indexOf(needle, pos)) !== -1) {
      matches.push({ start: off + pos, end: off + pos + sub.length, text: slice.slice(pos, pos + sub.length) });
      pos += Math.max(1, sub.length);
    }
    return matches;
  }

  private pickOccurrence<T>(items: T[], occRaw: unknown): T | undefined {
    const occ = occRaw === undefined ? 1 : Number(occRaw);
    if (occ === 0 || items.length === 0) return undefined;
    if (occ > 0) return items[occ - 1];
    return items[items.length + occ];
  }

  private evalBuiltinFunction(name: string, rawArgs: string, scope: Record<string, unknown>, self: AbapObject | null): unknown {
    // Predicate functions that take special syntax directly
    if (name === 'xsdbool') {
      return this.evalCondition(rawArgs.trim(), scope, self);
    }
    if (name === 'boolc') {
      return this.evalCondition(rawArgs.trim(), scope, self) ? 'X' : ' ';
    }
    if (name === 'line_exists' || name === 'line_index') {
      const m = rawArgs.trim().match(/^(\w+)\[\s*(.+?)\s*\]$/);
      if (!m) throw new Error(`Sintaxis ${name}() requiere expresión de tabla lt_tab[ ... ].`);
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
        if (/^[0-9a-fA-F]+$/.test(s)) return Math.ceil(s.length / 2);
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
          while (sub && res.startsWith(sub)) res = res.slice(sub.length);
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
          while (sub && res.endsWith(sub)) res = res.slice(0, res.length - sub.length);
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
        if (fmt === 'URL') return encodeURIComponent(s);
        if (fmt === 'JSON') return JSON.stringify(s).slice(1, -1);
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
        let parts: string[];
        if (sep !== undefined) {
          parts = s.split(sep);
        } else if (spaceChars !== undefined) {
          const esc = spaceChars.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          parts = s.split(new RegExp(`[${esc}]`));
        } else {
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
        if (!picked) return '';
        const rest = s.slice(picked.end);
        return args['len'] !== undefined ? rest.slice(0, Number(args['len'])) : rest;
      }
      case 'substring_before': {
        const s = String(val ?? '');
        const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
        if (!picked) return '';
        const prefix = s.slice(0, picked.start);
        return args['len'] !== undefined ? prefix.slice(Math.max(0, prefix.length - Number(args['len']))) : prefix;
      }
      case 'substring_from': {
        const s = String(val ?? '');
        const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
        if (!picked) return '';
        const rest = s.slice(picked.start);
        return args['len'] !== undefined ? rest.slice(0, Number(args['len'])) : rest;
      }
      case 'substring_to': {
        const s = String(val ?? '');
        const picked = this.pickOccurrence(this.findAllMatches(s, args), args['occ']);
        if (!picked) return '';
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
          if (occ === 0 || occ === 1) return s.replace(rx, withStr);
          const all = this.findAllMatches(s, args);
          const picked = this.pickOccurrence(all, occ);
          return picked ? s.slice(0, picked.start) + withStr + s.slice(picked.end) : s;
        }
        const sub = String(args['sub'] ?? '');
        if (!sub) return s;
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
        const positions: number[] = [];
        for (let idx = off; idx < s.length; idx++) {
          const inSet = sub.includes(s[idx]);
          if (isNot ? !inSet : inSet) positions.push(idx);
        }
        if (name.startsWith('count_')) return positions.length;
        if (name.startsWith('contains_')) return positions.length > 0;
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
        const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
        for (let i = 0; i <= m; i++) dp[i][0] = i;
        for (let j = 0; j <= n; j++) dp[0][j] = j;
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
        const deltaMs =
          (Number(args['days'] ?? 0) * 86400 +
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

  private instantiateClass(
    className: string,
    args: Record<string, unknown>,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): AbapObject {
    const def = this.classes[className.toLowerCase()];
    if (!def) {
      throw new Error(`Clase no definida: ${className.toUpperCase()}`);
    }

    const attrs: Record<string, unknown> = Object.create(null);
    const chain: ClassDef[] = [];
    const visited = new Set<string>();
    let cur: ClassDef | undefined = def;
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

    const obj: AbapObject = {
      __abapObject: true,
      className: def.name,
      attrs,
    };

    const ctor = def.methods['constructor'] ?? this.findInheritedMethod(def.parent, 'constructor');
    if (ctor) {
      const binding = this.emptyCallBinding();
      binding.importing = args;
      this.invokeMethod(def, obj, 'constructor', binding, scope, self);
    } else if (self === null && Object.keys(args).length > 0) {
      Object.assign(obj.attrs, args);
    }

    return obj;
  }

  private dispatchMethodCall(
    targetExpr: string,
    op: '->' | '=>',
    methodName: string,
    binding: ParsedCallBinding,
    scope: Record<string, unknown>,
    self: AbapObject | null
  ): unknown {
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
        } else {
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
      } else {
        this.output.push(formatted);
      }
      if (Array.isArray(val) && val.length > 0 && isPlainRecord(val[0])) {
        this.registerAlvTable(heading || 'Tabla de salida (ABAP Cloud Console)', val, 'DEMO_OUTPUT');
      } else {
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
      } as AbapObject;
    }

    // Clean-Room Educational Open ALV Grid: cl_salv_table=>factory & zcl_open_alv=>display
    if (lowerTarget === 'cl_salv_table' && op === '=>' && methodName === 'factory') {
      const tblVal =
        binding.changingTargets['t_table']?.value ??
        binding.importing['t_table'] ??
        (binding.hasPositional ? binding.positional : []);
      const salvObj: AbapObject = {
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
      const assertArgs =
        binding.hasPositional && binding.importing['act'] === undefined
          ? { ...binding.importing, act: binding.positional }
          : binding.importing;
      return this.handleUnitAssert(methodName, assertArgs);
    }

    // Built-in clean-room UUID generator: cl_system_uuid
    if (lowerTarget === 'cl_system_uuid' && op === '=>') {
      const bytes = new Uint8Array(16);
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        crypto.getRandomValues(bytes);
      } else {
        for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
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
      } as AbapObject;
    }

    // Built-in clean-room JSON serializer/deserializer: /ui2/cl_json
    if (lowerTarget === '/ui2/cl_json' && op === '=>') {
      if (methodName === 'serialize') {
        const data = binding.hasPositional ? binding.positional : binding.importing['data'];
        return JSON.stringify(data ?? null);
      }
      if (methodName === 'deserialize') {
        const jsonStr = String(binding.importing['json'] ?? '');
        let parsed: unknown = null;
        if (jsonStr) {
          try {
            parsed = JSON.parse(jsonStr, (key, value) =>
              key === '__proto__' || key === 'constructor' || key === 'prototype' ? undefined : value
            );
          } catch (e) {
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
      if (!def) throw new Error(`Clase no definida: ${targetExpr.toUpperCase()}`);
      return this.invokeMethod(def, null, methodName, binding, scope, self);
    }

    // super->method( )
    if (lowerTarget === 'super' && self) {
      const curDef = this.classes[self.className];
      const parentDef = curDef?.parent ? this.classes[curDef.parent] : undefined;
      if (!parentDef) throw new Error(`La clase ${self.className.toUpperCase()} no tiene superclase.`);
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
      if (
        methodName === 'get_functions' ||
        methodName === 'get_display_settings' ||
        methodName === 'get_columns' ||
        methodName === 'get_selections' ||
        methodName === 'get_sorts' ||
        methodName === 'get_aggregations'
      ) {
        return obj;
      }
      if (methodName === 'set_list_header') {
        const hdr = binding.hasPositional ? binding.positional : binding.importing['value'] ?? Object.values(binding.importing)[0];
        obj.attrs['_title'] = formatValueForOutput(hdr);
        return obj;
      }
      if (
        methodName === 'set_all' ||
        methodName === 'set_optimize' ||
        methodName === 'set_striped_pattern' ||
        methodName === 'set_selection_mode'
      ) {
        return obj;
      }
      if (methodName === 'display') {
        const rows = obj.attrs['_table'];
        const title = String(obj.attrs['_title'] ?? 'Listado ALV Educativo (OpenABAP)');
        this.registerAlvTable(title, rows, 'SALV');
        this.output.push(
          `[OpenALV / SALV] Grid "${title}" renderizado con ${Array.isArray(rows) ? rows.length : 0} filas (ver pestaña Pantalla / Listado).`
        );
        return undefined;
      }
    }

    // Built-in exception get_text()
    if (methodName === 'get_text') {
      return String(obj.attrs['text'] ?? obj.attrs['mv_message'] ?? `Excepción ${obj.className.toUpperCase()}`);
    }

    const def = this.classes[obj.className];
    if (!def) throw new Error(`Definición no encontrada para ${obj.className.toUpperCase()}`);
    return this.invokeMethod(def, obj, methodName, binding, scope, self);
  }

  private handleUnitAssert(methodName: string, args: Record<string, unknown>): void {
    this.currentTestAssertions++;
    const act = args['act'];
    const exp = args['exp'];
    const msg = args['msg'] ? String(args['msg']) : undefined;

    switch (methodName) {
      case 'assert_equals': {
        const match =
          act === exp ||
          (typeof act === 'number' && typeof exp === 'number' && Math.abs(act - exp) < 1e-6) ||
          JSON.stringify(act) === JSON.stringify(exp);
        if (!match) {
          throw new AssertionFailureError(
            msg ?? `assert_equals falló: se esperaba ${formatValueForOutput(exp)} pero se obtuvo ${formatValueForOutput(act)}`,
            formatValueForOutput(exp),
            formatValueForOutput(act)
          );
        }
        return;
      }
      case 'assert_differs': {
        const match =
          act === exp ||
          (typeof act === 'number' && typeof exp === 'number' && Math.abs(act - exp) < 1e-6) ||
          JSON.stringify(act) === JSON.stringify(exp);
        if (match) {
          throw new AssertionFailureError(
            msg ?? `assert_differs falló: ambos valores son iguales (${formatValueForOutput(act)}).`,
            `!= ${formatValueForOutput(exp)}`,
            formatValueForOutput(act)
          );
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
          throw new AssertionFailureError(
            msg ?? `assert_initial falló: se esperaba valor inicial pero se obtuvo ${formatValueForOutput(act)}.`,
            'inicial',
            formatValueForOutput(act)
          );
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
          throw new AssertionFailureError(
            msg ?? `assert_char_cp falló: "${formatValueForOutput(act)}" no coincide con el patrón "${formatValueForOutput(exp)}".`,
            formatValueForOutput(exp),
            formatValueForOutput(act)
          );
        }
        return;
      case 'assert_char_np':
        if (!this.compareValues(act, exp, 'NP')) {
          throw new AssertionFailureError(
            msg ?? `assert_char_np falló: "${formatValueForOutput(act)}" coincide con el patrón prohibido "${formatValueForOutput(exp)}".`,
            `NP ${formatValueForOutput(exp)}`,
            formatValueForOutput(act)
          );
        }
        return;
      case 'assert_number_between': {
        const lower = Number(args['lower'] ?? 0);
        const upper = Number(args['upper'] ?? 0);
        const num = Number(args['number'] ?? act ?? 0);
        if (num < lower || num > upper) {
          throw new AssertionFailureError(
            msg ?? `assert_number_between falló: ${num} no está entre ${lower} y ${upper}.`,
            `[${lower}..${upper}]`,
            String(num)
          );
        }
        return;
      }
      case 'assert_subrc': {
        const expectedSubrc = exp !== undefined ? Number(exp) : 0;
        const actualSubrc = act !== undefined ? Number(act) : this.sy.subrc;
        if (actualSubrc !== expectedSubrc) {
          throw new AssertionFailureError(
            msg ?? `assert_subrc falló: se esperaba sy-subrc=${expectedSubrc} pero fue ${actualSubrc}.`,
            String(expectedSubrc),
            String(actualSubrc)
          );
        }
        return;
      }
      case 'fail':
        throw new AssertionFailureError(msg ?? 'Prueba marcada como fallida mediante cl_abap_unit_assert=>fail.');
      default:
        throw new Error(`Método de aserción no soportado: cl_abap_unit_assert=>${methodName}`);
    }
  }

  private invokeMethod(
    cls: ClassDef,
    instance: AbapObject | null,
    methodName: string,
    binding: ParsedCallBinding,
    callerScope: Record<string, unknown>,
    callerSelf: AbapObject | null
  ): unknown {
    let method: MethodDef | undefined = cls.methods[methodName];
    if (!method) {
      const foundKey = Object.keys(cls.methods).find((k) => k.endsWith(`~${methodName}`));
      if (foundKey) method = cls.methods[foundKey];
    }
    if (!method) {
      method = this.findInheritedMethod(cls.parent, methodName);
    }
    if (!method) {
      throw new Error(`Método ${methodName.toUpperCase()} no encontrado en clase ${cls.name.toUpperCase()}.`);
    }

    const localScope: Record<string, unknown> = Object.create(null);
    let returningParam: string | undefined;

    for (const p of method.params) {
      if (p.kind === 'IMPORTING') {
        if (p.name in binding.importing) {
          localScope[p.name] = binding.importing[p.name];
        } else if (binding.hasPositional && method.params.filter((x) => x.kind === 'IMPORTING').length === 1) {
          localScope[p.name] = binding.positional;
        } else if (p.defaultVal !== undefined) {
          localScope[p.name] = this.evalExpression(p.defaultVal, callerScope, instance);
        } else {
          localScope[p.name] = this.createDefaultForType(p.typeName);
        }
      } else if (p.kind === 'RETURNING') {
        returningParam = p.name;
        localScope[p.name] = this.createDefaultForType(p.typeName);
      } else if (p.kind === 'CHANGING') {
        if (p.name in binding.changingTargets) {
          localScope[p.name] = binding.changingTargets[p.name].value;
        } else if (p.name in binding.importing) {
          localScope[p.name] = binding.importing[p.name];
        } else {
          localScope[p.name] = this.createDefaultForType(p.typeName);
        }
      } else {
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
    } finally {
      this.recordProfiler(
        `${cls.name.toUpperCase()}=>${methodName.toUpperCase()}`,
        'METHOD',
        performance.now() - methodPerfStart,
        this.steps - methodStepsStart
      );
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

  private evalCondition(raw: string, scope: Record<string, unknown>, self: AbapObject | null): boolean {
    const cond = raw.trim();
    if (!cond) return false;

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

  private compareValues(left: unknown, right: unknown, op: string): boolean {
    const l = unwrapValue(left);
    const r = unwrapValue(right);
    const numLeft = typeof l === 'number' ? l : Number(l);
    const numRight = typeof r === 'number' ? r : Number(r);
    const bothNum =
      typeof l === 'number' || typeof r === 'number'
        ? !Number.isNaN(numLeft) && !Number.isNaN(numRight) && l !== '' && r !== '' && typeof l !== 'boolean' && typeof r !== 'boolean'
        : false;

    const sLeft = String(l ?? '');
    const sRight = String(r ?? '');

    switch (op) {
      case '=':
      case 'EQ':
        if (typeof l === 'boolean' && typeof r === 'boolean') return l === r;
        return bothNum ? numLeft === numRight : sLeft === sRight;
      case '<>':
      case 'NE':
        if (typeof l === 'boolean' && typeof r === 'boolean') return l !== r;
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

  private splitTopLevelOperator(str: string, op: string): string[] {
    const parts: string[] = [];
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
      if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
      else if (ch === '|' && !inSingle && !inBacktick) inTemplate = !inTemplate;
      else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
      else if (!inSingle && !inTemplate && !inBacktick) {
        if (ch === '(' || ch === '[') depth++;
        else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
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
    if (cur.trim() || parts.length > 0) parts.push(cur.trim());
    return parts;
  }

  private splitRightmostAddSub(str: string): { left: string; op: '+' | '-'; right: string } | null {
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = str.length - 1; i >= 1; i--) {
      const ch = str[i];
      if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
      else if (ch === '|' && !inSingle && !inBacktick && str[i - 1] !== '\\') inTemplate = !inTemplate;
      else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
      else if (!inSingle && !inTemplate && !inBacktick) {
        if (ch === ')' || ch === ']') depth++;
        else if (ch === '(' || ch === '[') depth = Math.max(0, depth - 1);
        else if (depth === 0 && (ch === '+' || ch === '-')) {
          const prev = str[i - 1];
          const next = str[i + 1] ?? '';
          // Never split object arrow '->' or structure component access 'ls_a-field' or '<fs>-field'
          if (ch === '-' && next === '>') continue;
          if (ch === '-' && /[\w>]/.test(prev) && /\w/.test(next)) continue;
          const leftTrim = str.slice(0, i).trimEnd();
          // Never split ABAP substring offset syntax like sy-datum+0(4) or lv_str+2
          if (ch === '+' && prev !== ' ' && next !== ' ' && /(?:^|[\s(])[a-zA-Z_<][\w>-]*$/.test(leftTrim)) {
            continue;
          }
          // Never treat unary sign right after another operator as binary
          if (!leftTrim || /[+\-*/(=<>]$/.test(leftTrim)) continue;
          if (prev === ' ' || next === ' ' || ch === '+') {
            return { left: leftTrim, op: ch, right: str.slice(i + 1).trim() };
          }
        }
      }
    }
    return null;
  }

  private splitRightmostMulDiv(str: string): { left: string; op: '*' | '/' | 'DIV' | 'MOD'; right: string } | null {
    let depth = 0;
    let inSingle = false;
    let inTemplate = false;
    let inBacktick = false;
    for (let i = str.length - 1; i >= 1; i--) {
      const ch = str[i];
      if (ch === "'" && !inTemplate && !inBacktick) inSingle = !inSingle;
      else if (ch === '|' && !inSingle && !inBacktick && str[i - 1] !== '\\') inTemplate = !inTemplate;
      else if (ch === '`' && !inSingle && !inTemplate) inBacktick = !inBacktick;
      else if (!inSingle && !inTemplate && !inBacktick) {
        if (ch === ')' || ch === ']') depth++;
        else if (ch === '(' || ch === '[') depth = Math.max(0, depth - 1);
        else if (depth === 0) {
          // Avoid splitting power operator '**' or data ref dereference '->*'
          if (ch === '*' && (str[i - 1] === '*' || str[i + 1] === '*' || (str[i - 1] === '>' && str[i - 2] === '-'))) continue;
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

  private evalRangeMatch(val: unknown, rangeTable: unknown[]): boolean {
    // Authentic ABAP semantics: an empty SELECT-OPTIONS / RANGE table matches ALL values
    if (rangeTable.length === 0) return true;
    const includes: Array<Record<string, unknown>> = [];
    const excludes: Array<Record<string, unknown>> = [];
    for (const r of rangeTable) {
      if (!isPlainRecord(r)) continue;
      const sign = String(r.sign ?? 'I').toUpperCase();
      if (sign === 'E') excludes.push(r);
      else includes.push(r);
    }
    const matchOne = (entry: Record<string, unknown>): boolean => {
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

export function executeAbapSandbox(
  code: string,
  options: {
    mode?: 'run' | 'test';
    database?: SyntheticDatabase;
    repositorySources?: string[];
    debugMode?: boolean;
    breakpointLines?: number[];
    selectionInputs?: Record<string, unknown>;
    skipSelectionScreen?: boolean;
    ucomm?: string;
    messageClasses?: MessageClassDef[];
    bdefs?: BdefDef[];
    authProfile?: AuthProfileDef;
  } = {}
): ExecutionResult {
  const runtime = new AbapRuntime(options.database ?? createSeedDatabase());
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
