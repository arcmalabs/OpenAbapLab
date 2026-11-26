sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "openabap/lab/model/formatter"
], function (Controller, MessageToast, formatter) {
  "use strict";

  return Controller.extend("openabap.lab.controller.TrialStrategy", {
    formatter: formatter,

    _applyFilters: function () {
      var oModel = this.getView().getModel("blueprint");
      if (!oModel) { return; }
      var aAll = oModel.getProperty("/trialEquivalenceMatrix") || [];
      var sParity = oModel.getProperty("/trialParityFilter") || "Todos";
      var sQuery = String(oModel.getProperty("/trialSearchQuery") || "").trim().toLowerCase();

      var aFiltered = aAll.filter(function (oItem) {
        var bParityOk = sParity === "Todos" || oItem.parity === sParity;
        var bSearchOk =
          !sQuery ||
          String(oItem.dimension || "").toLowerCase().indexOf(sQuery) !== -1 ||
          String(oItem.sapTrial || "").toLowerCase().indexOf(sQuery) !== -1 ||
          String(oItem.openAbapLab || "").toLowerCase().indexOf(sQuery) !== -1 ||
          String(oItem.migrationNote || "").toLowerCase().indexOf(sQuery) !== -1;
        return bParityOk && bSearchOk;
      });

      oModel.setProperty("/filteredTrialEquivalence", aFiltered);
    },

    onParityFilterChange: function (oEvent) {
      var sKey = oEvent.getParameter("item").getKey();
      this.getView().getModel("blueprint").setProperty("/trialParityFilter", sKey);
      this._applyFilters();
    },

    onSearchChange: function (oEvent) {
      var sVal = oEvent.getParameter("newValue") || "";
      this.getView().getModel("blueprint").setProperty("/trialSearchQuery", sVal);
      this._applyFilters();
    },

    onLoadKataInSandbox: function (oEvent) {
      var oCtx = oEvent.getSource().getBindingContext("blueprint");
      if (!oCtx) { return; }
      var oKata = oCtx.getObject();
      if (!oKata || !oKata.code) { return; }

      var oComp = this.getOwnerComponent();
      var oRoot = oComp && oComp.getRootControl && oComp.getRootControl();
      var oRootCtrl = oRoot && oRoot.getController && oRoot.getController();
      if (oRootCtrl && typeof oRootCtrl.openSnippetInSandbox === "function") {
        oRootCtrl.openSnippetInSandbox(oKata.code, oKata.fileName || "z_kata_trial.abap");
        MessageToast.show("Kata cargada en Sandbox IDE: " + oKata.title);
      } else {
        MessageToast.show("Abre el Sandbox IDE para ejecutar esta kata.");
      }
    }
  });
});
