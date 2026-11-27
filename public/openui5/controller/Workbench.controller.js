sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "sap/m/Column",
  "sap/m/ColumnListItem",
  "sap/m/Text",
  "sap/m/Button",
  "sap/m/Dialog",
  "sap/m/VBox",
  "sap/m/HBox",
  "sap/m/Label",
  "sap/m/Input",
  "sap/m/Select",
  "sap/m/TextArea",
  "sap/m/ObjectStatus",
  "sap/ui/core/Item",
  "openabap/lab/model/windowBus",
  "openabap/lab/model/apiClient",
  "openabap/lab/model/repositoryDb"
], function (
  Controller,
  MessageToast,
  Column,
  ColumnListItem,
  Text,
  Button,
  Dialog,
  VBox,
  HBox,
  Label,
  Input,
  Select,
  TextArea,
  ObjectStatus,
  Item,
  windowBus,
  apiClient,
  repositoryDb
) {
  "use strict";

  return Controller.extend("openabap.lab.controller.Workbench", {
    onInit: function () {
      this._bSuppressCdsLive = false;
      this._iCdsTimer = null;
      this._bSuppressBdefLive = false;
      this._iBdefTimer = null;
    },

    onAfterRendering: function () {
      var oWb = this.getView().getModel("workbench");
      if (!oWb) { return; }

      var oSelectedTable = oWb.getProperty("/selectedTable");
      if (oSelectedTable && oSelectedTable.name) {
        this._renderDdicDataBrowser(oSelectedTable.name);
      }

      var oInitPreview = oWb.getProperty("/cdsPreview");
      if (oInitPreview && Array.isArray(oInitPreview.columns)) {
        this._renderDynamicTable("cdsPreviewTable", oInitPreview.columns, oInitPreview.rows || []);
      }

      if (!this._bRapInitialized) {
        this._bRapInitialized = true;
        var aBindings = oWb.getProperty("/serviceBindings") || [];
        if (aBindings.length > 0) {
          this._loadRapPreview(aBindings[0]);
        }
      }
    },

    onExit: function () {
      if (this._iCdsTimer) {
        clearTimeout(this._iCdsTimer);
      }
      if (this._iBdefTimer) {
        clearTimeout(this._iBdefTimer);
      }
    },

    onCloseStatusMessage: function () {
      this.getView().getModel("workbench").setProperty("/statusMessage", "");
    },

    _setStatus: function (sText, sType) {
      var oWb = this.getView().getModel("workbench");
      oWb.setProperty("/statusMessage", sText || "");
      oWb.setProperty("/statusType", sType || "Information");
    },

    _formatAuthRulesForTable: function (oProfile) {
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
    },

    _applyWorkbenchSnapshot: function (oSnap) {
      if (!oSnap) { return; }
      var oWb = this.getView().getModel("workbench");
      var oSandbox = this.getView().getModel("sandbox");

      oWb.setProperty("/ddicTables", oSnap.ddicTables || []);
      if (Array.isArray(oSnap.domains)) { oWb.setProperty("/domains", oSnap.domains); }
      if (Array.isArray(oSnap.dataElements)) { oWb.setProperty("/dataElements", oSnap.dataElements); }
      if (Array.isArray(oSnap.messageClasses)) {
        oWb.setProperty("/messageClasses", oSnap.messageClasses);
        var sCurMsgCls = oWb.getProperty("/selectedMessageClass/name");
        var oFoundCls = oSnap.messageClasses.find(function (c) { return c.name === sCurMsgCls; }) || oSnap.messageClasses[0];
        if (oFoundCls) { oWb.setProperty("/selectedMessageClass", oFoundCls); }
      }
      oWb.setProperty("/cdsViews", oSnap.cdsViews || []);
      if (Array.isArray(oSnap.bdefs)) {
        oWb.setProperty("/bdefs", oSnap.bdefs);
        var sCurBdef = oWb.getProperty("/selectedBdefName");
        var oFoundBdef = oSnap.bdefs.find(function (b) { return b.name === sCurBdef; }) || oSnap.bdefs[0];
        if (oFoundBdef) {
          oWb.setProperty("/selectedBdefMeta", oFoundBdef);
        }
      }
      oWb.setProperty("/serviceBindings", oSnap.serviceBindings || []);
      if (Array.isArray(oSnap.authProfiles)) {
        oWb.setProperty("/authProfiles", oSnap.authProfiles);
        var sProfId = oSnap.activeAuthProfileId || oWb.getProperty("/activeAuthProfileId") || "Z_DEV_FULL";
        oWb.setProperty("/activeAuthProfileId", sProfId);
        var oProf = oSnap.authProfiles.find(function (p) { return p.id === sProfId; }) || oSnap.authProfiles[0];
        if (oProf) {
          oWb.setProperty("/activeAuthProfile", oProf);
          oWb.setProperty("/activeAuthRulesDisplay", this._formatAuthRulesForTable(oProf));
        }
      }
      if (Array.isArray(oSnap.authCheckLogs)) {
        oWb.setProperty("/authCheckLogs", oSnap.authCheckLogs);
      }
      oWb.setProperty("/transports", oSnap.transports || []);
      oWb.setProperty("/database", oSnap.database || {});

      var aTransports = oSnap.transports || [];
      var oActiveTr = aTransports[0] || { id: "", objects: [] };
      oWb.setProperty("/activeTransportId", oActiveTr.id || "");
      oWb.setProperty("/activeTransportObjects", oActiveTr.objects || []);

      var sCurTbl = oWb.getProperty("/selectedTable/name");
      var aTables = oSnap.ddicTables || [];
      var oFoundTbl = aTables.find(function (t) { return t.name === sCurTbl; }) || aTables[0] || {};
      oWb.setProperty("/selectedTable", oFoundTbl);
      if (oFoundTbl.name) {
        this._renderDdicDataBrowser(oFoundTbl.name);
      }

      if (oSandbox && oSnap.database) {
        oSandbox.setProperty("/database", oSnap.database);
        var sSqlTbl = oSandbox.getProperty("/activeSqlTable") || "zlab_orders";
        oSandbox.setProperty("/activeSqlRows", oSnap.database[sSqlTbl] || []);
      }

      windowBus.publishWorkbenchChange("workbench_snapshot");
    },

    _renderDynamicTable: function (sTableId, aColumns, aRows, fnOnDelete) {
      var oTable = this.byId(sTableId);
      if (!oTable) { return; }

      oTable.destroyColumns();
      oTable.destroyItems();

      if (!Array.isArray(aColumns) || aColumns.length === 0) {
        return;
      }

      aColumns.forEach(function (sCol) {
        oTable.addColumn(new Column({
          header: new Text({ text: sCol })
        }));
      });

      if (fnOnDelete) {
        oTable.addColumn(new Column({
          width: "5rem",
          header: new Text({ text: "Acción" })
        }));
      }

      (aRows || []).forEach(function (oRow) {
        var aCells = aColumns.map(function (sCol) {
          var v = oRow[sCol];
          return new Text({
            text: v === undefined || v === null ? "" : String(v)
          }).addStyleClass("openabapMonoText");
        });

        if (fnOnDelete) {
          var sKeyVal = String(oRow[aColumns[0]] || "");
          aCells.push(new Button({
            icon: "sap-icon://delete",
            type: "Transparent",
            tooltip: "Eliminar fila sintética",
            press: function () {
              fnOnDelete(sKeyVal);
            }
          }));
        }

        oTable.addItem(new ColumnListItem({ cells: aCells }));
      });
    },

    _renderDdicDataBrowser: function (sTableName) {
      var oWb = this.getView().getModel("workbench");
      var aTables = oWb.getProperty("/ddicTables") || [];
      var oDef = aTables.find(function (t) { return t.name === sTableName; });
      var oDb = oWb.getProperty("/database") || {};
      var aRows = oDb[sTableName] || [];
      var aCols = oDef
        ? oDef.fields.map(function (f) { return f.name; })
        : (aRows[0] ? Object.keys(aRows[0]) : []);

      this._renderDynamicTable("ddicDataBrowserTable", aCols, aRows, function (sKeyVal) {
        this._deleteDdicRow(sTableName, sKeyVal);
      }.bind(this));
    },

    onSelectWorkbenchTab: function (oEvent) {
      var sKey = oEvent.getParameter("key");
      var mTabMap = { ddic: "wb-ddic", ddicMeta: "wb-ddic", cds: "wb-cds", bdef: "wb-cds", rap: "wb-srvb", auth: "wb-transports", transport: "wb-transports" };
      var oUiModel = this.getView().getModel("ui");
      if (oUiModel && oUiModel.getProperty("/selectedKey") === "workbench") {
        oUiModel.setProperty("/activeAuxTabUrl", windowBus.buildAuxUrl(mTabMap[sKey] || "wb-ddic"));
      }
      if (sKey === "ddic") {
        var sTbl = this.getView().getModel("workbench").getProperty("/selectedTable/name");
        if (sTbl) { this._renderDdicDataBrowser(sTbl); }
      } else if (sKey === "cds") {
        var oPrev = this.getView().getModel("workbench").getProperty("/cdsPreview");
        if (oPrev && Array.isArray(oPrev.columns)) {
          this._renderDynamicTable("cdsPreviewTable", oPrev.columns, oPrev.rows || []);
        }
      } else if (sKey === "rap") {
        this.onRapPreviewSearch();
      }
    },

    onSelectDdicTable: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oCtx = oItem.getBindingContext("workbench");
      if (!oCtx) { return; }
      var oTableDef = oCtx.getObject();
      this.getView().getModel("workbench").setProperty("/selectedTable", oTableDef);
      this._renderDdicDataBrowser(oTableDef.name);
    },

    onOpenTableInSandbox: function () {
      var oWb = this.getView().getModel("workbench");
      var oTbl = oWb.getProperty("/selectedTable");
      if (!oTbl || !oTbl.name) { return; }
      var sName = oTbl.name;
      var aFields = (oTbl.fields || []).slice(0, 4).map(function (f) { return f.name; });
      var sCode = [
        "REPORT z_query_" + sName + ".",
        "* Consulta generada desde el Diccionario DDIC abierto (" + sName.toUpperCase() + ")",
        "SELECT *",
        "  FROM " + sName,
        "  INTO TABLE @DATA(lt_datos).",
        "",
        "out->write( |Tabla " + sName.toUpperCase() + " -> { sy-dbcnt } registros (sy-subrc = { sy-subrc })| ).",
        "LOOP AT lt_datos INTO DATA(ls_fila).",
        "  out->write( |  " + aFields.map(function (f) { return f + "={ ls_fila-" + f + " }"; }).join(" \\| ") + "| ).",
        "ENDLOOP."
      ].join("\n");
      this._sendSnippetToSandbox(sCode, "z_query_" + sName + ".abap");
    },

    onOpenCreateTableDialog: function () {
      var oNameInput = new Input({ value: "zlab_shipments", placeholder: "zlab_mi_tabla" });
      var oPkgInput = new Input({ value: "ZLAB_CUSTOM", placeholder: "ZLAB_CUSTOM" });
      var oDescInput = new Input({ value: "Envíos logísticos sintéticos creados en el laboratorio" });
      var oFieldsArea = new TextArea({
        rows: 5,
        width: "100%",
        value: [
          "shipment_id:CHAR:12:KEY:ID de envío",
          "order_id:CHAR:12::Pedido asociado",
          "carrier:STRING:40::Transportista demo",
          "weight_kg:DEC:10::Peso en kg",
          "status:CHAR:12::IN_TRANSIT | DELIVERED"
        ].join("\n")
      }).addStyleClass("openabapMonoText");

      var oDialog = new Dialog({
        title: "Crear Tabla Transparente DDIC (Prefijo obligatorio ZLAB_)",
        contentWidth: "36rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Nombre de tabla (zlab_*)", required: true }),
              oNameInput,
              new Label({ text: "Paquete", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oPkgInput,
              new Label({ text: "Descripción" }).addStyleClass("sapUiTinyMarginTop"),
              oDescInput,
              new Label({ text: "Campos (formato: nombre:TIPO:longitud:KEY:descripción)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oFieldsArea
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Activar Tabla DDIC",
          type: "Emphasized",
          press: function () {
            var aLines = (oFieldsArea.getValue() || "").split("\n").map(function (l) { return l.trim(); }).filter(Boolean);
            var aFields = aLines.map(function (line, idx) {
              var aParts = line.split(":");
              return {
                name: (aParts[0] || ("col_" + idx)).trim(),
                dataType: (aParts[1] || "STRING").trim().toUpperCase(),
                length: Number(aParts[2]) || 20,
                isKey: (aParts[3] || "").trim().toUpperCase() === "KEY" || idx === 0,
                notNull: (aParts[3] || "").trim().toUpperCase() === "KEY" || idx === 0,
                description: (aParts[4] || aParts[0] || "").trim()
              };
            });

            var oSeedRow = {};
            aFields.forEach(function (f, i) {
              if (f.dataType === "INT4" || f.dataType === "DEC" || f.dataType === "CURR") {
                oSeedRow[f.name] = i === 0 ? 1 : 25;
              } else {
                oSeedRow[f.name] = i === 0 ? "DEMO-001" : "MUESTRA_LAB";
              }
            });

            apiClient.workbenchPost({
              action: "create_table",
              tableDef: {
                name: oNameInput.getValue(),
                packageName: oPkgInput.getValue(),
                description: oDescInput.getValue(),
                custom: true,
                fields: aFields
              },
              seedRow: oSeedRow
            })
              .then(function (resp) {
                if (!resp.ok) {
                  this._setStatus((resp.data && resp.data.error) || "Error creando tabla", "Error");
                  return;
                }
                this._applyWorkbenchSnapshot(resp.data.workbench);
                if (resp.data.metadataXml) {
                  this.getView().getModel("workbench").setProperty("/metadataXml", resp.data.metadataXml);
                }
                if (resp.data.table) {
                  this.getView().getModel("workbench").setProperty("/selectedTable", resp.data.table);
                  this._renderDdicDataBrowser(resp.data.table.name);
                }
                this._setStatus(resp.data.message, "Success");
                MessageToast.show("Tabla DDIC activada");
                oDialog.close();
              }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({
          text: "Cancelar",
          press: function () { oDialog.close(); }
        }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenAddRowDialog: function () {
      var oWb = this.getView().getModel("workbench");
      var oTbl = oWb.getProperty("/selectedTable");
      if (!oTbl || !oTbl.fields) { return; }

      var mInputs = {};
      var aFormItems = [];
      oTbl.fields.forEach(function (f) {
        aFormItems.push(new Label({ text: f.name + " (" + f.dataType + ")", required: f.isKey }));
        var oInp = new Input({
          placeholder: f.description || f.name,
          value: f.dataType === "INT4" || f.dataType === "DEC" || f.dataType === "CURR" ? "10" : ""
        });
        mInputs[f.name] = oInp;
        aFormItems.push(oInp);
      });

      var oDialog = new Dialog({
        title: "Insertar Fila Sintética en " + oTbl.name.toUpperCase(),
        contentWidth: "30rem",
        content: [new VBox({ items: aFormItems }).addStyleClass("sapUiMediumMargin")],
        beginButton: new Button({
          text: "Guardar Registro",
          type: "Emphasized",
          press: function () {
            var oRow = {};
            Object.keys(mInputs).forEach(function (k) {
              oRow[k] = mInputs[k].getValue();
            });
            apiClient.workbenchPost({
              action: "upsert_row",
              tableName: oTbl.name,
              row: oRow
            })
              .then(function (resp) {
                if (!resp.ok) {
                  this._setStatus((resp.data && resp.data.error) || "Error guardando fila", "Error");
                  return;
                }
                this._applyWorkbenchSnapshot(resp.data.workbench);
                this._setStatus(resp.data.message, "Success");
                MessageToast.show("Registro guardado");
                oDialog.close();
              }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({
          text: "Cancelar",
          press: function () { oDialog.close(); }
        }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    _deleteDdicRow: function (sTableName, sKeyVal) {
      apiClient.workbenchPost({
        action: "delete_row",
        tableName: sTableName,
        keyValue: sKeyVal
      })
        .then(function (resp) {
          var data = resp.data || {};
          if (data.workbench) {
            this._applyWorkbenchSnapshot(data.workbench);
          }
          this._setStatus(data.message || "Registro eliminado", "Information");
        }.bind(this));
    },

    // ======================== OPEN CDS VIEWS ========================
    _setCdsCodeSafely: function (sCode, sName) {
      var oWb = this.getView().getModel("workbench");
      if (this._iCdsTimer) { clearTimeout(this._iCdsTimer); }
      this._bSuppressCdsLive = true;
      oWb.setProperty("/selectedCdsName", sName || "");
      oWb.setProperty("/cdsActiveCode", sCode || "");
      oWb.setProperty("/cdsEditorCode", sCode || "");
      var oEd = this.byId("cdsCodeEditor");
      if (oEd && oEd.setValue) {
        oEd.setValue(sCode || "");
      }
      this._iCdsTimer = setTimeout(function () {
        this._bSuppressCdsLive = false;
      }.bind(this), 200);
    },

    onSelectCdsView: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oViewObj = oItem.getBindingContext("workbench").getObject();
      this._setCdsCodeSafely(oViewObj.sourceCode, oViewObj.name);
      this._previewCdsCode(oViewObj.sourceCode);
    },

    onCdsCodeLiveChange: function (oEvent) {
      if (this._bSuppressCdsLive) { return; }
      var sVal = oEvent.getParameter("value");
      if (typeof sVal === "string") {
        this.getView().getModel("workbench").setProperty("/cdsActiveCode", sVal);
      }
    },

    onNewCdsTemplate: function () {
      var sTemplate = [
        "@EndUserText.label: 'Pedidos Enterprise OpenABAP'",
        "@AccessControl.authorizationCheck: #NOT_REQUIRED",
        "define view entity zlab_i_enterprise_orders",
        "  as select from zlab_orders as ord",
        "    inner join zlab_customers as cust",
        "      on ord.customer_id = cust.customer_id",
        "{",
        "  key ord.order_id      as order_id,",
        "      cust.company_name as company_name,",
        "      cust.country      as country,",
        "      ord.net_amount    as net_amount,",
        "      ord.status        as status",
        "}",
        "where cust.tier = 'ENTERPRISE'"
      ].join("\n");
      this._setCdsCodeSafely(sTemplate, "zlab_i_enterprise_orders");
      this._setStatus("Plantilla Open CDS cargada. Pulsa 'Activar y Previsualizar' para registrarla.", "Information");
    },

    _getCurrentCdsCode: function () {
      var oEd = this.byId("cdsCodeEditor");
      if (oEd && oEd.getCurrentValue) {
        var s = oEd.getCurrentValue();
        if (s) { return s; }
      }
      return this.getView().getModel("workbench").getProperty("/cdsActiveCode") || "";
    },

    _previewCdsCode: function (sCode) {
      apiClient.workbenchPost({ action: "preview_cds", sourceCode: sCode })
        .then(function (resp) {
          var data = resp.data || {};
          var oWb = this.getView().getModel("workbench");
          if (data.preview && data.preview.success) {
            oWb.setProperty("/cdsPreview", data.preview);
            oWb.setProperty("/cdsPreviewCount", (data.preview.rows || []).length);
            oWb.setProperty("/cdsPreviewDurationMs", data.preview.durationMs || 0);
            this._renderDynamicTable("cdsPreviewTable", data.preview.columns, data.preview.rows);
          } else {
            this._setStatus((data.preview && data.preview.error) || "Error en Open CDS View", "Error");
          }
        }.bind(this));
    },

    onActivateCdsView: function () {
      var sCode = this._getCurrentCdsCode();
      apiClient.workbenchPost({ action: "activate_cds", sourceCode: sCode })
        .then(function (resp) {
          if (!resp.ok) {
            this._setStatus((resp.data && resp.data.error) || "Error activando vista CDS", "Error");
            return;
          }
          var oWb = this.getView().getModel("workbench");
          this._applyWorkbenchSnapshot(resp.data.workbench);
          if (resp.data.metadataXml) {
            oWb.setProperty("/metadataXml", resp.data.metadataXml);
          }
          if (resp.data.view) {
            oWb.setProperty("/selectedCdsName", resp.data.view.name);
          }
          if (resp.data.preview) {
            oWb.setProperty("/cdsPreview", resp.data.preview);
            oWb.setProperty("/cdsPreviewCount", (resp.data.preview.rows || []).length);
            oWb.setProperty("/cdsPreviewDurationMs", resp.data.preview.durationMs || 0);
            this._renderDynamicTable("cdsPreviewTable", resp.data.preview.columns, resp.data.preview.rows);
          }
          this._setStatus(resp.data.message, "Success");
          MessageToast.show("Open CDS View activada");
        }.bind(this));
    },

    onOpenCdsInSandbox: function () {
      var oWb = this.getView().getModel("workbench");
      var sViewName = oWb.getProperty("/selectedCdsName") || "zlab_i_order_overview";
      var oPreview = oWb.getProperty("/cdsPreview") || {};
      var aCols = (oPreview.columns || []).slice(0, 4);
      var sCode = [
        "REPORT z_cds_preview_" + sViewName + ".",
        "* Consulta directa a Open CDS View Entity " + sViewName.toUpperCase(),
        "SELECT *",
        "  FROM " + sViewName,
        "  INTO TABLE @DATA(lt_cds).",
        "",
        "out->write( |Open CDS " + sViewName.toUpperCase() + " -> { lines( lt_cds ) } filas (sy-subrc = { sy-subrc })| ).",
        "LOOP AT lt_cds INTO DATA(ls_cds).",
        "  out->write( |  " + (aCols.length ? aCols.map(function (c) { return c + "={ ls_cds-" + c + " }"; }).join(" \\| ") : "{ ls_cds }") + "| ).",
        "ENDLOOP.",
        "BREAK-POINT."
      ].join("\n");
      this._sendSnippetToSandbox(sCode, "z_cds_" + sViewName + ".abap");
    },

    // ======================== ODATA V4 & FIORI ELEMENTS (LIST REPORT + OBJECT PAGE) ========================
    onSelectServiceBinding: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oBinding = oItem.getBindingContext("workbench").getObject();
      this._loadRapPreview(oBinding);
    },

    onLaunchRapPreview: function (oEvent) {
      var oBinding = oEvent.getSource().getBindingContext("workbench").getObject();
      this._loadRapPreview(oBinding);
    },

    _findBdefForEntity: function (sEntityName) {
      var aBdefs = this.getView().getModel("workbench").getProperty("/bdefs") || [];
      var sLower = String(sEntityName || "").toLowerCase();
      return aBdefs.find(function (b) {
        return b && b.active && (
          String(b.entityName || "").toLowerCase() === sLower ||
          String(b.persistentTable || "").toLowerCase() === sLower
        );
      }) || null;
    },

    _statusSemanticState: function (sVal) {
      var s = String(sVal || "").toUpperCase();
      if (s === "APPROVED" || s === "OK" || s === "ALTO") { return "Success"; }
      if (s === "PENDING" || s === "DRAFT" || s === "MEDIO") { return "Warning"; }
      if (s === "CANCELLED" || s === "ERROR" || s === "BAJO") { return "Error"; }
      return "Information";
    },

    _loadRapPreview: function (oBinding) {
      if (!oBinding) { return; }
      var oWb = this.getView().getModel("workbench");
      oWb.setProperty("/selectedBinding", oBinding);
      oWb.setProperty("/rapPreviewEntity", oBinding.name + " (" + oBinding.entityName + ")");
      var aViews = oWb.getProperty("/cdsViews") || [];
      var oView = aViews.find(function (v) { return v.name === oBinding.entityName; });
      oWb.setProperty("/fioriEntityLabel", (oView && oView.title) ? oView.title : (oBinding.name + " (" + oBinding.entityName + ")"));
      oWb.setProperty("/fioriHasBdef", Boolean(this._findBdefForEntity(oBinding.entityName)));
      this.onRapPreviewSearch();
    },

    onRapPreviewSearch: function () {
      var oWb = this.getView().getModel("workbench");
      var oBinding = oWb.getProperty("/selectedBinding") || (oWb.getProperty("/serviceBindings") || [])[0];
      if (!oBinding) { return; }
      var oBdef = this._findBdefForEntity(oBinding.entityName);
      oWb.setProperty("/fioriHasBdef", Boolean(oBdef));

      var sSearch = (oWb.getProperty("/rapSearchQuery") || "").trim();
      var sStatusFilter = oWb.getProperty("/fioriStatusFilter") || "ALL";
      var oParams = { $count: "true" };
      var sUrl = "odata/v4/entity/" + encodeURIComponent(oBinding.entityName) + "?$count=true";
      if (sSearch) {
        oParams.$search = sSearch;
        sUrl += "&$search=" + encodeURIComponent(sSearch);
      }
      if (sStatusFilter && sStatusFilter !== "ALL") {
        oParams.$filter = "status eq '" + sStatusFilter + "'";
        sUrl += "&$filter=" + encodeURIComponent(oParams.$filter);
      }

      oWb.setProperty("/rapPreviewUrl", sUrl);
      apiClient.odataEntityGet(oBinding.entityName, oParams)
        .then(function (resp) {
          oWb.setProperty("/rapPreviewStatus", "HTTP " + resp.status + " · OData v4 (navegador)");
          var data = resp.data || {};
          var aRows = Array.isArray(data.value) ? data.value : [];
          var aCols = Array.isArray(data["@openabap.columns"])
            ? data["@openabap.columns"]
            : (aRows[0] ? Object.keys(aRows[0]) : []);
          oWb.setProperty("/rapPreviewCount", aRows.length);
          oWb.setProperty("/fioriKpiTotal", aRows.length);

          var nSum = 0;
          var iApproved = 0;
          aRows.forEach(function (r) {
            if (typeof r.net_amount === "number") { nSum += r.net_amount; }
            else if (typeof r.total_amount === "number") { nSum += r.total_amount; }
            else if (typeof r.unit_price === "number") { nSum += r.unit_price; }
            if (String(r.status || "").toUpperCase() === "APPROVED") { iApproved++; }
          });
          oWb.setProperty("/fioriKpiAmount", Math.round(nSum * 100) / 100 + " EUR");
          oWb.setProperty("/fioriKpiApproved", iApproved);

          this._renderFioriListReportTable(oBinding.entityName, aCols, aRows, oBdef);
        }.bind(this))
        .catch(function (err) {
          oWb.setProperty("/rapPreviewStatus", "Error OData: " + err.message);
        });
    },

    _renderFioriListReportTable: function (sEntityName, aCols, aRows, oBdef) {
      var oTable = this.byId("rapPreviewTable");
      if (!oTable) { return; }
      oTable.destroyColumns();
      oTable.destroyItems();
      if (!Array.isArray(aCols) || aCols.length === 0) { return; }

      aCols.forEach(function (sCol) {
        oTable.addColumn(new Column({ header: new Text({ text: sCol.toUpperCase() }) }));
      });
      if (oBdef) {
        oTable.addColumn(new Column({ width: "12rem", header: new Text({ text: "Acciones RAP" }) }));
      }

      var sKeyCol = aCols[0];
      (aRows || []).forEach(function (oRow) {
        var aCells = aCols.map(function (sCol) {
          var v = oRow[sCol];
          var sTxt = v === undefined || v === null ? "" : String(v);
          if (sCol === "status" || sCol === "tier" || sCol === "stock_level") {
            return new ObjectStatus({ text: sTxt, state: this._statusSemanticState(sTxt) });
          }
          return new Text({ text: sTxt }).addStyleClass("openabapMonoText");
        }.bind(this));

        if (oBdef) {
          var sKeyVal = String(oRow[sKeyCol] || "");
          var aBtns = [];
          if ((oBdef.actions || []).some(function (a) { return a.toLowerCase() === "approveorder"; })) {
            aBtns.push(new Button({
              icon: "sap-icon://accept",
              type: "Accept",
              tooltip: "Acción RAP approveOrder",
              press: function (oEvt) {
                oEvt.stopPropagation();
                this._runBdefRowAction(sEntityName, "action", "approveOrder", sKeyVal);
              }.bind(this)
            }).addStyleClass("sapUiTinyMarginEnd"));
          }
          if ((oBdef.actions || []).some(function (a) { return a.toLowerCase() === "cancelorder"; })) {
            aBtns.push(new Button({
              icon: "sap-icon://decline",
              type: "Transparent",
              tooltip: "Acción RAP cancelOrder",
              press: function (oEvt) {
                oEvt.stopPropagation();
                this._runBdefRowAction(sEntityName, "action", "cancelOrder", sKeyVal);
              }.bind(this)
            }).addStyleClass("sapUiTinyMarginEnd"));
          }
          if ((oBdef.operations || []).indexOf("delete") !== -1) {
            aBtns.push(new Button({
              icon: "sap-icon://delete",
              type: "Reject",
              tooltip: "Eliminar entidad (RAP DELETE)",
              press: function (oEvt) {
                oEvt.stopPropagation();
                this._runBdefRowAction(sEntityName, "delete", "", sKeyVal);
              }.bind(this)
            }));
          }
          aCells.push(new HBox({ items: aBtns }));
        }

        oTable.addItem(new ColumnListItem({
          type: "Navigation",
          cells: aCells,
          press: function () {
            this._openFioriObjectPage(sEntityName, oRow, oBdef);
          }.bind(this)
        }));
      }.bind(this));
    },

    _runBdefRowAction: function (sEntityName, sOp, sActionName, sKeyVal) {
      apiClient.workbenchPost({
        action: "execute_bdef_action",
        entityName: sEntityName,
        operation: sOp,
        actionName: sActionName,
        keyValue: sKeyVal
      })
        .then(function (resp) {
          if (!resp.ok) {
            this._setStatus((resp.data && resp.data.error) || "Error ejecutando acción RAP", "Error");
            return;
          }
          this._applyWorkbenchSnapshot(resp.data.workbench);
          this._setStatus(resp.data.message, "Success");
          MessageToast.show(resp.data.message);
          this.onRapPreviewSearch();
        }.bind(this));
    },

    _openFioriObjectPage: function (sEntityName, oRow, oBdef) {
      var aKeys = Object.keys(oRow || {});
      var sKeyVal = aKeys.length > 0 ? String(oRow[aKeys[0]] || "") : "";
      var aContent = [
        new ObjectStatus({
          text: "Entidad: " + sEntityName.toUpperCase() + " · Clave: " + sKeyVal,
          state: "Information",
          icon: "sap-icon://detail-view"
        }).addStyleClass("sapUiSmallMarginBottom")
      ];
      aKeys.forEach(function (k) {
        var v = oRow[k];
        var oValCtrl = k === "status"
          ? new ObjectStatus({ text: String(v || ""), state: this._statusSemanticState(v) })
          : new Text({ text: v === undefined || v === null ? "" : String(v) }).addStyleClass("openabapMonoText");
        aContent.push(new HBox({
          justifyContent: "SpaceBetween",
          items: [
            new Label({ text: k.toUpperCase() + ":", design: "Bold" }),
            oValCtrl
          ]
        }).addStyleClass("sapUiTinyMarginBottom"));
      }.bind(this));

      var aDialogButtons = [];
      if (oBdef && (oBdef.actions || []).some(function (a) { return a.toLowerCase() === "approveorder"; })) {
        aDialogButtons.push(new Button({
          text: "Aprobar (approveOrder)",
          type: "Accept",
          icon: "sap-icon://accept",
          press: function () {
            this._runBdefRowAction(sEntityName, "action", "approveOrder", sKeyVal);
            oDialog.close();
          }.bind(this)
        }));
      }
      if (oBdef && (oBdef.actions || []).some(function (a) { return a.toLowerCase() === "cancelorder"; })) {
        aDialogButtons.push(new Button({
          text: "Anular (cancelOrder)",
          type: "Reject",
          icon: "sap-icon://decline",
          press: function () {
            this._runBdefRowAction(sEntityName, "action", "cancelOrder", sKeyVal);
            oDialog.close();
          }.bind(this)
        }));
      }
      aDialogButtons.push(new Button({
        text: "Cerrar",
        press: function () { oDialog.close(); }
      }));

      var oDialog = new Dialog({
        title: "Fiori Elements Object Page — " + sKeyVal,
        contentWidth: "30rem",
        content: [new VBox({ items: aContent }).addStyleClass("sapUiMediumMargin")],
        buttons: aDialogButtons,
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onFioriCreateEntityDialog: function () {
      var oWb = this.getView().getModel("workbench");
      var oBinding = oWb.getProperty("/selectedBinding") || (oWb.getProperty("/serviceBindings") || [])[0];
      if (!oBinding) { return; }

      var oIdInp = new Input({ value: "ORD-" + Math.floor(2100 + Math.random() * 7800) });
      var oCustInp = new Input({ value: "CUST-001" });
      var oProdInp = new Input({ value: "PRD-101" });
      var oQtyInp = new Input({ value: "2", type: "Number" });
      var oAmtInp = new Input({ value: "980", type: "Number" });
      var oStatusSel = new Select({
        width: "100%",
        selectedKey: "PENDING",
        items: [
          new Item({ key: "PENDING", text: "PENDING" }),
          new Item({ key: "DRAFT", text: "DRAFT" }),
          new Item({ key: "APPROVED", text: "APPROVED" })
        ]
      });

      var oDialog = new Dialog({
        title: "Crear Entidad RAP (" + oBinding.entityName.toUpperCase() + ")",
        contentWidth: "28rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "ID Pedido (order_id)", required: true }),
              oIdInp,
              new Label({ text: "Cliente (customer_id)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oCustInp,
              new Label({ text: "Producto (product_id)" }).addStyleClass("sapUiTinyMarginTop"),
              oProdInp,
              new Label({ text: "Cantidad" }).addStyleClass("sapUiTinyMarginTop"),
              oQtyInp,
              new Label({ text: "Importe Neto EUR (validación validateAmount > 0)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oAmtInp,
              new Label({ text: "Estado inicial" }).addStyleClass("sapUiTinyMarginTop"),
              oStatusSel
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Crear vía RAP BDEF",
          type: "Emphasized",
          press: function () {
            apiClient.workbenchPost({
              action: "execute_bdef_action",
              entityName: oBinding.entityName,
              operation: "create",
              payload: {
                order_id: oIdInp.getValue(),
                customer_id: oCustInp.getValue(),
                product_id: oProdInp.getValue(),
                quantity: Number(oQtyInp.getValue()) || 1,
                net_amount: Number(oAmtInp.getValue()),
                currency: "EUR",
                status: oStatusSel.getSelectedKey()
              }
            })
              .then(function (resp) {
                if (!resp.ok) {
                  this._setStatus((resp.data && resp.data.error) || "Error RAP CREATE", "Error");
                  MessageToast.show((resp.data && resp.data.error) || "Validación RAP fallida");
                  return;
                }
                this._applyWorkbenchSnapshot(resp.data.workbench);
                this._setStatus(resp.data.message, "Success");
                MessageToast.show("Entidad creada vía RAP");
                this.onRapPreviewSearch();
                oDialog.close();
              }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancelar", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenCreateBindingDialog: function () {
      var oWb = this.getView().getModel("workbench");
      var aTables = oWb.getProperty("/ddicTables") || [];
      var aViews = oWb.getProperty("/cdsViews") || [];

      var oNameInput = new Input({ value: "ZLAB_UI_CUSTOM_O4" });
      var oEntitySelect = new Select({ width: "100%" });
      aViews.forEach(function (v) {
        oEntitySelect.addItem(new Item({ key: "DDLS:" + v.name, text: "[DDLS] " + v.name }));
      });
      aTables.forEach(function (t) {
        oEntitySelect.addItem(new Item({ key: "TABL:" + t.name, text: "[TABL] " + t.name }));
      });

      var oDialog = new Dialog({
        title: "Publicar Nuevo Service Binding OData v4 (SRVB)",
        contentWidth: "30rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Nombre del Service Binding (ZLAB_*)", required: true }),
              oNameInput,
              new Label({ text: "Fuente (Open CDS View o Tabla DDIC)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oEntitySelect
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Publicar Servicio OData v4",
          type: "Emphasized",
          press: function () {
            var aSel = (oEntitySelect.getSelectedKey() || "DDLS:zlab_i_order_overview").split(":");
            apiClient.workbenchPost({
              action: "create_binding",
              name: oNameInput.getValue(),
              sourceType: aSel[0],
              entityName: aSel[1]
            })
              .then(function (resp) {
                if (!resp.ok) {
                  this._setStatus((resp.data && resp.data.error) || "Error publicando binding", "Error");
                  return;
                }
                this._applyWorkbenchSnapshot(resp.data.workbench);
                this._loadRapPreview(resp.data.binding);
                this._setStatus(resp.data.message, "Success");
                MessageToast.show("Service Binding publicado");
                oDialog.close();
              }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({
          text: "Cancelar",
          press: function () { oDialog.close(); }
        }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenMetadataDialog: function () {
      apiClient.odataMetadataXml()
        .then(function (xml) {
          var oDialog = new Dialog({
            title: "Documento OASIS OData v4 EDMX ($metadata)",
            contentWidth: "46rem",
            contentHeight: "30rem",
            content: [
              new TextArea({
                value: xml,
                editable: false,
                width: "100%",
                rows: 22
              }).addStyleClass("openabapMonoText")
            ],
            endButton: new Button({
              text: "Cerrar",
              type: "Emphasized",
              press: function () { oDialog.close(); }
            }),
            afterClose: function () { oDialog.destroy(); }
          });
          oDialog.open();
        });
    },

    // ======================== TRANSPORTES Y CALIDAD (CTS / ATC) ========================
    _loadUserRepoObjects: function () {
      if (!repositoryDb || typeof repositoryDb.getAllObjects !== "function") {
        return Promise.resolve([]);
      }
      return repositoryDb.getAllObjects()
        .then(function (aObjects) {
          return (Array.isArray(aObjects) ? aObjects : []).map(function (o) {
            return {
              id: o.id || "",
              name: o.name || o.techName || "",
              techName: o.techName || "",
              objectType: o.objectType || "PROG",
              packageName: o.packageName || "$TMP",
              code: typeof o.code === "string" ? o.code : "",
              custom: o.custom !== false,
              storage: o.storage || "indexeddb"
            };
          }).filter(function (o) {
            return o.code.trim().length > 0;
          });
        })
        .catch(function () {
          return [];
        });
    },

    onRunGlobalAtcCheck: function () {
      this._loadUserRepoObjects()
        .then(function (aUserObjects) {
          return apiClient.workbenchPost({
            action: "check_transport",
            userObjects: aUserObjects
          });
        })
        .then(function (resp) {
          var data = resp.data || {};
          var oWb = this.getView().getModel("workbench");
          oWb.setProperty("/atcResults", data.details || []);
          var oSum = data.summary || {};
          var iCustomChecked = oSum.userObjectsChecked || 0;
          var sCustomInfo = iCustomChecked > 0 ? (" · " + iCustomChecked + " obj. SE80 local") : "";
          var sText = data.readyToRelease
            ? "APROBADO PARA LIBERAR · " + (oSum.totalTestsPassed || 0) + " Unit Tests OK · 0 errores Clean ABAP" + sCustomInfo
            : "BLOQUEADO · Revisar hallazgos antes de liberar (" + (oSum.totalLintErrors || 0) + " errores lint, " + (oSum.totalTestsFailed || 0) + " tests fallidos" + sCustomInfo + ")";
          oWb.setProperty("/atcSummaryText", sText);
          oWb.setProperty("/atcSummaryState", data.readyToRelease ? "Success" : "Error");
          this._setStatus("Chequeo global ATC + ABAP Unit completado: " + sText, data.readyToRelease ? "Success" : "Warning");
          MessageToast.show("Verificación ATC completada");
        }.bind(this));
    },

    onReleaseActiveTransport: function () {
      var oWb = this.getView().getModel("workbench");
      var sTrId = oWb.getProperty("/activeTransportId") || "ZLABK900001";
      this._loadUserRepoObjects()
        .then(function (aUserObjects) {
          return apiClient.workbenchPost({
            action: "release_transport",
            transportId: sTrId,
            userObjects: aUserObjects
          });
        })
        .then(function (resp) {
          if (!resp.ok) {
            this._setStatus((resp.data && resp.data.error) || "Error liberando orden", "Error");
            return;
          }
          this._applyWorkbenchSnapshot(resp.data.workbench);
          if (resp.data.exportBundle) {
            var oBlob = new Blob([JSON.stringify(resp.data.exportBundle, null, 2)], { type: "application/json" });
            var sUrl = URL.createObjectURL(oBlob);
            var oA = document.createElement("a");
            oA.href = sUrl;
            oA.download = "openabap-transport-" + sTrId + ".json";
            oA.click();
            URL.revokeObjectURL(sUrl);
          }
          this._setStatus(resp.data.message + " Bundle Git descargado.", "Success");
          MessageToast.show("Orden " + sTrId + " liberada y exportada");
        }.bind(this));
    },

    onResetWorkbench: function () {
      apiClient.workbenchPost({ action: "reset" })
        .then(function (resp) {
          var data = resp.data || {};
          if (data.workbench) {
            this._applyWorkbenchSnapshot(data.workbench);
          }
          var aViews = (data.workbench && data.workbench.cdsViews) || [];
          if (aViews[0]) {
            this._setCdsCodeSafely(aViews[0].sourceCode, aViews[0].name);
            this._previewCdsCode(aViews[0].sourceCode);
          }
          this._setStatus("Workbench OpenABAP restaurado al estado limpio de fábrica.", "Success");
          MessageToast.show("Workbench restaurado");
        }.bind(this));
    },

    // ======================== DOMINIOS, ELEMENTOS Y MENSAJES (SE11 / SE91) ========================
    onInspectDomainValues: function (oEvent) {
      var oDom = oEvent.getSource().getBindingContext("workbench").getObject();
      if (!oDom) { return; }
      var aItems = (oDom.fixedValues || []).map(function (fv) {
        return new HBox({
          justifyContent: "SpaceBetween",
          items: [
            new ObjectStatus({ text: fv.value, state: "Information" }),
            new Text({ text: fv.text })
          ]
        }).addStyleClass("sapUiTinyMarginBottom");
      });
      if (aItems.length === 0) {
        aItems.push(new Text({ text: "Este dominio no define valores fijos." }));
      }
      var oDialog = new Dialog({
        title: "Valores Fijos del Dominio " + oDom.name + " (" + oDom.dataType + " " + oDom.length + ")",
        contentWidth: "26rem",
        content: [new VBox({ items: aItems }).addStyleClass("sapUiMediumMargin")],
        endButton: new Button({ text: "Cerrar", type: "Emphasized", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenCreateDomainDialog: function () {
      var oNameInp = new Input({ value: "ZLAB_DOM_PRIORITY" });
      var oTypeSel = new Select({
        width: "100%",
        selectedKey: "CHAR",
        items: [
          new Item({ key: "CHAR", text: "CHAR" }),
          new Item({ key: "INT4", text: "INT4" }),
          new Item({ key: "DEC", text: "DEC" }),
          new Item({ key: "CURR", text: "CURR" }),
          new Item({ key: "STRING", text: "STRING" })
        ]
      });
      var oLenInp = new Input({ value: "10", type: "Number" });
      var oDescInp = new Input({ value: "Prioridad operativa de pedidos demo" });
      var oValsArea = new TextArea({
        rows: 4,
        width: "100%",
        value: "HIGH:Alta prioridad\nMEDIUM:Prioridad estándar\nLOW:Baja prioridad"
      }).addStyleClass("openabapMonoText");

      var oDialog = new Dialog({
        title: "Crear Dominio DDIC (Prefijo ZLAB_)",
        contentWidth: "32rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Nombre de Dominio (ZLAB_*)", required: true }),
              oNameInp,
              new Label({ text: "Tipo de Datos" }).addStyleClass("sapUiTinyMarginTop"),
              oTypeSel,
              new Label({ text: "Longitud" }).addStyleClass("sapUiTinyMarginTop"),
              oLenInp,
              new Label({ text: "Descripción" }).addStyleClass("sapUiTinyMarginTop"),
              oDescInp,
              new Label({ text: "Valores Fijos (VALOR:Descripción, uno por línea)" }).addStyleClass("sapUiTinyMarginTop"),
              oValsArea
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Activar Dominio",
          type: "Emphasized",
          press: function () {
            var aFixed = (oValsArea.getValue() || "").split("\n").map(function (l) {
              var a = l.split(":");
              return { value: (a[0] || "").trim(), text: (a.slice(1).join(":") || a[0] || "").trim() };
            }).filter(function (x) { return x.value; });
            apiClient.workbenchPost({
              action: "create_domain",
              domainDef: {
                name: oNameInp.getValue(),
                dataType: oTypeSel.getSelectedKey(),
                length: Number(oLenInp.getValue()) || 10,
                description: oDescInp.getValue(),
                fixedValues: aFixed
              }
            }).then(function (resp) {
              if (!resp.ok) {
                this._setStatus((resp.data && resp.data.error) || "Error creando dominio", "Error");
                return;
              }
              this._applyWorkbenchSnapshot(resp.data.workbench);
              this._setStatus(resp.data.message, "Success");
              MessageToast.show("Dominio DDIC activado");
              oDialog.close();
            }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancelar", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenCreateDataElementDialog: function () {
      var oNameInp = new Input({ value: "ZLAB_DE_PRIORITY" });
      var oDomInp = new Input({ value: "ZLAB_DOM_PRIORITY" });
      var oShortInp = new Input({ value: "Prior." });
      var oMedInp = new Input({ value: "Prioridad" });
      var oLongInp = new Input({ value: "Prioridad Operativa del Documento" });
      var oDescInp = new Input({ value: "Elemento de datos para priorización en UI" });

      var oDialog = new Dialog({
        title: "Crear Elemento de Datos DDIC (DTEL)",
        contentWidth: "30rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Nombre (ZLAB_*)", required: true }),
              oNameInp,
              new Label({ text: "Dominio asociado", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oDomInp,
              new Label({ text: "Etiqueta Corta" }).addStyleClass("sapUiTinyMarginTop"),
              oShortInp,
              new Label({ text: "Etiqueta Media" }).addStyleClass("sapUiTinyMarginTop"),
              oMedInp,
              new Label({ text: "Etiqueta Larga" }).addStyleClass("sapUiTinyMarginTop"),
              oLongInp,
              new Label({ text: "Descripción" }).addStyleClass("sapUiTinyMarginTop"),
              oDescInp
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Activar Elemento",
          type: "Emphasized",
          press: function () {
            apiClient.workbenchPost({
              action: "create_data_element",
              dataElementDef: {
                name: oNameInp.getValue(),
                domainName: oDomInp.getValue(),
                shortLabel: oShortInp.getValue(),
                mediumLabel: oMedInp.getValue(),
                longLabel: oLongInp.getValue(),
                description: oDescInp.getValue()
              }
            }).then(function (resp) {
              if (!resp.ok) {
                this._setStatus((resp.data && resp.data.error) || "Error creando elemento de datos", "Error");
                return;
              }
              this._applyWorkbenchSnapshot(resp.data.workbench);
              this._setStatus(resp.data.message, "Success");
              MessageToast.show("Elemento de datos activado");
              oDialog.close();
            }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancelar", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onOpenUpsertMessageDialog: function () {
      var oWb = this.getView().getModel("workbench");
      var sCurCls = oWb.getProperty("/selectedMessageClass/name") || "ZLAB_MSG";
      var oClsInp = new Input({ value: sCurCls });
      var oNumInp = new Input({ value: "009", placeholder: "001–999" });
      var oTxtInp = new Input({ value: "Pedido &1 revisado por &2 con estado &3.", placeholder: "Usa &1..&4 como variables" });

      var oDialog = new Dialog({
        title: "Añadir / Editar Mensaje SE91",
        contentWidth: "30rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Clase de Mensajes (ZLAB_*)", required: true }),
              oClsInp,
              new Label({ text: "Número (3 dígitos)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oNumInp,
              new Label({ text: "Plantilla de Texto (&1–&4)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oTxtInp
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Guardar Mensaje",
          type: "Emphasized",
          press: function () {
            apiClient.workbenchPost({
              action: "upsert_message",
              className: oClsInp.getValue(),
              number: oNumInp.getValue(),
              text: oTxtInp.getValue()
            }).then(function (resp) {
              if (!resp.ok) {
                this._setStatus((resp.data && resp.data.error) || "Error guardando mensaje", "Error");
                return;
              }
              this._applyWorkbenchSnapshot(resp.data.workbench);
              this._setStatus(resp.data.message, "Success");
              MessageToast.show("Mensaje SE91 guardado");
              oDialog.close();
            }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancelar", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onTestMessageClassInSandbox: function () {
      var sCls = this.getView().getModel("workbench").getProperty("/selectedMessageClass/name") || "ZLAB_MSG";
      var sCode = [
        "REPORT z_test_se91_messages.",
        "* Prueba de clase de mensajes SE91 (" + sCls + ")",
        "MESSAGE ID '" + sCls + "' TYPE 'S' NUMBER '001' WITH 'ORD-9001' '1250' 'EUR' INTO DATA(lv_txt1).",
        "out->write( |MESSAGE ID ... INTO -> { lv_txt1 }| ).",
        "MESSAGE ID '" + sCls + "' TYPE 'W' NUMBER '002' WITH 'ZLAB_ORD' '06' 'DE' INTO DATA(lv_txt2).",
        "out->write( |Mensaje 002 -> { lv_txt2 }| ).",
        "MESSAGE s004(" + sCls.toLowerCase() + ") WITH 'ORD-9001' 'approveOrder'."
      ].join("\n");
      this._sendSnippetToSandbox(sCode, "z_test_se91_messages.abap");
    },

    // ======================== RAP BEHAVIOR DEFINITIONS (BDEF / EML) ========================
    _setBdefCodeSafely: function (sCode, sName) {
      var oWb = this.getView().getModel("workbench");
      if (this._iBdefTimer) { clearTimeout(this._iBdefTimer); }
      this._bSuppressBdefLive = true;
      oWb.setProperty("/selectedBdefName", sName || "");
      oWb.setProperty("/bdefActiveCode", sCode || "");
      oWb.setProperty("/bdefEditorCode", sCode || "");
      var oEd = this.byId("bdefCodeEditor");
      if (oEd && oEd.setValue) {
        oEd.setValue(sCode || "");
      }
      this._iBdefTimer = setTimeout(function () {
        this._bSuppressBdefLive = false;
      }.bind(this), 200);
    },

    onSelectBdef: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oBdef = oItem.getBindingContext("workbench").getObject();
      this.getView().getModel("workbench").setProperty("/selectedBdefMeta", oBdef);
      this._setBdefCodeSafely(oBdef.sourceCode, oBdef.name);
    },

    onBdefCodeLiveChange: function (oEvent) {
      if (this._bSuppressBdefLive) { return; }
      var sVal = oEvent.getParameter("value");
      if (typeof sVal === "string") {
        this.getView().getModel("workbench").setProperty("/bdefActiveCode", sVal);
      }
    },

    onNewBdefTemplate: function () {
      var sTpl = [
        "managed implementation in class zbp_lab_custom_orders unique;",
        "strict ( 2 );",
        "",
        "define behavior for zlab_i_order_overview alias Order",
        "persistent table zlab_orders",
        "{",
        "  create;",
        "  update;",
        "  delete;",
        "",
        "  action approveOrder result [1] $self;",
        "  action cancelOrder result [1] $self;",
        "  validation validateAmount on save { field net_amount; create; update; }",
        "}"
      ].join("\n");
      this._setBdefCodeSafely(sTpl, "zlab_i_order_overview");
      this._setStatus("Plantilla BDEF cargada. Pulsa 'Activar BDEF' para aplicar los cambios.", "Information");
    },

    onActivateBdef: function () {
      var oEd = this.byId("bdefCodeEditor");
      var sCode = (oEd && oEd.getCurrentValue && oEd.getCurrentValue()) || this.getView().getModel("workbench").getProperty("/bdefActiveCode") || "";
      apiClient.workbenchPost({ action: "activate_bdef", sourceCode: sCode })
        .then(function (resp) {
          if (!resp.ok) {
            this._setStatus((resp.data && resp.data.error) || "Error activando BDEF", "Error");
            return;
          }
          this._applyWorkbenchSnapshot(resp.data.workbench);
          if (resp.data.bdef) {
            this.getView().getModel("workbench").setProperty("/selectedBdefName", resp.data.bdef.name);
            this.getView().getModel("workbench").setProperty("/selectedBdefMeta", resp.data.bdef);
          }
          this._setStatus(resp.data.message, "Success");
          MessageToast.show("BDEF activado");
        }.bind(this));
    },

    onOpenEmlInSandbox: function () {
      var sEntity = this.getView().getModel("workbench").getProperty("/selectedBdefName") || "zlab_i_order_overview";
      var sCode = [
        "REPORT z_test_eml_" + sEntity + ".",
        "* Prueba interactiva RAP EML sobre " + sEntity.toUpperCase(),
        "MODIFY ENTITIES OF " + sEntity,
        "  ENTITY Order",
        "  CREATE WITH VALUE #( ( order_id = 'ORD-EML-99' customer_id = 'CUST-001' net_amount = 1600 currency = 'EUR' status = 'PENDING' ) )",
        "  MAPPED DATA(lt_mapped)",
        "  FAILED DATA(lt_failed).",
        "",
        "MODIFY ENTITIES OF " + sEntity,
        "  ENTITY Order",
        "  EXECUTE approveOrder FROM VALUE #( ( order_id = 'ORD-EML-99' ) )",
        "  RESULT DATA(lt_act_res)",
        "  REPORTED DATA(lt_reported).",
        "",
        "COMMIT ENTITIES.",
        "",
        "READ ENTITIES OF " + sEntity,
        "  ENTITY Order",
        "  FIELDS ( order_id customer_id net_amount status )",
        "  WITH VALUE #( ( order_id = 'ORD-EML-99' ) )",
        "  RESULT DATA(lt_read).",
        "",
        "LOOP AT lt_read INTO DATA(ls_r).",
        "  out->write( |EML OK -> { ls_r-order_id } · Importe: { ls_r-net_amount } · Estado: { ls_r-status }| ).",
        "ENDLOOP."
      ].join("\n");
      this._sendSnippetToSandbox(sCode, "z_test_eml_" + sEntity + ".abap");
    },

    // ======================== AUTORIZACIONES SIMULADAS (PFCG / SU53) ========================
    onSelectAuthProfile: function (oEvent) {
      var sKey = oEvent.getParameter("selectedItem").getKey();
      apiClient.workbenchPost({ action: "set_auth_profile", profileId: sKey })
        .then(function (resp) {
          if (!resp.ok) {
            this._setStatus((resp.data && resp.data.error) || "Error cambiando perfil PFCG", "Error");
            return;
          }
          this._applyWorkbenchSnapshot(resp.data.workbench);
          this._setStatus(resp.data.message, "Success");
          MessageToast.show("Perfil PFCG activo: " + sKey);
        }.bind(this));
    },

    onOpenEditAuthRuleDialog: function () {
      var oWb = this.getView().getModel("workbench");
      var sProfId = oWb.getProperty("/activeAuthProfileId") || "Z_DEV_FULL";
      var oObjInp = new Input({ value: "ZLAB_ORD", placeholder: "Ej. ZLAB_ORD" });
      var oActvtInp = new Input({ value: "01, 02, 03", placeholder: "Ej. * o 01, 02, 03, 06" });
      var oCountryInp = new Input({ value: "ES, MX", placeholder: "Ej. * o ES, MX, DE" });
      var oDescInp = new Input({ value: "Regla personalizada para objeto de autorización" });

      var oDialog = new Dialog({
        title: "Editar / Añadir Regla de Autorización en " + sProfId,
        contentWidth: "30rem",
        content: [
          new VBox({
            items: [
              new Label({ text: "Objeto de Autorización", required: true }),
              oObjInp,
              new Label({ text: "ACTVT permitidos (separados por coma o *)", required: true }).addStyleClass("sapUiTinyMarginTop"),
              oActvtInp,
              new Label({ text: "COUNTRY permitidos (opcional, separados por coma o *)" }).addStyleClass("sapUiTinyMarginTop"),
              oCountryInp,
              new Label({ text: "Descripción" }).addStyleClass("sapUiTinyMarginTop"),
              oDescInp
            ]
          }).addStyleClass("sapUiMediumMargin")
        ],
        beginButton: new Button({
          text: "Guardar Regla PFCG",
          type: "Emphasized",
          press: function () {
            var oFields = { ACTVT: (oActvtInp.getValue() || "*").split(",") };
            var sC = (oCountryInp.getValue() || "").trim();
            if (sC) { oFields.COUNTRY = sC.split(","); }
            apiClient.workbenchPost({
              action: "save_auth_rule",
              profileId: sProfId,
              objectName: oObjInp.getValue(),
              description: oDescInp.getValue(),
              fields: oFields
            }).then(function (resp) {
              if (!resp.ok) {
                this._setStatus((resp.data && resp.data.error) || "Error guardando regla", "Error");
                return;
              }
              this._applyWorkbenchSnapshot(resp.data.workbench);
              this._setStatus(resp.data.message, "Success");
              MessageToast.show("Regla PFCG actualizada");
              oDialog.close();
            }.bind(this));
          }.bind(this)
        }),
        endButton: new Button({ text: "Cancelar", press: function () { oDialog.close(); } }),
        afterClose: function () { oDialog.destroy(); }
      });
      oDialog.open();
    },

    onClearAuthLogs: function () {
      apiClient.workbenchPost({ action: "clear_auth_log" })
        .then(function (resp) {
          if (resp.ok && resp.data && resp.data.workbench) {
            this._applyWorkbenchSnapshot(resp.data.workbench);
            MessageToast.show("Log SU53 limpiado");
          }
        }.bind(this));
    },

    onTestAuthCheckInSandbox: function () {
      var sProf = this.getView().getModel("workbench").getProperty("/activeAuthProfileId") || "Z_DEV_FULL";
      var sCode = [
        "REPORT z_test_authority_check.",
        "* Prueba de AUTHORITY-CHECK con perfil PFCG activo: " + sProf,
        "AUTHORITY-CHECK OBJECT 'ZLAB_ORD'",
        "  ID 'ACTVT' FIELD '01'",
        "  ID 'COUNTRY' FIELD 'ES'.",
        "out->write( |Crear pedido ES (ACTVT=01) -> sy-subrc = { sy-subrc }| ).",
        "",
        "AUTHORITY-CHECK OBJECT 'ZLAB_ORD'",
        "  ID 'ACTVT' FIELD '06'",
        "  ID 'COUNTRY' FIELD 'DE'.",
        "out->write( |Borrar pedido DE (ACTVT=06) -> sy-subrc = { sy-subrc }| ).",
        "",
        "AUTHORITY-CHECK OBJECT 'ZLAB_PROD'",
        "  ID 'ACTVT' FIELD '03'.",
        "out->write( |Consultar productos (ACTVT=03) -> sy-subrc = { sy-subrc }| )."
      ].join("\n");
      this._sendSnippetToSandbox(sCode, "z_test_authority_check.abap");
    },

    _sendSnippetToSandbox: function (sCode, sFileName) {
      var oComp = this.getOwnerComponent();
      var oRootView = oComp && oComp.getRootControl && oComp.getRootControl();
      if (oRootView && oRootView.getController && oRootView.getController().openSnippetInSandbox) {
        oRootView.getController().openSnippetInSandbox(sCode, sFileName);
      }
    }
  });
});
