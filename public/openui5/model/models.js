sap.ui.define([
  "sap/ui/model/json/JSONModel",
  "sap/ui/Device",
  "openabap/lab/model/initialData",
  "openabap/lab/model/repositoryDb",
  "openabap/lab/model/windowBus"
], function (JSONModel, Device, initialData, repositoryDb, windowBus) {
  "use strict";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function buildInitialSandboxState() {
    var aRawExamples = deepClone((initialData && initialData.examples) || []);
    var aExamples = aRawExamples.map(function (f) {
      var oNorm = repositoryDb.normalizeObject(f);
      oNorm.storage = "builtin";
      oNorm.custom = false;
      return oNorm;
    });
    var oFirst = aExamples[0] || {
      id: "",
      name: "",
      title: "",
      packageName: "ZLAB_CORE",
      objectType: "PROG",
      description: "",
      code: "",
      storage: "builtin",
      custom: false
    };
    var oDb = deepClone((initialData && initialData.database) || {
      zlab_orders: [],
      zlab_products: [],
      zlab_customers: []
    });
    var oRun = deepClone((initialData && initialData.initialRun) || {});
    var sCode = oFirst.code || "";

    return {
      busy: false,
      files: aExamples,
      repoTree: repositoryDb.buildStandardTree(aExamples, "", ""),
      treeSearchQuery: "",
      storageModeText: "IndexedDB listo",
      storageModeState: "Success",
      savedCount: 0,
      isDirty: false,
      activeFileId: oFirst.id || "",
      activeFileName: oFirst.name || "",
      activeFileDescription: oFirst.description || "",
      activePackageName: oFirst.packageName || "ZLAB_CORE",
      activeObjectType: oFirst.objectType || "PROG",
      activeStorage: oFirst.storage || "builtin",
      activeIsCustom: Boolean(oFirst.custom),
      activeCode: sCode,
      editorSourceCode: sCode,
      lineCount: sCode ? sCode.split("\n").length : 0,
      activeInspectorTab: "console",
      outputText: oRun.outputText || "",
      errors: oRun.errors || [],
      unitTests: oRun.unitTests || [],
      lintIssues: oRun.lintIssues || [],
      sySubrc: oRun.sySubrc !== undefined ? oRun.sySubrc : 0,
      syDbcnt: oRun.syDbcnt !== undefined ? oRun.syDbcnt : 0,
      stepsExecuted: oRun.stepsExecuted || 0,
      maxSteps: oRun.maxSteps || 25000,
      durationMs: oRun.durationMs || 0,
      auditId: oRun.auditId || "",
      cliMessage: "",
      runCount: 1,
      consoleStatusText: "Listo · Precarga inicial (" + (oRun.durationMs || 0) + " ms · " + (oRun.stepsExecuted || 0) + " pasos)",
      consoleStatusState: "Success",
      consoleStatusIcon: "sap-icon://sys-enter-2",
      activeSqlTable: "zlab_orders",
      database: oDb,
      activeSqlRows: oDb.zlab_orders || [],
      variables: oRun.variables || [],
      filteredVariables: oRun.variables || [],
      memoryPanelOpen: true,
      memorySearchQuery: "",
      breakpoints: oRun.breakpoints || [],
      // /h Interactive Step-by-Step Debugger state
      okCode: "",
      debugArmed: false,
      debugActive: false,
      debugStepIndex: 0,
      debugTotalSteps: 0,
      debugCurrentLine: 0,
      debugCurrentStatement: "",
      debugCurrentEvent: "",
      debugCallStack: [],
      debugLocalVars: [],
      debugGlobalVars: oRun.variables || [],
      debugVarScope: "all",
      debugSy: {
        subrc: 0,
        tabix: 0,
        index: 0,
        dbcnt: 0,
        ucomm: "",
        datum: "",
        uzeit: "",
        uname: "SANDBOX_USER"
      },
      debugConsolePreview: "",
      breakpointLines: [],
      breakpointLinesText: "Sin breakpoints manuales (haz clic en el margen del editor o pulsa F9)",
      newBreakpointLine: "",
      activeBreakpointItems: [],
      cursorLine: 1,
      cursorLineHasBp: false,
      // Clean-Room Educational Screen / Selection Screen / Classical List / Open ALV state
      screenTitlebar: "",
      screenPfStatus: "STANDARD",
      screenHasSelection: false,
      screenWaitingForInput: false,
      screenHasOutput: false,
      screenListLines: [],
      screenAlvCount: 0,
      screenMessages: [],
      screenBadgeCount: "",
      // Clean-Room Educational ST05 SQL Trace, SAT Performance Profiler & SU53 Auth Trace
      sqlTrace: [],
      profilerEntries: [],
      authTrace: [],
      traceSummaryText: "Ejecuta un programa (F8) para capturar traza SQL (ST05), perfilador SAT y log SU53.",
      traceBadgeCount: "",
      // Fullscreen Maximize, Side Panels & Independent Browser Tab URLs
      se80PanelOpen: true,
      inspectorMaximized: false,
      popoutEditorUrl: windowBus.buildAuxUrl("editor"),
      popoutMemoryUrl: windowBus.buildAuxUrl("memory"),
      popoutUrl: windowBus.buildAuxUrl("console")
    };
  }

  function formatAuthRulesForTable(oProfile) {
    if (!oProfile || !Array.isArray(oProfile.rules)) { return []; }
    return oProfile.rules.map(function (r) {
      var aPairs = Object.keys(r.fields || {}).map(function (k) {
        return k + " = [" + (r.fields[k] || []).join(", ") + "]";
      });
      return {
        objectName: r.objectName,
        description: r.description || "",
        fieldsText: aPairs.join(" · ") || "(sin campos)",
        fields: r.fields || {}
      };
    });
  }

  function buildInitialWorkbenchState() {
    var oWb = deepClone((initialData && initialData.workbench) || {});
    var aTables = oWb.ddicTables || [];
    var aDomains = oWb.domains || [];
    var aDataElements = oWb.dataElements || [];
    var aMessageClasses = oWb.messageClasses || [];
    var aViews = oWb.cdsViews || [];
    var aBdefs = oWb.bdefs || [];
    var aBindings = oWb.serviceBindings || [];
    var aAuthProfiles = oWb.authProfiles || [];
    var sActiveProfileId = oWb.activeAuthProfileId || (aAuthProfiles[0] && aAuthProfiles[0].id) || "Z_DEV_FULL";
    var oActiveProfile = aAuthProfiles.find(function (p) { return p.id === sActiveProfileId; }) || aAuthProfiles[0] || { id: "Z_DEV_FULL", roleTitle: "", description: "", rules: [] };
    var aTransports = oWb.transports || [];
    var oFirstView = aViews[0] || { name: "", sourceCode: "" };
    var oFirstBdef = aBdefs[0] || { name: "", entityName: "", alias: "", persistentTable: "", sourceCode: "", operations: [], actions: [], validations: [] };
    var oFirstTr = aTransports[0] || { id: "ZLABK900001", objects: [] };
    var oInitPreview = oWb.initialCdsPreview || { columns: [], rows: [], durationMs: 0 };

    return {
      activeTab: "ddic",
      statusMessage: "",
      statusType: "Information",
      ddicTables: aTables,
      selectedTable: aTables[0] || { name: "", packageName: "", fields: [] },
      domains: aDomains,
      dataElements: aDataElements,
      messageClasses: aMessageClasses,
      selectedMessageClass: aMessageClasses[0] || { name: "ZLAB_MSG", description: "", messages: [] },
      database: oWb.database || deepClone((initialData && initialData.database) || {}),
      cdsViews: aViews,
      selectedCdsName: oFirstView.name || "",
      cdsActiveCode: oFirstView.sourceCode || "",
      cdsEditorCode: oFirstView.sourceCode || "",
      cdsPreview: oInitPreview,
      cdsPreviewCount: (oInitPreview.rows || []).length,
      cdsPreviewDurationMs: oInitPreview.durationMs || 0,
      bdefs: aBdefs,
      selectedBdefName: oFirstBdef.name || "",
      bdefActiveCode: oFirstBdef.sourceCode || "",
      bdefEditorCode: oFirstBdef.sourceCode || "",
      selectedBdefMeta: oFirstBdef,
      serviceBindings: aBindings,
      selectedBinding: aBindings[0] || null,
      rapPreviewEntity: aBindings[0] ? (aBindings[0].name + " (" + aBindings[0].entityName + ")") : "",
      rapPreviewStatus: "Listo",
      rapPreviewCount: 0,
      rapPreviewUrl: aBindings[0] ? aBindings[0].endpoint : "",
      rapSearchQuery: "",
      fioriStatusFilter: "ALL",
      fioriKpiTotal: 0,
      fioriKpiAmount: "0 EUR",
      fioriKpiApproved: 0,
      fioriEntityLabel: "Fiori Elements List Report",
      fioriHasBdef: true,
      metadataXml: oWb.metadataXml || "",
      authProfiles: aAuthProfiles,
      activeAuthProfileId: sActiveProfileId,
      activeAuthProfile: oActiveProfile,
      activeAuthRulesDisplay: formatAuthRulesForTable(oActiveProfile),
      authCheckLogs: oWb.authCheckLogs || [],
      transports: aTransports,
      activeTransportId: oFirstTr.id || "",
      activeTransportObjects: oFirstTr.objects || [],
      atcResults: [],
      atcSummaryText: "",
      atcSummaryState: "None"
    };
  }

  function buildInitialBlueprintState() {
    var oBp = deepClone((initialData && initialData.blueprint) || {});
    var aArch = oBp.architectureComponents || [];
    var aIac = oBp.iacArtifacts || [];
    var aCompat = oBp.compatibilityMatrix || [];

    return {
      executiveRecommendation: oBp.executiveRecommendation || "",
      architectureComponents: aArch,
      selectedComponent: aArch[2] || aArch[0] || {},
      routeComparison: oBp.routeComparison || [],
      quotaModel: oBp.quotaModel || [],
      iacArtifacts: aIac,
      filteredIacArtifacts: aIac,
      selectedIacCategory: "Todos",
      selectedArtifact: aIac[0] || {},
      selectedArtifactMode: "terraform",
      envProfile: "dev",
      envSummary: "Hosting estático en AWS S3 privado + CloudFront (OAC) sin backend ni BD; caché corta para iteración rápida y destrucción segura habilitada.",
      envTfvars: "environment         = \"dev\"\naws_region          = \"eu-west-1\"\nprice_class         = \"PriceClass_100\"\ndefault_ttl_seconds = 60\nforce_destroy       = true\nga_measurement_id   = \"\"",
      envRunbook: "# 1. Compilar el motor ABAP 100% navegador\nnpm run build:runtime\n\n# 2. Desplegar hosting estático en AWS (S3 privado + CloudFront OAC, vía OIDC)\ncd infra/terraform\nterraform init -reconfigure\nterraform plan  -var-file=\"env/dev.tfvars\"\nterraform apply -var-file=\"env/dev.tfvars\"\n\n# 3. Publicar activos estáticos OpenUI5 e invalidar caché CDN\nBUCKET=$(terraform output -raw s3_bucket_name)\nDIST_ID=$(terraform output -raw cloudfront_distribution_id)\naws s3 sync ../../public/openui5/ \"s3://${BUCKET}/\" --delete\naws cloudfront create-invalidation --distribution-id \"${DIST_ID}\" --paths \"/*\"\n\n# 4. Destrucción limpia del entorno\nterraform destroy -var-file=\"env/dev.tfvars\"",
      compatibilityMatrix: aCompat,
      filteredCompatibility: aCompat,
      compatStatusFilter: "Todos",
      compatSearchQuery: "",
      licenseSbom: oBp.licenseSbom || [],
      roadmapPhases: oBp.roadmapPhases || [],
      riskRegister: oBp.riskRegister || [],
      trialAudit: oBp.trialAudit || { strengths: [], closedGaps: [], legalBoundaries: [] },
      trialEquivalenceMatrix: oBp.trialEquivalenceMatrix || [],
      filteredTrialEquivalence: oBp.trialEquivalenceMatrix || [],
      trialParityFilter: "Todos",
      trialSearchQuery: "",
      releaseStrategyEditions: oBp.releaseStrategyEditions || [],
      releaseStrategyWaves: oBp.releaseStrategyWaves || [],
      migrationKatas: oBp.migrationKatas || []
    };
  }

  return {
    createDeviceModel: function () {
      var oModel = new JSONModel(Device);
      oModel.setDefaultBindingMode("OneWay");
      return oModel;
    },

    createUiModel: function () {
      var sLang = windowBus.getCurrentLanguage ? windowBus.getCurrentLanguage() : "es";
      return new JSONModel({
        selectedKey: "sandbox",
        activeSectionLabel: "Sandbox IDE",
        primaryActionText: sLang === "en" ? "Run (F8)" : "Ejecutar (F8)",
        theme: "sap_horizon",
        themeLabel: sLang === "en" ? "Morning Horizon (Light)" : "Morning Horizon (Claro)",
        language: sLang,
        languageLabel: sLang === "en" ? "English" : "Español",
        editorTheme: "tomorrow",
        editorTabUrl: windowBus.buildAuxUrl("editor"),
        memoryTabUrl: windowBus.buildAuxUrl("memory"),
        activeAuxTabUrl: windowBus.buildAuxUrl("console"),
        authorName: "Alberto Arce",
        authorUrl: "https://www.linkedin.com/in/albertoarce",
        showCookieBanner: false,
        analyticsGranted: false
      });
    },

    createSandboxModel: function () {
      return new JSONModel(buildInitialSandboxState());
    },

    getInitialSandboxState: buildInitialSandboxState,

    createBlueprintModel: function () {
      return new JSONModel(buildInitialBlueprintState());
    },

    createWorkbenchModel: function () {
      return new JSONModel(buildInitialWorkbenchState());
    },

    getInitialWorkbenchState: buildInitialWorkbenchState,

    createODataClientModel: function () {
      return new JSONModel({
        busy: false,
        filter: "status eq 'APPROVED'",
        orderby: "net_amount desc",
        top: "10",
        httpStatus: "Pendiente",
        responseJson: "// Pulsa 'Enviar GET' para consultar odata/v4/Orders en el motor local del navegador",
        newOrderId: "ORD-2050",
        newOrderAmount: "1850",
        newOrderStatus: "APPROVED"
      });
    }
  };
});
