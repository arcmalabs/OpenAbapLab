sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "openabap/lab/model/formatter"
], function (Controller, MessageToast, formatter) {
  "use strict";

  var ENV_PROFILES = {
    dev: {
      summary: "Desarrollo individual con motor dual (navegador + Fargate), TTL extendido y costo mínimo en Aurora Serverless v2 (0.5–1 ACU).",
      tfvars: "environment     = \"dev\"\naws_region      = \"eu-west-1\"\ntask_cpu        = 256\ntask_memory     = 512\nmax_steps       = 25000\nmax_debug_steps = 1500\ntimeout_ms      = 1000\naurora_max_acu  = 1"
    },
    test: {
      summary: "Entorno efímero de CI/CD para pruebas de integración, paridad ABAP/CDS y regresión con purga tras cada pipeline.",
      tfvars: "environment     = \"test\"\naws_region      = \"eu-west-1\"\ntask_cpu        = 512\ntask_memory     = 1024\nmax_steps       = 25000\nmax_debug_steps = 1500\ntimeout_ms      = 2000\naurora_max_acu  = 2"
    },
    demo: {
      summary: "Talleres y formación multiusuario (R/3 clásico a ABAP Cloud + /h) con restauración automática cada 30 min y backups diarios.",
      tfvars: "environment     = \"demo\"\naws_region      = \"eu-west-1\"\ntask_cpu        = 512\ntask_memory     = 512\nmax_steps       = 25000\nmax_debug_steps = 1500\ntimeout_ms      = 1000\naurora_max_acu  = 4"
    }
  };

  return Controller.extend("openabap.lab.controller.IacTerraform", {
    formatter: formatter,

    onFilterCategory: function (oEvent) {
      var sCategory = oEvent.getParameter("item").getKey();
      var oModel = this.getView().getModel("blueprint");
      var aAll = oModel.getProperty("/iacArtifacts") || [];
      var aFiltered = sCategory === "Todos"
        ? aAll
        : aAll.filter(function (a) { return a.category === sCategory; });

      oModel.setProperty("/selectedIacCategory", sCategory);
      oModel.setProperty("/filteredIacArtifacts", aFiltered);
      if (aFiltered.length > 0) {
        oModel.setProperty("/selectedArtifact", aFiltered[0]);
        oModel.setProperty("/selectedArtifactMode", formatter.iacAceMode(aFiltered[0].language));
      }
    },

    onSelectArtifact: function (oEvent) {
      var oItem = oEvent.getParameter("listItem");
      if (!oItem) { return; }
      var oCtx = oItem.getBindingContext("blueprint");
      if (!oCtx) { return; }
      var oArtifact = oCtx.getObject();
      var oModel = this.getView().getModel("blueprint");
      oModel.setProperty("/selectedArtifact", oArtifact);
      oModel.setProperty("/selectedArtifactMode", formatter.iacAceMode(oArtifact.language));
    },

    onCopyArtifact: function () {
      var oArtifact = this.getView().getModel("blueprint").getProperty("/selectedArtifact");
      if (!oArtifact || !oArtifact.content) { return; }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(oArtifact.content).then(function () {
          MessageToast.show("Copiado: " + oArtifact.path);
        });
      }
    },

    onDownloadArtifact: function () {
      var oArtifact = this.getView().getModel("blueprint").getProperty("/selectedArtifact");
      if (!oArtifact || !oArtifact.content) { return; }
      var sFileName = ((oArtifact.path || "artifact.txt").split("/").pop() || "artifact.txt").replace(/[^a-zA-Z0-9._-]/g, "_");
      var oBlob = new Blob([oArtifact.content], { type: "text/plain;charset=utf-8" });
      var sUrl = URL.createObjectURL(oBlob);
      var oLink = document.createElement("a");
      oLink.href = sUrl;
      oLink.download = sFileName;
      document.body.appendChild(oLink);
      oLink.click();
      document.body.removeChild(oLink);
      setTimeout(function () { URL.revokeObjectURL(sUrl); }, 250);
      MessageToast.show("Descargado: " + sFileName);
    },

    onEnvProfileChange: function (oEvent) {
      var sEnv = oEvent.getParameter("item").getKey();
      var oProfile = ENV_PROFILES[sEnv] || ENV_PROFILES.dev;
      var oModel = this.getView().getModel("blueprint");
      oModel.setProperty("/envProfile", sEnv);
      oModel.setProperty("/envSummary", oProfile.summary);
      oModel.setProperty("/envTfvars", oProfile.tfvars);
      oModel.setProperty(
        "/envRunbook",
        "# 1. Inicializar y desplegar entorno en AWS (OIDC, sin claves estáticas)\n" +
        "cd infra/terraform\n" +
        "terraform init -reconfigure\n" +
        "terraform plan  -var-file=\"env/" + sEnv + ".tfvars\" -var=\"image_tag=v1.0.0\"\n" +
        "terraform apply -var-file=\"env/" + sEnv + ".tfvars\" -var=\"image_tag=v1.0.0\"\n\n" +
        "# 2. Verificar salud y restaurar estado limpio (< 60s)\n" +
        "curl -s \"https://lab.ejemplo.internal/api/health\"\n" +
        "curl -X DELETE \"https://lab.ejemplo.internal/api/sandbox/odata/v4/Orders?reset=true\"\n\n" +
        "# 3. Destrucción segura\n" +
        "terraform destroy -var-file=\"env/" + sEnv + ".tfvars\" -var=\"image_tag=v1.0.0\""
      );
    }
  });
});
