sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/m/MessageToast",
  "openabap/lab/model/formatter"
], function (Controller, MessageToast, formatter) {
  "use strict";

  var ENV_PROFILES = {
    dev: {
      summary: "Hosting estático en AWS S3 privado + CloudFront (OAC) sin backend ni BD; caché corta para iteración rápida y destrucción segura habilitada.",
      tfvars: "environment         = \"dev\"\naws_region          = \"eu-west-1\"\nprice_class         = \"PriceClass_100\"\ndefault_ttl_seconds = 60\nforce_destroy       = true\nga_measurement_id   = \"\""
    },
    test: {
      summary: "Entorno estático efímero de validación CI/CD (S3 + CloudFront OAC) para pruebas de bundle OpenUI5/TypeScript y purga automática tras pipeline.",
      tfvars: "environment         = \"test\"\naws_region          = \"eu-west-1\"\nprice_class         = \"PriceClass_100\"\ndefault_ttl_seconds = 300\nforce_destroy       = true\nga_measurement_id   = \"\""
    },
    demo: {
      summary: "Distribución pública o institucional de alta disponibilidad en CDN (S3 + CloudFront TLS 1.3 + cabeceras de seguridad) con coste mínimo y protección contra borrado.",
      tfvars: "environment         = \"demo\"\naws_region          = \"eu-west-1\"\nprice_class         = \"PriceClass_200\"\ndefault_ttl_seconds = 3600\nforce_destroy       = false\nga_measurement_id   = \"\""
    }
  };

  function buildStaticRunbook(sEnv) {
    return (
      "# 1. Compilar el motor ABAP 100% navegador\n" +
      "npm run build:runtime\n\n" +
      "# 2. Desplegar hosting estático en AWS (S3 privado + CloudFront OAC, vía OIDC)\n" +
      "cd infra/terraform\n" +
      "terraform init -reconfigure\n" +
      "terraform plan  -var-file=\"env/" + sEnv + ".tfvars\"\n" +
      "terraform apply -var-file=\"env/" + sEnv + ".tfvars\"\n\n" +
      "# 3. Publicar activos estáticos OpenUI5 e invalidar caché CDN\n" +
      "BUCKET=$(terraform output -raw s3_bucket_name)\n" +
      "DIST_ID=$(terraform output -raw cloudfront_distribution_id)\n" +
      "aws s3 sync ../../public/openui5/ \"s3://${BUCKET}/\" --delete\n" +
      "aws cloudfront create-invalidation --distribution-id \"${DIST_ID}\" --paths \"/*\"\n\n" +
      "# 4. Destrucción limpia del entorno\n" +
      "terraform destroy -var-file=\"env/" + sEnv + ".tfvars\""
    );
  }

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
      oModel.setProperty("/envRunbook", buildStaticRunbook(sEnv));
    }
  });
});
