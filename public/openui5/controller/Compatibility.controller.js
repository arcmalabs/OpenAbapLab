sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "openabap/lab/model/formatter"
], function (Controller, formatter) {
  "use strict";

  return Controller.extend("openabap.lab.controller.Compatibility", {
    formatter: formatter,

    onStatusFilterChange: function (oEvent) {
      var sStatus = oEvent.getParameter("item").getKey();
      var oModel = this.getView().getModel("blueprint");
      oModel.setProperty("/compatStatusFilter", sStatus);
      this._applyFilters();
    },

    onSearchChange: function (oEvent) {
      var sQuery = oEvent.getParameter("newValue") || "";
      var oModel = this.getView().getModel("blueprint");
      oModel.setProperty("/compatSearchQuery", sQuery);
      this._applyFilters();
    },

    _applyFilters: function () {
      var oModel = this.getView().getModel("blueprint");
      var aAll = oModel.getProperty("/compatibilityMatrix") || [];
      var sStatus = oModel.getProperty("/compatStatusFilter") || "Todos";
      var sQuery = (oModel.getProperty("/compatSearchQuery") || "").trim().toLowerCase();

      var aFiltered = aAll.filter(function (item) {
        var bStatus = sStatus === "Todos" || item.status === sStatus;
        var bQuery = !sQuery ||
          item.feature.toLowerCase().indexOf(sQuery) >= 0 ||
          item.category.toLowerCase().indexOf(sQuery) >= 0 ||
          item.scopeNote.toLowerCase().indexOf(sQuery) >= 0;
        return bStatus && bQuery;
      });

      oModel.setProperty("/filteredCompatibility", aFiltered);
    }
  });
});
