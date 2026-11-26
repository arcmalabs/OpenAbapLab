sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/mvc/XMLView",
  "sap/ui/core/Theming",
  "sap/ui/core/Item",
  "sap/ui/model/json/JSONModel",
  "sap/m/VBox",
  "sap/m/HBox",
  "sap/m/Panel",
  "sap/m/Toolbar",
  "sap/m/OverflowToolbar",
  "sap/m/ToolbarSpacer",
  "sap/m/Title",
  "sap/m/Label",
  "sap/m/Text",
  "sap/m/TextArea",
  "sap/m/Input",
  "sap/m/CheckBox",
  "sap/m/RadioButton",
  "sap/m/Select",
  "sap/m/Button",
  "sap/m/MessageStrip",
  "sap/m/MessageToast",
  "sap/m/ObjectStatus",
  "sap/m/SearchField",
  "sap/m/SegmentedButton",
  "sap/m/SegmentedButtonItem",
  "sap/m/Table",
  "sap/m/Column",
  "sap/m/ColumnListItem",
  "sap/m/Dialog",
  "sap/m/ToggleButton",
  "sap/m/List",
  "sap/m/CustomListItem",
  "sap/m/StandardListItem",
  "sap/ui/codeeditor/CodeEditor",
  "openabap/lab/model/formatter",
  "openabap/lab/model/initialData",
  "openabap/lab/model/abapBrowserRuntime",
  "openabap/lab/model/windowBus",
  "openabap/lab/model/apiClient"
], function (
  Controller,
  XMLView,
  Theming,
  Item,
  JSONModel,
  VBox,
  HBox,
  Panel,
  Toolbar,
  OverflowToolbar,
  ToolbarSpacer,
  Title,
  Label,
  Text,
  TextArea,
  Input,
  CheckBox,
  RadioButton,
  Select,
  Button,
  MessageStrip,
  MessageToast,
  ObjectStatus,
  SearchField,
  SegmentedButton,
  SegmentedButtonItem,
  Table,
  Column,
  ColumnListItem,
  Dialog,
  ToggleButton,
  List,
  CustomListItem,
  StandardListItem,
  CodeEditor,
  formatter,
  initialData,
  abapBrowserRuntime,
  windowBus,
  apiClient
) {
  "use strict";

  var FULL_VIEW_MAP = {
    sandbox: { viewName: "openabap.lab.view.SandboxIde" },
    workbench: { viewName: "openabap.lab.view.Workbench", wbTab: "ddic" },
    "wb-ddic": { viewName: "openabap.lab.view.Workbench", wbTab: "ddic" },
    "wb-cds": { viewName: "openabap.lab.view.Workbench", wbTab: "cds" },
    "wb-srvb": { viewName: "openabap.lab.view.Workbench", wbTab: "rap" },
    "wb-rap": { viewName: "openabap.lab.view.Workbench", wbTab: "rap" },
    "wb-transports": { viewName: "openabap.lab.view.Workbench", wbTab: "transport" },
    "wb-transport": { viewName: "openabap.lab.view.Workbench", wbTab: "transport" },
    architecture: { viewName: "openabap.lab.view.Architecture" },
    iac: { viewName: "openabap.lab.view.IacTerraform" },
    compatibility: { viewName: "openabap.lab.view.Compatibility" },
    trialStrategy: { viewName: "openabap.lab.view.TrialStrategy" },
    security: { viewName: "openabap.lab.view.SecurityRoadmap" }
  };

  function sanitizeCsvCell(vRaw) {
    var s = vRaw !== undefined && vRaw !== null ? String(vRaw) : "";
    if (/^[=+@\t\r]/.test(s) || /^-(?![0-9.])/.test(s)) {
      s = "'" + s;
    }
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function downloadCsv(sFileName, aCols, aRows) {
    var sSafeFileName = String(sFileName || "openabap-export.csv").replace(/[^a-zA-Z0-9._-]/g, "_");
    var aLines = [
      aCols.map(function (c) {
        return sanitizeCsvCell(c.label || c.name);
      }).join(",")
    ];
    aRows.forEach(function (oRow) {
      aLines.push(aCols.map(function (c) {
        return sanitizeCsvCell(oRow && Object.prototype.hasOwnProperty.call(oRow, c.name) ? oRow[c.name] : "");
      }).join(","));
    });
    var oBlob = new Blob([aLines.join("\n")], { type: "text/csv;charset=utf-8" });
    var sUrl = URL.createObjectURL(oBlob);
    var oLink = document.createElement("a");
    oLink.href = sUrl;
    oLink.download = sSafeFileName;
    document.body.appendChild(oLink);
    oLink.click();
    document.body.removeChild(oLink);
    setTimeout(function () { URL.revokeObjectURL(sUrl); }, 250);
  }

  function formatClockNow() {
    var d = new Date();
    var pad = function (n) { return n < 10 ? "0" + n : String(n); };
    return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  return Controller.extend("openabap.lab.controller.AuxShell", {
    formatter: formatter,

    onInit: function () {
      var oParams = windowBus.getUrlParams();
      var sRawTarget = oParams.get("target") || oParams.get("panel") || "console";
      var iAlvIdx = parseInt(oParams.get("alvIndex") || "0", 10);
      if (isNaN(iAlvIdx) || iAlvIdx < 0) { iAlvIdx = 0; }

      this._sTarget = sRawTarget;
      this._iAlvIndex = iAlvIdx;
      this._sActiveSql = "zlab_orders";
      this._mSelectionControls = {};
      this._mMountedViews = {};
      this._oSnapshot = windowBus.readLocalSnapshot() || this._buildFallbackSnapshot();
      this._bInitialFetchPending = !windowBus.readLocalSnapshot();
      this._iLocalRunCount = 0;
      this._oODataInputs = null;

      // Standalone Editor tab state
      this._oEditorPane = null;
      this._oStandaloneEditor = null;
      this._oEditorFileSelect = null;
      this._oEditorBpBtn = null;
      this._oEditorStatusText = null;
      this._oEditorDebugToggle = null;
      this._bSuppressAuxEditorLive = false;
      this._bLocalEditorTyping = false;
      this._iEditorTypingTimer = null;
      this._iEditorSyncTimer = null;
      this._iCursorLine = 1;
      this._aAuxAceBpMarkers = [];
      this._iAuxAceDebugMarker = null;
      this._iAuxAceDebugRow = null;
      this._bAuxDebugArmed = false;

      // Standalone Memory Inspector state
      this._sMemSearch = "";
      this._sMemScope = "all";
      this._oVarInspectDialog = null;

      var sSelectKey = sRawTarget === "alv"
        ? "screen"
        : (sRawTarget === "workbench" ? "wb-ddic"
          : (sRawTarget === "wb-rap" ? "wb-srvb"
            : (sRawTarget === "wb-transport" ? "wb-transports" : sRawTarget)));
      if (!windowBus.CATALOG_BY_KEY[sSelectKey] && !FULL_VIEW_MAP[sSelectKey]) {
        sSelectKey = "console";
        this._sTarget = "console";
      }
      var sRawTitle = String(oParams.get("title") || "").replace(/[\u0000-\u001F\u007F]/g, "").trim().slice(0, 80);
      var oMeta = windowBus.CATALOG_BY_KEY[sSelectKey] || { title: sRawTitle || "Pestaña — OpenABAP Lab", isSandboxProcess: true };
      var bScroll = Boolean((oMeta.isSandboxProcess || sRawTarget === "alv") && sRawTarget !== "editor");

      this._oAuxModel = new JSONModel({
        targetKey: sSelectKey,
        title: sRawTitle || oMeta.title,
        syncText: "Sincronizado en vivo (navegador)",
        syncState: "Success",
        isSandboxProcess: Boolean(oMeta.isSandboxProcess || sRawTarget === "alv"),
        isRunning: false,
        runBtnText: "Ejecutar (F8)",
        enablePageScroll: bScroll
      });
      this.getView().setModel(this._oAuxModel, "aux");

      // Subscribe to 100% client-side bidirectional IPC bus (BroadcastChannel + localStorage)
      this._fnUnsub = windowBus.subscribe(this._onBusMessage.bind(this));

      // Keyboard shortcuts for standalone tabs (F8, F9, F5/F6/F7)
      this._fnKeyDown = this._onKeyDown.bind(this);
      document.addEventListener("keydown", this._fnKeyDown, true);

      this._bInitialFetchPending = false;
      this._mountCurrentTarget();
      if (this._isSandboxProcessTarget()) {
        this._applySnapshotToUi();
      }
    },

    _buildFallbackSnapshot: function () {
      var aExamples = (initialData && Array.isArray(initialData.examples)) ? initialData.examples : [];
      var oFirst = aExamples[0] || { id: "z_demo", name: "z_demo.abap", packageName: "$TMP", objectType: "PROG", code: "REPORT z_demo.\nWRITE 'Hola OpenABAP Lab'." };
      var oInitRun = (initialData && initialData.initialRun) || {};
      return {
        updatedAt: new Date().toISOString(),
        activeFileId: oFirst.id,
        activeFileName: oFirst.name,
        activePackageName: oFirst.packageName || "$TMP",
        activeObjectType: oFirst.objectType || "PROG",
        code: oFirst.code || "",
        breakpointLines: [],
        files: aExamples.map(function (f) {
          return { id: f.id, name: f.name, packageName: f.packageName || "$TMP", objectType: f.objectType || "PROG", code: f.code || "" };
        }),
        outputText: Array.isArray(oInitRun.output) ? oInitRun.output.join("\n") : "",
        consoleStatusText: "Estado inicial listo · Pulsa Ejecutar (F8)",
        errors: [],
        unitTests: oInitRun.unitTests || [],
        lintIssues: oInitRun.lintIssues || [],
        database: (initialData && initialData.database) || { zlab_orders: [], zlab_products: [], zlab_customers: [] },
        screen: oInitRun.screen || null,
        debug: {
          active: false,
          stepIndex: 0,
          totalSteps: 0,
          currentLine: 0,
          currentStatement: "",
          currentEvent: "",
          callStack: [],
          variables: oInitRun.variables || [],
          localVariables: [],
          globalVariables: oInitRun.variables || [],
          sy: { subrc: 0, tabix: 0, index: 0, dbcnt: 0, ucomm: "" }
        }
      };
    },

    onExit: function () {
      if (this._fnUnsub) {
        this._fnUnsub();
        this._fnUnsub = null;
      }
      if (this._fnKeyDown) {
        document.removeEventListener("keydown", this._fnKeyDown, true);
        this._fnKeyDown = null;
      }
      if (this._iEditorSyncTimer) { clearTimeout(this._iEditorSyncTimer); }
      if (this._iEditorTypingTimer) { clearTimeout(this._iEditorTypingTimer); }
      if (this._oVarInspectDialog) {
        this._oVarInspectDialog.destroy();
        this._oVarInspectDialog = null;
      }
      if (this._oEditorPane) {
        this._oEditorPane.destroy();
        this._oEditorPane = null;
      }
    },

    _isSandboxProcessTarget: function () {
      return !FULL_VIEW_MAP[this._sTarget];
    },

    _onKeyDown: function (oEv) {
      if (!oEv) { return; }
      if (this._sTarget === "editor" && oEv.key === "F9") {
        oEv.preventDefault();
        oEv.stopPropagation();
        this._toggleAuxBreakpointAtCursor();
        return;
      }
      if ((this._sTarget === "memory" || this._sTarget === "debugger") && this._oSnapshot && this._oSnapshot.debug && this._oSnapshot.debug.active) {
        if (oEv.key === "F5") { oEv.preventDefault(); windowBus.publishCommand("debug_step", { action: "f5" }); return; }
        if (oEv.key === "F6") { oEv.preventDefault(); windowBus.publishCommand("debug_step", { action: "f6" }); return; }
        if (oEv.key === "F7") { oEv.preventDefault(); windowBus.publishCommand("debug_step", { action: "f7" }); return; }
        if (oEv.key === "F8") { oEv.preventDefault(); windowBus.publishCommand("debug_step", { action: "f8" }); return; }
      }
      var bRunKey = oEv.key === "F8" || ((oEv.ctrlKey || oEv.metaKey) && oEv.key === "Enter");
      if (bRunKey && this._isSandboxProcessTarget()) {
        oEv.preventDefault();
        oEv.stopPropagation();
        this.onRunFromAux();
      }
    },

    _onBusMessage: function (oMsg) {
      if (!oMsg) { return; }
      if (oMsg.type === "theme" && oMsg.theme && windowBus.VALID_THEMES[oMsg.theme]) {
        Theming.setTheme(oMsg.theme);
        var oUi = this.getOwnerComponent().getModel("ui");
        if (oUi) {
          oUi.setProperty("/theme", oMsg.theme);
          var bDark = oMsg.theme.indexOf("dark") !== -1 || oMsg.theme.indexOf("hcb") !== -1;
          oUi.setProperty("/editorTheme", bDark ? "tomorrow_night" : "tomorrow");
        }
        return;
      }

      if (oMsg.type === "language" && oMsg.language && windowBus.VALID_LANGUAGES[oMsg.language]) {
        var oComp = this.getOwnerComponent();
        if (oComp && typeof oComp.applyLanguage === "function") {
          oComp.applyLanguage(oMsg.language);
        }
        return;
      }

      if (oMsg.type === "snapshot" && oMsg.snapshot) {
        this._oSnapshot = oMsg.snapshot;
        this._bInitialFetchPending = false;
        this._applySnapshotToUi();
        return;
      }

      if (oMsg.type === "workbench_refresh") {
        var oComp = this.getOwnerComponent();
        if (oComp && oComp.refreshLiveDatabase) {
          oComp.refreshLiveDatabase();
        }
      }
    },

    _applySnapshotToUi: function () {
      if (!this._oSnapshot) { return; }
      var sFile = this._oSnapshot.activeFileName || "OpenABAP";
      var sTime = this._oSnapshot.updatedAt ? new Date(this._oSnapshot.updatedAt).toLocaleTimeString() : formatClockNow();
      this._oAuxModel.setProperty("/syncText", "Actualizado " + sTime + " · " + sFile);
      this._oAuxModel.setProperty("/syncState", "Success");

      if (this._sTarget === "editor") {
        this._syncStandaloneEditorFromSnapshot();
        return;
      }

      if (this._isSandboxProcessTarget()) {
        this._renderSandboxProcessBody();
      } else if (this._oSnapshot.database) {
        var oWb = this.getOwnerComponent().getModel("workbench");
        if (oWb) {
          oWb.setProperty("/database", this._oSnapshot.database);
        }
      }
    },

    onTargetChange: function (oEvent) {
      var sNextKey = oEvent.getParameter("selectedItem").getKey();
      this._sTarget = sNextKey;
      var oMeta = windowBus.CATALOG_BY_KEY[sNextKey] || { title: "OpenABAP Lab", isSandboxProcess: false };
      var bIsProc = !FULL_VIEW_MAP[sNextKey];
      this._oAuxModel.setProperty("/targetKey", sNextKey);
      this._oAuxModel.setProperty("/title", oMeta.title);
      this._oAuxModel.setProperty("/isSandboxProcess", bIsProc);
      this._oAuxModel.setProperty("/enablePageScroll", bIsProc && sNextKey !== "editor");
      this._mountCurrentTarget();
    },

    onSpawnAnotherTab: function (oEvent) {
      var oItem = oEvent.getParameter("item");
      var sKey = oItem && oItem.getKey();
      if (!sKey) { return; }
      var oUi = this.getOwnerComponent().getModel("ui");
      var sTheme = (oUi && oUi.getProperty("/theme")) || windowBus.getCurrentTheme();
      if (this._oSnapshot) {
        windowBus.publishSnapshot(this._oSnapshot, { theme: sTheme, useBeacon: true });
      }
      windowBus.openInNewTab(sKey, { theme: sTheme });
      MessageToast.show("Abriendo nueva pestaña independiente sincronizada...");
    },

    onRefreshAux: function () {
      var oComp = this.getOwnerComponent();
      if (oComp && oComp.refreshLiveDatabase) {
        oComp.refreshLiveDatabase();
      }
      var oLatest = windowBus.readLocalSnapshot();
      if (oLatest) {
        this._oSnapshot = oLatest;
      }
      this._applySnapshotToUi();
      MessageToast.show("Pestaña sincronizada (navegador)");
    },

    openSnippetInSandbox: function (sCode, sFileName) {
      var oComp = this.getOwnerComponent();
      var oSandboxModel = oComp && oComp.getModel("sandbox");
      var sSafeName = sFileName || "z_workbench_snippet.abap";
      if (oSandboxModel) {
        var sSafeCode = String(sCode || "");
        oSandboxModel.setProperty("/activeFileName", sSafeName);
        oSandboxModel.setProperty("/activeCode", sSafeCode);
        oSandboxModel.setProperty("/editorSourceCode", sSafeCode);
      }
      this._sTarget = "sandbox";
      var oMeta = windowBus.CATALOG_BY_KEY.sandbox || { title: "Sandbox IDE ABAP" };
      this._oAuxModel.setProperty("/targetKey", "sandbox");
      this._oAuxModel.setProperty("/title", oMeta.title);
      this._oAuxModel.setProperty("/isSandboxProcess", false);
      this._oAuxModel.setProperty("/enablePageScroll", false);
      this._mountCurrentTarget();
      MessageToast.show("Código cargado en Sandbox IDE (" + sSafeName + ")");
    },

    _mountCurrentTarget: function () {
      var oHost = this.byId("auxHostBox");
      if (!oHost) { return; }

      // Remove current children without destroying cached XMLViews or persistent Editor pane
      oHost.removeAllItems();

      if (this._sTarget === "editor") {
        this._mountStandaloneEditor(oHost);
        return;
      }

      var oFullDef = FULL_VIEW_MAP[this._sTarget];
      if (!oFullDef) {
        this._renderSandboxProcessBody();
        return;
      }

      // Mount real OpenUI5 MVC XMLView (Workbench / SandboxIde / Architecture / IaC / Compatibility / Security)
      var oWbModel = this.getOwnerComponent().getModel("workbench");
      if (oFullDef.wbTab && oWbModel) {
        oWbModel.setProperty("/activeTab", oFullDef.wbTab);
      }

      var sViewName = oFullDef.viewName;
      document.title = "OpenABAP Lab — " + (this._oAuxModel.getProperty("/title") || sViewName);

      if (this._mMountedViews[sViewName]) {
        var oCached = this._mMountedViews[sViewName];
        oHost.addItem(oCached);
        if (oFullDef.wbTab && oCached.getController && oCached.getController() && oCached.getController()._renderDdicDataBrowser) {
          var sTbl = oWbModel.getProperty("/selectedTable/name");
          if (oFullDef.wbTab === "ddic" && sTbl) {
            oCached.getController()._renderDdicDataBrowser(sTbl);
          }
        }
        return;
      }

      var that = this;
      var oComp = this.getOwnerComponent();
      oComp.runAsOwner(function () {
        XMLView.create({
          viewName: sViewName,
          height: "100%"
        }).then(function (oCreatedView) {
          that._mMountedViews[sViewName] = oCreatedView;
          // Ensure target did not change while loading asynchronously
          if (FULL_VIEW_MAP[that._sTarget] && FULL_VIEW_MAP[that._sTarget].viewName === sViewName) {
            oHost.removeAllItems();
            oHost.addItem(oCreatedView);
          }
        });
      });
    },

    // =========================================================================
    // Sandbox Process Auxiliary Renderer (Screen/ALV, Console, Tests, Lint, SQL, OData, /h)
    // =========================================================================
    _buildFilterableGrid: function (sTitle, sBadge, aCols, aAllRows, sCsvName) {
      var fnBuildItems = function (aSubset) {
        return aSubset.map(function (oRow) {
          var aCells = aCols.map(function (c) {
            var v = oRow && oRow[c.name] !== undefined && oRow[c.name] !== null ? String(oRow[c.name]) : "";
            return new Text({ text: v }).addStyleClass("openabapMonoText");
          });
          return new ColumnListItem({ cells: aCells });
        });
      };

      var oTable = new Table({
        noDataText: "Sin registros disponibles.",
        growing: true,
        growingThreshold: 100,
        columns: aCols.map(function (c) {
          return new Column({ header: new Text({ text: c.label || c.name }) });
        }),
        items: fnBuildItems(aAllRows)
      });

      var oStatus = new ObjectStatus({
        text: sBadge + " · " + aAllRows.length + " filas",
        state: "Success",
        icon: "sap-icon://table-view"
      });

      var oSearch = new SearchField({
        width: "16rem",
        placeholder: "Filtrar filas...",
        liveChange: function (oEv) {
          var sQ = String(oEv.getParameter("newValue") || "").trim().toLowerCase();
          oTable.destroyItems();
          var aFiltered = !sQ ? aAllRows : aAllRows.filter(function (oRow) {
            return aCols.some(function (c) {
              return String((oRow && oRow[c.name]) || "").toLowerCase().indexOf(sQ) !== -1;
            });
          });
          fnBuildItems(aFiltered).forEach(function (it) { oTable.addItem(it); });
          oStatus.setText(sBadge + " · " + aFiltered.length + "/" + aAllRows.length + " filas");
        }
      });

      var oCsvBtn = new Button({
        text: "CSV",
        icon: "sap-icon://excel-attachment",
        press: function () {
          downloadCsv(sCsvName, aCols, aAllRows);
          MessageToast.show("Exportado a " + sCsvName);
        }
      });

      return new Panel({
        expandable: true,
        expanded: true,
        headerToolbar: new OverflowToolbar({
          content: [
            new Title({ text: sTitle, level: "H5" }),
            oStatus,
            new ToolbarSpacer(),
            oSearch,
            oCsvBtn
          ]
        }),
        content: [oTable]
      }).addStyleClass("sapUiSmallMarginBottom");
    },

    _renderClassicListBox: function (aLines) {
      var oListBox = new VBox({ width: "100%" }).addStyleClass("openabapClassicListBox");
      var mColor = {
        normal: "openabapListRowNormal",
        heading: "openabapListRowHeading",
        positive: "openabapListRowPositive",
        negative: "openabapListRowNegative",
        total: "openabapListRowTotal",
        key: "openabapListRowKey",
        group: "openabapListRowGroup"
      };
      (aLines || []).forEach(function (ln) {
        if (ln.kind === "uline") {
          oListBox.addItem(new VBox({ width: "100%" }).addStyleClass("openabapListRowUline"));
        } else if (ln.kind === "skip") {
          oListBox.addItem(new VBox({ width: "100%" }).addStyleClass("openabapListRowSkip"));
        } else {
          var sCls = mColor[ln.color || (ln.kind === "header" ? "heading" : "normal")] || "openabapListRowNormal";
          oListBox.addItem(new VBox({
            width: "100%",
            items: [new Text({ text: ln.text || " ", renderWhitespace: true }).addStyleClass("openabapMonoText")]
          }).addStyleClass("openabapListRow " + sCls));
        }
      });
      return oListBox;
    },

    _collectSelectionInputs: function () {
      var mOut = {};
      var mCtrls = this._mSelectionControls || {};
      Object.keys(mCtrls).forEach(function (sKey) {
        var oEntry = mCtrls[sKey];
        if (!oEntry) { return; }
        if (oEntry.kind === "select_option") {
          mOut[sKey] = {
            sign: oEntry.sign.getSelectedKey() || "I",
            option: oEntry.option.getSelectedKey() || "EQ",
            low: oEntry.low.getValue() || "",
            high: oEntry.high.getValue() || ""
          };
        } else if (oEntry.kind === "checkbox" || oEntry.kind === "radio") {
          mOut[sKey] = Boolean(oEntry.control.getSelected());
        } else if (oEntry.kind === "input") {
          mOut[sKey] = oEntry.control.getValue() || "";
        }
      });
      return mOut;
    },

    _renderSelectionScreenPanel: function (aElements, mValues) {
      this._mSelectionControls = {};
      var oRootBox = new VBox({ width: "100%" }).addStyleClass("sapUiTinyMargin");
      var oCurrentTarget = oRootBox;
      var aStack = [];
      var that = this;

      (aElements || []).forEach(function (oEl) {
        if (!oEl) { return; }

        if (oEl.kind === "block_start") {
          var oInnerBox = new VBox({ width: "100%" }).addStyleClass("sapUiTinyMargin");
          var oSubPanel = new Panel({
            headerText: oEl.title || ("Bloque " + (oEl.blockId || "")),
            expandable: false,
            content: [oInnerBox]
          }).addStyleClass("sapUiSmallMarginBottom");
          oCurrentTarget.addItem(oSubPanel);
          aStack.push(oCurrentTarget);
          oCurrentTarget = oInnerBox;
          return;
        }
        if (oEl.kind === "block_end") {
          if (aStack.length > 0) { oCurrentTarget = aStack.pop(); }
          return;
        }
        if (oEl.kind === "skip") {
          oCurrentTarget.addItem(new VBox().addStyleClass("openabapListRowSkip"));
          return;
        }
        if (oEl.kind === "uline") {
          oCurrentTarget.addItem(new VBox({ width: "100%" }).addStyleClass("openabapListRowUline"));
          return;
        }
        if (oEl.kind === "comment") {
          oCurrentTarget.addItem(new Text({ text: oEl.text || "" }).addStyleClass("sapUiTinyMarginBottom"));
          return;
        }

        if (oEl.kind === "field" && oEl.field) {
          var oF = oEl.field;
          var vVal = mValues && mValues[oF.name] !== undefined ? mValues[oF.name] : oF.defaultValue;

          if (oF.kind === "select_option") {
            var oRangeVal = (vVal && typeof vVal === "object") ? vVal : {
              sign: "I",
              option: oF.defaultOption || "EQ",
              low: oF.defaultValue || "",
              high: oF.defaultHigh || ""
            };
            var oSignSelect = new Select({
              width: "5.5rem",
              selectedKey: oRangeVal.sign || "I",
              items: [
                new Item({ key: "I", text: "I (Inc)" }),
                new Item({ key: "E", text: "E (Exc)" })
              ]
            }).addStyleClass("sapUiTinyMarginEnd");
            var oOptSelect = new Select({
              width: "6.5rem",
              selectedKey: oRangeVal.option || (oRangeVal.high ? "BT" : "EQ"),
              items: [
                new Item({ key: "EQ", text: "EQ (=)" }),
                new Item({ key: "BT", text: "BT (Entre)" }),
                new Item({ key: "CP", text: "CP (*)" }),
                new Item({ key: "NE", text: "NE (≠)" }),
                new Item({ key: "GT", text: "GT (>)" }),
                new Item({ key: "GE", text: "GE (≥)" }),
                new Item({ key: "LT", text: "LT (<)" }),
                new Item({ key: "LE", text: "LE (≤)" })
              ]
            }).addStyleClass("sapUiTinyMarginEnd");
            var oLowInput = new Input({
              width: "11rem",
              value: String(oRangeVal.low || ""),
              placeholder: "Desde",
              submit: function () { that.onRunFromAux(); }
            }).addStyleClass("sapUiTinyMarginEnd openabapMonoText");
            var oHighInput = new Input({
              width: "11rem",
              value: String(oRangeVal.high || ""),
              placeholder: "Hasta",
              visible: !oF.noIntervals,
              submit: function () { that.onRunFromAux(); }
            }).addStyleClass("openabapMonoText");

            that._mSelectionControls[oF.name] = {
              kind: "select_option",
              sign: oSignSelect,
              option: oOptSelect,
              low: oLowInput,
              high: oHighInput
            };

            var aRowItems = [
              new Label({
                text: (oF.label || oF.name) + " (" + oF.name + ")",
                width: "12rem",
                required: Boolean(oF.obligatory)
              }).addStyleClass("sapUiTinyMarginEnd"),
              oSignSelect,
              oOptSelect,
              oLowInput
            ];
            if (!oF.noIntervals) {
              aRowItems.push(new Label({ text: "a" }).addStyleClass("sapUiTinyMarginEnd"));
              aRowItems.push(oHighInput);
            }
            oCurrentTarget.addItem(new HBox({
              alignItems: "Center",
              wrap: "Wrap",
              items: aRowItems
            }).addStyleClass("sapUiTinyMarginBottom"));
            return;
          }

          if (oF.asCheckbox) {
            var oCb = new CheckBox({
              text: (oF.label || oF.name) + " (" + oF.name + ")",
              selected: Boolean(vVal === true || vVal === "X" || vVal === "x")
            });
            that._mSelectionControls[oF.name] = { kind: "checkbox", control: oCb };
            oCurrentTarget.addItem(oCb.addStyleClass("sapUiTinyMarginBottom"));
            return;
          }

          if (oF.radioGroup) {
            var oRb = new RadioButton({
              text: (oF.label || oF.name) + " (" + oF.name + ")",
              groupName: "openabap_aux_rg_" + oF.radioGroup,
              selected: Boolean(vVal === true || vVal === "X" || vVal === "x")
            });
            that._mSelectionControls[oF.name] = { kind: "radio", control: oRb };
            oCurrentTarget.addItem(oRb.addStyleClass("sapUiTinyMarginBottom"));
            return;
          }

          var oInput = new Input({
            width: "16rem",
            value: vVal !== undefined && vVal !== null ? String(vVal) : "",
            placeholder: oF.dataType ? ("Tipo " + oF.dataType) : "",
            submit: function () { that.onRunFromAux(); }
          }).addStyleClass("openabapMonoText");
          that._mSelectionControls[oF.name] = { kind: "input", control: oInput };
          oCurrentTarget.addItem(new HBox({
            alignItems: "Center",
            wrap: "Wrap",
            items: [
              new Label({
                text: (oF.label || oF.name) + " (" + oF.name + ")",
                width: "12rem",
                required: Boolean(oF.obligatory)
              }).addStyleClass("sapUiTinyMarginEnd"),
              oInput
            ]
          }).addStyleClass("sapUiTinyMarginBottom"));
        }
      });

      return new Panel({
        expandable: false,
        headerToolbar: new OverflowToolbar({
          content: [
            new Title({ text: "Pantalla de Selección (1000)", level: "H5" }),
            new ToolbarSpacer(),
            new Button({
              text: "Ejecutar con parámetros (F8)",
              icon: "sap-icon://media-play",
              type: "Emphasized",
              press: function () { that.onRunFromAux(); }
            })
          ]
        }),
        content: [oRootBox]
      }).addStyleClass("sapUiSmallMarginBottom");
    },

    _renderSandboxProcessBody: function () {
      var oHost = this.byId("auxHostBox");
      if (!oHost) { return; }
      oHost.removeAllItems();
      this._mSelectionControls = {};
      this._oODataInputs = null;

      var oBody = new VBox({ width: "100%" }).addStyleClass("sapUiSmallMargin");
      oHost.addItem(oBody);

      var oSnap = this._oSnapshot || windowBus.readLocalSnapshot();
      if (!oSnap) {
        oBody.addItem(new MessageStrip({
          text: this._bInitialFetchPending
            ? "Sincronizando estado en vivo con la ventana principal de OpenABAP Lab..."
            : "Esperando datos del Sandbox principal. Ejecuta un programa en OpenABAP Lab o pulsa Sincronizar.",
          type: "Information",
          showIcon: true
        }));
        return;
      }

      var sFile = oSnap.activeFileName || "OpenABAP";
      var sTarget = this._sTarget;
      var that = this;
      document.title = "OpenABAP Lab — " + sFile + " (" + sTarget.toUpperCase() + ")";

      // 1. Pantalla / Listado / Open ALV
      if (sTarget === "alv" || sTarget === "screen") {
        var oScr = oSnap.screen;
        this._oAuxModel.setProperty("/title", (oScr && oScr.titlebar ? oScr.titlebar : "Pantalla / Open ALV") + " — " + sFile);

        var bWaitingSel = Boolean(oScr && oScr.waitingForSelectionInput && Array.isArray(oScr.selectionElements) && oScr.selectionElements.length > 0);
        var bHasMessages = Boolean(oScr && Array.isArray(oScr.messages) && oScr.messages.length > 0);
        var bHasList = Boolean(oScr && Array.isArray(oScr.listLines) && oScr.listLines.length > 0);
        var bHasAlv = Boolean(oScr && Array.isArray(oScr.alvTables) && oScr.alvTables.length > 0);
        var bHasDynpros = Boolean(oScr && Array.isArray(oScr.dynproScreens) && oScr.dynproScreens.length > 0);
        var bHasSelectionDef = Boolean(oScr && oScr.hasSelectionScreen);

        if (!oScr || (!bWaitingSel && !bHasMessages && !bHasList && !bHasAlv && !bHasDynpros)) {
          oBody.addItem(new MessageStrip({
            text: "El programa actual (" + sFile + ") no ha generado pantallas clásicas, selección ni grids Open ALV. Puedes ver su salida en Consola o re-ejecutar con F8.",
            type: "Information",
            showIcon: true
          }).addStyleClass("sapUiSmallMarginBottom"));
          oBody.addItem(new HBox({
            items: [
              new Button({
                text: "Ejecutar (F8)",
                icon: "sap-icon://media-play",
                type: "Emphasized",
                press: function () { that.onRunFromAux(); }
              }).addStyleClass("sapUiTinyMarginEnd"),
              new Button({
                text: "Cambiar a Consola",
                icon: "sap-icon://command-line-interfaces",
                press: function () {
                  that._sTarget = "console";
                  that._oAuxModel.setProperty("/targetKey", "console");
                  that._renderSandboxProcessBody();
                }
              })
            ]
          }));
          return;
        }

        if (sTarget === "alv" && bHasAlv && oScr.alvTables[this._iAlvIndex]) {
          var oTargetAlv = oScr.alvTables[this._iAlvIndex];
          oBody.addItem(this._buildFilterableGrid(
            oTargetAlv.title || ("Open ALV Grid #" + (this._iAlvIndex + 1)),
            oTargetAlv.source || "SALV",
            oTargetAlv.columns || [],
            oTargetAlv.rows || [],
            "openabap-alv-" + (this._iAlvIndex + 1) + ".csv"
          ));
          return;
        }

        if (bHasSelectionDef && !bWaitingSel) {
          oBody.addItem(new Toolbar({
            content: [
              new Text({ text: "Programa con Pantalla de Selección (1000) · Modifica parámetros o pulsa F8." }),
              new ToolbarSpacer(),
              new Button({
                text: "Volver a Selección (1000)",
                icon: "sap-icon://nav-back",
                press: function () { that.onRunFromAux({ forceSelectionScreen: true }); }
              })
            ]
          }).addStyleClass("sapUiTinyMarginBottom"));
        }

        var mMap = { S: "Success", I: "Information", W: "Warning", E: "Error", A: "Error" };
        (oScr.messages || []).forEach(function (m) {
          oBody.addItem(new MessageStrip({
            text: "[" + (m.type || "I") + "] " + (m.text || ""),
            type: mMap[m.type] || "Information",
            showIcon: true
          }).addStyleClass("sapUiTinyMarginBottom"));
        });

        if (bWaitingSel) {
          oBody.addItem(this._renderSelectionScreenPanel(oScr.selectionElements, oScr.selectionValues || {}));
        }

        if (bHasDynpros) {
          (oScr.dynproScreens || []).forEach(function (oDyn) {
            oBody.addItem(new Panel({
              headerText: "Dynpro " + (oDyn.screenId || "") + " — " + (oDyn.title || "Pantalla de Diálogo"),
              expandable: true,
              expanded: true,
              content: [new Table({
                noDataText: "Sin campos registrados.",
                columns: [
                  new Column({ width: "14rem", header: new Text({ text: "Campo" }) }),
                  new Column({ header: new Text({ text: "Valor" }) })
                ],
                items: (oDyn.fields || []).map(function (fld) {
                  return new ColumnListItem({
                    cells: [
                      new Text({ text: fld.label || fld.name || "" }).addStyleClass("openabapMonoText"),
                      new Text({ text: fld.value !== undefined && fld.value !== null ? String(fld.value) : "" }).addStyleClass("openabapMonoText")
                    ]
                  });
                })
              })]
            }).addStyleClass("sapUiSmallMarginBottom"));
          });
        }

        if (bHasList) {
          oBody.addItem(new Panel({
            headerText: "Listado Clásico (WRITE / FORMAT COLOR / TOP-OF-PAGE)",
            expandable: true,
            expanded: true,
            content: [this._renderClassicListBox(oScr.listLines)]
          }).addStyleClass("sapUiSmallMarginBottom"));
        }

        (oScr.alvTables || []).forEach(function (oAlv, idx) {
          oBody.addItem(that._buildFilterableGrid(
            oAlv.title || ("Open ALV Grid #" + (idx + 1)),
            oAlv.source || "SALV",
            oAlv.columns || [],
            oAlv.rows || [],
            "openabap-alv-" + (idx + 1) + ".csv"
          ));
        });
        return;
      }

      // 2. Consola ABAP
      if (sTarget === "console") {
        this._oAuxModel.setProperty("/title", "Consola ABAP — " + sFile);
        oBody.addItem(new MessageStrip({
          text: oSnap.consoleStatusText || "Salida estándar del sandbox OpenABAP",
          type: (oSnap.errors && oSnap.errors.length > 0) ? "Error" : "Success",
          showIcon: true
        }).addStyleClass("sapUiSmallMarginBottom"));
        oBody.addItem(new TextArea({
          value: oSnap.outputText || "",
          editable: false,
          width: "100%",
          rows: 22
        }).addStyleClass("openabapConsoleTextArea openabapMonoText"));
        return;
      }

      // 3. Pruebas Unitarias ABAP Unit
      if (sTarget === "tests") {
        this._oAuxModel.setProperty("/title", "Pruebas Unitarias — " + sFile);
        var aTests = oSnap.unitTests || [];
        oBody.addItem(new Table({
          noDataText: "Sin pruebas unitarias ejecutadas. Pulsa Ejecutar (F8) para lanzar ABAP Unit.",
          columns: [
            new Column({ width: "9rem", header: new Text({ text: "Estado" }) }),
            new Column({ header: new Text({ text: "Clase / Método" }) }),
            new Column({ width: "7rem", hAlign: "End", header: new Text({ text: "Aserciones" }) }),
            new Column({ width: "6rem", hAlign: "End", header: new Text({ text: "Tiempo" }) }),
            new Column({ header: new Text({ text: "Detalle" }) })
          ],
          items: aTests.map(function (t) {
            return new ColumnListItem({
              cells: [
                new ObjectStatus({
                  text: formatter.testStatusText(t.status),
                  state: formatter.testStatusState(t.status),
                  icon: formatter.testStatusIcon(t.status)
                }),
                new Text({ text: t.className + "=>" + t.methodName }).addStyleClass("openabapMonoText"),
                new Text({ text: String(t.assertions || 0) }).addStyleClass("openabapMonoText"),
                new Text({ text: String(t.durationMs || 0) + " ms" }).addStyleClass("openabapMonoText"),
                new Text({ text: t.message || "Todas las aserciones cumplidas." })
              ]
            });
          })
        }));
        return;
      }

      // 4. Linter Clean ABAP
      if (sTarget === "lint") {
        this._oAuxModel.setProperty("/title", "Linter Clean ABAP — " + sFile);
        var aLint = oSnap.lintIssues || [];
        oBody.addItem(new Table({
          noDataText: "0 hallazgos: código conforme a Clean ABAP.",
          columns: [
            new Column({ width: "8rem", header: new Text({ text: "Severidad" }) }),
            new Column({ width: "5rem", header: new Text({ text: "Línea" }) }),
            new Column({ width: "9rem", header: new Text({ text: "Regla" }) }),
            new Column({ header: new Text({ text: "Hallazgo" }) }),
            new Column({ header: new Text({ text: "Recomendación" }) })
          ],
          items: aLint.map(function (it) {
            return new ColumnListItem({
              cells: [
                new ObjectStatus({
                  text: formatter.lintSeverityText(it.severity),
                  state: formatter.lintSeverityState(it.severity),
                  icon: formatter.lintSeverityIcon(it.severity)
                }),
                new Text({ text: "L" + it.line }).addStyleClass("openabapMonoText"),
                new Text({ text: it.ruleId || "" }).addStyleClass("openabapMonoText"),
                new Text({ text: it.message || "" }),
                new Text({ text: it.suggestion || "" })
              ]
            });
          })
        }));
        return;
      }

      // 5. BD SQL Sintética
      if (sTarget === "sql") {
        this._oAuxModel.setProperty("/title", "BD SQL Sintética — OpenABAP Lab");
        var oDb = oSnap.database || {};
        var aTableNames = Object.keys(oDb);
        if (aTableNames.length === 0) {
          aTableNames = ["zlab_orders", "zlab_products", "zlab_customers"];
        }
        if (!oDb[this._sActiveSql]) {
          this._sActiveSql = oSnap.activeSqlTable && oDb[oSnap.activeSqlTable] ? oSnap.activeSqlTable : aTableNames[0];
        }
        var oSqlHost = new VBox({ width: "100%" });
        var fnRenderSql = function (sName) {
          oSqlHost.destroyItems();
          var aRows = Array.isArray(oDb[sName]) ? oDb[sName] : [];
          var mCols = {};
          aRows.forEach(function (r) {
            if (r && typeof r === "object") {
              Object.keys(r).forEach(function (k) { mCols[k] = true; });
            }
          });
          var aCols = Object.keys(mCols).map(function (k) { return { name: k, label: k.toUpperCase() }; });
          oSqlHost.addItem(that._buildFilterableGrid(sName, "SQL Sintético", aCols, aRows, sName + ".csv"));
        };
        fnRenderSql(this._sActiveSql);

        oBody.addItem(new Toolbar({
          content: [
            new SegmentedButton({
              selectedKey: this._sActiveSql,
              items: aTableNames.slice(0, 6).map(function (tName) {
                return new SegmentedButtonItem({ key: tName, text: tName });
              }),
              selectionChange: function (oEv) {
                that._sActiveSql = oEv.getParameter("item").getKey();
                fnRenderSql(that._sActiveSql);
              }
            }),
            new ToolbarSpacer(),
            new Text({ text: "Datos 100% sintéticos · Cero tablas SAP estándar" })
          ]
        }).addStyleClass("sapUiTinyMarginBottom"));
        oBody.addItem(oSqlHost);
        return;
      }

      // 6. Cliente REST / OData v4
      if (sTarget === "odata") {
        this._oAuxModel.setProperty("/title", "REST / OData v4 (OASIS) — OpenABAP Lab");
        var oOd = oSnap.odata || {};
        var oFilterIn = new Input({ value: oOd.filter || "", placeholder: "$filter (ej. status eq 'APPROVED')", width: "16rem" }).addStyleClass("sapUiTinyMarginEnd");
        var oOrderIn = new Input({ value: oOd.orderby || "", placeholder: "$orderby (ej. total_amount desc)", width: "13rem" }).addStyleClass("sapUiTinyMarginEnd");
        var oTopIn = new Input({ value: oOd.top || "", type: "Number", placeholder: "$top", width: "5.5rem" });
        this._oODataInputs = { filter: oFilterIn, orderby: oOrderIn, top: oTopIn };

        oBody.addItem(new HBox({
          alignItems: "Center",
          wrap: "Wrap",
          items: [
            oFilterIn,
            oOrderIn,
            oTopIn,
            new Button({
              text: "Enviar GET",
              icon: "sap-icon://paper-plane",
              type: "Emphasized",
              press: function () { that.onRunFromAux(); }
            }).addStyleClass("sapUiTinyMarginBegin")
          ]
        }).addStyleClass("sapUiSmallMarginBottom"));

        oBody.addItem(new MessageStrip({
          text: "Estado HTTP: " + (oOd.httpStatus || "Pendiente") + " · Endpoint: GET odata/v4/Orders (motor local navegador)",
          type: "Information",
          showIcon: true
        }).addStyleClass("sapUiSmallMarginBottom"));

        oBody.addItem(new TextArea({
          value: oOd.responseJson || "// Pulsa Enviar GET o Ejecutar (F8) para consultar OData v4.",
          editable: false,
          width: "100%",
          rows: 20
        }).addStyleClass("openabapMonoText"));
        return;
      }

      // 7. Variables en Memoria y Breakpoints en Tiempo Real (pestaña independiente)
      if (sTarget === "memory") {
        this._renderStandaloneMemoryBody(oBody, oSnap, sFile);
        return;
      }

      // 8. Depurador Interactivo (/h)
      this._oAuxModel.setProperty("/title", "Depurador (/h) — " + sFile);
      var oDbg = oSnap.debug || {};
      var oSy = oDbg.sy || {};
      oBody.addItem(this._buildDebugStepToolbar(oDbg));
      oBody.addItem(new Toolbar({
        design: "Info",
        content: [
          new Text({
            text: oDbg.active
              ? ("PAUSADO L" + oDbg.currentLine + " (Paso " + (oDbg.stepIndex + 1) + "/" + oDbg.totalSteps + ") · " + (oDbg.currentStatement || ""))
              : "Snapshot de variables de la última ejecución"
          }).addStyleClass("openabapMonoText"),
          new ToolbarSpacer(),
          new Text({
            text: "SY-SUBRC=" + (oSy.subrc || 0) + " · SY-TABIX=" + (oSy.tabix || 0) + " · SY-INDEX=" + (oSy.index || 0) + " · SY-DBCNT=" + (oSy.dbcnt || 0)
          }).addStyleClass("openabapMonoText")
        ]
      }).addStyleClass("sapUiSmallMarginBottom"));

      if (Array.isArray(oDbg.callStack) && oDbg.callStack.length > 0) {
        oBody.addItem(new Panel({
          headerText: "Pila de Llamadas (Call Stack)",
          expandable: true,
          expanded: true,
          content: [new Table({
            columns: [
              new Column({ width: "3rem", header: new Text({ text: "#" }) }),
              new Column({ width: "5.5rem", header: new Text({ text: "Tipo" }) }),
              new Column({ header: new Text({ text: "Evento / FORM / Método" }) }),
              new Column({ width: "4.5rem", hAlign: "End", header: new Text({ text: "Lín." }) })
            ],
            items: oDbg.callStack.map(function (fr) {
              return new ColumnListItem({
                cells: [
                  new Text({ text: String(fr.index) }).addStyleClass("openabapMonoText"),
                  new ObjectStatus({ text: fr.kind || "EVENT", state: "Information" }),
                  new Text({ text: fr.label || "" }).addStyleClass("openabapMonoText"),
                  new Text({ text: "L" + fr.line }).addStyleClass("openabapMonoText")
                ]
              });
            })
          })]
        }).addStyleClass("sapUiSmallMarginBottom"));
      }

      var aVars = oDbg.variables || [];
      oBody.addItem(new Panel({
        headerText: "Variables en Memoria (" + aVars.length + ")",
        expandable: true,
        expanded: true,
        content: [new Table({
          noDataText: "Sin variables registradas.",
          columns: [
            new Column({ width: "13rem", header: new Text({ text: "Variable" }) }),
            new Column({ width: "13rem", header: new Text({ text: "Tipo ABAP" }) }),
            new Column({ header: new Text({ text: "Valor / Contenido" }) }),
            new Column({ width: "6rem", hAlign: "End", header: new Text({ text: "Detalle" }) })
          ],
          items: aVars.map(function (v) {
            return new ColumnListItem({
              type: "Active",
              press: function () { that._openVariableInspectDialog(v); },
              cells: [
                new Text({ text: v.name || "" }).addStyleClass("openabapMonoText"),
                new ObjectStatus({ text: v.abapType || "", state: "Information" }),
                new Text({ text: v.valuePreview || "" }).addStyleClass("openabapMonoText"),
                new Button({
                  icon: (Array.isArray(v.tableRows) && v.tableRows.length > 0) ? "sap-icon://table-view" : "sap-icon://inspect",
                  type: "Transparent",
                  press: function () { that._openVariableInspectDialog(v); }
                })
              ]
            });
          })
        })]
      }));
    },

    // =========================================================================
    // Standalone ABAP Source Code Editor Tab (2-way live sync + manual breakpoints)
    // =========================================================================
    _getAuxAceInstance: function () {
      if (!this._oStandaloneEditor) { return null; }
      try {
        if (typeof this._oStandaloneEditor.getInternalEditorInstance === "function") {
          return this._oStandaloneEditor.getInternalEditorInstance() || null;
        }
        return this._oStandaloneEditor._oEditor || null;
      } catch (_e) {
        return null;
      }
    },

    _mountStandaloneEditor: function (oHost) {
      var that = this;
      var oSnap = this._oSnapshot || this._buildFallbackSnapshot();
      this._oSnapshot = oSnap;
      var sFile = oSnap.activeFileName || "OpenABAP";
      this._oAuxModel.setProperty("/title", "Editor ABAP — " + sFile);
      document.title = "OpenABAP Lab — Editor: " + sFile;

      if (!this._oEditorPane) {
        this._oEditorFileSelect = new Select({
          width: "16rem",
          tooltip: "Cambiar programa activo en el editor",
          change: function (oEv) {
            var sFileId = oEv.getParameter("selectedItem").getKey();
            var aFiles = (that._oSnapshot && Array.isArray(that._oSnapshot.files) && that._oSnapshot.files.length)
              ? that._oSnapshot.files
              : ((initialData && initialData.examples) || []);
            var oFound = aFiles.find(function (f) { return f.id === sFileId; });
            if (oFound) {
              that._oSnapshot = Object.assign({}, that._oSnapshot || {}, {
                activeFileId: oFound.id,
                activeFileName: oFound.name,
                activePackageName: oFound.packageName || "$TMP",
                activeObjectType: oFound.objectType || "PROG",
                code: oFound.code || "",
                breakpointLines: []
              });
              that._setAuxEditorCode(oFound.code || "");
              that._oAuxModel.setProperty("/title", "Editor ABAP — " + oFound.name);
              document.title = "OpenABAP Lab — Editor: " + oFound.name;
              that._syncAuxEditorMarkers();
              windowBus.publishCommand("select_file", { fileId: oFound.id });
              windowBus.publishSnapshot(that._oSnapshot);
            }
          }
        });

        this._oEditorBpBtn = new Button({
          text: "BP L1 (F9)",
          icon: "sap-icon://status-negative",
          tooltip: "Alternar breakpoint en la línea actual del cursor (F9 o clic en el nº de línea)",
          press: function () { that._toggleAuxBreakpointAtCursor(); }
        });

        var oInsertBpBtn = new Button({
          text: "Insertar BREAK-POINT",
          icon: "sap-icon://add-process",
          type: "Transparent",
          tooltip: "Insertar sentencia ABAP BREAK-POINT. en la línea actual",
          press: function () { that._insertAuxBreakPointStatement(); }
        });

        var oClearBpBtn = new Button({
          text: "Limpiar BP",
          icon: "sap-icon://clear-all",
          type: "Transparent",
          press: function () {
            that._oSnapshot = Object.assign({}, that._oSnapshot || {}, { breakpointLines: [] });
            that._syncAuxEditorMarkers();
            that._scheduleAuxEditorSync(true);
            MessageToast.show("Breakpoints eliminados");
          }
        });

        var oFmtBtn = new Button({
          text: "Formatear",
          icon: "sap-icon://edit",
          type: "Transparent",
          press: function () { that._runAuxToolAction("format"); }
        });

        var oLintBtn = new Button({
          text: "Linter",
          icon: "sap-icon://inspect",
          type: "Transparent",
          press: function () { that._runAuxToolAction("lint"); }
        });

        var oTestBtn = new Button({
          text: "ABAP Unit",
          icon: "sap-icon://lab",
          type: "Transparent",
          press: function () { that._runAuxToolAction("test"); }
        });

        this._oEditorDebugToggle = new ToggleButton({
          text: "/h Debug",
          icon: "sap-icon://developer-settings",
          pressed: this._bAuxDebugArmed,
          tooltip: "Activar modo depuración paso a paso (/h) al ejecutar",
          press: function (oEv) {
            that._bAuxDebugArmed = Boolean(oEv.getParameter("pressed"));
            oEv.getSource().setType(that._bAuxDebugArmed ? "Emphasized" : "Default");
            MessageToast.show(that._bAuxDebugArmed ? "/h activado en esta pestaña" : "/h desactivado");
          }
        });

        this._oEditorStatusText = new Text({ text: "L1/1 · 0 BP" }).addStyleClass("openabapMonoText");

        var oEditorBar = new OverflowToolbar({
          design: "Solid",
          content: [
            this._oEditorFileSelect,
            this._oEditorDebugToggle,
            this._oEditorBpBtn,
            oInsertBpBtn,
            oClearBpBtn,
            oFmtBtn,
            oLintBtn,
            oTestBtn,
            new ToolbarSpacer(),
            this._oEditorStatusText
          ]
        });

        this._oStandaloneEditor = new CodeEditor({
          type: "abap",
          width: "100%",
          height: "calc(100vh - 6.6rem)",
          lineNumbers: true,
          syntaxHints: false,
          colorTheme: "{ui>/editorTheme}",
          value: oSnap.code || "",
          liveChange: function (oEv) {
            if (that._bSuppressAuxEditorLive) { return; }
            var sVal = oEv.getParameter("value");
            if (typeof sVal !== "string") { return; }
            that._bLocalEditorTyping = true;
            if (that._iEditorTypingTimer) { clearTimeout(that._iEditorTypingTimer); }
            that._iEditorTypingTimer = setTimeout(function () {
              that._bLocalEditorTyping = false;
            }, 900);
            that._oSnapshot = Object.assign({}, that._oSnapshot || {}, {
              code: sVal,
              updatedAt: new Date().toISOString()
            });
            that._syncAuxEditorStatus();
            that._scheduleAuxEditorSync(false);
          }
        }).addStyleClass("openabapCodeEditorBox openabapAuxEditorBox");

        this._oStandaloneEditor.addEventDelegate({
          onAfterRendering: function () {
            that._bindAuxAceHooks();
            setTimeout(that._bindAuxAceHooks.bind(that), 80);
          }
        });

        this._oEditorPane = new VBox({
          width: "100%",
          height: "100%",
          renderType: "Bare",
          items: [oEditorBar, this._oStandaloneEditor]
        });
      }

      oHost.addItem(this._oEditorPane);
      this._syncStandaloneEditorFromSnapshot();
      setTimeout(this._bindAuxAceHooks.bind(this), 120);
    },

    _bindAuxAceHooks: function () {
      var oAce = this._getAuxAceInstance();
      if (!oAce) { return; }
      try {
        if (typeof oAce.setOption === "function") {
          oAce.setOption("showGutter", true);
          oAce.setOption("showLineNumbers", true);
          oAce.setOption("fixedWidthGutter", true);
        }
      } catch (_e) { /* ignore */ }

      if (!oAce.__openabapAuxBound) {
        oAce.__openabapAuxBound = true;
        var that = this;
        oAce.on("guttermousedown", function (oEv) {
          try {
            var oDomEv = oEv && oEv.domEvent;
            if (!oDomEv || oDomEv.button !== 0) { return; }
            var oTarget = oDomEv.target;
            if (oTarget && oTarget.className && String(oTarget.className).indexOf("ace_fold-widget") !== -1) { return; }
            var oPos = typeof oEv.getDocumentPosition === "function" ? oEv.getDocumentPosition() : null;
            if (!oPos || typeof oPos.row !== "number") { return; }
            that._toggleAuxBreakpointLine(oPos.row + 1);
            if (typeof oEv.stop === "function") { oEv.stop(); }
          } catch (_gErr) { /* ignore */ }
        });

        if (oAce.selection && typeof oAce.selection.on === "function") {
          oAce.selection.on("changeCursor", function () {
            try {
              var oPos = oAce.getCursorPosition && oAce.getCursorPosition();
              if (oPos && typeof oPos.row === "number") {
                that._iCursorLine = oPos.row + 1;
                that._syncAuxEditorStatus();
              }
            } catch (_cErr) { /* ignore */ }
          });
        }
      }
      if (oAce.renderer && typeof oAce.renderer.updateFull === "function") {
        oAce.renderer.updateFull(false);
      }
      this._syncAuxEditorMarkers();
    },

    _setAuxEditorCode: function (sCode) {
      if (!this._oStandaloneEditor) { return; }
      var sNorm = String(sCode || "");
      this._bSuppressAuxEditorLive = true;
      if (this._oStandaloneEditor.getValue() !== sNorm) {
        this._oStandaloneEditor.setValue(sNorm);
      }
      setTimeout(function () {
        this._bSuppressAuxEditorLive = false;
      }.bind(this), 160);
    },

    _syncStandaloneEditorFromSnapshot: function () {
      if (!this._oEditorPane || !this._oSnapshot) { return; }
      var oSnap = this._oSnapshot;
      var sFile = oSnap.activeFileName || "OpenABAP";
      this._oAuxModel.setProperty("/title", "Editor ABAP — " + sFile);
      document.title = "OpenABAP Lab — Editor: " + sFile;

      // Refresh file selector items
      var aFiles = (Array.isArray(oSnap.files) && oSnap.files.length > 0)
        ? oSnap.files
        : ((initialData && initialData.examples) || []);
      if (this._oEditorFileSelect) {
        var sCurrentKeys = this._oEditorFileSelect.getItems().map(function (it) { return it.getKey(); }).join("|");
        var sNextKeys = aFiles.map(function (f) { return f.id; }).join("|");
        if (sCurrentKeys !== sNextKeys) {
          this._oEditorFileSelect.destroyItems();
          aFiles.forEach(function (f) {
            this._oEditorFileSelect.addItem(new Item({
              key: f.id,
              text: (f.objectType || "PROG") + " · " + f.name
            }));
          }.bind(this));
        }
        if (oSnap.activeFileId) {
          this._oEditorFileSelect.setSelectedKey(oSnap.activeFileId);
        }
      }

      if (!this._bLocalEditorTyping && typeof oSnap.code === "string") {
        this._setAuxEditorCode(oSnap.code);
      }
      this._syncAuxEditorMarkers();
      this._syncAuxEditorStatus();
    },

    _collectAllBreakpointLines: function (oSnap) {
      var mLines = {};
      var aOut = [];
      ((oSnap && oSnap.breakpointLines) || []).forEach(function (n) {
        var iL = parseInt(n, 10);
        if (!isNaN(iL) && iL >= 1 && !mLines[iL]) {
          mLines[iL] = "manual";
          aOut.push({ line: iL, type: "manual" });
        }
      });
      var aCodeLines = String((oSnap && oSnap.code) || "").split("\n");
      aCodeLines.forEach(function (sLn, idx) {
        var sTrim = String(sLn || "").trim();
        if (sTrim && sTrim.charAt(0) !== "*" && /^BREAK-POINT\b/i.test(sTrim) && !mLines[idx + 1]) {
          mLines[idx + 1] = "code";
          aOut.push({ line: idx + 1, type: "code" });
        }
      });
      aOut.sort(function (a, b) { return a.line - b.line; });
      return aOut;
    },

    _syncAuxEditorStatus: function () {
      var oSnap = this._oSnapshot || {};
      var aManual = Array.isArray(oSnap.breakpointLines) ? oSnap.breakpointLines : [];
      var aAllBps = this._collectAllBreakpointLines(oSnap);
      var iTotalLines = String(oSnap.code || "").split("\n").length;
      var bHasCursorBp = aManual.indexOf(this._iCursorLine) !== -1;

      if (this._oEditorBpBtn) {
        this._oEditorBpBtn.setText((bHasCursorBp ? "Quitar BP L" : "BP L") + this._iCursorLine + " (F9)");
        this._oEditorBpBtn.setType(bHasCursorBp ? "Reject" : "Default");
      }
      if (this._oEditorStatusText) {
        this._oEditorStatusText.setText("L" + this._iCursorLine + "/" + iTotalLines + " · " + aAllBps.length + " BP");
      }
    },

    _syncAuxEditorMarkers: function () {
      var oAce = this._getAuxAceInstance();
      if (!oAce || !oAce.session) { return; }
      var oSession = oAce.session;
      var oSnap = this._oSnapshot || {};

      try {
        if (typeof oSession.clearBreakpoints === "function") {
          oSession.clearBreakpoints();
        }
        (this._aAuxAceBpMarkers || []).forEach(function (id) { oSession.removeMarker(id); });
        this._aAuxAceBpMarkers = [];

        if (this._iAuxAceDebugRow !== null) {
          oSession.removeGutterDecoration(this._iAuxAceDebugRow, "openabapDebugLineGutter");
          this._iAuxAceDebugRow = null;
        }
        if (this._iAuxAceDebugMarker !== null) {
          oSession.removeMarker(this._iAuxAceDebugMarker);
          this._iAuxAceDebugMarker = null;
        }

        var AceRange = null;
        if (window.ace && typeof window.ace.require === "function") {
          var oRM = window.ace.require("ace/range");
          AceRange = oRM && oRM.Range;
        }

        var iMax = oSession.getLength ? oSession.getLength() : 9999;
        var aBps = this._collectAllBreakpointLines(oSnap);
        aBps.forEach(function (bp) {
          var iRow = bp.line - 1;
          if (iRow >= 0 && iRow < iMax) {
            if (typeof oSession.setBreakpoint === "function") {
              oSession.setBreakpoint(iRow, "openabapBreakpointGutter");
            } else {
              oSession.addGutterDecoration(iRow, "openabapBreakpointGutter");
            }
            if (AceRange) {
              this._aAuxAceBpMarkers.push(
                oSession.addMarker(new AceRange(iRow, 0, iRow, 1), "openabapBreakpointLine", "fullLine", false)
              );
            }
          }
        }.bind(this));

        var oDbg = oSnap.debug || {};
        if (oDbg.active && Number(oDbg.currentLine) > 0) {
          var iDbgRow = Math.min(Number(oDbg.currentLine) - 1, Math.max(0, iMax - 1));
          oSession.addGutterDecoration(iDbgRow, "openabapDebugLineGutter");
          this._iAuxAceDebugRow = iDbgRow;
          if (AceRange) {
            this._iAuxAceDebugMarker = oSession.addMarker(
              new AceRange(iDbgRow, 0, iDbgRow, 1), "openabapDebugActiveLine", "fullLine", false
            );
          }
          if (typeof oAce.scrollToLine === "function") {
            oAce.scrollToLine(iDbgRow, true, true, function () {});
          }
        }
      } catch (_mErr) { /* ignore */ }
    },

    _toggleAuxBreakpointLine: function (iLine) {
      var n = parseInt(iLine, 10);
      if (isNaN(n) || n < 1) { return; }
      var oSnap = this._oSnapshot || this._buildFallbackSnapshot();
      var aCurrent = Array.isArray(oSnap.breakpointLines) ? oSnap.breakpointLines.slice() : [];
      var iIdx = aCurrent.indexOf(n);
      if (iIdx >= 0) {
        aCurrent.splice(iIdx, 1);
        MessageToast.show("Breakpoint eliminado en L" + n);
      } else {
        aCurrent.push(n);
        aCurrent.sort(function (a, b) { return a - b; });
        MessageToast.show("Breakpoint fijado en L" + n);
      }
      this._oSnapshot = Object.assign({}, oSnap, { breakpointLines: aCurrent, updatedAt: new Date().toISOString() });
      this._syncAuxEditorMarkers();
      this._syncAuxEditorStatus();
      this._scheduleAuxEditorSync(true);
    },

    _toggleAuxBreakpointAtCursor: function () {
      var oAce = this._getAuxAceInstance();
      if (oAce && typeof oAce.getCursorPosition === "function") {
        var oPos = oAce.getCursorPosition();
        if (oPos && typeof oPos.row === "number") {
          this._iCursorLine = oPos.row + 1;
        }
      }
      this._toggleAuxBreakpointLine(this._iCursorLine);
    },

    _insertAuxBreakPointStatement: function () {
      var oAce = this._getAuxAceInstance();
      var sCode = this._getAuxCurrentCode();
      var aLines = sCode.split("\n");
      var iLine = this._iCursorLine || 1;
      if (oAce && typeof oAce.getCursorPosition === "function") {
        var oPos = oAce.getCursorPosition();
        if (oPos && typeof oPos.row === "number") { iLine = oPos.row + 1; }
      }
      var iRow = Math.max(0, Math.min(iLine - 1, aLines.length - 1));
      var sCur = aLines[iRow] || "";
      var mIndent = sCur.match(/^(\s*)/);
      var sIndent = (mIndent && mIndent[1]) ? mIndent[1] : "  ";
      if (!sCur.trim()) {
        aLines[iRow] = sIndent + "BREAK-POINT.";
      } else {
        aLines.splice(iRow, 0, sIndent + "BREAK-POINT.");
      }
      var sUpdated = aLines.join("\n");
      this._oSnapshot = Object.assign({}, this._oSnapshot || {}, { code: sUpdated, updatedAt: new Date().toISOString() });
      this._setAuxEditorCode(sUpdated);
      this._syncAuxEditorMarkers();
      this._syncAuxEditorStatus();
      this._scheduleAuxEditorSync(true);
      MessageToast.show("BREAK-POINT. insertado en L" + (iRow + 1));
    },

    _getAuxCurrentCode: function () {
      var oAce = this._getAuxAceInstance();
      if (oAce && typeof oAce.getValue === "function") {
        return oAce.getValue();
      }
      if (this._oStandaloneEditor && typeof this._oStandaloneEditor.getValue === "function") {
        return this._oStandaloneEditor.getValue();
      }
      return (this._oSnapshot && this._oSnapshot.code) || "";
    },

    _scheduleAuxEditorSync: function (bImmediate) {
      var that = this;
      if (this._iEditorSyncTimer) { clearTimeout(this._iEditorSyncTimer); }
      var fnFlush = function () {
        var oSnap = that._oSnapshot || {};
        var sCode = that._getAuxCurrentCode();
        oSnap.code = sCode;
        oSnap.updatedAt = new Date().toISOString();
        windowBus.publishCommand("editor_sync", {
          activeFileId: oSnap.activeFileId || "",
          activeFileName: oSnap.activeFileName || "",
          code: sCode,
          breakpointLines: Array.isArray(oSnap.breakpointLines) ? oSnap.breakpointLines : []
        });
        windowBus.publishSnapshot(oSnap);
      };
      if (bImmediate) {
        fnFlush();
      } else {
        this._iEditorSyncTimer = setTimeout(fnFlush, 260);
      }
    },

    _runAuxToolAction: function (sAction) {
      var oSnap = this._oSnapshot || this._buildFallbackSnapshot();
      var sCode = this._getAuxCurrentCode();
      var oRes = abapBrowserRuntime.execute({
        action: sAction,
        code: sCode,
        database: oSnap.database,
        repositorySources: Array.isArray(oSnap.repositorySources) ? oSnap.repositorySources : []
      });
      if (sAction === "format" && typeof oRes.formattedCode === "string") {
        this._oSnapshot = Object.assign({}, oSnap, { code: oRes.formattedCode, updatedAt: new Date().toISOString() });
        this._setAuxEditorCode(oRes.formattedCode);
        this._scheduleAuxEditorSync(true);
        MessageToast.show("Código formateado (Clean ABAP)");
        return;
      }
      if (sAction === "lint") {
        var aIssues = Array.isArray(oRes.lintIssues) ? oRes.lintIssues : [];
        this._oSnapshot = Object.assign({}, oSnap, { code: sCode, lintIssues: aIssues, updatedAt: new Date().toISOString() });
        windowBus.publishSnapshot(this._oSnapshot);
        MessageToast.show("Linter: " + aIssues.length + " hallazgo(s) — sincronizado con el resto de pestañas");
        return;
      }
      if (sAction === "test") {
        var aTests = Array.isArray(oRes.unitTests) ? oRes.unitTests : [];
        this._oSnapshot = Object.assign({}, oSnap, { code: sCode, unitTests: aTests, updatedAt: new Date().toISOString() });
        windowBus.publishSnapshot(this._oSnapshot);
        MessageToast.show("ABAP Unit ejecutado (" + aTests.length + " pruebas) — sincronizado");
      }
    },

    // =========================================================================
    // Standalone Real-Time Memory Variables & Breakpoint Inspector Tab
    // =========================================================================
    _buildDebugStepToolbar: function (oDbg) {
      var bActive = Boolean(oDbg && oDbg.active);
      return new OverflowToolbar({
        design: "Info",
        content: [
          new ObjectStatus({
            text: bActive ? ("PAUSA L" + oDbg.currentLine + " (" + (oDbg.stepIndex + 1) + "/" + oDbg.totalSteps + ")") : "MEMORIA EN VIVO",
            state: bActive ? "Warning" : "Success",
            icon: bActive ? "sap-icon://pause" : "sap-icon://sys-enter-2"
          }),
          new ToolbarSpacer(),
          new Button({
            text: "F5 Paso",
            icon: "sap-icon://step",
            type: "Emphasized",
            enabled: bActive,
            press: function () { windowBus.publishCommand("debug_step", { action: "f5" }); }
          }),
          new Button({
            text: "F6 Saltar",
            icon: "sap-icon://media-forward",
            enabled: bActive,
            press: function () { windowBus.publishCommand("debug_step", { action: "f6" }); }
          }),
          new Button({
            text: "F7 Retornar",
            icon: "sap-icon://nav-back",
            enabled: bActive,
            press: function () { windowBus.publishCommand("debug_step", { action: "f7" }); }
          }),
          new Button({
            text: bActive ? "F8 Cont." : "Ejecutar (F8)",
            icon: "sap-icon://media-play",
            type: "Accept",
            press: function () {
              if (bActive) {
                windowBus.publishCommand("debug_step", { action: "f8" });
              } else {
                this.onRunFromAux();
              }
            }.bind(this)
          }),
          new Button({
            text: "Detener",
            icon: "sap-icon://stop",
            type: "Reject",
            visible: bActive,
            press: function () { windowBus.publishCommand("debug_step", { action: "stop" }); }
          })
        ]
      }).addStyleClass("sapUiTinyMarginBottom");
    },

    _openVariableInspectDialog: function (oVar) {
      if (!oVar) { return; }
      if (this._oVarInspectDialog) {
        this._oVarInspectDialog.destroy();
        this._oVarInspectDialog = null;
      }
      var aRows = Array.isArray(oVar.tableRows) ? oVar.tableRows : [];
      var oContent;
      var sWidth = "38rem";
      var sHeight = "auto";
      if (aRows.length > 0) {
        var mCols = {};
        aRows.forEach(function (r) {
          if (r && typeof r === "object") {
            Object.keys(r).forEach(function (k) { mCols[k] = true; });
          }
        });
        var aColNames = Object.keys(mCols);
        oContent = new Table({
          growing: true,
          growingThreshold: 50,
          columns: aColNames.map(function (c) {
            return new Column({ header: new Text({ text: c.toUpperCase() }) });
          }),
          items: aRows.map(function (oRow) {
            return new ColumnListItem({
              cells: aColNames.map(function (c) {
                var v = oRow && oRow[c] !== undefined && oRow[c] !== null ? String(oRow[c]) : "";
                return new Text({ text: v }).addStyleClass("openabapMonoText");
              })
            });
          })
        });
        sWidth = "80%";
        sHeight = "65%";
      } else {
        var sRaw = String(oVar.valuePreview !== undefined ? oVar.valuePreview : "");
        oContent = new VBox({
          items: [
            new MessageStrip({
              text: "Variable: " + oVar.name + " · Tipo ABAP: " + oVar.abapType + " · Longitud: " + sRaw.length,
              type: "Information",
              showIcon: true
            }).addStyleClass("sapUiSmallMarginBottom"),
            new TextArea({ value: sRaw, editable: false, width: "100%", rows: 8 }).addStyleClass("openabapMonoText")
          ]
        }).addStyleClass("sapUiSmallMargin");
      }

      this._oVarInspectDialog = new Dialog({
        title: "Inspección de Memoria: " + oVar.name + " (" + oVar.abapType + ")",
        contentWidth: sWidth,
        contentHeight: sHeight,
        resizable: true,
        draggable: true,
        content: [oContent],
        endButton: new Button({
          text: "Cerrar",
          type: "Emphasized",
          press: function () { this._oVarInspectDialog.close(); }.bind(this)
        })
      });
      this.getView().addDependent(this._oVarInspectDialog);
      this._oVarInspectDialog.open();
    },

    _renderStandaloneMemoryBody: function (oBody, oSnap, sFile) {
      var that = this;
      this._oAuxModel.setProperty("/title", "Variables en Memoria y Debug — " + sFile);
      var oDbg = oSnap.debug || {};
      var oSy = oDbg.sy || {};

      oBody.addItem(this._buildDebugStepToolbar(oDbg));

      if (oDbg.active) {
        oBody.addItem(new MessageStrip({
          text: "Pausado en L" + oDbg.currentLine + " (Paso " + (oDbg.stepIndex + 1) + "/" + oDbg.totalSteps + " · " + (oDbg.currentEvent || "REPORT") + "): " + (oDbg.currentStatement || ""),
          type: "Warning",
          showIcon: true
        }).addStyleClass("sapUiTinyMarginBottom openabapMonoText"));
      }

      oBody.addItem(new Toolbar({
        design: "Solid",
        content: [
          new Text({ text: "SY:" }).addStyleClass("openabapMonoText"),
          new ObjectStatus({ text: "subrc=" + (oSy.subrc || 0), state: (oSy.subrc || 0) === 0 ? "Success" : "Warning" }),
          new ObjectStatus({ text: "tabix=" + (oSy.tabix || 0), state: "Information" }),
          new ObjectStatus({ text: "index=" + (oSy.index || 0), state: "Information" }),
          new ObjectStatus({ text: "dbcnt=" + (oSy.dbcnt || 0), state: "None" }),
          new ToolbarSpacer(),
          new Text({ text: "Archivo: " + sFile }).addStyleClass("openabapMonoText")
        ]
      }).addStyleClass("sapUiSmallMarginBottom"));

      // Resolve variable list according to scope
      var aLocal = Array.isArray(oDbg.localVariables) ? oDbg.localVariables : [];
      var aGlobal = Array.isArray(oDbg.globalVariables) ? oDbg.globalVariables : (Array.isArray(oDbg.variables) ? oDbg.variables : []);
      var aBaseVars = this._sMemScope === "local"
        ? aLocal
        : (this._sMemScope === "global" ? aGlobal : (Array.isArray(oDbg.variables) ? oDbg.variables : aGlobal));

      var oVarsTable = new Table({
        noDataText: "Sin variables que coincidan. Ejecuta el programa (F8) o avanza con F5 en depuración.",
        growing: true,
        growingThreshold: 50,
        columns: [
          new Column({ width: "13rem", header: new Text({ text: "Variable" }) }),
          new Column({ width: "13rem", header: new Text({ text: "Tipo ABAP" }) }),
          new Column({ header: new Text({ text: "Valor / Contenido en Memoria" }) }),
          new Column({ width: "5.5rem", hAlign: "End", header: new Text({ text: "Detalle" }) })
        ]
      });

      var fnPopulateVars = function (sQuery) {
        oVarsTable.destroyItems();
        var sQ = String(sQuery || "").trim().toLowerCase();
        var aList = !sQ ? aBaseVars : aBaseVars.filter(function (v) {
          return (
            String(v.name || "").toLowerCase().indexOf(sQ) !== -1 ||
            String(v.abapType || "").toLowerCase().indexOf(sQ) !== -1 ||
            String(v.valuePreview || "").toLowerCase().indexOf(sQ) !== -1
          );
        });
        aList.forEach(function (v) {
          oVarsTable.addItem(new ColumnListItem({
            type: "Active",
            press: function () { that._openVariableInspectDialog(v); },
            cells: [
              new Text({ text: v.name || "" }).addStyleClass("openabapMonoText"),
              new ObjectStatus({ text: v.abapType || "", state: "Information" }),
              new Text({ text: v.valuePreview || "", maxLines: 3 }).addStyleClass("openabapMonoText"),
              new Button({
                icon: (Array.isArray(v.tableRows) && v.tableRows.length > 0) ? "sap-icon://table-view" : "sap-icon://inspect",
                type: "Transparent",
                press: function () { that._openVariableInspectDialog(v); }
              })
            ]
          }));
        });
      };
      fnPopulateVars(this._sMemSearch);

      oBody.addItem(new Panel({
        expandable: false,
        headerToolbar: new OverflowToolbar({
          content: [
            new Title({ text: "Estado de Variables en Memoria (" + aBaseVars.length + ")", level: "H5" }),
            new ToolbarSpacer(),
            new SegmentedButton({
              selectedKey: this._sMemScope,
              items: [
                new SegmentedButtonItem({ key: "all", text: "Todas" }),
                new SegmentedButtonItem({ key: "local", text: "Locales" }),
                new SegmentedButtonItem({ key: "global", text: "Globales" })
              ],
              selectionChange: function (oEv) {
                that._sMemScope = oEv.getParameter("item").getKey();
                that._renderSandboxProcessBody();
              }
            })
          ]
        }),
        content: [
          new VBox({
            items: [
              new SearchField({
                value: this._sMemSearch,
                placeholder: "Filtrar variable, tipo o valor en tiempo real...",
                width: "100%",
                liveChange: function (oEv) {
                  that._sMemSearch = oEv.getParameter("newValue") || "";
                  fnPopulateVars(that._sMemSearch);
                }
              }).addStyleClass("sapUiTinyMarginBottom"),
              oVarsTable
            ]
          })
        ]
      }).addStyleClass("sapUiSmallMarginBottom"));

      // Active Breakpoints Panel
      var aAllBps = this._collectAllBreakpointLines(oSnap);
      var aCodeLines = String(oSnap.code || "").split("\n");
      oBody.addItem(new Panel({
        headerText: "Breakpoints Activos en " + sFile + " (" + aAllBps.length + ")",
        expandable: true,
        expanded: true,
        content: [
          new List({
            noDataText: "Sin breakpoints activos. Haz clic en un número de línea del Editor o inserta BREAK-POINT.",
            items: aAllBps.map(function (bp) {
              var sPreview = String(aCodeLines[bp.line - 1] || "").trim() || "(línea sin sentencia)";
              return new CustomListItem({
                content: [
                  new HBox({
                    alignItems: "Center",
                    justifyContent: "SpaceBetween",
                    items: [
                      new HBox({
                        alignItems: "Center",
                        items: [
                          new ObjectStatus({ text: "L" + bp.line, state: "Error", icon: "sap-icon://status-negative" }).addStyleClass("sapUiTinyMarginEnd"),
                          new ObjectStatus({ text: bp.type === "manual" ? "Margen (F9)" : "BREAK-POINT.", state: bp.type === "manual" ? "Warning" : "Information" }).addStyleClass("sapUiTinyMarginEnd"),
                          new Text({ text: sPreview }).addStyleClass("openabapMonoText")
                        ]
                      }),
                      new Button({
                        icon: "sap-icon://decline",
                        type: "Transparent",
                        visible: bp.type === "manual",
                        tooltip: "Eliminar breakpoint L" + bp.line,
                        press: function () {
                          windowBus.publishCommand("toggle_bp", { line: bp.line });
                        }
                      })
                    ]
                  }).addStyleClass("sapUiTinyMargin")
                ]
              });
            })
          })
        ]
      }).addStyleClass("sapUiSmallMarginBottom"));

      // Call Stack Panel
      if (Array.isArray(oDbg.callStack) && oDbg.callStack.length > 0) {
        oBody.addItem(new Panel({
          headerText: "Pila de Llamadas (Call Stack)",
          expandable: true,
          expanded: true,
          content: [
            new List({
              items: oDbg.callStack.map(function (fr) {
                return new StandardListItem({
                  title: "#" + fr.index + " [" + (fr.kind || "EVENT") + "] " + (fr.label || ""),
                  info: "L" + fr.line,
                  infoState: "Information",
                  icon: "sap-icon://process"
                });
              })
            })
          ]
        }));
      }
    },

    // =========================================================================
    // Execute / Re-Run Directly From Auxiliary Window + Bidirectional Sync Back
    // =========================================================================
    onRunFromAux: function (oOpts) {
      if (this._oAuxModel.getProperty("/isRunning")) { return; }
      var oSnap = this._oSnapshot || windowBus.readLocalSnapshot();
      if (!oSnap) {
        MessageToast.show("No hay ningún programa cargado todavía.");
        return;
      }

      var mOpts = oOpts || {};
      var that = this;

      // OData v4 live query (100% client-side browser emulator)
      if (this._sTarget === "odata" && !mOpts.forceSelectionScreen) {
        var sFilter = this._oODataInputs ? this._oODataInputs.filter.getValue().trim() : ((oSnap.odata && oSnap.odata.filter) || "");
        var sOrder = this._oODataInputs ? this._oODataInputs.orderby.getValue().trim() : ((oSnap.odata && oSnap.odata.orderby) || "");
        var sTop = this._oODataInputs ? this._oODataInputs.top.getValue().trim() : ((oSnap.odata && oSnap.odata.top) || "");

        this._oAuxModel.setProperty("/isRunning", true);
        this._oAuxModel.setProperty("/runBtnText", "Ejecutando...");

        apiClient.odataOrdersGet({
          $filter: sFilter,
          $orderby: sOrder,
          $top: sTop,
          $count: "true"
        })
          .then(function (oResp) {
            var oUpdated = Object.assign({}, oSnap, {
              updatedAt: new Date().toISOString(),
              odata: {
                filter: sFilter,
                orderby: sOrder,
                top: sTop,
                httpStatus: "HTTP " + oResp.status + " (navegador)",
                responseJson: JSON.stringify(oResp.data, null, 2)
              }
            });
            that._oSnapshot = oUpdated;
            that._applySnapshotToUi();
            windowBus.publishSnapshot(oUpdated);
            MessageToast.show("OData v4 ejecutado (" + oUpdated.odata.httpStatus + ")");
          })
          .catch(function (err) {
            MessageToast.show("Error OData v4: " + (err && err.message ? err.message : "red"));
          })
          .finally(function () {
            that._oAuxModel.setProperty("/isRunning", false);
            that._oAuxModel.setProperty("/runBtnText", "Ejecutar (F8)");
          });
        return;
      }

      var sCodeToRun = this._sTarget === "editor" ? this._getAuxCurrentCode() : (oSnap.code || "");
      if (!sCodeToRun || !String(sCodeToRun).trim()) {
        MessageToast.show("No hay código fuente sincronizado aún.");
        return;
      }

      var sAction = this._sTarget === "tests" ? "test" : "run";
      var aBpLines = Array.isArray(oSnap.breakpointLines) ? oSnap.breakpointLines : [];
      var bHasInlineBp = /\bBREAK-POINT\b/i.test(sCodeToRun);
      var bWantDebug = sAction === "run" && (this._bAuxDebugArmed || aBpLines.length > 0 || bHasInlineBp);

      var oSelInputs;
      var aSelKeys = Object.keys(this._mSelectionControls || {});
      if (!mOpts.forceSelectionScreen) {
        if (aSelKeys.length > 0) {
          oSelInputs = this._collectSelectionInputs();
        } else if (oSnap.screen && oSnap.screen.hasSelectionScreen && oSnap.screen.selectionValues && Object.keys(oSnap.screen.selectionValues).length > 0) {
          oSelInputs = oSnap.screen.selectionValues;
        }
      }

      // If this tab is the standalone Editor, immediately sync code & breakpoints to Main IDE
      if (this._sTarget === "editor") {
        windowBus.publishCommand("editor_sync", {
          activeFileId: oSnap.activeFileId || "",
          activeFileName: oSnap.activeFileName || "",
          code: sCodeToRun,
          breakpointLines: aBpLines
        });
      }

      // If breakpoints or /h Debug are active, ask Main IDE to start interactive stepping too
      if (bWantDebug && !mOpts.forceSelectionScreen) {
        windowBus.publishCommand("run_code", {
          activeFileId: oSnap.activeFileId || "",
          activeFileName: oSnap.activeFileName || "",
          code: sCodeToRun,
          breakpointLines: aBpLines,
          debugMode: Boolean(this._bAuxDebugArmed),
          selectionInputs: oSelInputs
        });
      }

      this._oAuxModel.setProperty("/isRunning", true);
      this._oAuxModel.setProperty("/runBtnText", "Ejecutando...");

      try {
        var oWbModel = this.getOwnerComponent() && this.getOwnerComponent().getModel("workbench");
        var aCdsViews = (oWbModel && oWbModel.getProperty("/cdsViews")) || [];
        var oData = abapBrowserRuntime.execute({
          action: sAction,
          code: sCodeToRun,
          database: oSnap.database,
          cdsViews: aCdsViews,
          repositorySources: Array.isArray(oSnap.repositorySources) ? oSnap.repositorySources : [],
          debugMode: bWantDebug,
          breakpointLines: aBpLines,
          selectionInputs: oSelInputs,
          skipSelectionScreen: mOpts.forceSelectionScreen ? false : undefined
        });

        this._iLocalRunCount += 1;
        var aOutLines = Array.isArray(oData.output) ? oData.output.slice() : [];
        var aErrors = Array.isArray(oData.errors) ? oData.errors : [];
        var aVars = Array.isArray(oData.variables) ? oData.variables : [];
        var nDur = oData.durationMs !== undefined ? oData.durationMs : 0;
        var nSteps = oData.stepsExecuted || 0;
        var oNewScreen = oData.screen || null;

        if (aErrors.length > 0) {
          aErrors.forEach(function (e) {
            aOutLines.push("[ERROR" + (e.line ? " línea " + e.line : "") + "] " + (e.message || "Error de ejecución"));
          });
        } else if (aOutLines.length === 0 && !(oNewScreen && oNewScreen.waitingForSelectionInput)) {
          aOutLines.push("[OpenABAP Runtime] Ejecución #" + this._iLocalRunCount + " OK en " + nDur + " ms (" + nSteps + " pasos, sy-subrc=" + (oData.sySubrc !== undefined ? oData.sySubrc : 0) + ").");
        }

        var sStatusText;
        if (oNewScreen && oNewScreen.waitingForSelectionInput) {
          sStatusText = "Pantalla de Selección (1000) abierta · Rellena los parámetros y pulsa Ejecutar (F8)";
        } else if (oData.success) {
          sStatusText = "Ejecución OK · " + nDur + " ms · " + nSteps + " pasos · " + formatClockNow();
        } else {
          sStatusText = "Ejecución con " + aErrors.length + " incidencia(s) · " + nDur + " ms · " + formatClockNow();
        }

        // Check if debug trace paused on a breakpoint
        var aTrace = Array.isArray(oData.debugTrace) ? oData.debugTrace : [];
        var oPausedStep = null;
        var iPausedIdx = -1;
        if (bWantDebug && aTrace.length > 0 && !(oNewScreen && oNewScreen.waitingForSelectionInput)) {
          if (this._bAuxDebugArmed) {
            iPausedIdx = 0;
            oPausedStep = aTrace[0];
          } else {
            for (var ti = 0; ti < aTrace.length; ti++) {
              if (aTrace[ti] && aTrace[ti].isBreakpoint) {
                iPausedIdx = ti;
                oPausedStep = aTrace[ti];
                break;
              }
            }
          }
        }

        var oDebugBlock = oPausedStep ? {
          active: true,
          stepIndex: iPausedIdx,
          totalSteps: aTrace.length,
          currentLine: oPausedStep.line || 0,
          currentStatement: oPausedStep.statement || "",
          currentEvent: oPausedStep.eventOrProc || "REPORT",
          callStack: oPausedStep.callStack || [],
          localVariables: oPausedStep.localVariables || [],
          globalVariables: oPausedStep.globalVariables || [],
          variables: (oPausedStep.localVariables || []).concat(oPausedStep.globalVariables || []),
          sy: oPausedStep.sy || { subrc: 0, tabix: 0, index: 0, dbcnt: 0, ucomm: "" }
        } : {
          active: false,
          stepIndex: 0,
          totalSteps: 0,
          currentLine: 0,
          currentStatement: "",
          currentEvent: "",
          callStack: [],
          localVariables: [],
          globalVariables: aVars,
          variables: aVars,
          sy: {
            subrc: oData.sySubrc !== undefined ? oData.sySubrc : 0,
            tabix: 0,
            index: 0,
            dbcnt: oData.syDbcnt !== undefined ? oData.syDbcnt : 0,
            ucomm: ""
          }
        };

        var oUpdated = Object.assign({}, oSnap, {
          updatedAt: new Date().toISOString(),
          code: sCodeToRun,
          breakpointLines: aBpLines,
          outputText: aOutLines.join("\n"),
          consoleStatusText: sStatusText,
          errors: aErrors,
          unitTests: Array.isArray(oData.unitTests) ? oData.unitTests : (oSnap.unitTests || []),
          lintIssues: Array.isArray(oData.lintIssues) ? oData.lintIssues : (oSnap.lintIssues || []),
          database: oData.databaseSnapshot || oSnap.database,
          screen: oNewScreen,
          selectionInputs: oSelInputs || oSnap.selectionInputs || {},
          debug: oDebugBlock
        });

        this._oSnapshot = oUpdated;
        this._applySnapshotToUi();
        // Broadcast to Main IDE + all sibling browser tabs!
        windowBus.publishSnapshot(oUpdated);

        if (oPausedStep) {
          MessageToast.show("Detenido en debug L" + oPausedStep.line + " — variables sincronizadas en todas las pestañas");
        } else if (oNewScreen && oNewScreen.waitingForSelectionInput) {
          MessageToast.show("Pantalla de Selección (1000) lista — pulsa Ejecutar (F8)");
        } else if (oData.success) {
          MessageToast.show("Ejecución completada en " + nDur + " ms (" + nSteps + " pasos)");
        } else {
          MessageToast.show("Ejecución finalizada con " + aErrors.length + " incidencia(s)");
        }
      } catch (err) {
        MessageToast.show("Error al ejecutar: " + (err && err.message ? err.message : "fallo inesperado"));
      } finally {
        this._oAuxModel.setProperty("/isRunning", false);
        this._oAuxModel.setProperty("/runBtnText", "Ejecutar (F8)");
      }
    }
  });
});
