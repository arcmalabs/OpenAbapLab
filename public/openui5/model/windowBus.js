sap.ui.define([], function () {
  "use strict";

  var VALID_THEMES = {
    sap_horizon: true,
    sap_horizon_dark: true,
    sap_horizon_hcb: true,
    sap_horizon_hcw: true,
    sap_fiori_3: true,
    sap_fiori_3_dark: true
  };

  var VALID_LANGUAGES = {
    es: true,
    en: true
  };

  var WINDOW_CATALOG = [
    // Procesos del Sandbox ABAP (separables en pestañas/ventanas independientes del navegador)
    { key: "editor", group: "Sandbox ABAP", title: "Editor de Código Fuente ABAP", shortTitle: "Código Fuente", icon: "sap-icon://syntax", isSandboxProcess: true },
    { key: "memory", group: "Sandbox ABAP", title: "Variables en Memoria y Breakpoints", shortTitle: "Memoria y Debug", icon: "sap-icon://detail-view", isSandboxProcess: true },
    { key: "screen", group: "Sandbox ABAP", title: "Pantalla / Listado / Open ALV", shortTitle: "Pantalla/ALV", icon: "sap-icon://desktop-mobile", isSandboxProcess: true },
    { key: "console", group: "Sandbox ABAP", title: "Consola ABAP", shortTitle: "Consola", icon: "sap-icon://command-line-interfaces", isSandboxProcess: true },
    { key: "debugger", group: "Sandbox ABAP", title: "Depurador Interactivo (/h)", shortTitle: "Depurador /h", icon: "sap-icon://inspect", isSandboxProcess: true },
    { key: "tests", group: "Sandbox ABAP", title: "Pruebas Unitarias (ABAP Unit)", shortTitle: "Pruebas Unit", icon: "sap-icon://lab", isSandboxProcess: true },
    { key: "lint", group: "Sandbox ABAP", title: "Linter Clean ABAP", shortTitle: "Linter", icon: "sap-icon://quality-issue", isSandboxProcess: true },
    { key: "sql", group: "Sandbox ABAP", title: "Base de Datos SQL Sintética", shortTitle: "BD SQL", icon: "sap-icon://database", isSandboxProcess: true },
    { key: "odata", group: "Sandbox ABAP", title: "Cliente REST / OData v4", shortTitle: "OData v4", icon: "sap-icon://world", isSandboxProcess: true },
    { key: "sandbox", group: "Sandbox ABAP", title: "Sandbox IDE Completo", shortTitle: "Sandbox IDE", icon: "sap-icon://developer-settings", isSandboxProcess: false },

    // OpenABAP Workbench
    { key: "wb-ddic", group: "OpenABAP Workbench", title: "Diccionario DDIC (SE11 / SE16N)", shortTitle: "DDIC SE11", icon: "sap-icon://table-view", isSandboxProcess: false },
    { key: "wb-cds", group: "OpenABAP Workbench", title: "Vistas Open CDS (DDL)", shortTitle: "Open CDS", icon: "sap-icon://source-code", isSandboxProcess: false },
    { key: "wb-srvb", group: "OpenABAP Workbench", title: "Service Bindings (OData v4)", shortTitle: "OData SRVB", icon: "sap-icon://connected", isSandboxProcess: false },
    { key: "wb-transports", group: "OpenABAP Workbench", title: "Transport Organizer (SE09)", shortTitle: "Transportes", icon: "sap-icon://shipping-status", isSandboxProcess: false },

    // Plataforma y Arquitectura
    { key: "architecture", group: "Plataforma y Arquitectura", title: "Arquitectura de Plataforma", shortTitle: "Arquitectura", icon: "sap-icon://org-chart", isSandboxProcess: false },
    { key: "iac", group: "Plataforma y Arquitectura", title: "AWS Terraform e IaC", shortTitle: "Terraform IaC", icon: "sap-icon://cloud", isSandboxProcess: false },
    { key: "compatibility", group: "Plataforma y Arquitectura", title: "Compatibilidad y Licencias", shortTitle: "Compatibilidad", icon: "sap-icon://validate", isSandboxProcess: false },
    { key: "trialStrategy", group: "Plataforma y Arquitectura", title: "Sustitución ABAP Trial y Estrategia", shortTitle: "Estrategia Trial", icon: "sap-icon://target-group", isSandboxProcess: false },
    { key: "security", group: "Plataforma y Arquitectura", title: "Seguridad y Roadmap", shortTitle: "Seguridad", icon: "sap-icon://shield", isSandboxProcess: false }
  ];

  var CATALOG_BY_KEY = {};
  WINDOW_CATALOG.forEach(function (item) {
    CATALOG_BY_KEY[item.key] = item;
  });

  function getUrlParams() {
    return new URLSearchParams(window.location.search || "");
  }

  function isAuxMode() {
    return getUrlParams().get("aux") === "1";
  }

  function resolveSessionId() {
    var oParams = getUrlParams();
    var sFromUrl = oParams.get("sid");
    if (sFromUrl && /^[a-zA-Z0-9_-]{4,64}$/.test(sFromUrl)) {
      try { window.sessionStorage.setItem("openabap_ws_sid", sFromUrl); } catch (_e) {}
      return sFromUrl;
    }
    try {
      var sStored = window.sessionStorage.getItem("openabap_ws_sid");
      if (sStored && /^[a-zA-Z0-9_-]{4,64}$/.test(sStored)) {
        return sStored;
      }
    } catch (_e2) {}
    var sEntropy = "";
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === "function") {
        var aBytes = new Uint8Array(12);
        window.crypto.getRandomValues(aBytes);
        sEntropy = Array.prototype.map.call(aBytes, function (b) {
          return ("0" + b.toString(16)).slice(-2);
        }).join("");
      }
    } catch (_cErr) {}
    var sGen = "ws_" + (sEntropy || (Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 10)));
    try { window.sessionStorage.setItem("openabap_ws_sid", sGen); } catch (_e3) {}
    return sGen;
  }

  var SESSION_ID = resolveSessionId();
  var WINDOW_ID = (isAuxMode() ? "tab_" : "main_") + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);

  var oBroadcast = null;
  try {
    if (typeof window.BroadcastChannel === "function") {
      oBroadcast = new window.BroadcastChannel("openabap_lab_ws_" + SESSION_ID);
    }
  } catch (_bcErr) {
    oBroadcast = null;
  }

  var aSubscribers = [];
  var oLatestSnapshot = null;
  var sCurrentTheme = "sap_horizon";
  var sCurrentLanguage = "es";

  function normalizeLanguage(sRaw) {
    var sCode = String(sRaw || "").trim().toLowerCase().slice(0, 2);
    return VALID_LANGUAGES[sCode] ? sCode : "";
  }

  (function initTheme() {
    var sUrlTheme = getUrlParams().get("theme");
    if (sUrlTheme && VALID_THEMES[sUrlTheme]) {
      sCurrentTheme = sUrlTheme;
      return;
    }
    try {
      var sSaved = window.localStorage.getItem("openabap_ui5_theme");
      if (sSaved && VALID_THEMES[sSaved]) {
        sCurrentTheme = sSaved;
      }
    } catch (_e) {}
  })();

  (function initLanguage() {
    var sUrlLang = normalizeLanguage(getUrlParams().get("lang"));
    if (sUrlLang) {
      sCurrentLanguage = sUrlLang;
      return;
    }
    try {
      var sSavedLang = normalizeLanguage(window.localStorage.getItem("openabap_ui5_lang"));
      if (sSavedLang) {
        sCurrentLanguage = sSavedLang;
      }
    } catch (_e) {}
  })();

  function notifySubscribers(oMsg) {
    if (!oMsg || oMsg.sourceWindowId === WINDOW_ID) {
      return;
    }
    aSubscribers.forEach(function (fn) {
      try {
        fn(oMsg);
      } catch (_cbErr) {
        // Keep bus resilient
      }
    });
  }

  // Listen on BroadcastChannel (0 ms sync across independent browser tabs/windows)
  if (oBroadcast) {
    oBroadcast.onmessage = function (oEv) {
      var oMsg = oEv && oEv.data;
      if (!oMsg || oMsg.sessionId !== SESSION_ID || oMsg.sourceWindowId === WINDOW_ID) {
        return;
      }
      if (oMsg.type === "snapshot" && oMsg.snapshot) {
        oLatestSnapshot = oMsg.snapshot;
      }
      if (oMsg.theme && VALID_THEMES[oMsg.theme]) {
        sCurrentTheme = oMsg.theme;
      }
      if (oMsg.language && VALID_LANGUAGES[oMsg.language]) {
        sCurrentLanguage = oMsg.language;
      }
      notifySubscribers(oMsg);
    };
  }

  // Listen on localStorage storage events (independent tabs fallback)
  window.addEventListener("storage", function (oEv) {
    if (!oEv) { return; }
    if (oEv.key === "openabap_ui5_theme" && oEv.newValue && VALID_THEMES[oEv.newValue]) {
      sCurrentTheme = oEv.newValue;
      notifySubscribers({ type: "theme", theme: oEv.newValue, sourceWindowId: "storage" });
    }
    if (oEv.key === "openabap_ui5_lang" && oEv.newValue && VALID_LANGUAGES[oEv.newValue]) {
      sCurrentLanguage = oEv.newValue;
      notifySubscribers({ type: "language", language: oEv.newValue, sourceWindowId: "storage" });
    }
    if (oEv.key === "openabap_popout_snapshot" && oEv.newValue) {
      try {
        var oParsed = JSON.parse(oEv.newValue);
        oLatestSnapshot = oParsed;
        notifySubscribers({ type: "snapshot", snapshot: oParsed, sourceWindowId: "storage" });
      } catch (_e) {}
    }
    if (oEv.key === "openabap_tab_command" && oEv.newValue) {
      try {
        var oCmd = JSON.parse(oEv.newValue);
        if (oCmd && oCmd.sessionId === SESSION_ID && oCmd.sourceWindowId !== WINDOW_ID) {
          notifySubscribers(oCmd);
        }
      } catch (_e2) {}
    }
    if (oEv.key === "openabap_lab_wb_state_v1" && oEv.newValue) {
      notifySubscribers({ type: "workbench_refresh", reason: "storage", sourceWindowId: "storage" });
    }
  });

  function readLocalSnapshot() {
    try {
      var sRaw = window.localStorage.getItem("openabap_popout_snapshot");
      if (sRaw) {
        oLatestSnapshot = JSON.parse(sRaw);
        return oLatestSnapshot;
      }
    } catch (_e) {}
    return oLatestSnapshot;
  }

  function buildAuxUrl(sTarget, oOpts) {
    var mOpts = oOpts || {};
    var sKey = sTarget || "console";
    var sTheme = mOpts.theme || sCurrentTheme || "sap_horizon";
    var sLang = normalizeLanguage(mOpts.lang) || sCurrentLanguage || "es";
    var aParts = [
      "aux=1",
      "target=" + encodeURIComponent(sKey),
      "sid=" + encodeURIComponent(SESSION_ID),
      "theme=" + encodeURIComponent(sTheme),
      "lang=" + encodeURIComponent(sLang)
    ];
    if (typeof mOpts.alvIndex === "number" && mOpts.alvIndex >= 0) {
      aParts.push("alvIndex=" + encodeURIComponent(String(mOpts.alvIndex)));
    }
    if (mOpts.windowTitle) {
      aParts.push("title=" + encodeURIComponent(mOpts.windowTitle));
    }
    return "./index.html?" + aParts.join("&");
  }

  function broadcastLocalMessage(oMsg) {
    var oWire = Object.assign({
      __openabapBus: true,
      sessionId: SESSION_ID,
      sourceWindowId: WINDOW_ID
    }, oMsg);

    if (oBroadcast) {
      try { oBroadcast.postMessage(oWire); } catch (_e) {}
    }
  }

  function publishCommand(sCommand, oPayload) {
    var oWire = {
      type: "command",
      command: sCommand,
      payload: oPayload || {},
      sessionId: SESSION_ID,
      sourceWindowId: WINDOW_ID,
      ts: Date.now()
    };
    broadcastLocalMessage(oWire);
    try {
      window.localStorage.setItem("openabap_tab_command", JSON.stringify(oWire));
    } catch (_e) {}
  }

  function publishSnapshot(oSnapshot, oOpts) {
    if (!oSnapshot || typeof oSnapshot !== "object") { return; }
    var mOpts = oOpts || {};
    var sTheme = mOpts.theme || sCurrentTheme || "sap_horizon";
    sCurrentTheme = sTheme;
    oLatestSnapshot = oSnapshot;

    // 1. Instant localStorage mirror
    try {
      window.localStorage.setItem("openabap_popout_snapshot", JSON.stringify(oSnapshot));
    } catch (_storageErr) {}

    // 2. Instant 0 ms BroadcastChannel across browser tabs/windows
    broadcastLocalMessage({
      type: "snapshot",
      theme: sTheme,
      snapshot: oSnapshot
    });
  }

  function publishTheme(sThemeKey) {
    if (!sThemeKey || !VALID_THEMES[sThemeKey]) { return; }
    sCurrentTheme = sThemeKey;
    try { window.localStorage.setItem("openabap_ui5_theme", sThemeKey); } catch (_e) {}
    broadcastLocalMessage({ type: "theme", theme: sThemeKey });
  }

  function publishLanguage(sLangKey) {
    var sNorm = normalizeLanguage(sLangKey);
    if (!sNorm) { return; }
    sCurrentLanguage = sNorm;
    try { window.localStorage.setItem("openabap_ui5_lang", sNorm); } catch (_e) {}
    broadcastLocalMessage({ type: "language", language: sNorm });
  }

  function publishWorkbenchChange(sReason) {
    broadcastLocalMessage({
      type: "workbench_refresh",
      reason: sReason || "update",
      updatedAt: new Date().toISOString()
    });
  }

  function openInNewTab(sTargetKey, oOpts) {
    if (oLatestSnapshot) {
      publishSnapshot(oLatestSnapshot);
    }
    var sUrl = buildAuxUrl(sTargetKey, oOpts);
    var oLink = document.createElement("a");
    oLink.href = sUrl;
    oLink.target = "_blank";
    oLink.rel = "noopener noreferrer";
    oLink.style.display = "none";
    document.body.appendChild(oLink);
    oLink.click();
    document.body.removeChild(oLink);
    return sUrl;
  }

  function subscribe(fnCallback) {
    if (typeof fnCallback !== "function") { return function () {}; }
    aSubscribers.push(fnCallback);
    return function () {
      aSubscribers = aSubscribers.filter(function (f) { return f !== fnCallback; });
    };
  }

  return {
    WINDOW_CATALOG: WINDOW_CATALOG,
    CATALOG_BY_KEY: CATALOG_BY_KEY,
    VALID_THEMES: VALID_THEMES,
    VALID_LANGUAGES: VALID_LANGUAGES,
    getSessionId: function () { return SESSION_ID; },
    getWindowId: function () { return WINDOW_ID; },
    getCurrentTheme: function () { return sCurrentTheme; },
    getCurrentLanguage: function () { return sCurrentLanguage; },
    isAuxMode: isAuxMode,
    getUrlParams: getUrlParams,
    readLocalSnapshot: readLocalSnapshot,
    buildAuxUrl: buildAuxUrl,
    openInNewTab: openInNewTab,
    publishCommand: publishCommand,
    publishSnapshot: publishSnapshot,
    publishTheme: publishTheme,
    publishLanguage: publishLanguage,
    publishWorkbenchChange: publishWorkbenchChange,
    subscribe: subscribe
  };
});
