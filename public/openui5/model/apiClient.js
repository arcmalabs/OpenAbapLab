sap.ui.define([
  "openabap/lab/model/abapBrowserRuntime"
], function (abapBrowserRuntime) {
  "use strict";

  // 100% client-side browser transport (zero Node.js backend or network calls).
  // Executes DDIC, Open CDS, OData v4, ABAP Unit, ATC and CTS directly in the student's browser
  // with isolated local persistence (localStorage + IndexedDB).

  function resolveBrowserResult(fnExec) {
    return Promise.resolve().then(function () {
      var oRes = fnExec();
      if (oRes && typeof oRes === "object") {
        oRes.mode = "browser";
      }
      return oRes;
    });
  }

  function workbenchPost(oPayload) {
    return resolveBrowserResult(function () {
      return abapBrowserRuntime.workbenchAction(oPayload || {});
    });
  }

  function workbenchGet() {
    return Promise.resolve({
      ok: true,
      status: 200,
      data: abapBrowserRuntime.getWorkbenchSnapshot(),
      mode: "browser"
    });
  }

  function odataOrdersGet(oParams) {
    return resolveBrowserResult(function () {
      return abapBrowserRuntime.odataOrders("GET", oParams || {});
    });
  }

  function odataOrdersPost(oBody) {
    return resolveBrowserResult(function () {
      return abapBrowserRuntime.odataOrders("POST", {}, oBody || {});
    });
  }

  function odataOrdersDelete(oParams) {
    return resolveBrowserResult(function () {
      return abapBrowserRuntime.odataOrders("DELETE", oParams || {});
    });
  }

  function odataEntityGet(sEntityName, oParams) {
    return resolveBrowserResult(function () {
      return abapBrowserRuntime.odataEntity(sEntityName, "GET", oParams || {});
    });
  }

  function odataMetadataXml() {
    return Promise.resolve(abapBrowserRuntime.odataMetadataXml());
  }

  return {
    isBrowserOnly: function () { return true; },
    workbenchGet: workbenchGet,
    workbenchPost: workbenchPost,
    odataOrdersGet: odataOrdersGet,
    odataOrdersPost: odataOrdersPost,
    odataOrdersDelete: odataOrdersDelete,
    odataEntityGet: odataEntityGet,
    odataMetadataXml: odataMetadataXml
  };
});
