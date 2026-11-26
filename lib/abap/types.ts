export type RepoObjectType =
  | 'PROG'
  | 'CLAS'
  | 'INTF'
  | 'INCL'
  | 'FUGR'
  | 'TABL'
  | 'DOMA'
  | 'DTEL'
  | 'MSAG'
  | 'DDLS'
  | 'BDEF'
  | 'SRVB'
  | 'AUTH';

export type SandboxObjectType = 'PROG' | 'CLAS' | 'INTF' | 'INCL' | 'FUGR';

export interface SandboxFile {
  id: string;
  name: string;
  title: string;
  category: 'Básico' | 'OO y Tests' | 'Excepciones' | 'Tablas' | 'SQL Simulado' | 'REST / OData' | 'CDS y Clases' | 'Personalizado';
  packageName?: string;
  objectType?: SandboxObjectType;
  description: string;
  code: string;
  storage?: 'builtin' | 'indexeddb';
  custom?: boolean;
  updatedAt?: string;
}

export interface LintIssue {
  line: number;
  ruleId: string;
  severity: 'error' | 'warning' | 'info';
  message: string;
  suggestion: string;
}

export interface UnitTestCaseResult {
  className: string;
  methodName: string;
  status: 'passed' | 'failed';
  assertions: number;
  message?: string;
  expected?: string;
  actual?: string;
  durationMs: number;
}

export interface SqlRow {
  [key: string]: string | number | boolean;
}

export interface SyntheticDatabase {
  zlab_orders: SqlRow[];
  zlab_products: SqlRow[];
  zlab_customers: SqlRow[];
  [tableName: string]: SqlRow[];
}

export interface DebugVariable {
  name: string;
  abapType: string;
  valuePreview: string;
  rowCount?: number;
  tableRows?: Array<Record<string, unknown>>;
}

export interface CallStackFrame {
  index: number;
  label: string;
  kind: 'EVENT' | 'FORM' | 'METHOD';
  line: number;
}

export interface DebugTraceStep {
  stepIndex: number;
  line: number;
  statement: string;
  depth: number;
  eventOrProc: string;
  callStack: CallStackFrame[];
  sy: {
    subrc: number;
    tabix: number;
    index: number;
    dbcnt: number;
    ucomm: string;
    datum: string;
    uzeit: string;
    uname: string;
  };
  localVariables: DebugVariable[];
  globalVariables: DebugVariable[];
  outputCount: number;
  isBreakpoint: boolean;
}

export interface SelectionFieldDef {
  name: string;
  kind: 'parameter' | 'select_option';
  label: string;
  blockId?: string;
  blockTitle?: string;
  dataType: string;
  defaultValue?: string;
  defaultHigh?: string;
  defaultOption?: string;
  obligatory?: boolean;
  asCheckbox?: boolean;
  radioGroup?: string;
  lowerCase?: boolean;
  noIntervals?: boolean;
}

export interface SelectionScreenElement {
  kind: 'block_start' | 'block_end' | 'field' | 'skip' | 'uline' | 'comment';
  blockId?: string;
  title?: string;
  text?: string;
  field?: SelectionFieldDef;
  lines?: number;
}

export interface ScreenListLine {
  kind: 'text' | 'uline' | 'skip' | 'header';
  text?: string;
  color?: 'normal' | 'heading' | 'positive' | 'negative' | 'total' | 'group' | 'key';
  intensified?: boolean;
  lineNo?: number;
}

export interface ScreenAlvTable {
  title: string;
  columns: Array<{ name: string; label: string }>;
  rows: Array<Record<string, unknown>>;
  rowCount: number;
  source: 'SALV' | 'OPEN_ALV' | 'DEMO_OUTPUT';
}

export interface ScreenMessage {
  text: string;
  type: 'S' | 'I' | 'W' | 'E' | 'A';
  line?: number;
}

export interface ScreenDynproDef {
  screenId: string;
  title: string;
  fields: Array<{ name: string; label: string; value: string; editable: boolean }>;
  actions: Array<{ fcode: string; text: string }>;
}

export interface ScreenOutputState {
  titlebar: string;
  pfStatus: string;
  hasSelectionScreen: boolean;
  waitingForSelectionInput: boolean;
  selectionElements: SelectionScreenElement[];
  selectionValues: Record<string, unknown>;
  listLines: ScreenListLine[];
  alvTables: ScreenAlvTable[];
  messages: ScreenMessage[];
  dynproScreens: ScreenDynproDef[];
  activeDynproId?: string;
}

export interface BreakpointSnapshot {
  id: number;
  line: number;
  step: number;
  sySubrc: number;
  syTabix: number;
  syDbcnt: number;
  variables: DebugVariable[];
}

export interface SqlTraceEntry {
  id: number;
  line: number;
  operation: 'SELECT' | 'INSERT' | 'UPDATE' | 'MODIFY' | 'DELETE' | 'COMMIT' | 'ROLLBACK' | 'EML';
  tableName: string;
  rowsAffected: number;
  durationMs: number;
  sySubrc: number;
  preview: string;
}

export interface ProfilerEntry {
  unit: string;
  kind: 'PROGRAM' | 'METHOD' | 'FORM' | 'FUNCTION' | 'SQL' | 'EML';
  calls: number;
  steps: number;
  totalMs: number;
  pct: number;
}

export interface AuthCheckLogEntry {
  id: number;
  line: number;
  timestamp: string;
  profileId: string;
  objectName: string;
  checkedFields: string;
  sySubrc: number;
  status: 'OK' | 'DENIED';
  reason: string;
}

export interface ExecutionResult {
  success: boolean;
  output: string[];
  errors: Array<{ line?: number; message: string; type: 'syntax' | 'runtime' | 'quota' | 'exception' }>;
  unitTests: UnitTestCaseResult[];
  lintIssues: LintIssue[];
  sySubrc: number;
  syDbcnt: number;
  stepsExecuted: number;
  maxSteps: number;
  durationMs: number;
  databaseSnapshot: SyntheticDatabase;
  variables?: DebugVariable[];
  breakpoints?: BreakpointSnapshot[];
  debugTrace?: DebugTraceStep[];
  sqlTrace?: SqlTraceEntry[];
  profilerEntries?: ProfilerEntry[];
  authTrace?: AuthCheckLogEntry[];
  screen?: ScreenOutputState;
  auditId: string;
  timestamp: string;
}

export interface DdicFieldDef {
  name: string;
  dataType: 'CHAR' | 'STRING' | 'INT4' | 'DEC' | 'CURR' | 'DATS';
  length: number;
  isKey: boolean;
  notNull: boolean;
  description: string;
}

export interface DdicTableDef {
  name: string;
  packageName: string;
  description: string;
  custom: boolean;
  fields: DdicFieldDef[];
}

export interface CdsViewDef {
  name: string;
  packageName: string;
  title: string;
  description: string;
  active: boolean;
  sourceCode: string;
  lastActivatedAt: string;
}

export interface CdsPreviewResult {
  success: boolean;
  viewName: string;
  baseSource: string;
  columns: string[];
  rows: SqlRow[];
  annotations: Record<string, string>;
  durationMs: number;
  error?: string;
}

export interface ServiceBindingDef {
  id: string;
  name: string;
  packageName: string;
  protocol: 'OData V4 (OASIS)';
  entityName: string;
  sourceType: 'TABL' | 'DDLS';
  endpoint: string;
  metadataUrl: string;
  published: boolean;
  description: string;
}

export interface TransportObjectEntry {
  objectType: RepoObjectType;
  objectName: string;
  packageName: string;
  status: 'Modificado' | 'Nuevo' | 'Activo';
  updatedAt: string;
}

export interface TransportRequest {
  id: string;
  description: string;
  owner: string;
  status: 'Modificable' | 'Liberada';
  targetSystem: string;
  createdAt: string;
  releasedAt?: string;
  objects: TransportObjectEntry[];
}

export interface DdicDomainFixedValue {
  value: string;
  text: string;
}

export interface DdicDomainDef {
  name: string;
  packageName: string;
  dataType: 'CHAR' | 'STRING' | 'INT4' | 'DEC' | 'CURR' | 'DATS';
  length: number;
  description: string;
  fixedValues: DdicDomainFixedValue[];
  custom?: boolean;
}

export interface DdicDataElementDef {
  name: string;
  packageName: string;
  domainName: string;
  shortLabel: string;
  mediumLabel: string;
  longLabel: string;
  description: string;
  custom?: boolean;
}

export interface MessageEntryDef {
  number: string;
  text: string;
}

export interface MessageClassDef {
  name: string;
  packageName: string;
  description: string;
  messages: MessageEntryDef[];
  custom?: boolean;
}

export interface BdefDef {
  name: string;
  entityName: string;
  alias: string;
  persistentTable: string;
  packageName: string;
  description: string;
  active: boolean;
  sourceCode: string;
  operations: string[];
  actions: string[];
  validations: string[];
  lastActivatedAt: string;
}

export interface AuthObjectRule {
  objectName: string;
  description: string;
  fields: Record<string, string[]>;
}

export interface AuthProfileDef {
  id: string;
  name: string;
  roleTitle: string;
  description: string;
  rules: AuthObjectRule[];
}

export interface WorkbenchSnapshot {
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
  database: SyntheticDatabase;
}

export type CliCommand = 'init' | 'run' | 'test' | 'lint' | 'format' | 'package' | 'reset' | 'seed';
