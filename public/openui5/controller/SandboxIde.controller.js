sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "sap/m/MessageBox",
  "sap/m/Dialog",
  "sap/m/Button",
  "sap/m/Link",
  "sap/m/VBox",
  "sap/m/HBox",
  "sap/m/Label",
  "sap/m/Input",
  "sap/m/TextArea",
  "sap/m/Select",
  "sap/m/ComboBox",
  "sap/m/CheckBox",
  "sap/m/RadioButton",
  "sap/m/Text",
  "sap/m/Title",
  "sap/m/Panel",
  "sap/m/MessageStrip",
  "sap/m/Table",
  "sap/m/Column",
  "sap/m/ColumnListItem",
  "sap/m/SearchField",
  "sap/m/OverflowToolbar",
  "sap/m/ToolbarSpacer",
  "sap/m/ObjectStatus",
  "sap/ui/core/Item",
  "openabap/lab/model/formatter",
  "openabap/lab/model/repositoryDb",
  "openabap/lab/model/initialData",
  "openabap/lab/model/abapBrowserRuntime",
  "openabap/lab/model/windowBus",
  "openabap/lab/model/apiClient"
], function (
  Controller,
  MessageToast,
  MessageBox,
  Dialog,
  Button,
  Link,
  VBox,
  HBox,
  Label,
  Input,
  TextArea,
  Select,
  ComboBox,
  CheckBox,
  RadioButton,
  Text,
  Title,
  Panel,
  MessageStrip,
  Table,
  Column,
  ColumnListItem,
  SearchField,
  OverflowToolbar,
  ToolbarSpacer,
  ObjectStatus,
  Item,
  formatter,
  repositoryDb,
  initialData,
  abapBrowserRuntime,
  windowBus,
  apiClient
) {
  "use strict";

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  return Controller.extend("openabap.lab.controller.SandboxIde", {
    formatter: formatter,

    onInit: function () {
      this._bSuppressLiveChange = false;
      this._iSuppressTimer = null;
      this._bTreeInitiallyExpanded = false;
      this._oNewObjectDialog = null;
      this._oTableInspectDialog = null;
      this._oHiddenFileInput = null;

      // /h Interactive Debugger & Ace Editor marker state
      this._bEditorDelegateAttached = false;
      this._iAceDebugMarkerId = null;
      this._aAceBpMarkerIds = [];
      this._iAceDebugLineGutterRow = null;
      this._oDebugSession = null;

      // Clean-Room Educational Screen state
      this._mSelectionControls = {};
      this._oLastScreenState = (initialData && initialData.initialRun && initialData.initialRun.screen) ? initialData.initialRun.screen : null;

      this._fnKeyDown = this._onGlobalKeyDown.bind(this);
      document.addEventListener("keydown", this._fnKeyDown, true);

      // Hydrate saved & custom objects from IndexedDB (non-blocking)
      this._hydrateFromIndexedDb();
    },

    onAfterRendering: function () {
      var oModel = this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var oTree = this.byId("objectNavigatorTree");
      if (oTree && !this._bTreeInitiallyExpanded) {
        this._bTreeInitiallyExpanded = true;
        setTimeout(function () {
          if (oTree.expandToLevel) {
            oTree.expandToLevel(2);
          }
          var sActiveId = oModel.getProperty("/activeFileId");
          if (sActiveId) {
            this._syncTreeSelection(sActiveId);
          }
          this._syncPopoutSnapshot();
        }.bind(this), 40);
      } else {
        var sId = oModel.getProperty("/activeFileId");
        if (sId) {
          this._syncTreeSelection(sId);
        }
      }

      // Bind Ace Editor gutter clicks for interactive breakpoints & active line highlight
      this._refreshBreakpointText();
      this._updateFilteredVariables();

      var oCodeEditor = this.byId("abapCodeEditor");
      if (oCodeEditor && !this._bEditorDelegateAttached) {
        this._bEditorDelegateAttached = true;
        oCodeEditor.addEventDelegate({
          onAfterRendering: function () {
            this._bindAceDebuggerHooks();
            setTimeout(this._bindAceDebuggerHooks.bind(this), 60);
          }.bind(this)
        });
      }
      this._bindAceDebuggerHooks();
      setTimeout(this._bindAceDebuggerHooks.bind(this), 160);
    },

    onExit: function () {
      if (this._iSuppressTimer) {
        clearTimeout(this._iSuppressTimer);
        this._iSuppressTimer = null;
      }
      if (this._iCodeSyncTimer) {
        clearTimeout(this._iCodeSyncTimer);
        this._iCodeSyncTimer = null;
      }
      if (this._fnKeyDown) {
        document.removeEventListener("keydown", this._fnKeyDown, true);
        this._fnKeyDown = null;
      }
      if (this._oNewObjectDialog) {
        this._oNewObjectDialog.destroy();
        this._oNewObjectDialog = null;
      }
      if (this._oTableInspectDialog) {
        this._oTableInspectDialog.destroy();
        this._oTableInspectDialog = null;
      }
      if (this._oHiddenFileInput && this._oHiddenFileInput.parentNode) {
        this._oHiddenFileInput.parentNode.removeChild(this._oHiddenFileInput);
        this._oHiddenFileInput = null;
      }
    },

    _getBuiltinExamples: function () {
      return deepClone((initialData && initialData.examples) || []).map(function (f) {
        var oNorm = repositoryDb.normalizeObject(f);
        oNorm.storage = "builtin";
        oNorm.custom = false;
        return oNorm;
      });
    },

    _updateStorageStatus: function (aFiles) {
      var oModel = this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var iSaved = (aFiles || []).filter(function (f) { return f.storage === "indexeddb"; }).length;
      oModel.setProperty("/savedCount", iSaved);
      if (repositoryDb.isUsingMemoryFallback()) {
        oModel.setProperty("/storageModeText", "Memoria sesión (" + iSaved + " guard.)");
        oModel.setProperty("/storageModeState", "Warning");
      } else {
        oModel.setProperty("/storageModeText", iSaved > 0 ? ("IndexedDB (" + iSaved + " guard.)") : "IndexedDB activo");
        oModel.setProperty("/storageModeState", "Success");
      }
    },

    _rebuildRepoTree: function (bExpand) {
      var oModel = this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var aFiles = oModel.getProperty("/files") || [];
      var sQuery = oModel.getProperty("/treeSearchQuery") || "";
      var sDirtyId = oModel.getProperty("/isDirty") ? oModel.getProperty("/activeFileId") : "";
      var aTree = repositoryDb.buildStandardTree(aFiles, sQuery, sDirtyId);
      oModel.setProperty("/repoTree", aTree);
      this._updateStorageStatus(aFiles);

      var oTree = this.byId("objectNavigatorTree");
      if (oTree) {
        setTimeout(function () {
          if (bExpand && oTree.expandToLevel) {
            oTree.expandToLevel(2);
          }
          var sActiveId = oModel.getProperty("/activeFileId");
          if (sActiveId) {
            this._syncTreeSelection(sActiveId);
          }
        }.bind(this), 30);
      }
    },

    _hydrateFromIndexedDb: function () {
      var that = this;
      repositoryDb.getAllObjects().then(function (aStored) {
        var oModel = that.getView() && that.getView().getModel("sandbox");
        if (!oModel) { return; }

        var aBuiltins = that._getBuiltinExamples();
        var aMerged = repositoryDb.mergeWithBuiltins(aBuiltins, aStored || []);
        var sCurrentActiveId = oModel.getProperty("/activeFileId");
        var oActive = aMerged.find(function (f) { return f.id === sCurrentActiveId; }) || aMerged[0];

        oModel.setProperty("/files", aMerged);
        that._rebuildRepoTree(true);

        if (oActive && oActive.storage === "indexeddb") {
          that._activateFileObject(oActive);
        }
      });
    },

    _onGlobalKeyDown: function (oEvent) {
      var oModel = this.getView() && this.getView().getModel("sandbox");
      if (!oModel) { return; }

      // Escape -> Restore split view if Inspector panel is maximized
      if (oEvent.key === "Escape" && oModel.getProperty("/inspectorMaximized")) {
        oEvent.preventDefault();
        this._setInspectorMaximized(false);
        return;
      }

      // Ctrl+S / Cmd+S -> Save active program to IndexedDB
      if ((oEvent.ctrlKey || oEvent.metaKey) && String(oEvent.key || "").toLowerCase() === "s") {
        oEvent.preventDefault();
        oEvent.stopPropagation();
        this.onSaveActiveToIndexedDb();
        return;
      }

      // F9 -> Toggle breakpoint on current cursor line in the ABAP editor
      if (oEvent.key === "F9") {
        oEvent.preventDefault();
        oEvent.stopPropagation();
        this.onToggleBreakpointAtCursor();
        return;
      }

      // When /h Interactive Debugger is active, F5/F6/F7/F8 control stepping
      if (oModel.getProperty("/debugActive")) {
        if (oEvent.key === "F5") {
          oEvent.preventDefault();
          oEvent.stopPropagation();
          this.onDebugStepInto();
          return;
        }
        if (oEvent.key === "F6") {
          oEvent.preventDefault();
          oEvent.stopPropagation();
          this.onDebugStepOver();
          return;
        }
        if (oEvent.key === "F7") {
          oEvent.preventDefault();
          oEvent.stopPropagation();
          this.onDebugStepOut();
          return;
        }
        if (oEvent.key === "F8") {
          oEvent.preventDefault();
          oEvent.stopPropagation();
          this.onDebugContinue();
          return;
        }
      }

      // F8 / Ctrl+Enter -> Submit Selection Screen (if waiting) or Run ABAP program
      var bIsRunShortcut = oEvent.key === "F8" || ((oEvent.ctrlKey || oEvent.metaKey) && oEvent.key === "Enter");
      if (!bIsRunShortcut) { return; }
      if (oModel.getProperty("/busy")) { return; }
      oEvent.preventDefault();
      oEvent.stopPropagation();
      if (
        oModel.getProperty("/screenWaitingForInput") &&
        oModel.getProperty("/activeInspectorTab") === "screen" &&
        !oModel.getProperty("/isDirty")
      ) {
        this.onSubmitSelectionScreen();
      } else {
        this.onRunCode();
      }
    },

    _setEditorSourceSafely: function (sCode) {
      var oModel = this.getView().getModel("sandbox");
      var sNormalized = sCode || "";
      if (this._iSuppressTimer) {
        clearTimeout(this._iSuppressTimer);
      }
      this._bSuppressLiveChange = true;
      oModel.setProperty("/activeCode", sNormalized);
      oModel.setProperty("/editorSourceCode", sNormalized);
      oModel.setProperty("/lineCount", sNormalized ? sNormalized.split("\n").length : 0);

      var oEditor = this.byId("abapCodeEditor");
      if (oEditor && oEditor.getValue && oEditor.getValue() !== sNormalized) {
        oEditor.setValue(sNormalized);
      }

      this._iSuppressTimer = setTimeout(function () {
        this._bSuppressLiveChange = false;
        this._iSuppressTimer = null;
      }.bind(this), 200);
    },

    _syncTreeSelection: function (sFileId) {
      var oTree = this.byId("objectNavigatorTree");
      if (!oTree || !sFileId) { return; }
      setTimeout(function () {
        var aItems = oTree.getItems();
        for (var i = 0; i < aItems.length; i++) {
          var oCtx = aItems[i].getBindingContext("sandbox");
          if (oCtx && oCtx.getProperty("isLeaf") && oCtx.getProperty("fileId") === sFileId) {
            oTree.setSelectedItem(aItems[i], true);
            break;
          }
        }
      }, 0);
    },

    _activateFileObject: function (oFile) {
      if (!oFile) { return; }
      var oModel = this.getView().getModel("sandbox");
      var oNorm = repositoryDb.normalizeObject(oFile);
      var sCode = oNorm.code || "";

      oModel.setProperty("/activeFileId", oNorm.id);
      oModel.setProperty("/activeFileName", oNorm.name);
      oModel.setProperty("/activeFileDescription", oNorm.description || "");
      oModel.setProperty("/activePackageName", oNorm.packageName || "$TMP");
      oModel.setProperty("/activeObjectType", oNorm.objectType || "PROG");
      oModel.setProperty("/activeStorage", oNorm.storage || "builtin");
      oModel.setProperty("/activeIsCustom", Boolean(oNorm.custom));
      oModel.setProperty("/isDirty", false);
      oModel.setProperty("/cliMessage", "");

      // Reset active debug session and selection screen state when switching files
      this._clearActiveDebugSession(false);
      this._resetScreenState();
      oModel.setProperty("/breakpointLines", []);
      this._refreshBreakpointText();

      this._setEditorSourceSafely(sCode);
      this._syncTreeSelection(oNorm.id);
      setTimeout(this._syncAceMarkers.bind(this), 60);
    },

    _handleTreeNodeClick: function (oItem) {
      if (!oItem) { return; }
      var oCtx = oItem.getBindingContext("sandbox");
      if (!oCtx) { return; }
      var oNode = oCtx.getObject();
      if (!oNode) { return; }

      if (!oNode.isLeaf) {
        // Toggle expand/collapse for Package and Object Type folder nodes
        var oTree = this.byId("objectNavigatorTree");
        if (oTree) {
          var iIdx = oTree.indexOfItem(oItem);
          if (iIdx >= 0) {
            if (oItem.getExpanded && oItem.getExpanded()) {
              oTree.collapse(iIdx);
            } else {
              oTree.expand(iIdx);
            }
          }
        }
        return;
      }

      var oModel = this.getView().getModel("sandbox");
      var aFiles = oModel.getProperty("/files") || [];
      var oFound = aFiles.find(function (f) { return f.id === oNode.fileId; });
      if (oFound) {
        this._activateFileObject(oFound);
      }
    },

    onTreeSelectionChange: function (oEvent) {
      this._handleTreeNodeClick(oEvent.getParameter("listItem"));
    },

    onTreeItemPress: function (oEvent) {
      this._handleTreeNodeClick(oEvent.getParameter("listItem"));
    },

    onTreeSearch: function (oEvent) {
      var sQuery = oEvent.getParameter("newValue");
      if (sQuery === undefined) {
        sQuery = oEvent.getParameter("query") || "";
      }
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/treeSearchQuery", sQuery);
      this._rebuildRepoTree(true);
    },

    onExpandAllTree: function () {
      var oTree = this.byId("objectNavigatorTree");
      if (oTree && oTree.expandToLevel) {
        oTree.expandToLevel(2);
      }
    },

    onCollapseAllTree: function () {
      var oTree = this.byId("objectNavigatorTree");
      if (oTree && oTree.collapseAll) {
        oTree.collapseAll();
      }
    },

    onCodeLiveChange: function (oEvent) {
      if (this._bSuppressLiveChange) {
        return;
      }
      var oEditor = this.byId("abapCodeEditor");
      var oDom = oEditor && oEditor.getDomRef();
      if (!oDom || !document.activeElement || !oDom.contains(document.activeElement)) {
        return;
      }

      var sVal = oEvent.getParameter("value");
      if (typeof sVal !== "string") { return; }

      var oModel = this.getView().getModel("sandbox");
      var sActiveId = oModel.getProperty("/activeFileId");
      var aFiles = oModel.getProperty("/files") || [];

      oModel.setProperty("/activeCode", sVal);
      oModel.setProperty("/lineCount", sVal.split("\n").length);
      if (!oModel.getProperty("/isDirty")) {
        oModel.setProperty("/isDirty", true);
      }

      for (var i = 0; i < aFiles.length; i++) {
        if (aFiles[i].id === sActiveId) {
          aFiles[i].code = sVal;
          break;
        }
      }
      this._refreshBreakpointText();
      this._syncAceMarkers();

      if (this._iCodeSyncTimer) { clearTimeout(this._iCodeSyncTimer); }
      this._iCodeSyncTimer = setTimeout(function () {
        this._syncPopoutSnapshot(false);
      }.bind(this), 320);
    },

    // =========================================================================
    // SE80 Standard Object Creation Dialog (PROG, CLAS, INTF, INCL, FUGR)
    // =========================================================================
    onOpenNewObjectDialog: function () {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = oModel.getProperty("/files") || [];
      var aPackages = repositoryDb.getAvailablePackages(aFiles);
      var that = this;

      if (this._oNewObjectDialog) {
        this._oNewObjectDialog.destroy();
        this._oNewObjectDialog = null;
      }

      var iSeq = aFiles.length + 1;
      var oTypeSelect = new Select({
        width: "100%",
        selectedKey: "PROG",
        items: [
          new Item({ key: "PROG", text: "PROG — Programa / Report (Z_*, Y_*)" }),
          new Item({ key: "CLAS", text: "CLAS — Clase Global (ZCL_*, YCL_*)" }),
          new Item({ key: "INTF", text: "INTF — Interfaz Global (ZIF_*, YIF_*)" }),
          new Item({ key: "INCL", text: "INCL — Include / Subrutinas (Z_INC_*)" }),
          new Item({ key: "FUGR", text: "FUGR — Grupo de Funciones (ZFG_*)" })
        ]
      });

      var oPkgCombo = new ComboBox({
        width: "100%",
        value: oModel.getProperty("/activePackageName") || "$TMP",
        placeholder: "$TMP o paquete Z* (ej. ZLAB_CUSTOM)",
        items: aPackages.map(function (p) {
          return new Item({ key: p.key, text: p.key, additionalText: p.text });
        })
      });

      var oNameInput = new Input({
        width: "100%",
        value: "Z_PROG_" + iSeq,
        placeholder: "Ej.: Z_MI_PROGRAMA o ZCL_MI_SERVICIO"
      });

      var oTitleInput = new Input({
        width: "100%",
        value: "Programa personalizado " + iSeq,
        placeholder: "Descripción funcional del objeto"
      });

      var oValidationText = new Text({
        text: "Estándar de nombres: prefijo Z* o Y* (máx. 30 caracteres) y paquete $TMP o Z*."
      }).addStyleClass("sapUiTinyMarginTop");

      oTypeSelect.attachChange(function () {
        var sType = oTypeSelect.getSelectedKey();
        var oMeta = repositoryDb.OBJECT_TYPE_META[sType] || repositoryDb.OBJECT_TYPE_META.PROG;
        var sCurrent = (oNameInput.getValue() || "").trim().toUpperCase();
        // Auto-suggest standard prefix if user hasn't customized away from auto-generated names
        if (/^(Z_|ZCL_|ZIF_|Z_INC_|ZFG_)[A-Z0-9_]*$/.test(sCurrent)) {
          var sSuffix = sType === "CLAS" ? ("SERVICIO_" + iSeq)
            : sType === "INTF" ? ("CONTRATO_" + iSeq)
              : sType === "INCL" ? ("UTIL_" + iSeq)
                : sType === "FUGR" ? ("GRUPO_" + iSeq)
                  : ("PROG_" + iSeq);
          oNameInput.setValue(oMeta.defaultPrefix + sSuffix);
        }
      });

      this._oNewObjectDialog = new Dialog({
        title: "Crear Objeto de Repositorio (Estándar SE80)",
        contentWidth: "460px",
        content: [
          new VBox({
            items: [
              new Label({ text: "Tipo de Objeto (SE80 / ADT)", required: true }),
              oTypeSelect,
              new Label({ text: "Paquete (Package)", required: true }).addStyleClass("sapUiSmallMarginTop"),
              oPkgCombo,
              new Label({ text: "Nombre Técnico (Z* / Y*)", required: true }).addStyleClass("sapUiSmallMarginTop"),
              oNameInput,
              new Label({ text: "Descripción breve" }).addStyleClass("sapUiSmallMarginTop"),
              oTitleInput,
              oValidationText
            ]
          }).addStyleClass("sapUiSmallMargin")
        ],
        beginButton: new Button({
          text: "Crear y guardar en IndexedDB",
          type: "Emphasized",
          icon: "sap-icon://save",
          press: function () {
            var sType = oTypeSelect.getSelectedKey() || "PROG";
            var sPkgRaw = (oPkgCombo.getSelectedKey() || oPkgCombo.getValue() || "$TMP").trim().toUpperCase();
            var sTechRaw = (oNameInput.getValue() || "").trim().replace(/\.abap$/i, "").toUpperCase();
            var sDesc = (oTitleInput.getValue() || "").trim() || ("Objeto " + sTechRaw);

            if (!repositoryDb.validatePackageName(sPkgRaw)) {
              MessageToast.show("El paquete debe ser $TMP o comenzar por Z/Y (ej. ZLAB_CUSTOM).");
              return;
            }
            if (!repositoryDb.validateTechName(sTechRaw)) {
              MessageToast.show("El nombre técnico debe empezar por Z o Y (letras, números y _, máx. 30).");
              return;
            }

            var sFileName = sTechRaw.toLowerCase() + ".abap";
            var aCurrentFiles = (oModel.getProperty("/files") || []).slice();
            var bExists = aCurrentFiles.some(function (f) {
              return f.name.toLowerCase() === sFileName && f.packageName === sPkgRaw;
            });
            if (bExists) {
              MessageToast.show("Ya existe " + sFileName + " en el paquete " + sPkgRaw + ".");
              return;
            }

            var sCode = repositoryDb.createTemplateForType(sType, sTechRaw, sPkgRaw, sDesc);
            var oNewFile = repositoryDb.normalizeObject({
              id: "idb-" + Date.now() + "-" + sTechRaw.toLowerCase(),
              name: sFileName,
              title: sDesc,
              category: "Personalizado",
              packageName: sPkgRaw,
              objectType: sType,
              description: (repositoryDb.OBJECT_TYPE_META[sType] ? repositoryDb.OBJECT_TYPE_META[sType].singularLabel : sType) + " — " + sDesc,
              code: sCode,
              storage: "indexeddb",
              custom: true
            });

            repositoryDb.saveObject(oNewFile).then(function (oSaved) {
              aCurrentFiles.push(oSaved);
              oModel.setProperty("/files", aCurrentFiles);
              that._activateFileObject(oSaved);
              that._rebuildRepoTree(true);
              oModel.setProperty(
                "/cliMessage",
                "Objeto " + oSaved.techName + " (" + oSaved.objectType + ") creado en paquete " + oSaved.packageName + " y guardado en IndexedDB."
              );
              MessageToast.show("Objeto guardado en IndexedDB: " + oSaved.name);
              that._oNewObjectDialog.close();
            });
          }
        }),
        endButton: new Button({
          text: "Cancelar",
          press: function () {
            that._oNewObjectDialog.close();
          }
        })
      });

      this.getView().addDependent(this._oNewObjectDialog);
      this._oNewObjectDialog.open();
    },

    // =========================================================================
    // Persist Active Object to Browser IndexedDB
    // =========================================================================
    onSaveActiveToIndexedDb: function () {
      var oModel = this.getView().getModel("sandbox");
      var sActiveId = oModel.getProperty("/activeFileId");
      var aFiles = (oModel.getProperty("/files") || []).slice();
      var sCurrentCode = this._getCurrentCode();
      var that = this;

      var iIdx = -1;
      for (var i = 0; i < aFiles.length; i++) {
        if (aFiles[i].id === sActiveId) {
          iIdx = i;
          break;
        }
      }
      if (iIdx === -1) {
        MessageToast.show("No hay ningún programa activo para guardar.");
        return;
      }

      var oTarget = deepClone(aFiles[iIdx]);
      oTarget.code = sCurrentCode;
      oTarget.storage = "indexeddb";

      repositoryDb.saveObject(oTarget).then(function (oSaved) {
        aFiles[iIdx] = oSaved;
        oModel.setProperty("/files", aFiles);
        oModel.setProperty("/activeStorage", "indexeddb");
        oModel.setProperty("/isDirty", false);
        that._rebuildRepoTree(false);
        oModel.setProperty(
          "/cliMessage",
          "Guardado en IndexedDB: " + oSaved.packageName + " / " + oSaved.objectType + " / " + oSaved.name + " (" + that._formatClockNow() + ")."
        );
        MessageToast.show("Guardado en IndexedDB: " + oSaved.name);
      }).catch(function (err) {
        oModel.setProperty("/cliMessage", "Error al guardar en IndexedDB: " + String(err));
        MessageToast.show("Error al guardar en IndexedDB");
      });
    },

    // =========================================================================
    // Delete Custom Object or Revert Built-in Override in IndexedDB
    // =========================================================================
    onDeleteOrRevertActiveObject: function () {
      var oModel = this.getView().getModel("sandbox");
      var sActiveId = oModel.getProperty("/activeFileId");
      var sActiveName = oModel.getProperty("/activeFileName");
      var bIsCustom = Boolean(oModel.getProperty("/activeIsCustom"));
      var that = this;

      var sConfirmMsg = bIsCustom
        ? ("¿Eliminar el objeto personalizado " + sActiveName + " de la memoria IndexedDB?")
        : ("¿Descartar los cambios guardados en IndexedDB para " + sActiveName + " y restaurar la versión original?");

      MessageBox.confirm(sConfirmMsg, {
        title: bIsCustom ? "Eliminar objeto" : "Restaurar objeto original",
        emphasizedAction: MessageBox.Action.OK,
        onClose: function (sAction) {
          if (sAction !== MessageBox.Action.OK) { return; }

          repositoryDb.deleteObject(sActiveId).then(function () {
            var aFiles = (oModel.getProperty("/files") || []).slice();
            if (bIsCustom) {
              aFiles = aFiles.filter(function (f) { return f.id !== sActiveId; });
              oModel.setProperty("/files", aFiles);
              if (aFiles.length > 0) {
                that._activateFileObject(aFiles[0]);
              }
              that._rebuildRepoTree(true);
              oModel.setProperty("/cliMessage", "Objeto " + sActiveName + " eliminado de IndexedDB.");
              MessageToast.show("Objeto eliminado: " + sActiveName);
            } else {
              var aBuiltins = that._getBuiltinExamples();
              var oOriginal = aBuiltins.find(function (b) { return b.id === sActiveId; });
              if (oOriginal) {
                for (var i = 0; i < aFiles.length; i++) {
                  if (aFiles[i].id === sActiveId) {
                    aFiles[i] = oOriginal;
                    break;
                  }
                }
                oModel.setProperty("/files", aFiles);
                that._activateFileObject(oOriginal);
                that._rebuildRepoTree(false);
                oModel.setProperty("/cliMessage", "Objeto " + sActiveName + " restaurado a su versión original.");
                MessageToast.show("Versión original restaurada");
              }
            }
          });
        }
      });
    },

    // =========================================================================
    // Download Active .abap, Current Package .json, or Full SE80 Repository .json
    // =========================================================================
    _triggerBlobDownload: function (sFileName, sContent, sMimeType) {
      var sSafeName = String(sFileName || "openabap-file.txt").replace(/[^a-zA-Z0-9._-]/g, "_");
      var oBlob = new Blob([sContent], { type: sMimeType || "text/plain;charset=utf-8" });
      var sUrl = URL.createObjectURL(oBlob);
      var oLink = document.createElement("a");
      oLink.href = sUrl;
      oLink.download = sSafeName;
      document.body.appendChild(oLink);
      oLink.click();
      document.body.removeChild(oLink);
      setTimeout(function () {
        URL.revokeObjectURL(sUrl);
      }, 250);
    },

    onDownloadMenuSelect: function (oEvent) {
      var oItem = oEvent.getParameter("item");
      var sKey = oItem ? oItem.getKey() : "file";
      this.downloadByMode(sKey);
    },

    downloadByMode: function (sKey) {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = (oModel.getProperty("/files") || []).slice();
      var sActiveId = oModel.getProperty("/activeFileId");
      var sCurrentCode = this._getCurrentCode();

      // Ensure active editor edits are reflected in the downloaded content
      for (var i = 0; i < aFiles.length; i++) {
        if (aFiles[i].id === sActiveId) {
          aFiles[i] = Object.assign({}, aFiles[i], { code: sCurrentCode });
          break;
        }
      }

      if (sKey === "file") {
        var oActive = aFiles.find(function (f) { return f.id === sActiveId; });
        if (!oActive) {
          MessageToast.show("No hay ningún programa activo.");
          return;
        }
        var sAbapSource = repositoryDb.serializeAbapDownload(oActive);
        this._triggerBlobDownload(oActive.name, sAbapSource, "text/plain;charset=utf-8");
        oModel.setProperty(
          "/cliMessage",
          "Descargado " + oActive.name + " con metadatos SE80 (@openabap-package: " + oActive.packageName + ", @openabap-type: " + oActive.objectType + ")."
        );
        MessageToast.show("Programa descargado: " + oActive.name);
        return;
      }

      if (sKey === "package") {
        var sPkg = oModel.getProperty("/activePackageName") || "$TMP";
        var oPkgBundle = repositoryDb.serializeRepositoryJson(aFiles, sPkg);
        var sPkgFile = "openabap-package-" + sPkg.toLowerCase().replace(/[^a-z0-9_-]/g, "") + ".json";
        this._triggerBlobDownload(sPkgFile, JSON.stringify(oPkgBundle, null, 2), "application/json;charset=utf-8");
        oModel.setProperty(
          "/cliMessage",
          "Paquete " + sPkg + " descargado (" + oPkgBundle.objects.length + " objetos) en " + sPkgFile + "."
        );
        MessageToast.show("Paquete " + sPkg + " descargado");
        return;
      }

      if (sKey === "abapgit") {
        var oWbModel = this.getOwnerComponent().getModel("workbench");
        var aCds = (oWbModel && oWbModel.getProperty("/cdsViews")) || [];
        var oZip = repositoryDb.buildAbapGitZip(aFiles, null, aCds);
        this._triggerBlobDownload("openabap-abapgit-repo.zip", oZip.bytes, "application/zip");
        oModel.setProperty(
          "/cliMessage",
          "Exportación compatible con abapGit generada (" + oZip.fileCount + " archivos: .abapgit.xml, src/*.abap y vistas Open CDS) en openabap-abapgit-repo.zip."
        );
        MessageToast.show("ZIP abapGit descargado (" + oZip.fileCount + " archivos)");
        return;
      }

      // Full SE80 repository JSON
      var oRepoBundle = repositoryDb.serializeRepositoryJson(aFiles, null);
      this._triggerBlobDownload("openabap-repository-se80.json", JSON.stringify(oRepoBundle, null, 2), "application/json;charset=utf-8");
      oModel.setProperty(
        "/cliMessage",
        "Repositorio SE80 completo descargado (" + oRepoBundle.objects.length + " objetos organizados por paquete y tipo)."
      );
      MessageToast.show("Repositorio SE80 descargado");
    },

    // =========================================================================
    // Upload .abap / .txt / .json Files into IndexedDB & SE80 Navigator
    // =========================================================================
    onTriggerUploadFiles: function () {
      var that = this;
      if (!this._oHiddenFileInput) {
        var oInput = document.createElement("input");
        oInput.type = "file";
        oInput.accept = ".abap,.txt,.json";
        oInput.multiple = true;
        oInput.style.display = "none";
        oInput.addEventListener("change", function (oEv) {
          var oFiles = oEv.target && oEv.target.files;
          if (oFiles && oFiles.length > 0) {
            that._processUploadedFiles(Array.prototype.slice.call(oFiles));
          }
          oInput.value = "";
        });
        document.body.appendChild(oInput);
        this._oHiddenFileInput = oInput;
      }
      this._oHiddenFileInput.click();
    },

    _readFileAsText: function (oBrowserFile) {
      return new Promise(function (resolve, reject) {
        if (oBrowserFile.size > repositoryDb.MAX_UPLOAD_BYTES) {
          reject(new Error("El archivo " + oBrowserFile.name + " supera el máximo de 512 KB."));
          return;
        }
        var oReader = new FileReader();
        oReader.onload = function () {
          resolve({ name: oBrowserFile.name, text: String(oReader.result || "") });
        };
        oReader.onerror = function () {
          reject(new Error("No se pudo leer el archivo " + oBrowserFile.name));
        };
        oReader.readAsText(oBrowserFile, "UTF-8");
      });
    },

    _processUploadedFiles: function (aBrowserFiles) {
      var oModel = this.getView().getModel("sandbox");
      var that = this;

      Promise.all(aBrowserFiles.map(function (f) { return that._readFileAsText(f); }))
        .then(function (aContents) {
          var aImportedAll = [];
          aContents.forEach(function (oItem) {
            var aParsed = repositoryDb.parseUploadedFile(oItem.name, oItem.text);
            aImportedAll = aImportedAll.concat(aParsed);
          });

          if (aImportedAll.length === 0) {
            MessageToast.show("No se encontraron programas ABAP válidos en los archivos subidos.");
            return;
          }

          return repositoryDb.saveMany(aImportedAll).then(function (aSavedList) {
            var aExisting = (oModel.getProperty("/files") || []).slice();
            aSavedList.forEach(function (oSaved) {
              var iMatch = -1;
              for (var i = 0; i < aExisting.length; i++) {
                if (
                  aExisting[i].id === oSaved.id ||
                  (aExisting[i].name === oSaved.name && aExisting[i].packageName === oSaved.packageName)
                ) {
                  iMatch = i;
                  break;
                }
              }
              if (iMatch >= 0) {
                oSaved.id = aExisting[iMatch].id;
                oSaved.custom = aExisting[iMatch].custom;
                aExisting[iMatch] = oSaved;
              } else {
                aExisting.push(oSaved);
              }
            });

            oModel.setProperty("/files", aExisting);
            that._activateFileObject(aSavedList[0]);
            that._rebuildRepoTree(true);

            var aSummary = aSavedList.slice(0, 3).map(function (s) {
              return s.packageName + "/" + s.objectType + "/" + s.name;
            });
            oModel.setProperty(
              "/cliMessage",
              "Subida completada (" + aSavedList.length + " objeto(s) guardados en IndexedDB): " +
              aSummary.join(", ") + (aSavedList.length > 3 ? "..." : "")
            );
            MessageToast.show(aSavedList.length + " objeto(s) importados a IndexedDB");
          });
        })
        .catch(function (err) {
          var sErr = err && err.message ? err.message : String(err);
          oModel.setProperty("/cliMessage", "Error al subir archivos: " + sErr);
          MessageBox.error(sErr, { title: "Error de importación" });
        });
    },

    // =========================================================================
    // Classic OK-Code Bar (/h, /hoff, /o, /n) & Ace Editor Breakpoints
    // =========================================================================
    onOkCodeSubmit: function () {
      var oModel = this.getView().getModel("sandbox");
      var sRaw = String(oModel.getProperty("/okCode") || "").trim();
      var sCmd = sRaw.toLowerCase();
      oModel.setProperty("/okCode", "");

      if (!sCmd) { return; }

      if (sCmd === "/h") {
        oModel.setProperty("/debugArmed", true);
        oModel.setProperty(
          "/cliMessage",
          "Modo /h ACTIVADO: pulsa 'run' (F8) o 'Ejecutar (F8)' en Pantalla de Selección para iniciar la depuración paso a paso (F5/F6/F7/F8)."
        );
        MessageToast.show("Depuración /h activada");
        return;
      }

      if (sCmd === "/hoff") {
        oModel.setProperty("/debugArmed", false);
        if (oModel.getProperty("/debugActive")) {
          this._clearActiveDebugSession(false);
        }
        oModel.setProperty("/cliMessage", "Modo /h desactivado.");
        MessageToast.show("Depuración /h desactivada");
        return;
      }

      if (sCmd === "/o") {
        oModel.setProperty("/activeInspectorTab", "screen");
        MessageToast.show("Vista Pantalla / Listado abierta");
        return;
      }

      if (sCmd === "/n") {
        this._clearActiveDebugSession(false);
        oModel.setProperty("/activeInspectorTab", "console");
        oModel.setProperty("/cliMessage", "Sesión reiniciada (/n).");
        MessageToast.show("Sesión reiniciada (/n)");
        return;
      }

      // Quick jump: /n<file_substring> or /o<file_substring>
      if (sCmd.indexOf("/n") === 0 || sCmd.indexOf("/o") === 0) {
        var sTarget = sCmd.slice(2).trim();
        var aFiles = oModel.getProperty("/files") || [];
        var oMatch = aFiles.find(function (f) {
          return (
            String(f.name || "").toLowerCase().indexOf(sTarget) !== -1 ||
            String(f.id || "").toLowerCase().indexOf(sTarget) !== -1
          );
        });
        if (oMatch) {
          this._activateFileObject(oMatch);
          oModel.setProperty("/cliMessage", "Objeto abierto vía comando " + sRaw + ": " + oMatch.name);
          MessageToast.show("Abierto: " + oMatch.name);
          return;
        }
      }

      oModel.setProperty(
        "/cliMessage",
        "Comando '" + sRaw + "' no reconocido. Comandos educativos soportados: /h (activar debug), /hoff (desactivar), /o (Pantalla/Listado), /n (reiniciar vista)."
      );
      MessageToast.show("Usa /h, /hoff, /o o /n");
    },

    onToggleDebugArmed: function (oEvent) {
      var bPressed = Boolean(oEvent.getParameter("pressed"));
      this._setDebugArmedState(bPressed);
    },

    toggleDebugArmedFromMenu: function () {
      var oModel = this.getView().getModel("sandbox");
      this._setDebugArmedState(!Boolean(oModel.getProperty("/debugArmed")));
    },

    _setDebugArmedState: function (bPressed) {
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/debugArmed", bPressed);
      if (bPressed) {
        oModel.setProperty(
          "/cliMessage",
          "Depuración /h activada: la próxima ejecución (run / F8) se detendrá paso a paso en la pestaña Depurador (/h)."
        );
        MessageToast.show("/h activado — pulsa run (F8)");
      } else {
        if (oModel.getProperty("/debugActive")) {
          this._clearActiveDebugSession(false);
        }
        oModel.setProperty("/cliMessage", "Depuración /h desactivada.");
        MessageToast.show("/h desactivado");
      }
    },

    _getAceInstance: function () {
      var oEditor = this.byId("abapCodeEditor");
      if (!oEditor) {
        return null;
      }
      try {
        if (typeof oEditor.getInternalEditorInstance === "function") {
          return oEditor.getInternalEditorInstance() || null;
        }
        return oEditor._oEditor || null;
      } catch (_e) {
        return null;
      }
    },

    _bindAceDebuggerHooks: function () {
      var oAce = this._getAceInstance();
      if (!oAce) { return; }

      try {
        if (typeof oAce.setOption === "function") {
          oAce.setOption("showGutter", true);
          oAce.setOption("showLineNumbers", true);
          oAce.setOption("fixedWidthGutter", true);
        }
      } catch (_optErr) {
        // Ignore if Ace option is unavailable
      }

      if (!oAce.__openabapDebuggerBound) {
        oAce.__openabapDebuggerBound = true;
        var that = this;
        oAce.on("guttermousedown", function (oEv) {
          try {
            var oDomEv = oEv && oEv.domEvent;
            if (!oDomEv || oDomEv.button !== 0) {
              return;
            }
            var oTarget = oDomEv.target;
            if (oTarget && oTarget.className && String(oTarget.className).indexOf("ace_fold-widget") !== -1) {
              return;
            }
            var oPos = typeof oEv.getDocumentPosition === "function" ? oEv.getDocumentPosition() : null;
            if (!oPos || typeof oPos.row !== "number") { return; }
            that._toggleBreakpointLine(oPos.row + 1);
            if (typeof oEv.stop === "function") {
              oEv.stop();
            }
          } catch (_gutterErr) {
            // Safe ignore if Ace internals differ
          }
        });

        if (oAce.selection && typeof oAce.selection.on === "function") {
          oAce.selection.on("changeCursor", function () {
            try {
              var oPos = oAce.getCursorPosition && oAce.getCursorPosition();
              if (!oPos || typeof oPos.row !== "number") { return; }
              var iCursorLine = oPos.row + 1;
              var oModel = that.getView() && that.getView().getModel("sandbox");
              if (!oModel) { return; }
              oModel.setProperty("/cursorLine", iCursorLine);
              var aBps = oModel.getProperty("/breakpointLines") || [];
              oModel.setProperty("/cursorLineHasBp", aBps.indexOf(iCursorLine) !== -1);
            } catch (_curErr) {
              // Ignore cursor tracking errors
            }
          });
        }
      }

      if (oAce.renderer && typeof oAce.renderer.updateFull === "function") {
        oAce.renderer.updateFull(false);
      }
      this._syncAceMarkers();
    },

    _getAceRangeClass: function () {
      try {
        if (window.ace && typeof window.ace.require === "function") {
          var oRangeMod = window.ace.require("ace/range");
          return (oRangeMod && oRangeMod.Range) || null;
        }
      } catch (_rangeErr) {
        return null;
      }
      return null;
    },

    _syncAceMarkers: function () {
      var oAce = this._getAceInstance();
      var oModel = this.getView() && this.getView().getModel("sandbox");
      if (!oAce || !oAce.session || !oModel) { return; }
      var oSession = oAce.session;

      try {
        // Clear previous breakpoint decorations and full-line highlights
        if (typeof oSession.clearBreakpoints === "function") {
          oSession.clearBreakpoints();
        }
        (this._aAceBpMarkerIds || []).forEach(function (iId) {
          oSession.removeMarker(iId);
        });
        this._aAceBpMarkerIds = [];

        if (this._iAceDebugLineGutterRow !== null) {
          oSession.removeGutterDecoration(this._iAceDebugLineGutterRow, "openabapDebugLineGutter");
          this._iAceDebugLineGutterRow = null;
        }
        if (this._iAceDebugMarkerId !== null) {
          oSession.removeMarker(this._iAceDebugMarkerId);
          this._iAceDebugMarkerId = null;
        }

        var AceRange = this._getAceRangeClass();

        // Apply manual & inline BREAK-POINT markers directly on the consecutive gutter rows
        var aBpItems = oModel.getProperty("/activeBreakpointItems") || [];
        var iMaxLines = oSession.getLength ? oSession.getLength() : 9999;
        aBpItems.forEach(function (oItem) {
          var iRow = Number(oItem && oItem.line) - 1;
          if (iRow >= 0 && iRow < iMaxLines) {
            if (typeof oSession.setBreakpoint === "function") {
              oSession.setBreakpoint(iRow, "openabapBreakpointGutter");
            } else {
              oSession.addGutterDecoration(iRow, "openabapBreakpointGutter");
            }
            if (AceRange) {
              this._aAceBpMarkerIds.push(
                oSession.addMarker(
                  new AceRange(iRow, 0, iRow, 1),
                  "openabapBreakpointLine",
                  "fullLine",
                  false
                )
              );
            }
          }
        }.bind(this));

        // Highlight active debug execution line
        var bDebugActive = Boolean(oModel.getProperty("/debugActive"));
        var iCurrentLine = Number(oModel.getProperty("/debugCurrentLine") || 0);
        if (bDebugActive && iCurrentLine > 0) {
          var iDbgRow = Math.min(iCurrentLine - 1, Math.max(0, iMaxLines - 1));
          oSession.addGutterDecoration(iDbgRow, "openabapDebugLineGutter");
          this._iAceDebugLineGutterRow = iDbgRow;

          if (AceRange) {
            this._iAceDebugMarkerId = oSession.addMarker(
              new AceRange(iDbgRow, 0, iDbgRow, 1),
              "openabapDebugActiveLine",
              "fullLine",
              false
            );
          }
          if (typeof oAce.scrollToLine === "function") {
            oAce.scrollToLine(iDbgRow, true, true, function () {});
          }
        }
      } catch (_markerErr) {
        // Ignore transient Ace session errors during view re-render
      }
    },

    _refreshBreakpointText: function () {
      var oModel = this.getView() && this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var aLines = (oModel.getProperty("/breakpointLines") || []).slice();
      var sCode = String(oModel.getProperty("/activeCode") || "");
      var aCodeLines = sCode.split("\n");
      var mAdded = {};
      var aItems = [];

      aLines.forEach(function (n) {
        var iLine = Number(n);
        if (iLine >= 1) {
          mAdded[iLine] = true;
          aItems.push({
            line: iLine,
            type: "manual",
            badge: "Margen (F9)",
            codePreview: String(aCodeLines[iLine - 1] || "").trim() || "(línea sin sentencia)"
          });
        }
      });

      aCodeLines.forEach(function (sLineText, idx) {
        var iLineNum = idx + 1;
        var sTrimmed = String(sLineText || "").trim();
        if (!sTrimmed || sTrimmed.charAt(0) === "*") { return; }
        if (/^BREAK-POINT\b/i.test(sTrimmed) && !mAdded[iLineNum]) {
          mAdded[iLineNum] = true;
          aItems.push({
            line: iLineNum,
            type: "code",
            badge: "BREAK-POINT.",
            codePreview: sTrimmed
          });
        }
      });

      aItems.sort(function (a, b) { return a.line - b.line; });
      oModel.setProperty("/activeBreakpointItems", aItems);

      var iCursorLine = Number(oModel.getProperty("/cursorLine") || 1);
      oModel.setProperty("/cursorLineHasBp", aLines.indexOf(iCursorLine) !== -1);

      if (aItems.length === 0) {
        oModel.setProperty(
          "/breakpointLinesText",
          "Sin breakpoints activos (haz clic en el margen del editor o pulsa F9)"
        );
      } else {
        oModel.setProperty(
          "/breakpointLinesText",
          "Breakpoints activos (" + aItems.length + "): " + aItems.map(function (it) { return "L" + it.line; }).join(", ")
        );
      }
    },

    _toggleBreakpointLine: function (iLine) {
      var n = parseInt(iLine, 10);
      if (isNaN(n) || n < 1) { return; }
      var oModel = this.getView().getModel("sandbox");
      var aCurrent = (oModel.getProperty("/breakpointLines") || []).slice();
      var iIdx = aCurrent.indexOf(n);
      if (iIdx >= 0) {
        aCurrent.splice(iIdx, 1);
        MessageToast.show("Breakpoint eliminado en línea L" + n);
      } else {
        aCurrent.push(n);
        aCurrent.sort(function (a, b) { return a - b; });
        MessageToast.show("Breakpoint fijado en línea L" + n + " — se detendrá en debug al ejecutar");
      }
      oModel.setProperty("/breakpointLines", aCurrent);
      this._refreshBreakpointText();
      this._syncAceMarkers();
      this._syncPopoutSnapshot(false);
    },

    onToggleBreakpointAtCursor: function () {
      var oModel = this.getView().getModel("sandbox");
      var oAce = this._getAceInstance();
      var iLine = Number(oModel.getProperty("/cursorLine") || 1);
      if (oAce && typeof oAce.getCursorPosition === "function") {
        var oPos = oAce.getCursorPosition();
        if (oPos && typeof oPos.row === "number") {
          iLine = oPos.row + 1;
          oModel.setProperty("/cursorLine", iLine);
        }
      }
      this._toggleBreakpointLine(iLine);
    },

    onInsertBreakPointStatement: function () {
      var oModel = this.getView().getModel("sandbox");
      var oAce = this._getAceInstance();
      var sCode = this._getCurrentCode();
      var aLines = sCode.split("\n");
      var iLine = Number(oModel.getProperty("/cursorLine") || 1);
      if (oAce && typeof oAce.getCursorPosition === "function") {
        var oPos = oAce.getCursorPosition();
        if (oPos && typeof oPos.row === "number") {
          iLine = oPos.row + 1;
        }
      }
      var iRow = Math.max(0, Math.min(iLine - 1, aLines.length - 1));
      var sCurrentLine = aLines[iRow] || "";
      var oIndentMatch = sCurrentLine.match(/^(\s*)/);
      var sIndent = (oIndentMatch && oIndentMatch[1]) ? oIndentMatch[1] : "  ";
      var iInsertedLine = iRow + 1;

      if (!sCurrentLine.trim()) {
        aLines[iRow] = sIndent + "BREAK-POINT.";
      } else {
        aLines.splice(iRow, 0, sIndent + "BREAK-POINT.");
      }

      var sUpdated = aLines.join("\n");
      this._setEditorSourceSafely(sUpdated);
      oModel.setProperty("/isDirty", true);
      var sActiveId = oModel.getProperty("/activeFileId");
      var aFiles = oModel.getProperty("/files") || [];
      for (var i = 0; i < aFiles.length; i++) {
        if (aFiles[i].id === sActiveId) {
          aFiles[i].code = sUpdated;
          break;
        }
      }
      this._refreshBreakpointText();
      this._syncAceMarkers();
      this._syncPopoutSnapshot(false);
      MessageToast.show("Sentencia BREAK-POINT. insertada en línea L" + iInsertedLine);
    },

    _syncSidePanelSplitters: function () {
      var oModel = this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var bMax = Boolean(oModel.getProperty("/inspectorMaximized"));
      var bSe80Visible = !bMax && Boolean(oModel.getProperty("/se80PanelOpen"));
      var bMemVisible = !bMax && Boolean(oModel.getProperty("/memoryPanelOpen"));

      var oMainSplitter = this.byId("ideMainSplitter");
      var oSe80Layout = this.byId("se80SplitterLayoutData");
      if (oSe80Layout) {
        if (bSe80Visible) {
          oSe80Layout.setResizable(true);
          oSe80Layout.setMinSize(210);
          oSe80Layout.setSize(this._sLastSe80SplitterSize || "265px");
        } else {
          var sCurSe80 = oSe80Layout.getSize();
          if (sCurSe80 && sCurSe80 !== "0px") {
            this._sLastSe80SplitterSize = sCurSe80;
          }
          oSe80Layout.setResizable(false);
          oSe80Layout.setMinSize(0);
          oSe80Layout.setSize("0px");
        }
      }

      var oMemLayout = this.byId("memorySplitterLayoutData");
      if (oMemLayout) {
        if (bMemVisible) {
          oMemLayout.setResizable(true);
          oMemLayout.setMinSize(285);
          oMemLayout.setSize(this._sLastMemorySplitterSize || "370px");
        } else {
          var sCurMem = oMemLayout.getSize();
          if (sCurMem && sCurMem !== "0px") {
            this._sLastMemorySplitterSize = sCurMem;
          }
          oMemLayout.setResizable(false);
          oMemLayout.setMinSize(0);
          oMemLayout.setSize("0px");
        }
      }

      if (oMainSplitter) {
        oMainSplitter.toggleStyleClass("openabapSe80Collapsed", !bSe80Visible);
        oMainSplitter.toggleStyleClass("openabapMemoryCollapsed", !bMemVisible);
        if (typeof oMainSplitter.triggerResize === "function") {
          oMainSplitter.triggerResize(true);
        }
      }

      setTimeout(this.onCenterSplitterResize.bind(this), 60);
    },

    onToggleSe80Panel: function () {
      var oModel = this.getView().getModel("sandbox");
      var bNext = !Boolean(oModel.getProperty("/se80PanelOpen"));
      oModel.setProperty("/se80PanelOpen", bNext);
      this._syncSidePanelSplitters();
      MessageToast.show(bNext ? "Navegador SE80 visible" : "Navegador SE80 oculto");
    },

    onToggleMemoryPanel: function (oEvent) {
      var oModel = this.getView().getModel("sandbox");
      var bPressed = oEvent && oEvent.getParameter && oEvent.getParameter("pressed");
      var bNext = bPressed !== undefined ? Boolean(bPressed) : !Boolean(oModel.getProperty("/memoryPanelOpen"));
      oModel.setProperty("/memoryPanelOpen", bNext);
      this._syncSidePanelSplitters();
      MessageToast.show(bNext ? "Panel Variables en Memoria visible" : "Panel Variables en Memoria oculto");
    },

    onMemoryPanelRunOrContinue: function () {
      var oModel = this.getView().getModel("sandbox");
      if (oModel.getProperty("/debugActive")) {
        this.onDebugContinue();
      } else {
        this.onRunCode();
      }
    },

    onJumpToBreakpointLine: function (oEvent) {
      var oCtx = oEvent.getSource().getBindingContext("sandbox");
      var oItem = oCtx && oCtx.getObject();
      if (!oItem || !oItem.line) { return; }
      var iLine = Number(oItem.line);
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/cursorLine", iLine);
      var oAce = this._getAceInstance();
      if (oAce) {
        if (typeof oAce.gotoLine === "function") {
          oAce.gotoLine(iLine, 0, true);
        } else if (typeof oAce.scrollToLine === "function") {
          oAce.scrollToLine(iLine - 1, true, true, function () {});
        }
        if (typeof oAce.focus === "function") {
          oAce.focus();
        }
      }
      this._refreshBreakpointText();
    },

    onRemoveBreakpointItem: function (oEvent) {
      var oCtx = oEvent.getSource().getBindingContext("sandbox");
      var oItem = oCtx && oCtx.getObject();
      if (!oItem || !oItem.line) { return; }
      this._toggleBreakpointLine(oItem.line);
    },

    onAddBreakpointLine: function () {
      var oModel = this.getView().getModel("sandbox");
      var sVal = String(oModel.getProperty("/newBreakpointLine") || "").trim();
      var n = parseInt(sVal, 10);
      if (isNaN(n) || n < 1) {
        MessageToast.show("Introduce un número de línea válido (≥ 1).");
        return;
      }
      var iMax = oModel.getProperty("/lineCount") || 9999;
      if (n > iMax) {
        MessageToast.show("El archivo actual solo tiene " + iMax + " líneas.");
        return;
      }
      var aCurrent = (oModel.getProperty("/breakpointLines") || []).slice();
      if (aCurrent.indexOf(n) === -1) {
        aCurrent.push(n);
        aCurrent.sort(function (a, b) { return a - b; });
        oModel.setProperty("/breakpointLines", aCurrent);
        this._refreshBreakpointText();
        this._syncAceMarkers();
        this._syncPopoutSnapshot(false);
        MessageToast.show("Breakpoint añadido en línea L" + n);
      } else {
        MessageToast.show("Ya existe un breakpoint en línea L" + n);
      }
      oModel.setProperty("/newBreakpointLine", "");
    },

    onClearBreakpoints: function () {
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/breakpointLines", []);
      this._refreshBreakpointText();
      this._syncAceMarkers();
      this._syncPopoutSnapshot(false);
      MessageToast.show("Breakpoints manuales eliminados");
    },

    // =========================================================================
    // Interactive Step-by-Step /h Debugger (F5 / F6 / F7 / F8) & Real-Time Variables
    // =========================================================================
    _updateFilteredVariables: function () {
      var oModel = this.getView() && this.getView().getModel("sandbox");
      if (!oModel) { return; }
      var aAll = oModel.getProperty("/variables") || [];
      var sQuery = String(oModel.getProperty("/memorySearchQuery") || "").trim().toLowerCase();
      if (!sQuery) {
        oModel.setProperty("/filteredVariables", aAll);
        return;
      }
      var aFiltered = aAll.filter(function (v) {
        if (!v) { return false; }
        return (
          String(v.name || "").toLowerCase().indexOf(sQuery) !== -1 ||
          String(v.abapType || "").toLowerCase().indexOf(sQuery) !== -1 ||
          String(v.valuePreview || "").toLowerCase().indexOf(sQuery) !== -1
        );
      });
      oModel.setProperty("/filteredVariables", aFiltered);
    },

    onMemoryVarSearch: function (oEvent) {
      var sQuery = oEvent.getParameter("newValue");
      if (sQuery === undefined) {
        sQuery = oEvent.getParameter("query") || "";
      }
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/memorySearchQuery", sQuery);
      this._updateFilteredVariables();
    },

    _applyDebugVarScope: function () {
      var oModel = this.getView().getModel("sandbox");
      var sScope = oModel.getProperty("/debugVarScope") || "all";
      var aLocal = oModel.getProperty("/debugLocalVars") || [];
      var aGlobal = oModel.getProperty("/debugGlobalVars") || [];

      if (sScope === "local") {
        oModel.setProperty("/variables", aLocal);
        this._updateFilteredVariables();
        return;
      }
      if (sScope === "global") {
        oModel.setProperty("/variables", aGlobal);
        this._updateFilteredVariables();
        return;
      }

      // Combine local (first, shadowed) + global without duplicates
      var mSeen = {};
      var aCombined = [];
      aLocal.forEach(function (v) {
        var oCopy = Object.assign({}, v, { name: v.name + " [local]" });
        mSeen[String(v.name || "").toLowerCase()] = true;
        aCombined.push(oCopy);
      });
      aGlobal.forEach(function (v) {
        if (!mSeen[String(v.name || "").toLowerCase()]) {
          aCombined.push(v);
        }
      });
      oModel.setProperty("/variables", aCombined);
      this._updateFilteredVariables();
    },

    onDebugVarScopeChange: function (oEvent) {
      var oItem = oEvent.getParameter("item");
      var sKey = oItem ? oItem.getKey() : "all";
      this.getView().getModel("sandbox").setProperty("/debugVarScope", sKey);
      this._applyDebugVarScope();
    },

    _startDebugSession: function (oResult, bJumpToFirstBreakpoint) {
      var aTrace = Array.isArray(oResult && oResult.debugTrace) ? oResult.debugTrace : [];
      if (aTrace.length === 0) {
        return false;
      }

      var iStartIdx = 0;
      if (bJumpToFirstBreakpoint) {
        var iFoundBp = -1;
        for (var i = 0; i < aTrace.length; i++) {
          if (aTrace[i] && aTrace[i].isBreakpoint) {
            iFoundBp = i;
            break;
          }
        }
        if (iFoundBp >= 0) {
          iStartIdx = iFoundBp;
        }
      }

      this._oDebugSession = {
        trace: aTrace,
        fullResult: oResult,
        stepIndex: iStartIdx
      };

      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/activeInspectorTab", "debugger");
      this._renderDebugStep(iStartIdx);
      return true;
    },

    _renderDebugStep: function (iIdx) {
      if (!this._oDebugSession || !Array.isArray(this._oDebugSession.trace)) {
        return;
      }
      var aTrace = this._oDebugSession.trace;
      var iClamped = Math.max(0, Math.min(iIdx, aTrace.length - 1));
      this._oDebugSession.stepIndex = iClamped;

      var oStep = aTrace[iClamped];
      var oFull = this._oDebugSession.fullResult || {};
      var oModel = this.getView().getModel("sandbox");

      oModel.setProperty("/debugActive", true);
      oModel.setProperty("/debugStepIndex", iClamped);
      oModel.setProperty("/debugTotalSteps", aTrace.length);
      oModel.setProperty("/debugCurrentLine", oStep.line || 0);
      oModel.setProperty("/debugCurrentStatement", oStep.statement || "");
      oModel.setProperty("/debugCurrentEvent", oStep.eventOrProc || "REPORT");
      oModel.setProperty("/debugCallStack", oStep.callStack || []);
      oModel.setProperty("/debugLocalVars", oStep.localVariables || []);
      oModel.setProperty("/debugGlobalVars", oStep.globalVariables || []);
      oModel.setProperty("/debugSy", oStep.sy || {
        subrc: 0,
        tabix: 0,
        index: 0,
        dbcnt: 0,
        ucomm: "",
        datum: "",
        uzeit: "",
        uname: "SANDBOX_USER"
      });
      if (oStep.sy) {
        oModel.setProperty("/sySubrc", oStep.sy.subrc);
        oModel.setProperty("/syDbcnt", oStep.sy.dbcnt);
      }

      var aAllOut = Array.isArray(oFull.output) ? oFull.output : [];
      var iOutCount = typeof oStep.outputCount === "number" ? oStep.outputCount : 0;
      oModel.setProperty("/debugConsolePreview", aAllOut.slice(0, iOutCount).join("\n"));

      this._applyDebugVarScope();
      this._syncAceMarkers();
      this._syncPopoutSnapshot();
    },

    _clearActiveDebugSession: function (bApplyFinalResult) {
      var oSession = this._oDebugSession;
      this._oDebugSession = null;

      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/debugActive", false);
      oModel.setProperty("/debugStepIndex", 0);
      oModel.setProperty("/debugTotalSteps", 0);
      oModel.setProperty("/debugCurrentLine", 0);
      oModel.setProperty("/debugCurrentStatement", "");
      oModel.setProperty("/debugCurrentEvent", "");
      oModel.setProperty("/debugCallStack", []);
      oModel.setProperty("/debugConsolePreview", "");

      this._syncAceMarkers();

      if (bApplyFinalResult && oSession && oSession.fullResult) {
        this._finalizeExecutionOutputs("run", oSession.fullResult, { fromDebuggerCompletion: true });
      }
    },

    onDebugStepInto: function () {
      if (!this._oDebugSession) { return; }
      var iNext = this._oDebugSession.stepIndex + 1;
      if (iNext < this._oDebugSession.trace.length) {
        this._renderDebugStep(iNext);
      } else {
        this._clearActiveDebugSession(true);
        MessageToast.show("Fin de la ejecución depurada (/h)");
      }
    },

    onDebugStepOver: function () {
      if (!this._oDebugSession) { return; }
      var aTrace = this._oDebugSession.trace;
      var iCur = this._oDebugSession.stepIndex;
      var iDepth = aTrace[iCur] ? aTrace[iCur].depth : 0;

      for (var i = iCur + 1; i < aTrace.length; i++) {
        if (aTrace[i].depth <= iDepth || aTrace[i].isBreakpoint) {
          this._renderDebugStep(i);
          return;
        }
      }
      this._clearActiveDebugSession(true);
      MessageToast.show("Fin de la ejecución depurada (/h)");
    },

    onDebugStepOut: function () {
      if (!this._oDebugSession) { return; }
      var aTrace = this._oDebugSession.trace;
      var iCur = this._oDebugSession.stepIndex;
      var iDepth = aTrace[iCur] ? aTrace[iCur].depth : 0;

      for (var i = iCur + 1; i < aTrace.length; i++) {
        if (aTrace[i].depth < iDepth || aTrace[i].isBreakpoint) {
          this._renderDebugStep(i);
          return;
        }
      }
      this._clearActiveDebugSession(true);
      MessageToast.show("Fin de la ejecución depurada (/h)");
    },

    onDebugContinue: function () {
      if (!this._oDebugSession) { return; }
      var aTrace = this._oDebugSession.trace;
      var iCur = this._oDebugSession.stepIndex;

      for (var i = iCur + 1; i < aTrace.length; i++) {
        if (aTrace[i].isBreakpoint) {
          this._renderDebugStep(i);
          MessageToast.show("Detenido en BREAK-POINT (línea " + aTrace[i].line + ")");
          return;
        }
      }
      this._clearActiveDebugSession(true);
      MessageToast.show("Ejecución continuada hasta el final (F8)");
    },

    onDebugStepBack: function () {
      if (!this._oDebugSession) { return; }
      if (this._oDebugSession.stepIndex > 0) {
        this._renderDebugStep(this._oDebugSession.stepIndex - 1);
      }
    },

    onDebugStop: function () {
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/debugArmed", false);
      this._clearActiveDebugSession(true);
      oModel.setProperty("/cliMessage", "Sesión de depuración /h detenida.");
      MessageToast.show("Depuración detenida");
    },

    onInspectVariableDetail: function (oEvent) {
      var oCtx = oEvent.getSource().getBindingContext("sandbox");
      var oVar = oCtx && oCtx.getObject();
      if (!oVar) { return; }

      if (this._oTableInspectDialog) {
        this._oTableInspectDialog.destroy();
        this._oTableInspectDialog = null;
      }

      var aRows = Array.isArray(oVar.tableRows) ? oVar.tableRows : [];
      var oDialogContent = null;
      var sTitle = "Inspección de Memoria: " + oVar.name + " (" + oVar.abapType + ")";
      var sWidth = "68%";
      var sHeight = "55%";

      if (aRows.length > 0) {
        var mCols = {};
        aRows.forEach(function (r) {
          if (r && typeof r === "object") {
            Object.keys(r).forEach(function (k) { mCols[k] = true; });
          }
        });
        var aColNames = Object.keys(mCols);

        var aColumns = [];
        aColNames.forEach(function (sCol) {
          aColumns.push(new Column({
            width: sCol === "#" ? "3.5rem" : "auto",
            header: new Text({ text: sCol.toUpperCase() })
          }));
        });

        var aItems = aRows.map(function (oRow) {
          var aCells = [];
          aColNames.forEach(function (sCol) {
            var v = oRow && oRow[sCol] !== undefined && oRow[sCol] !== null ? String(oRow[sCol]) : "";
            aCells.push(new Text({ text: v }).addStyleClass("openabapMonoText"));
          });
          return new ColumnListItem({ cells: aCells });
        });

        oDialogContent = new Table({
          columns: aColumns,
          items: aItems,
          growing: true,
          growingThreshold: 30
        });
        sWidth = "82%";
        sHeight = "65%";
      } else {
        var sRawVal = String(oVar.valuePreview !== undefined ? oVar.valuePreview : "");
        oDialogContent = new VBox({
          items: [
            new MessageStrip({
              text: "Variable en memoria: " + oVar.name + " · Tipo ABAP: " + oVar.abapType + " · Longitud: " + sRawVal.length + " caracteres",
              type: "Information",
              showIcon: true
            }).addStyleClass("sapUiSmallMarginBottom"),
            new Label({ text: "Valor actual en memoria:" }),
            new TextArea({
              value: sRawVal,
              editable: false,
              width: "100%",
              rows: 8
            }).addStyleClass("openabapMonoText")
          ]
        }).addStyleClass("sapUiSmallMargin");
        sWidth = "36rem";
        sHeight = "auto";
      }

      this._oTableInspectDialog = new Dialog({
        title: sTitle,
        contentWidth: sWidth,
        contentHeight: sHeight,
        resizable: true,
        draggable: true,
        content: [oDialogContent],
        endButton: new Button({
          text: "Cerrar",
          type: "Emphasized",
          press: function () {
            this._oTableInspectDialog.close();
          }.bind(this)
        })
      });

      this.getView().addDependent(this._oTableInspectDialog);
      this._oTableInspectDialog.open();
    },

    onOpenDebugExample: function () {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = oModel.getProperty("/files") || [];
      var oFile = aFiles.find(function (f) { return f.id === "debug-step-by-step"; });
      if (!oFile) {
        MessageToast.show("No se encontró el ejemplo z_debug_step_by_step.abap.");
        return;
      }
      this._activateFileObject(oFile);
      oModel.setProperty("/debugArmed", true);
      this._executeAction("run", oFile.code, { debugMode: true });
    },

    // =========================================================================
    // Clean-Room Educational Screen Renderer (Selection Screen, List, Open ALV, Dialog)
    // =========================================================================
    _resetScreenState: function () {
      var oModel = this.getView().getModel("sandbox");
      this._mSelectionControls = {};
      this._oLastScreenState = null;

      oModel.setProperty("/screenTitlebar", "");
      oModel.setProperty("/screenPfStatus", "STANDARD");
      oModel.setProperty("/screenHasSelection", false);
      oModel.setProperty("/screenWaitingForInput", false);
      oModel.setProperty("/screenHasOutput", false);
      oModel.setProperty("/screenListLines", []);
      oModel.setProperty("/screenAlvCount", 0);
      oModel.setProperty("/screenMessages", []);
      oModel.setProperty("/screenBadgeCount", "");

      ["screenMessagesContainer", "selectionScreenContainer", "dynproScreenContainer", "classicListContainer", "alvTablesContainer"]
        .forEach(function (sId) {
          var oBox = this.byId(sId);
          if (oBox && oBox.destroyItems) {
            oBox.destroyItems();
          }
        }.bind(this));
    },

    _renderScreenOutput: function (oScreen) {
      var oModel = this.getView().getModel("sandbox");
      this._oLastScreenState = oScreen || null;

      if (!oScreen) {
        this._resetScreenState();
        return;
      }

      var aMessages = Array.isArray(oScreen.messages) ? oScreen.messages : [];
      var aListLines = Array.isArray(oScreen.listLines) ? oScreen.listLines : [];
      var aAlvTables = Array.isArray(oScreen.alvTables) ? oScreen.alvTables : [];
      var aDynpros = Array.isArray(oScreen.dynproScreens) ? oScreen.dynproScreens : [];
      var bWaiting = Boolean(oScreen.waitingForSelectionInput);
      var bHasOutput = aListLines.length > 0 || aAlvTables.length > 0 || aDynpros.length > 0 || aMessages.length > 0;

      var sBadge = "";
      if (bWaiting) {
        sBadge = "1000";
      } else if (aAlvTables.length > 0) {
        sBadge = "ALV";
      } else if (aDynpros.length > 0) {
        sBadge = aDynpros[aDynpros.length - 1].screenId || "DYN";
      } else if (aListLines.length > 0) {
        sBadge = String(aListLines.length);
      }

      oModel.setProperty("/screenTitlebar", oScreen.titlebar || "");
      oModel.setProperty("/screenPfStatus", oScreen.pfStatus || "STANDARD");
      oModel.setProperty("/screenHasSelection", Boolean(oScreen.hasSelectionScreen));
      oModel.setProperty("/screenWaitingForInput", bWaiting);
      oModel.setProperty("/screenHasOutput", bHasOutput);
      oModel.setProperty("/screenListLines", aListLines);
      oModel.setProperty("/screenAlvCount", aAlvTables.length);
      oModel.setProperty("/screenMessages", aMessages);
      oModel.setProperty("/screenBadgeCount", sBadge);

      this._renderScreenMessages(aMessages);
      this._renderSelectionScreen(bWaiting ? (oScreen.selectionElements || []) : [], oScreen.selectionValues || {});
      this._renderDynproScreens(aDynpros);
      this._renderClassicList(aListLines);
      this._renderAlvTables(aAlvTables);
    },

    _renderScreenMessages: function (aMessages) {
      var oContainer = this.byId("screenMessagesContainer");
      if (!oContainer) { return; }
      oContainer.destroyItems();

      var mTypeMap = {
        S: "Success",
        I: "Information",
        W: "Warning",
        E: "Error",
        A: "Error"
      };
      (aMessages || []).forEach(function (oMsg) {
        oContainer.addItem(new MessageStrip({
          text: "[" + (oMsg.type || "I") + "] " + (oMsg.text || ""),
          type: mTypeMap[oMsg.type] || "Information",
          showIcon: true
        }).addStyleClass("sapUiTinyMarginBottom"));
      });
    },

    _renderSelectionScreen: function (aElements, mValues) {
      var oContainer = this.byId("selectionScreenContainer");
      if (!oContainer) { return; }
      oContainer.destroyItems();
      this._mSelectionControls = {};

      if (!Array.isArray(aElements) || aElements.length === 0) {
        return;
      }

      var oCurrentTarget = oContainer;
      var aStack = [];
      var that = this;

      aElements.forEach(function (oEl) {
        if (!oEl) { return; }

        if (oEl.kind === "block_start") {
          var oInnerBox = new VBox({ width: "100%" }).addStyleClass("sapUiTinyMargin");
          var oPanel = new Panel({
            headerText: oEl.title || ("Bloque " + (oEl.blockId || "")),
            expandable: false,
            content: [oInnerBox]
          }).addStyleClass("sapUiSmallMarginBottom");
          oCurrentTarget.addItem(oPanel);
          aStack.push(oCurrentTarget);
          oCurrentTarget = oInnerBox;
          return;
        }

        if (oEl.kind === "block_end") {
          if (aStack.length > 0) {
            oCurrentTarget = aStack.pop();
          }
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
              width: "12rem",
              value: String(oRangeVal.low || ""),
              placeholder: "Desde (vacío = todos)",
              submit: that.onSubmitSelectionScreen.bind(that)
            }).addStyleClass("sapUiTinyMarginEnd openabapMonoText");

            var oHighInput = new Input({
              width: "12rem",
              value: String(oRangeVal.high || ""),
              placeholder: "Hasta (opcional)",
              visible: !oF.noIntervals,
              submit: that.onSubmitSelectionScreen.bind(that)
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
                text: oF.label + " (" + oF.name + ")",
                width: "13rem",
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
              text: oF.label + " (" + oF.name + ")",
              selected: Boolean(vVal === true || vVal === "X" || vVal === "x")
            });
            that._mSelectionControls[oF.name] = { kind: "checkbox", control: oCb };
            oCurrentTarget.addItem(oCb.addStyleClass("sapUiTinyMarginBottom"));
            return;
          }

          if (oF.radioGroup) {
            var oRb = new RadioButton({
              text: oF.label + " (" + oF.name + ")",
              groupName: "openabap_rg_" + oF.radioGroup,
              selected: Boolean(vVal === true || vVal === "X" || vVal === "x")
            });
            that._mSelectionControls[oF.name] = { kind: "radio", control: oRb };
            oCurrentTarget.addItem(oRb.addStyleClass("sapUiTinyMarginBottom"));
            return;
          }

          // Standard PARAMETERS input
          var oInput = new Input({
            width: "18rem",
            value: vVal !== undefined && vVal !== null ? String(vVal) : "",
            placeholder: oF.dataType ? ("Tipo " + oF.dataType) : "",
            submit: that.onSubmitSelectionScreen.bind(that)
          }).addStyleClass("openabapMonoText");

          that._mSelectionControls[oF.name] = { kind: "input", control: oInput };
          oCurrentTarget.addItem(new HBox({
            alignItems: "Center",
            wrap: "Wrap",
            items: [
              new Label({
                text: oF.label + " (" + oF.name + ")",
                width: "13rem",
                required: Boolean(oF.obligatory)
              }).addStyleClass("sapUiTinyMarginEnd"),
              oInput
            ]
          }).addStyleClass("sapUiTinyMarginBottom"));
        }
      });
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

    onSubmitSelectionScreen: function () {
      var oInputs = this._collectSelectionInputs();
      var oModel = this.getView().getModel("sandbox");
      var bDebug = Boolean(oModel.getProperty("/debugArmed"));
      this._executeAction("run", undefined, {
        selectionInputs: oInputs,
        debugMode: bDebug
      });
    },

    onDebugSelectionScreen: function () {
      var oInputs = this._collectSelectionInputs();
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/debugArmed", true);
      this._executeAction("run", undefined, {
        selectionInputs: oInputs,
        debugMode: true
      });
    },

    onBackToSelectionScreen: function () {
      this._executeAction("run", undefined, {
        skipSelectionScreen: false,
        forceSelectionScreen: true
      });
    },

    onOpenClassicScreenExample: function () {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = oModel.getProperty("/files") || [];
      var oFile = aFiles.find(function (f) { return f.id === "r3-pantalla-clasica"; });
      if (!oFile) {
        MessageToast.show("No se encontró el ejemplo z_r3_pantalla_clasica.abap.");
        return;
      }
      this._activateFileObject(oFile);
      this._executeAction("run", oFile.code);
    },

    _renderClassicList: function (aListLines) {
      var oContainer = this.byId("classicListContainer");
      if (!oContainer) { return; }
      oContainer.destroyItems();

      var mColorClass = {
        normal: "openabapListRowNormal",
        heading: "openabapListRowHeading",
        positive: "openabapListRowPositive",
        negative: "openabapListRowNegative",
        total: "openabapListRowTotal",
        key: "openabapListRowKey",
        group: "openabapListRowGroup"
      };

      (aListLines || []).forEach(function (oLine) {
        if (!oLine) { return; }
        if (oLine.kind === "uline") {
          oContainer.addItem(new VBox({ width: "100%" }).addStyleClass("openabapListRowUline"));
          return;
        }
        if (oLine.kind === "skip") {
          oContainer.addItem(new VBox({ width: "100%" }).addStyleClass("openabapListRowSkip"));
          return;
        }
        var sColorCls = mColorClass[oLine.color || (oLine.kind === "header" ? "heading" : "normal")] || "openabapListRowNormal";
        var oRowBox = new VBox({
          width: "100%",
          items: [new Text({ text: oLine.text || " ", renderWhitespace: true }).addStyleClass("openabapMonoText")]
        }).addStyleClass("openabapListRow " + sColorCls);
        oContainer.addItem(oRowBox);
      });
    },

    _renderAlvTables: function (aAlvTables) {
      var oContainer = this.byId("alvTablesContainer");
      if (!oContainer) { return; }
      oContainer.destroyItems();

      var that = this;
      (aAlvTables || []).forEach(function (oAlv, idx) {
        var aCols = Array.isArray(oAlv.columns) ? oAlv.columns : [];
        var aAllRows = Array.isArray(oAlv.rows) ? oAlv.rows : [];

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
          noDataText: "Sin registros que coincidan con el filtro ALV.",
          columns: aCols.map(function (c) {
            return new Column({ header: new Text({ text: c.label || c.name }) });
          }),
          items: fnBuildItems(aAllRows)
        });

        var oSearch = new SearchField({
          width: "15rem",
          placeholder: "Filtrar filas ALV...",
          liveChange: function (oEv) {
            var sQ = String(oEv.getParameter("newValue") || "").trim().toLowerCase();
            oTable.destroyItems();
            var aFiltered = !sQ ? aAllRows : aAllRows.filter(function (oRow) {
              return aCols.some(function (c) {
                return String((oRow && oRow[c.name]) || "").toLowerCase().indexOf(sQ) !== -1;
              });
            });
            fnBuildItems(aFiltered).forEach(function (oIt) { oTable.addItem(oIt); });
          }
        });

        var oExportBtn = new Button({
          text: "CSV",
          icon: "sap-icon://excel-attachment",
          tooltip: "Exportar datos del grid Open ALV a CSV",
          press: function () {
            var aLines = [aCols.map(function (c) { return '"' + String(c.label || c.name).replace(/"/g, '""') + '"'; }).join(",")];
            aAllRows.forEach(function (oRow) {
              aLines.push(aCols.map(function (c) {
                var v = oRow && oRow[c.name] !== undefined && oRow[c.name] !== null ? String(oRow[c.name]) : "";
                return '"' + v.replace(/"/g, '""') + '"';
              }).join(","));
            });
            that._triggerBlobDownload("openabap-alv-" + (idx + 1) + ".csv", aLines.join("\n"), "text/csv;charset=utf-8");
            MessageToast.show("Listado ALV exportado a CSV");
          }
        });

        var oMaxAlvBtn = new Button({
          text: "Maximizar",
          icon: "sap-icon://full-screen",
          type: "Transparent",
          tooltip: "Maximizar la vista de Pantalla / Open ALV dentro del IDE",
          press: function () {
            that._setInspectorMaximized(true);
          }
        });

        var oNewTabAlvLink = new Link({
          text: "Nueva pestaña ↗",
          href: that._buildPopoutUrl("alv", idx),
          target: "_blank",
          emphasized: true,
          tooltip: "Abrir este grid Open ALV en una pestaña o ventana independiente del navegador",
          press: function () {
            that._syncPopoutSnapshot(true);
          }
        }).addStyleClass("sapUiTinyMarginBegin sapUiTinyMarginEnd");

        var oPanel = new Panel({
          expandable: true,
          expanded: true,
          headerToolbar: new OverflowToolbar({
            content: [
              new Title({ text: oAlv.title || ("Open ALV Grid #" + (idx + 1)), level: "H5" }),
              new ObjectStatus({
                text: (oAlv.source || "SALV") + " · " + aAllRows.length + " filas",
                state: "Success",
                icon: "sap-icon://table-view"
              }),
              new ToolbarSpacer(),
              oSearch,
              oExportBtn,
              oMaxAlvBtn,
              oNewTabAlvLink
            ]
          }),
          content: [oTable]
        }).addStyleClass("sapUiSmallMarginBottom");

        oContainer.addItem(oPanel);
      });
    },

    // =========================================================================
    // Maximize Fullscreen & Bidirectional Independent Browser Tab Sync
    // =========================================================================
    onCenterSplitterResize: function () {
      var oAce = this._getAceInstance && this._getAceInstance();
      if (oAce && typeof oAce.resize === "function") {
        oAce.resize(true);
      }
    },

    _setInspectorMaximized: function (bMax) {
      var oModel = this.getView().getModel("sandbox");
      var bTarget = Boolean(bMax);
      oModel.setProperty("/inspectorMaximized", bTarget);

      this._syncSidePanelSplitters();

      var oCenterSplitter = this.byId("centerVerticalSplitter");
      var oEditorLayout = this.byId("editorSplitterLayoutData");
      if (oEditorLayout) {
        if (bTarget) {
          var sCurrentSize = oEditorLayout.getSize();
          if (sCurrentSize && sCurrentSize !== "0px") {
            this._sLastEditorSplitterSize = sCurrentSize;
          }
          oEditorLayout.setResizable(false);
          oEditorLayout.setMinSize(0);
          oEditorLayout.setSize("0px");
        } else {
          oEditorLayout.setResizable(true);
          oEditorLayout.setMinSize(140);
          oEditorLayout.setSize(this._sLastEditorSplitterSize || "48%");
        }
      }
      if (oCenterSplitter) {
        oCenterSplitter.toggleStyleClass("openabapEditorCollapsed", bTarget);
        if (typeof oCenterSplitter.triggerResize === "function") {
          oCenterSplitter.triggerResize(true);
        }
      }

      if (!bTarget) {
        setTimeout(function () {
          this.onCenterSplitterResize();
          this._syncAceMarkers();
        }.bind(this), 100);
      }
    },

    onToggleMaximizeInspector: function (oEvent) {
      var bPressed = oEvent && oEvent.getParameter ? Boolean(oEvent.getParameter("pressed")) : !this.getView().getModel("sandbox").getProperty("/inspectorMaximized");
      this._setInspectorMaximized(bPressed);
      MessageToast.show(bPressed ? "Panel maximizado (pulsa Esc para restaurar)" : "Vista dividida restaurada");
    },

    _getActiveUiTheme: function () {
      var oUiModel = this.getView() && this.getView().getModel("ui");
      var sTheme = oUiModel && oUiModel.getProperty ? oUiModel.getProperty("/theme") : "";
      return sTheme || windowBus.getCurrentTheme() || "sap_horizon";
    },

    _buildPopoutUrl: function (sPanel, iAlvIdx) {
      return windowBus.buildAuxUrl(sPanel || "console", {
        theme: this._getActiveUiTheme(),
        alvIndex: iAlvIdx
      });
    },

    _syncPopoutSnapshot: function (bUseBeacon) {
      var oModel = this.getView() && this.getView().getModel("sandbox");
      var oOData = this.getView() && this.getView().getModel("odata");
      var oUiModel = this.getView() && this.getView().getModel("ui");
      if (!oModel) { return; }

      var sTab = oModel.getProperty("/activeInspectorTab") || "console";
      var sAuxUrl = this._buildPopoutUrl(sTab);
      var sEditorUrl = this._buildPopoutUrl("editor");
      var sMemoryUrl = this._buildPopoutUrl("memory");
      oModel.setProperty("/popoutUrl", sAuxUrl);
      oModel.setProperty("/popoutEditorUrl", sEditorUrl);
      oModel.setProperty("/popoutMemoryUrl", sMemoryUrl);
      if (oUiModel) {
        oUiModel.setProperty("/editorTabUrl", sEditorUrl);
        oUiModel.setProperty("/memoryTabUrl", sMemoryUrl);
        if (oUiModel.getProperty("/selectedKey") === "sandbox") {
          oUiModel.setProperty("/activeAuxTabUrl", sAuxUrl);
        }
      }

      var aFiles = oModel.getProperty("/files") || [];
      var aRepoSources = [];
      var aLightFiles = [];
      for (var r = 0; r < aFiles.length; r++) {
        var oRf = aFiles[r];
        if (!oRf || typeof oRf.code !== "string") { continue; }
        aLightFiles.push({
          id: oRf.id,
          name: oRf.name,
          packageName: oRf.packageName || "$TMP",
          objectType: oRf.objectType || "PROG",
          code: oRf.code
        });
        if (
          oRf.objectType === "CLAS" ||
          oRf.objectType === "INTF" ||
          oRf.objectType === "INCL" ||
          oRf.objectType === "FUGR"
        ) {
          var sTech = (oRf.techName || String(oRf.name || "").replace(/\.abap$/i, "")).toUpperCase();
          aRepoSources.push("* @openabap-name: " + sTech + "\n" + oRf.code);
        }
      }

      var sCurrentCode = oModel.getProperty("/activeCode") || oModel.getProperty("/editorSourceCode") || "";

      var oSnapshot = {
        updatedAt: new Date().toISOString(),
        activeFileId: oModel.getProperty("/activeFileId") || "",
        activeFileName: oModel.getProperty("/activeFileName") || "",
        activePackageName: oModel.getProperty("/activePackageName") || "$TMP",
        activeObjectType: oModel.getProperty("/activeObjectType") || "PROG",
        activeInspectorTab: sTab,
        code: sCurrentCode,
        breakpointLines: oModel.getProperty("/breakpointLines") || [],
        files: aLightFiles,
        repositorySources: aRepoSources,
        selectionInputs: this._collectSelectionInputs ? this._collectSelectionInputs() : {},
        outputText: oModel.getProperty("/outputText") || "",
        consoleStatusText: oModel.getProperty("/consoleStatusText") || "",
        errors: oModel.getProperty("/errors") || [],
        unitTests: oModel.getProperty("/unitTests") || [],
        lintIssues: oModel.getProperty("/lintIssues") || [],
        activeSqlTable: oModel.getProperty("/activeSqlTable") || "zlab_orders",
        database: oModel.getProperty("/database") || { zlab_orders: [], zlab_products: [], zlab_customers: [] },
        screen: this._oLastScreenState || null,
        odata: oOData ? {
          filter: oOData.getProperty("/filter") || "",
          orderby: oOData.getProperty("/orderby") || "",
          top: oOData.getProperty("/top") || "",
          httpStatus: oOData.getProperty("/httpStatus") || "",
          responseJson: oOData.getProperty("/responseJson") || ""
        } : null,
        debug: {
          active: Boolean(oModel.getProperty("/debugActive")),
          stepIndex: oModel.getProperty("/debugStepIndex") || 0,
          totalSteps: oModel.getProperty("/debugTotalSteps") || 0,
          currentLine: oModel.getProperty("/debugCurrentLine") || 0,
          currentStatement: oModel.getProperty("/debugCurrentStatement") || "",
          currentEvent: oModel.getProperty("/debugCurrentEvent") || "",
          callStack: oModel.getProperty("/debugCallStack") || [],
          localVariables: oModel.getProperty("/debugLocalVars") || [],
          globalVariables: oModel.getProperty("/debugGlobalVars") || [],
          variables: oModel.getProperty("/variables") || [],
          sy: oModel.getProperty("/debugSy") || { subrc: 0, tabix: 0, index: 0, dbcnt: 0, ucomm: "" },
          consolePreview: oModel.getProperty("/debugConsolePreview") || ""
        }
      };

      windowBus.publishSnapshot(oSnapshot, {
        theme: this._getActiveUiTheme(),
        useBeacon: Boolean(bUseBeacon)
      });
    },

    handleRemoteTabCommand: function (sCommand, oPayload) {
      var oModel = this.getView() && this.getView().getModel("sandbox");
      var mPay = oPayload || {};
      if (!oModel || !sCommand) { return; }

      if (sCommand === "editor_sync") {
        if (typeof mPay.code === "string") {
          var sCur = oModel.getProperty("/activeCode") || "";
          if (mPay.code !== sCur) {
            this._setEditorSourceSafely(mPay.code);
            oModel.setProperty("/isDirty", true);
            var sActId = oModel.getProperty("/activeFileId");
            var aFiles = oModel.getProperty("/files") || [];
            for (var i = 0; i < aFiles.length; i++) {
              if (aFiles[i].id === sActId) {
                aFiles[i].code = mPay.code;
                break;
              }
            }
          }
        }
        if (Array.isArray(mPay.breakpointLines)) {
          oModel.setProperty("/breakpointLines", mPay.breakpointLines.slice());
        }
        this._refreshBreakpointText();
        this._syncAceMarkers();
        return;
      }

      if (sCommand === "select_file" && mPay.fileId) {
        var aAll = oModel.getProperty("/files") || [];
        var oFound = aAll.find(function (f) { return f.id === mPay.fileId; });
        if (oFound && oFound.id !== oModel.getProperty("/activeFileId")) {
          this._activateFileObject(oFound);
          this._syncPopoutSnapshot(false);
        }
        return;
      }

      if (sCommand === "toggle_bp" && mPay.line) {
        this._toggleBreakpointLine(mPay.line);
        return;
      }

      if (sCommand === "run_code") {
        if (typeof mPay.code === "string") {
          this._setEditorSourceSafely(mPay.code);
        }
        if (Array.isArray(mPay.breakpointLines)) {
          oModel.setProperty("/breakpointLines", mPay.breakpointLines.slice());
          this._refreshBreakpointText();
          this._syncAceMarkers();
        }
        this._executeAction("run", typeof mPay.code === "string" ? mPay.code : undefined, {
          debugMode: Boolean(mPay.debugMode),
          selectionInputs: mPay.selectionInputs
        });
        return;
      }

      if (sCommand === "debug_step") {
        var sAct = mPay.action;
        if (sAct === "f5") { this.onDebugStepInto(); }
        else if (sAct === "f6") { this.onDebugStepOver(); }
        else if (sAct === "f7") { this.onDebugStepOut(); }
        else if (sAct === "f8") { this.onMemoryPanelRunOrContinue(); }
        else if (sAct === "stop") { this.onDebugStop(); }
      }
    },

    applyExternalSnapshot: function (oSnap) {
      if (!oSnap || typeof oSnap !== "object") { return; }
      var oModel = this.getView() && this.getView().getModel("sandbox");
      var oOData = this.getView() && this.getView().getModel("odata");
      if (!oModel) { return; }

      // Sync source code edits made in a detached Editor tab (only if main editor is not focused)
      var oEditor = this.byId("abapCodeEditor");
      var oEdDom = oEditor && oEditor.getDomRef && oEditor.getDomRef();
      var bMainEditorFocused = Boolean(oEdDom && document.activeElement && oEdDom.contains(document.activeElement));
      if (!bMainEditorFocused && typeof oSnap.code === "string" && oSnap.code !== (oModel.getProperty("/activeCode") || "")) {
        this._setEditorSourceSafely(oSnap.code);
      }
      if (Array.isArray(oSnap.breakpointLines)) {
        oModel.setProperty("/breakpointLines", oSnap.breakpointLines.slice());
        this._refreshBreakpointText();
        this._syncAceMarkers();
      }

      if (typeof oSnap.outputText === "string") {
        oModel.setProperty("/outputText", oSnap.outputText);
      }
      if (typeof oSnap.consoleStatusText === "string") {
        oModel.setProperty("/consoleStatusText", oSnap.consoleStatusText);
        var bHasErr = Array.isArray(oSnap.errors) && oSnap.errors.length > 0;
        oModel.setProperty("/consoleStatusState", bHasErr ? "Error" : "Success");
        oModel.setProperty("/consoleStatusIcon", bHasErr ? "sap-icon://error" : "sap-icon://sys-enter-2");
      }
      if (Array.isArray(oSnap.errors)) {
        oModel.setProperty("/errors", oSnap.errors);
      }
      if (Array.isArray(oSnap.unitTests)) {
        oModel.setProperty("/unitTests", oSnap.unitTests);
      }
      if (Array.isArray(oSnap.lintIssues)) {
        oModel.setProperty("/lintIssues", oSnap.lintIssues);
      }
      if (oSnap.database && typeof oSnap.database === "object") {
        oModel.setProperty("/database", oSnap.database);
        var sActiveTbl = oModel.getProperty("/activeSqlTable") || "zlab_orders";
        oModel.setProperty("/activeSqlRows", oSnap.database[sActiveTbl] || []);
      }
      if (oSnap.screen !== undefined) {
        this._renderScreenOutput(oSnap.screen);
      }
      if (oSnap.debug) {
        if (Array.isArray(oSnap.debug.localVariables)) {
          oModel.setProperty("/debugLocalVars", oSnap.debug.localVariables);
        }
        if (Array.isArray(oSnap.debug.globalVariables)) {
          oModel.setProperty("/debugGlobalVars", oSnap.debug.globalVariables);
        }
        if (Array.isArray(oSnap.debug.variables)) {
          oModel.setProperty("/variables", oSnap.debug.variables);
          this._updateFilteredVariables();
        }
        if (oSnap.debug.sy) {
          oModel.setProperty("/debugSy", oSnap.debug.sy);
        }
      }
      if (oOData && oSnap.odata) {
        if (typeof oSnap.odata.filter === "string") { oOData.setProperty("/filter", oSnap.odata.filter); }
        if (typeof oSnap.odata.orderby === "string") { oOData.setProperty("/orderby", oSnap.odata.orderby); }
        if (typeof oSnap.odata.top === "string") { oOData.setProperty("/top", oSnap.odata.top); }
        if (typeof oSnap.odata.httpStatus === "string") { oOData.setProperty("/httpStatus", oSnap.odata.httpStatus); }
        if (typeof oSnap.odata.responseJson === "string") { oOData.setProperty("/responseJson", oSnap.odata.responseJson); }
      }
    },

    onBeforePopoutLinkPress: function () {
      this._syncPopoutSnapshot(true);
    },

    _renderDynproScreens: function (aDynpros) {
      var oContainer = this.byId("dynproScreenContainer");
      if (!oContainer) { return; }
      oContainer.destroyItems();

      var that = this;
      (aDynpros || []).forEach(function (oScr) {
        var oFormBox = new VBox({ width: "100%" }).addStyleClass("sapUiSmallMargin");
        (oScr.fields || []).forEach(function (f) {
          oFormBox.addItem(new HBox({
            alignItems: "Center",
            items: [
              new Label({ text: f.label || f.name, width: "12rem" }).addStyleClass("sapUiTinyMarginEnd"),
              new Input({ value: String(f.value || ""), editable: Boolean(f.editable), width: "18rem" }).addStyleClass("openabapMonoText")
            ]
          }).addStyleClass("sapUiTinyMarginBottom"));
        });

        var aActionBtns = (oScr.actions || []).map(function (act) {
          return new Button({
            text: act.text || act.fcode,
            type: act.fcode === "EXEC" || act.fcode === "SAVE" ? "Emphasized" : "Default",
            press: function () {
              that._executeAction("run", undefined, {
                ucomm: act.fcode,
                skipSelectionScreen: true
              });
            }
          }).addStyleClass("sapUiTinyMarginEnd");
        });

        if (aActionBtns.length > 0) {
          oFormBox.addItem(new HBox({ items: aActionBtns }).addStyleClass("sapUiSmallMarginTop"));
        }

        oContainer.addItem(new Panel({
          headerText: "Pantalla de Diálogo Educativo (" + oScr.screenId + ") — " + (oScr.title || "CALL SCREEN"),
          content: [oFormBox]
        }).addStyleClass("sapUiSmallMarginBottom"));
      });
    },

    // =========================================================================
    // Workbench Snippet Helper & Standard CLI Actions
    // =========================================================================
    onRunCode: function () {
      var oModel = this.getView().getModel("sandbox");
      if (
        oModel.getProperty("/screenWaitingForInput") &&
        oModel.getProperty("/activeInspectorTab") === "screen" &&
        !oModel.getProperty("/isDirty")
      ) {
        this.onSubmitSelectionScreen();
        return;
      }
      this._executeAction("run");
    },

    onTestCode: function () {
      this._executeAction("test");
    },

    onLintCode: function () {
      this._executeAction("lint");
    },

    onFormatCode: function () {
      this._executeAction("format");
    },

    onSeedDb: function () {
      this._executeAction("seed");
    },

    onResetSandbox: function () {
      var that = this;
      repositoryDb.clearAll().then(function () {
        that._executeAction("reset");
      });
    },

    openCustomSnippet: function (sCode, sFileName) {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = (oModel.getProperty("/files") || []).slice();
      var sCleanName = sFileName || ("z_workbench_" + Date.now() + ".abap");
      var oExisting = aFiles.find(function (f) { return f.name === sCleanName; });
      var that = this;

      if (oExisting) {
        oExisting.code = sCode;
        oExisting.storage = "indexeddb";
        repositoryDb.saveObject(oExisting).then(function (oSaved) {
          that._activateFileObject(oSaved);
          that._rebuildRepoTree(true);
          that._executeAction("run", sCode);
        });
      } else {
        var oNew = repositoryDb.normalizeObject({
          id: "wb-" + Date.now(),
          name: sCleanName,
          title: "Consulta generada desde Workbench",
          category: "CDS y Clases",
          packageName: "ZLAB_SALES",
          objectType: "PROG",
          description: "Programa ABAP generado automáticamente desde DDIC / Open CDS Workbench.",
          code: sCode,
          storage: "indexeddb",
          custom: true
        });
        repositoryDb.saveObject(oNew).then(function (oSaved) {
          aFiles.push(oSaved);
          oModel.setProperty("/files", aFiles);
          that._activateFileObject(oSaved);
          that._rebuildRepoTree(true);
          that._executeAction("run", sCode);
        });
      }
    },

    onOpenUnitTestExample: function () {
      var oModel = this.getView().getModel("sandbox");
      var aFiles = oModel.getProperty("/files") || [];
      var oTestFile = aFiles.find(function (f) { return f.id === "clase-tests"; });
      if (oTestFile) {
        this._activateFileObject(oTestFile);
        this._executeAction("test", oTestFile.code);
      }
    },

    onCloseCliMessage: function () {
      this.getView().getModel("sandbox").setProperty("/cliMessage", "");
    },

    onSqlTableChange: function (oEvent) {
      var sKey = oEvent.getParameter("item").getKey();
      this.getView().getModel("sandbox").setProperty("/activeSqlTable", sKey);
      this._syncPopoutSnapshot();
    },

    onSelectInspectorTab: function (oEvent) {
      var sKey = oEvent.getParameter("key");
      if (sKey === "odata") {
        var oOData = this.getView().getModel("odata");
        if (oOData.getProperty("/httpStatus") === "Pendiente") {
          this.onODataGet();
        }
      }
      this._syncPopoutSnapshot();
    },

    onODataGet: function () {
      var oOData = this.getView().getModel("odata");
      var that = this;
      var sFilter = (oOData.getProperty("/filter") || "").trim();
      var sOrderBy = (oOData.getProperty("/orderby") || "").trim();
      var sTop = String(oOData.getProperty("/top") || "").trim();

      oOData.setProperty("/busy", true);
      apiClient.odataOrdersGet({
        $filter: sFilter,
        $orderby: sOrderBy,
        $top: sTop,
        $count: "true"
      })
        .then(function (resp) {
          oOData.setProperty("/httpStatus", "HTTP " + resp.status + " (navegador)");
          oOData.setProperty("/responseJson", JSON.stringify(resp.data, null, 2));
        })
        .catch(function (err) {
          oOData.setProperty("/httpStatus", "Error de red");
          oOData.setProperty("/responseJson", String(err));
        })
        .finally(function () {
          oOData.setProperty("/busy", false);
          that._syncPopoutSnapshot();
        });
    },

    onODataPost: function () {
      var oOData = this.getView().getModel("odata");
      var oSandbox = this.getView().getModel("sandbox");
      var oWb = this.getView().getModel("workbench");

      oOData.setProperty("/busy", true);
      apiClient.odataOrdersPost({
        order_id: oOData.getProperty("/newOrderId"),
        customer_id: "CUST-001",
        product_id: "PRD-101",
        quantity: 5,
        net_amount: Number(oOData.getProperty("/newOrderAmount")),
        status: oOData.getProperty("/newOrderStatus")
      })
        .then(function (resp) {
          oOData.setProperty("/httpStatus", "HTTP " + resp.status + " (navegador)");
          oOData.setProperty("/responseJson", JSON.stringify(resp.data, null, 2));
          MessageToast.show("POST OData v4 completado");
          return apiClient.odataOrdersGet({});
        })
        .then(function (allResp) {
          var all = allResp && allResp.data;
          if (all && Array.isArray(all.value)) {
            oSandbox.setProperty("/database/zlab_orders", all.value);
            if ((oSandbox.getProperty("/activeSqlTable") || "zlab_orders") === "zlab_orders") {
              oSandbox.setProperty("/activeSqlRows", all.value);
            }
            if (oWb) {
              oWb.setProperty("/database/zlab_orders", all.value);
            }
          }
        })
        .catch(function (err) {
          oOData.setProperty("/responseJson", String(err));
        })
        .finally(function () {
          oOData.setProperty("/busy", false);
        });
    },

    onODataReset: function () {
      var oOData = this.getView().getModel("odata");
      var oSandbox = this.getView().getModel("sandbox");
      var oWb = this.getView().getModel("workbench");

      oOData.setProperty("/busy", true);
      apiClient.odataOrdersDelete({ reset: "true" })
        .then(function (resp) {
          oOData.setProperty("/httpStatus", "HTTP " + resp.status + " (navegador)");
          oOData.setProperty("/responseJson", JSON.stringify(resp.data, null, 2));
          MessageToast.show("Tabla zlab_orders restaurada");
          return apiClient.workbenchGet();
        })
        .then(function (wbResp) {
          var db = wbResp && wbResp.data && wbResp.data.database;
          if (db) {
            oSandbox.setProperty("/database", db);
            var sCurrSql = oSandbox.getProperty("/activeSqlTable") || "zlab_orders";
            oSandbox.setProperty("/activeSqlRows", db[sCurrSql] || db.zlab_orders || []);
            if (oWb) {
              oWb.setProperty("/database", db);
            }
          }
        })
        .finally(function () {
          oOData.setProperty("/busy", false);
        });
    },

    onClearConsole: function () {
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/outputText", "");
      oModel.setProperty("/errors", []);
      oModel.setProperty("/consoleStatusText", "Consola limpia · Pulsa 'Ejecutar código' o F8");
      oModel.setProperty("/consoleStatusState", "None");
      oModel.setProperty("/consoleStatusIcon", "sap-icon://command-line-interfaces");
      var oConsole = this.byId("consoleOutputArea");
      if (oConsole && oConsole.setValue) {
        oConsole.setValue("");
      }
    },

    _getCurrentCode: function () {
      var oEditor = this.byId("abapCodeEditor");
      var sEditorVal = null;
      if (oEditor) {
        try {
          var oAce = this._getAceInstance();
          if (oAce && typeof oAce.getValue === "function") {
            sEditorVal = oAce.getValue();
          } else if (typeof oEditor.getCurrentValue === "function") {
            sEditorVal = oEditor.getCurrentValue();
          } else if (typeof oEditor.getValue === "function") {
            sEditorVal = oEditor.getValue();
          }
        } catch (_e) {
          sEditorVal = null;
        }
      }
      var oModel = this.getView().getModel("sandbox");
      if (typeof sEditorVal === "string") {
        // Only fall back if Ace hasn't hydrated yet while model already holds non-empty source
        if (sEditorVal.length > 0 || !(oModel.getProperty("/activeCode") || "").length) {
          oModel.setProperty("/activeCode", sEditorVal);
          return sEditorVal;
        }
      }
      return oModel.getProperty("/activeCode") || oModel.getProperty("/editorSourceCode") || "";
    },

    _setConsoleTextAndScroll: function (sText) {
      var oModel = this.getView().getModel("sandbox");
      oModel.setProperty("/outputText", sText);
      var oConsole = this.byId("consoleOutputArea");
      if (oConsole) {
        if (oConsole.setValue) {
          oConsole.setValue(sText);
        }
        setTimeout(function () {
          var oDom = oConsole.getDomRef && oConsole.getDomRef();
          if (oDom && oDom.scrollIntoView) {
            oDom.scrollIntoView({ behavior: "smooth", block: "nearest" });
          }
        }, 40);
      }
    },

    _formatClockNow: function () {
      var d = new Date();
      var pad = function (n) { return n < 10 ? "0" + n : String(n); };
      return pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
    },

    _finalizeExecutionOutputs: function (sAction, data, oMeta) {
      var oModel = this.getView().getModel("sandbox");
      var mMeta = oMeta || {};
      var iRunCount = (oModel.getProperty("/runCount") || 0) + (mMeta.fromDebuggerCompletion ? 0 : 1);
      var aOutLines = Array.isArray(data.output) ? data.output.slice() : [];
      var aErrors = Array.isArray(data.errors) ? data.errors : [];
      var aVars = Array.isArray(data.variables) ? data.variables : [];
      var aBps = Array.isArray(data.breakpoints) ? data.breakpoints : [];
      var nDur = data.durationMs !== undefined ? data.durationMs : 0;
      var nSteps = data.stepsExecuted || 0;
      var oScreen = data.screen || null;

      if (aErrors.length > 0) {
        aErrors.forEach(function (e) {
          aOutLines.push(
            "[ERROR" + (e.line ? " línea " + e.line : "") + "] " + (e.message || "Error de ejecución")
          );
        });
      } else if (aOutLines.length === 0 && !(oScreen && oScreen.waitingForSelectionInput)) {
        aOutLines.push(
          "[OpenABAP Runtime] Ejecución #" + iRunCount + " completada sin errores en " + nDur + " ms (" + nSteps + " pasos, sy-subrc=" + (data.sySubrc !== undefined ? data.sySubrc : 0) + ")."
        );
        aOutLines.push(
          "El programa no escribió texto en consola (usa out->write( ... ) o WRITE ...). Variables en memoria: " + aVars.length + " (ver pestaña Depurador)."
        );
      }

      var sConsoleText = aOutLines.join("\n");
      oModel.setProperty("/runCount", iRunCount);
      oModel.setProperty("/errors", aErrors);
      oModel.setProperty("/unitTests", data.unitTests || []);
      oModel.setProperty("/lintIssues", data.lintIssues || []);
      oModel.setProperty("/sySubrc", data.sySubrc !== undefined ? data.sySubrc : 0);
      oModel.setProperty("/syDbcnt", data.syDbcnt !== undefined ? data.syDbcnt : 0);
      oModel.setProperty("/stepsExecuted", nSteps);
      oModel.setProperty("/maxSteps", data.maxSteps || 25000);
      oModel.setProperty("/durationMs", nDur);
      oModel.setProperty("/auditId", data.auditId || "");
      oModel.setProperty("/debugGlobalVars", aVars);
      oModel.setProperty("/debugLocalVars", []);
      oModel.setProperty("/variables", aVars);
      oModel.setProperty("/breakpoints", aBps);

      var aSqlTrace = Array.isArray(data.sqlTrace) ? data.sqlTrace : [];
      var aProfiler = Array.isArray(data.profilerEntries) ? data.profilerEntries : [];
      var aAuthTrace = Array.isArray(data.authTrace) ? data.authTrace : [];
      var iTraceTotal = aSqlTrace.length + aAuthTrace.length;
      oModel.setProperty("/sqlTrace", aSqlTrace);
      oModel.setProperty("/profilerEntries", aProfiler);
      oModel.setProperty("/authTrace", aAuthTrace);
      oModel.setProperty("/traceBadgeCount", iTraceTotal > 0 ? String(iTraceTotal) : "");
      oModel.setProperty(
        "/traceSummaryText",
        "ST05: " + aSqlTrace.length + " operaciones SQL/EML · SAT: " + aProfiler.length +
        " unidades perfiladas (" + nDur + " ms, " + nSteps + " pasos) · SU53: " + aAuthTrace.length + " chequeos de autorización."
      );
      if (aAuthTrace.length > 0 && oComponent && oComponent.getModel) {
        var oWbModelRef = oComponent.getModel("workbench");
        if (oWbModelRef) {
          var oSnapAfter = abapBrowserRuntime.getWorkbenchSnapshot();
          if (oSnapAfter && Array.isArray(oSnapAfter.authCheckLogs)) {
            oWbModelRef.setProperty("/authCheckLogs", oSnapAfter.authCheckLogs);
          }
        }
      }

      this._updateFilteredVariables();
      this._refreshBreakpointText();

      // Render Clean-Room Screen (Selection Screen, Classical List, Open ALV, Dialog Screen)
      this._renderScreenOutput(oScreen);

      if (oScreen && oScreen.waitingForSelectionInput) {
        oModel.setProperty(
          "/consoleStatusText",
          "Pantalla de Selección (1000) abierta · Rellena los parámetros y pulsa Ejecutar (F8)"
        );
        oModel.setProperty("/consoleStatusState", "Information");
        oModel.setProperty("/consoleStatusIcon", "sap-icon://desktop-mobile");
      } else if (data.success) {
        oModel.setProperty(
          "/consoleStatusText",
          "Ejecución #" + iRunCount + " OK · " + nDur + " ms · " + nSteps + " pasos · " + this._formatClockNow()
        );
        oModel.setProperty("/consoleStatusState", "Success");
        oModel.setProperty("/consoleStatusIcon", "sap-icon://sys-enter-2");
      } else {
        oModel.setProperty(
          "/consoleStatusText",
          "Ejecución #" + iRunCount + " con " + aErrors.length + " incidencia(s) · " + nDur + " ms · " + this._formatClockNow()
        );
        oModel.setProperty("/consoleStatusState", "Error");
        oModel.setProperty("/consoleStatusIcon", "sap-icon://error");
      }

      if (data.databaseSnapshot) {
        oModel.setProperty("/database", data.databaseSnapshot);
        var sActiveTbl = oModel.getProperty("/activeSqlTable") || "zlab_orders";
        oModel.setProperty("/activeSqlRows", data.databaseSnapshot[sActiveTbl] || []);
      }

      var bHasRichScreen = Boolean(
        oScreen && (
          oScreen.waitingForSelectionInput ||
          (Array.isArray(oScreen.alvTables) && oScreen.alvTables.length > 0) ||
          (Array.isArray(oScreen.dynproScreens) && oScreen.dynproScreens.length > 0) ||
          (oScreen.hasSelectionScreen && Array.isArray(oScreen.listLines) && oScreen.listLines.length > 0)
        )
      );

      if (sAction === "test") {
        oModel.setProperty("/activeInspectorTab", "tests");
        oModel.setProperty("/outputText", sConsoleText);
      } else if (bHasRichScreen) {
        oModel.setProperty("/activeInspectorTab", "screen");
        oModel.setProperty("/outputText", sConsoleText);
      } else {
        oModel.setProperty("/activeInspectorTab", "console");
        this._setConsoleTextAndScroll(sConsoleText);
      }

      this._syncPopoutSnapshot();

      if (!mMeta.fromDebuggerCompletion) {
        var iBpCount = aBps.length;
        if (oScreen && oScreen.waitingForSelectionInput) {
          MessageToast.show("Pantalla de Selección (1000) lista — pulsa Ejecutar (F8)");
        } else {
          MessageToast.show(
            data.success
              ? "Ejecución #" + iRunCount + " completada en " + nDur + " ms" + (iBpCount > 0 ? " (" + iBpCount + " BREAK-POINT)" : "")
              : "Ejecución finalizada con incidencias (ver Consola)"
          );
        }
      }
    },

    _applyExecutionResult: function (sAction, data, oExecMeta) {
      var oModel = this.getView().getModel("sandbox");
      var oComponent = this.getOwnerComponent();
      var mMeta = oExecMeta || {};

      if (sAction === "format" && typeof data.formattedCode === "string") {
        var sId = oModel.getProperty("/activeFileId");
        var aFiles = oModel.getProperty("/files") || [];
        for (var i = 0; i < aFiles.length; i++) {
          if (aFiles[i] && aFiles[i].id === sId) {
            aFiles[i].code = data.formattedCode;
            break;
          }
        }
        this._setEditorSourceSafely(data.formattedCode);
        oModel.setProperty("/isDirty", true);
        oModel.setProperty("/cliMessage", "Comando format aplicado: indentación Clean ABAP normalizada (pulsa Guardar para persistir en IndexedDB).");
        MessageToast.show("Código formateado");
        return;
      }

      if (sAction === "lint" && Array.isArray(data.lintIssues)) {
        oModel.setProperty("/lintIssues", data.lintIssues);
        oModel.setProperty("/activeInspectorTab", "lint");
        oModel.setProperty(
          "/cliMessage",
          data.lintIssues.length === 0
            ? "Comando lint: 0 hallazgos de Clean ABAP o seguridad."
            : "Comando lint: " + data.lintIssues.length + " hallazgo(s) detectado(s)."
        );
        this._syncPopoutSnapshot();
        return;
      }

      if (sAction === "seed" || sAction === "reset") {
        this._clearActiveDebugSession(false);
        this._resetScreenState();
        if (sAction === "reset" && oComponent && oComponent.resetToInitialData) {
          oComponent.resetToInitialData();
          this._rebuildRepoTree(true);
        }
        if (data.databaseSnapshot) {
          oModel.setProperty("/database", data.databaseSnapshot);
          var sTbl = oModel.getProperty("/activeSqlTable") || "zlab_orders";
          oModel.setProperty("/activeSqlRows", data.databaseSnapshot[sTbl] || []);
        }
        var sActiveId = oModel.getProperty("/activeFileId");
        if (sActiveId) {
          this._syncTreeSelection(sActiveId);
        }
        oModel.setProperty(
          "/cliMessage",
          sAction === "reset"
            ? "Comando reset completado: IndexedDB vaciado, árbol SE80 y BD sintética restaurados."
            : "Comando seed completado: tablas sintéticas recargadas."
        );
        this._syncPopoutSnapshot();
        MessageToast.show(sAction === "reset" ? "Sandbox e IndexedDB restaurados" : "Fixtures recargados");
        return;
      }

      // If Selection Screen is waiting for user inputs, open it before starting /h step-by-step on START-OF-SELECTION
      if (data.screen && data.screen.waitingForSelectionInput) {
        this._clearActiveDebugSession(false);
        this._finalizeExecutionOutputs(sAction, data, mMeta);
        return;
      }

      // Check whether to launch the interactive /h step-by-step debugger
      var aTrace = Array.isArray(data.debugTrace) ? data.debugTrace : [];
      var bHasHitBp = aTrace.some(function (t) { return t && t.isBreakpoint; });
      var bShouldDebug = sAction === "run" && aTrace.length > 0 && (Boolean(mMeta.debugArmed) || bHasHitBp);

      if (bShouldDebug) {
        // Populate screen/metrics in background while debugger pauses on step 0 or first BP
        this._finalizeExecutionOutputs(sAction, data, { fromDebuggerCompletion: true });
        var bJumpToBp = !mMeta.debugArmed && bHasHitBp;
        this._startDebugSession(data, bJumpToBp);
        MessageToast.show(
          bJumpToBp
            ? "Depurador /h detenido en BREAK-POINT — usa F5/F6/F7/F8"
            : "Depurador /h iniciado (" + aTrace.length + " pasos) — usa F5/F6/F7/F8"
        );
        return;
      }

      this._clearActiveDebugSession(false);
      this._finalizeExecutionOutputs(sAction, data, mMeta);
    },

    _executeAction: function (sAction, sCodeOverride, oExtraOpts) {
      var oModel = this.getView().getModel("sandbox");
      var oWbModel = this.getView().getModel("workbench");
      var mOpts = oExtraOpts || {};

      oModel.setProperty("/busy", true);
      oModel.setProperty("/cliMessage", "");

      var bDebugArmed = mOpts.debugMode !== undefined ? Boolean(mOpts.debugMode) : Boolean(oModel.getProperty("/debugArmed"));
      var aManualBps = oModel.getProperty("/breakpointLines") || [];
      var sCode = sCodeOverride !== undefined ? sCodeOverride : this._getCurrentCode();
      var bHasInlineBp = /\bBREAK-POINT\b/i.test(sCode);
      var bCaptureDebugTrace = sAction === "run" && (bDebugArmed || aManualBps.length > 0 || bHasInlineBp);

      if (sAction === "run") {
        oModel.setProperty("/consoleStatusText", "Ejecutando código ABAP en el sandbox...");
        oModel.setProperty("/consoleStatusState", "Information");
        oModel.setProperty("/consoleStatusIcon", "sap-icon://pending");
      }

      try {
        var aFiles = oModel.getProperty("/files") || [];
        var aRepoSources = aFiles
          .filter(function (f) {
            if (!f || typeof f.code !== "string") { return false; }
            var sName = (f.name || "").toLowerCase();
            return (
              f.objectType === "CLAS" ||
              f.objectType === "INTF" ||
              f.objectType === "INCL" ||
              f.objectType === "FUGR" ||
              sName.indexOf("zcl_") === 0 ||
              sName.indexOf("ycl_") === 0 ||
              sName.indexOf("zif_") === 0 ||
              sName.indexOf("yif_") === 0 ||
              sName.indexOf("zfg_") === 0 ||
              sName.indexOf("z_inc_") === 0
            );
          })
          .map(function (f) {
            var sTech = (f.techName || String(f.name || "").replace(/\.abap$/i, "")).toUpperCase();
            return "* @openabap-name: " + sTech + "\n" + f.code;
          });

        var oCurrentDb = oModel.getProperty("/database");
        var aCdsViews = (oWbModel && oWbModel.getProperty("/cdsViews")) || [];

        // Execute immediately with the real Clean-Room OpenABAP engine in-browser (no network/iframe hangs)
        var oResult = abapBrowserRuntime.execute({
          action: sAction,
          code: sCode,
          database: oCurrentDb,
          cdsViews: aCdsViews,
          repositorySources: aRepoSources,
          debugMode: bCaptureDebugTrace,
          breakpointLines: aManualBps,
          selectionInputs: mOpts.selectionInputs,
          skipSelectionScreen: mOpts.skipSelectionScreen,
          ucomm: mOpts.ucomm
        });

        this._applyExecutionResult(sAction, oResult, {
          debugArmed: bDebugArmed,
          fromSelectionScreen: Boolean(mOpts.selectionInputs)
        });
      } catch (err) {
        var sErr = "Error de ejecución en el sandbox: " + (err && err.message ? err.message : String(err));
        oModel.setProperty("/cliMessage", sErr);
        oModel.setProperty("/errors", [{ type: "runtime", message: sErr }]);
        oModel.setProperty("/activeInspectorTab", "console");
        oModel.setProperty("/consoleStatusText", "Error de ejecución · " + this._formatClockNow());
        oModel.setProperty("/consoleStatusState", "Error");
        oModel.setProperty("/consoleStatusIcon", "sap-icon://error");
        this._setConsoleTextAndScroll("[ERROR] " + sErr);
      } finally {
        oModel.setProperty("/busy", false);
      }
    }
  });
});
