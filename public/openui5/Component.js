sap.ui.define([
  "sap/ui/core/UIComponent",
  "sap/ui/core/Theming",
  "sap/base/i18n/Localization",
  "sap/ui/model/resource/ResourceModel",
  "sap/ui/core/mvc/XMLView",
  "openabap/lab/model/models",
  "openabap/lab/model/windowBus",
  "openabap/lab/model/abapBrowserRuntime",
  "openabap/lab/model/analyticsConsent"
], function (UIComponent, Theming, Localization, ResourceModel, XMLView, models, windowBus, abapBrowserRuntime, analyticsConsent) {
  "use strict";

  var THEME_META = {
    sap_horizon: { labelKey: "themeHorizon", editorTheme: "tomorrow" },
    sap_horizon_dark: { labelKey: "themeHorizonDark", editorTheme: "tomorrow_night" },
    sap_horizon_hcb: { labelKey: "themeHorizonHcb", editorTheme: "tomorrow_night" },
    sap_horizon_hcw: { labelKey: "themeHorizonHcw", editorTheme: "tomorrow" },
    sap_fiori_3: { labelKey: "themeFiori3", editorTheme: "tomorrow" },
    sap_fiori_3_dark: { labelKey: "themeFiori3Dark", editorTheme: "tomorrow_night" }
  };

  var SECTION_KEY_MAP = {
    sandbox: "navSandbox",
    workbench: "sectionWorkbench",
    architecture: "navArchitecture",
    iac: "navIac",
    compatibility: "navCompatibility",
    trialStrategy: "navTrialStrategy",
    security: "navSecurity"
  };

  return UIComponent.extend("openabap.lab.Component", {
    metadata: {
      manifest: "json",
      interfaces: ["sap.ui.core.IAsyncContentCreation"]
    },

    init: function () {
      // Register pre-populated MVC JSONModels BEFORE super.init() so every XMLView renders with full data at 0 ms
      var oUiModel = models.createUiModel();
      this.setModel(models.createDeviceModel(), "device");
      this.setModel(oUiModel, "ui");
      this.setModel(models.createSandboxModel(), "sandbox");
      this.setModel(models.createWorkbenchModel(), "workbench");
      this.setModel(models.createBlueprintModel(), "blueprint");
      this.setModel(models.createODataClientModel(), "odata");

      // Apply theme from URL (for auxiliary windows) or localStorage
      var sInitialTheme = windowBus.getCurrentTheme();
      if (sInitialTheme && THEME_META[sInitialTheme]) {
        Theming.setTheme(sInitialTheme);
        oUiModel.setProperty("/theme", sInitialTheme);
        oUiModel.setProperty("/editorTheme", THEME_META[sInitialTheme].editorTheme);
      }

      // Initialize strict opt-in Google Analytics consent manager
      analyticsConsent.init();
      oUiModel.setProperty("/showCookieBanner", !windowBus.isAuxMode() && !analyticsConsent.hasDecided());
      oUiModel.setProperty("/analyticsGranted", analyticsConsent.isAnalyticsGranted());

      // Hydrate locally persisted DDIC/CDS/OData/SQL workbench state immediately (100% browser)
      this._hydrateLocalWorkbenchState();

      UIComponent.prototype.init.apply(this, arguments);

      // Apply saved/URL language and synchronize i18n ResourceModel immediately
      this.applyLanguage(windowBus.getCurrentLanguage());
    },

    applyLanguage: function (sLang) {
      var sCode = sLang === "en" ? "en" : "es";
      try {
        Localization.setLanguage(sCode);
      } catch (_e) {}
      if (typeof document !== "undefined" && document.documentElement) {
        document.documentElement.lang = sCode;
      }

      var oI18nModel = new ResourceModel({
        bundleName: "openabap.lab.i18n.i18n",
        supportedLocales: ["es", "en"],
        fallbackLocale: "es",
        bundleLocale: sCode
      });
      this.setModel(oI18nModel, "i18n");

      var oBundle = oI18nModel.getResourceBundle();
      var oUiModel = this.getModel("ui");
      if (oUiModel && oBundle) {
        var sSelected = oUiModel.getProperty("/selectedKey") || "sandbox";
        var sThemeKey = oUiModel.getProperty("/theme") || "sap_horizon";
        var oThemeMeta = THEME_META[sThemeKey] || THEME_META.sap_horizon;

        oUiModel.setProperty("/language", sCode);
        oUiModel.setProperty("/languageLabel", oBundle.getText(sCode === "en" ? "langNameEn" : "langNameEs"));
        oUiModel.setProperty("/themeLabel", oBundle.getText(oThemeMeta.labelKey));
        oUiModel.setProperty("/activeSectionLabel", oBundle.getText(SECTION_KEY_MAP[sSelected] || "navSandbox"));
        oUiModel.setProperty(
          "/primaryActionText",
          oBundle.getText(sSelected === "sandbox" ? "btnRunF8" : "btnGoSandbox")
        );
      }
      return oI18nModel;
    },

    createContent: function () {
      var bAux = windowBus.isAuxMode();
      return XMLView.create({
        id: bAux ? "auxShellView" : "appView",
        viewName: bAux ? "openabap.lab.view.AuxShell" : "openabap.lab.view.App"
      });
    },

    _hydrateLocalWorkbenchState: function () {
      try {
        var oSnap = abapBrowserRuntime.getWorkbenchSnapshot();
        if (!oSnap || !oSnap.database) { return; }
        var oSandboxModel = this.getModel("sandbox");
        if (oSandboxModel) {
          oSandboxModel.setProperty("/database", oSnap.database);
          var sCurrSql = oSandboxModel.getProperty("/activeSqlTable") || "zlab_orders";
          oSandboxModel.setProperty("/activeSqlRows", oSnap.database[sCurrSql] || oSnap.database.zlab_orders || []);
        }
        var oWbModel = this.getModel("workbench");
        if (oWbModel) {
          oWbModel.setProperty("/ddicTables", oSnap.ddicTables || []);
          oWbModel.setProperty("/domains", oSnap.domains || []);
          oWbModel.setProperty("/dataElements", oSnap.dataElements || []);
          oWbModel.setProperty("/messageClasses", oSnap.messageClasses || []);
          if (oSnap.messageClasses && oSnap.messageClasses[0]) {
            oWbModel.setProperty("/selectedMessageClass", oSnap.messageClasses[0]);
          }
          oWbModel.setProperty("/cdsViews", oSnap.cdsViews || []);
          oWbModel.setProperty("/bdefs", oSnap.bdefs || []);
          if (oSnap.bdefs && oSnap.bdefs[0]) {
            oWbModel.setProperty("/selectedBdefName", oSnap.bdefs[0].name || "");
            oWbModel.setProperty("/bdefActiveCode", oSnap.bdefs[0].sourceCode || "");
            oWbModel.setProperty("/bdefEditorCode", oSnap.bdefs[0].sourceCode || "");
            oWbModel.setProperty("/selectedBdefMeta", oSnap.bdefs[0]);
          }
          oWbModel.setProperty("/serviceBindings", oSnap.serviceBindings || []);
          oWbModel.setProperty("/authProfiles", oSnap.authProfiles || []);
          oWbModel.setProperty("/activeAuthProfileId", oSnap.activeAuthProfileId || "Z_DEV_FULL");
          var oActiveProf = (oSnap.authProfiles || []).find(function (p) {
            return p.id === (oSnap.activeAuthProfileId || "Z_DEV_FULL");
          }) || (oSnap.authProfiles && oSnap.authProfiles[0]);
          if (oActiveProf) {
            oWbModel.setProperty("/activeAuthProfile", oActiveProf);
            oWbModel.setProperty("/activeAuthRulesDisplay", (oActiveProf.rules || []).map(function (r) {
              var aPairs = Object.keys(r.fields || {}).map(function (k) {
                return k + " = [" + (r.fields[k] || []).join(", ") + "]";
              });
              return {
                objectName: r.objectName,
                description: r.description || "",
                fieldsText: aPairs.join(" · ") || "(sin campos)",
                fields: r.fields || {}
              };
            }));
          }
          oWbModel.setProperty("/authCheckLogs", oSnap.authCheckLogs || []);
          oWbModel.setProperty("/transports", oSnap.transports || []);
          oWbModel.setProperty("/database", oSnap.database);
          if (oSnap.ddicTables && oSnap.ddicTables[0]) {
            oWbModel.setProperty("/selectedTable", oSnap.ddicTables[0]);
          }
          if (oSnap.transports && oSnap.transports[0]) {
            oWbModel.setProperty("/activeTransportId", oSnap.transports[0].id || "");
            oWbModel.setProperty("/activeTransportObjects", oSnap.transports[0].objects || []);
          }
          if (oSnap.initialCdsPreview && oSnap.initialCdsPreview.success) {
            oWbModel.setProperty("/cdsPreview", oSnap.initialCdsPreview);
            oWbModel.setProperty("/cdsPreviewCount", (oSnap.initialCdsPreview.rows || []).length);
            oWbModel.setProperty("/cdsPreviewDurationMs", oSnap.initialCdsPreview.durationMs || 0);
          }
          if (oSnap.metadataXml) {
            oWbModel.setProperty("/metadataXml", oSnap.metadataXml);
          }
        }
      } catch (_e) {}
    },

    resetToInitialData: function () {
      var oSandboxModel = this.getModel("sandbox");
      if (oSandboxModel) {
        oSandboxModel.setData(models.getInitialSandboxState());
      }
      var oWorkbenchModel = this.getModel("workbench");
      if (oWorkbenchModel) {
        oWorkbenchModel.setData(models.getInitialWorkbenchState());
      }
      this.refreshLiveDatabase();
    },

    refreshLiveDatabase: function () {
      this._hydrateLocalWorkbenchState();
      return Promise.resolve();
    }
  });
});
