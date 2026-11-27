import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, 'public/openui5/model/abapBrowserRuntime.js');
const INITIAL_DATA_FILE = path.join(ROOT, 'public/openui5/model/initialData.js');
const BLUEPRINT_DATA_FILE = path.join(ROOT, 'lib/abap/blueprintData.json');

const SOURCES = [
  { id: './database', file: 'lib/abap/database.ts' },
  { id: './linter', file: 'lib/abap/linter.ts' },
  { id: './cds', file: 'lib/abap/cds.ts' },
  { id: './workbench', file: 'lib/abap/workbench.ts' },
  { id: './agoraCourses', file: 'lib/abap/agoraCourses.ts' },
  { id: './examples', file: 'lib/abap/examples.ts' },
  { id: './interpreter', file: 'lib/abap/interpreter.ts' },
];

function compileCjsModule(relPath) {
  const fullPath = path.join(ROOT, relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  const out = ts.transpileModule(src, {
    fileName: relPath,
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
      strict: false,
      removeComments: false,
    },
  });
  return out.outputText;
}

const moduleEntries = SOURCES.map((mod) => {
  const code = compileCjsModule(mod.file);
  return `  "${mod.id}": function (require, exports, module) {\n${code}\n  }`;
}).join(',\n\n');

const bundle = `/* Auto-generated from lib/abap/{database,linter,cds,workbench,examples,interpreter}.ts — OpenABAP Lab Clean-Room Browser Engine (Apache-2.0) */
sap.ui.define([], function () {
  "use strict";

  var STORAGE_KEY = "openabap_lab_wb_state_v1";

  var __modules = {
${moduleEntries}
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
      ? trimmed.match(/^(\\w+)\\s+(eq|ne|gt|ge|lt|le)\\s+('([^']*)'|(\\d+(?:\\.\\d+)?))$/i)
      : trimmed.match(/^(\\w+)\\s+(eq|ne|gt|ge|lt|le)\\s+(.+)$/i);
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
    var parts = trimmed.split(/\\s+/);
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
`;

fs.writeFileSync(OUT_FILE, bundle, 'utf8');
console.log(`Built ${OUT_FILE} (${Math.round(Buffer.byteLength(bundle, 'utf8') / 1024)} KB)`);

// Also regenerate public/openui5/model/initialData.js from lib/abap/* + lib/abap/blueprintData.json
// so examples, ZLAB_AGORA courses, workbench defaults, and blueprint metadata never drift out of sync.
const __evalModules = {};
for (const mod of SOURCES) {
  const code = compileCjsModule(mod.file);
  __evalModules[mod.id] = new Function('require', 'exports', 'module', code);
}
const __evalCache = {};
function __evalRequire(id) {
  if (__evalCache[id]) return __evalCache[id].exports;
  const factory = __evalModules[id];
  if (!factory) throw new Error(`Build-time module not found: ${id}`);
  const m = { exports: {} };
  __evalCache[id] = m;
  factory(__evalRequire, m.exports, m);
  return m.exports;
}

const evalDbMod = __evalRequire('./database');
const evalCdsMod = __evalRequire('./cds');
const evalWbMod = __evalRequire('./workbench');
const evalExamplesMod = __evalRequire('./examples');
const evalInterpMod = __evalRequire('./interpreter');

const freshWorkbench = evalWbMod.resetWorkbenchState();
const freshDb = evalDbMod.createSeedDatabase();
const firstView = freshWorkbench.cdsViews[0];
const examples = evalExamplesMod.SANDBOX_EXAMPLES || [];
const firstExample = examples[0];
const rawInitialRun = firstExample
  ? evalInterpMod.executeAbapSandbox(firstExample.code, {
      mode: 'run',
      database: evalDbMod.cloneDatabase(freshDb),
    })
  : { success: true, output: [], errors: [], unitTests: [], lintIssues: [] };

const initialRun = {
  ...rawInitialRun,
  outputText: Array.isArray(rawInitialRun.output) ? rawInitialRun.output.join('\n') : '',
};

const blueprint = JSON.parse(fs.readFileSync(BLUEPRINT_DATA_FILE, 'utf8'));

const initialDataPayload = {
  examples,
  database: freshDb,
  workbench: {
    ...freshWorkbench,
    initialCdsPreview: firstView ? evalCdsMod.evaluateCdsView(firstView.sourceCode, freshDb) : null,
    metadataXml: evalWbMod.generateODataV4MetadataXml(),
  },
  initialRun,
  blueprint,
};

const initialDataSrc = `/* Auto-generated by scripts/build-abap-browser-runtime.mjs from lib/abap/* and lib/abap/blueprintData.json */
sap.ui.define([], function () {
  "use strict";
  return ${JSON.stringify(initialDataPayload)};
});
`;

fs.writeFileSync(INITIAL_DATA_FILE, initialDataSrc, 'utf8');
console.log(`Built ${INITIAL_DATA_FILE} (${Math.round(Buffer.byteLength(initialDataSrc, 'utf8') / 1024)} KB)`);
