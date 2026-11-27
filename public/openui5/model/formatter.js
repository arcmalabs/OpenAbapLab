sap.ui.define([], function () {
  "use strict";

  return {
    testStatusState: function (sStatus) {
      return sStatus === "passed" ? "Success" : "Error";
    },

    testStatusText: function (sStatus) {
      return sStatus === "passed" ? "Aprobado" : "Fallido";
    },

    testStatusIcon: function (sStatus) {
      return sStatus === "passed" ? "sap-icon://sys-enter-2" : "sap-icon://error";
    },

    lintSeverityState: function (sSeverity) {
      if (sSeverity === "error") { return "Error"; }
      if (sSeverity === "warning") { return "Warning"; }
      return "Information";
    },

    lintSeverityIcon: function (sSeverity) {
      if (sSeverity === "error") { return "sap-icon://error"; }
      if (sSeverity === "warning") { return "sap-icon://alert"; }
      return "sap-icon://information";
    },

    lintSeverityText: function (sSeverity) {
      if (sSeverity === "error") { return "Error"; }
      if (sSeverity === "warning") { return "Aviso"; }
      return "Info";
    },

    compatStatusState: function (sStatus) {
      if (sStatus === "Soportado") { return "Success"; }
      if (sStatus === "Parcial") { return "Warning"; }
      return "Error";
    },

    compatStatusIcon: function (sStatus) {
      if (sStatus === "Soportado") { return "sap-icon://sys-enter-2"; }
      if (sStatus === "Parcial") { return "sap-icon://alert"; }
      return "sap-icon://decline";
    },

    eulaState: function (bRequired) {
      return bRequired ? "Warning" : "Success";
    },

    eulaText: function (bRequired) {
      return bRequired ? "Sí — EULA SAP obligatoria" : "No (Open Source)";
    },

    eulaIcon: function (bRequired) {
      return bRequired ? "sap-icon://warning2" : "sap-icon://accept";
    },

    riskSeverityState: function (sSeverity) {
      return sSeverity === "Alta" ? "Error" : "Warning";
    },

    iacAceMode: function (sLanguage) {
      if (sLanguage === "hcl") { return "terraform"; }
      if (sLanguage === "yaml") { return "yaml"; }
      if (sLanguage === "dockerfile") { return "dockerfile"; }
      return "text";
    },

    trialParityState: function (sParity) {
      if (sParity === "Ventaja de Acceso" || sParity === "Cobertura Educativa") { return "Success"; }
      if (sParity === "Simulación Pedagógica") { return "Information"; }
      if (sParity === "Parcial") { return "Warning"; }
      return "Error";
    },

    trialParityIcon: function (sParity) {
      if (sParity === "Ventaja de Acceso") { return "sap-icon://trend-up"; }
      if (sParity === "Cobertura Educativa") { return "sap-icon://sys-enter-2"; }
      if (sParity === "Simulación Pedagógica") { return "sap-icon://learning-assistant"; }
      if (sParity === "Parcial") { return "sap-icon://alert"; }
      return "sap-icon://locked";
    }
  };
});
