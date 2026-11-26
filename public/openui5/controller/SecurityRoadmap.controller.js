sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "openabap/lab/model/formatter"
], function (Controller, formatter) {
  "use strict";

  return Controller.extend("openabap.lab.controller.SecurityRoadmap", {
    formatter: formatter
  });
});
