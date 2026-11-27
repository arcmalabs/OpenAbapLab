import type { LintIssue } from './types';

const SECRET_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /\b(AKIA[0-9A-Z]{16})\b/, label: 'Posible clave AWS Access Key' },
  { regex: /\b(password|passwd|secret_key|api_key|token)\s*=\s*['"][^'"]{4,}['"]/i, label: 'Posible secreto o credencial embebida' },
  { regex: /-----BEGIN\s+(RSA\s+)?PRIVATE\s+KEY-----/i, label: 'Clave privada detectada en código fuente' },
  { regex: /\b[A-Za-z0-9._%+-]+@(?!example\.com|demo\.local|sandbox\.test)[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/, label: 'Posible correo electrónico real (política cero PII)' },
];

const OBSOLETE_STATEMENTS: Array<{ regex: RegExp; ruleId: string; message: string; suggestion: string }> = [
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

export function lintAbapCode(code: string): LintIssue[] {
  const issues: LintIssue[] = [];
  const lines = code.split('\n');

  let insideCatch = false;
  let catchLine = 0;
  let catchHasStatements = false;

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
    const sapTableMatch = codeOnly.match(
      /\bFROM\s+(MARA|MARC|MARD|VBAK|VBAP|VBRK|VBRP|LIKP|LIPS|EKKO|EKPO|BKPF|BSEG|ACDOCA|KNA1|LFA1|BUT000|T001|T001W|PA0001|SFLIGHT|SPFLI|SCARR|USR02)\b/i
    );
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
    } else if (/^(CLEANUP|ENDTRY)\b/i.test(codeOnly)) {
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
    } else if (insideCatch) {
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
  }

  return issues;
}

export function formatAbapCode(code: string): string {
  const lines = code.split('\n');
  let indent = 0;
  const formatted: string[] = [];

  const dedentBefore =
    /^(ENDIF|ENDLOOP|ENDDO|ENDWHILE|ENDCASE|ENDTRY|ENDCLASS|ENDMETHOD|ENDINTERFACE|ENDFORM|ELSE|ELSEIF|WHEN|CATCH|CLEANUP|PROTECTED\s+SECTION|PRIVATE\s+SECTION|PUBLIC\s+SECTION)\b/i;
  const indentAfter =
    /^(IF|ELSE|ELSEIF|LOOP|DO|WHILE|CASE|WHEN|TRY|CATCH|CLEANUP|FORM|CLASS\s+\w+\s+(DEFINITION|IMPLEMENTATION)|METHOD|INTERFACE|PUBLIC\s+SECTION|PROTECTED\s+SECTION|PRIVATE\s+SECTION|TYPES:\s*BEGIN\s+OF|TYPES\s+BEGIN\s+OF)\b/i;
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

function stripInlineComment(line: string): string {
  let inSingle = false;
  let inTemplate = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inTemplate && ch === '\\' && i + 1 < line.length) {
      i++;
      continue;
    }
    if (ch === "'" && !inTemplate) inSingle = !inSingle;
    else if (ch === '|' && !inSingle) inTemplate = !inTemplate;
    else if (ch === '"' && !inSingle && !inTemplate) return line.slice(0, i).trim();
  }
  return line;
}
