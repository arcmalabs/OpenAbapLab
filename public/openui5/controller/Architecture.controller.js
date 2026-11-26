sap.ui.define([
  "sap/ui/core/mvc/Controller"
], function (Controller) {
  "use strict";

  return Controller.extend("openabap.lab.controller.Architecture", {
    onSelectComponent: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oCtx = oItem.getBindingContext("blueprint");
      if (!oCtx) { return; }
      this.getView().getModel("blueprint").setProperty("/selectedComponent", oCtx.getObject());
    }
  });
});
