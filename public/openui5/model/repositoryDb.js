sap.ui.define([], function () {
  "use strict";

  var DB_NAME = "OpenAbapLabRepoDB";
  var DB_VERSION = 1;
  var STORE_NAME = "objects";
  var MAX_UPLOAD_BYTES = 512 * 1024; // 512 KB per file safety limit

  var OBJECT_TYPE_META = {
    PROG: {
      code: "PROG",
      folderLabel: "Programas (PROG)",
      singularLabel: "Programa / Report (PROG)",
      icon: "sap-icon://document-text",
      folderIcon: "sap-icon://source-code",
      defaultPrefix: "Z_",
      order: 1
    },
    CLAS: {
      code: "CLAS",
      folderLabel: "Clases Globales (CLAS)",
      singularLabel: "Clase Global (CLAS)",
      icon: "sap-icon://syntax",
      folderIcon: "sap-icon://folder-blank",
      defaultPrefix: "ZCL_",
      order: 2
    },
    INTF: {
      code: "INTF",
      folderLabel: "Interfaces (INTF)",
      singularLabel: "Interfaz Global (INTF)",
      icon: "sap-icon://share-2",
      folderIcon: "sap-icon://folder-blank",
      defaultPrefix: "ZIF_",
      order: 3
    },
    INCL: {
      code: "INCL",
      folderLabel: "Includes (INCL)",
      singularLabel: "Include (INCL)",
      icon: "sap-icon://attachment-text-file",
      folderIcon: "sap-icon://folder-blank",
      defaultPrefix: "Z_INC_",
      order: 4
    },
    FUGR: {
      code: "FUGR",
      folderLabel: "Grupos de Funciones (FUGR)",
      singularLabel: "Grupo de Funciones (FUGR)",
      icon: "sap-icon://functional-location",
      folderIcon: "sap-icon://folder-blank",
      defaultPrefix: "ZFG_",
      order: 5
    }
  };

  var PACKAGE_DESCRIPTIONS = {
    "$TMP": "Objetos Locales (No transportables)",
    "ZLAB_AGORA": "Formación ABAP por Cursos (Principiante a Experto)",
    "ZLAB_CORE": "Núcleo, Clases y Clean ABAP",
    "ZLAB_SALES": "Ventas, SQL Simulado, Open CDS y OData v4",
    "ZLAB_CUSTOM": "Desarrollos Propios del Laboratorio"
  };

  var PACKAGE_ORDER = ["$TMP", "ZLAB_AGORA", "ZLAB_CORE", "ZLAB_SALES", "ZLAB_CUSTOM"];

  // In-memory fallback if IndexedDB is blocked in a restricted sandbox iframe
  var _memoryFallback = {};
  var _usingMemoryFallback = false;
  var _dbPromise = null;

  function sanitizePackageName(sPkg) {
    var sClean = String(sPkg || "$TMP").trim().toUpperCase().replace(/[^$A-Z0-9_]/g, "");
    if (!sClean) {
      return "$TMP";
    }
    if (sClean === "$TMP") {
      return "$TMP";
    }
    if (sClean.charAt(0) !== "Z" && sClean.charAt(0) !== "Y") {
      sClean = "Z" + sClean.replace(/^\$+/, "");
    }
    return sClean.slice(0, 30);
  }

  function sanitizeTechName(sName, sObjectType) {
    var sBase = String(sName || "")
      .trim()
      .replace(/\.(prog|clas|intf|fugr|incl|ddls)\.(abap|asddls)$/i, "")
      .replace(/\.abap$/i, "")
      .replace(/\.txt$/i, "");
    sBase = sBase.toUpperCase().replace(/[^A-Z0-9_]/g, "_").replace(/_+/g, "_").replace(/^_+|_+$/g, "");
    var oMeta = OBJECT_TYPE_META[sObjectType] || OBJECT_TYPE_META.PROG;
    if (!sBase) {
      sBase = oMeta.defaultPrefix + "OBJ_" + String(Date.now()).slice(-4);
    }
    if (sBase.charAt(0) !== "Z" && sBase.charAt(0) !== "Y") {
      sBase = oMeta.defaultPrefix + sBase;
    }
    return sBase.slice(0, 30);
  }

  function validateTechName(sName) {
    var sClean = String(sName || "").trim().replace(/\.(prog|clas|intf|fugr|incl)\.abap$/i, "").replace(/\.abap$/i, "").toUpperCase();
    return /^[ZY][A-Z0-9_]{1,29}$/.test(sClean);
  }

  function validatePackageName(sPkg) {
    var sClean = String(sPkg || "").trim().toUpperCase();
    return sClean === "$TMP" || /^[ZY][A-Z0-9_]{1,29}$/.test(sClean);
  }

  function inferObjectType(sFileName, sCode) {
    var sLowerName = String(sFileName || "").toLowerCase();
    var sUpperCode = String(sCode || "").toUpperCase();

    var mMetaType = sUpperCode.match(/^\*\s*@OPENABAP-TYPE:\s*(PROG|CLAS|INTF|INCL|FUGR)\b/m);
    if (mMetaType && OBJECT_TYPE_META[mMetaType[1]]) {
      return mMetaType[1];
    }
    // Support standard abapGit naming conventions (*.clas.abap, *.intf.abap, *.fugr.abap, *.prog.abap)
    if (/\.clas\.abap$/i.test(sLowerName)) { return "CLAS"; }
    if (/\.intf\.abap$/i.test(sLowerName)) { return "INTF"; }
    if (/\.fugr\.abap$/i.test(sLowerName)) { return "FUGR"; }
    if (/\.incl\.abap$/i.test(sLowerName)) { return "INCL"; }
    if (/\.prog\.abap$/i.test(sLowerName)) { return "PROG"; }

    if (/^zcl_|^ycl_/.test(sLowerName) || /^\s*CLASS\s+[A-Z0-9_]+\s+DEFINITION\s+PUBLIC/m.test(sUpperCode)) {
      return "CLAS";
    }
    if (/^zif_|^yif_/.test(sLowerName) || (/^\s*INTERFACE\s+[A-Z0-9_]+/m.test(sUpperCode) && !/^\s*REPORT\s+/m.test(sUpperCode))) {
      return "INTF";
    }
    if (/^zfg_|^yfg_/.test(sLowerName) || /^\s*FUNCTION-POOL\s+/m.test(sUpperCode)) {
      return "FUGR";
    }
    if (/_(top|f01|o01|i01|inc)\b/.test(sLowerName) || (/^\s*\*\s*INCLUDE\b/m.test(sUpperCode) && !/^\s*REPORT\s+/m.test(sUpperCode))) {
      return "INCL";
    }
    return "PROG";
  }

  function inferPackageName(sCode, sDefaultPkg) {
    var sSrc = String(sCode || "");
    var mMetaPkg = sSrc.match(/^\*\s*@openabap-package:\s*([\$A-Za-z0-9_]+)/im);
    if (mMetaPkg && mMetaPkg[1]) {
      return sanitizePackageName(mMetaPkg[1]);
    }
    return sanitizePackageName(sDefaultPkg || "$TMP");
  }

  function inferTitle(sCode, sFallback) {
    var sSrc = String(sCode || "");
    var mMetaTitle = sSrc.match(/^\*\s*@openabap-title:\s*(.+)$/im);
    if (mMetaTitle && mMetaTitle[1]) {
      return mMetaTitle[1].trim().slice(0, 80);
    }
    return sFallback || "Objeto ABAP";
  }

  function normalizeObject(oRaw) {
    var sType = oRaw && oRaw.objectType && OBJECT_TYPE_META[oRaw.objectType]
      ? oRaw.objectType
      : inferObjectType(oRaw && oRaw.name, oRaw && oRaw.code);
    var sPkg = sanitizePackageName(
      (oRaw && oRaw.packageName) || inferPackageName(oRaw && oRaw.code, "$TMP")
    );
    var sRawName = (oRaw && oRaw.name) ? String(oRaw.name).trim() : (sanitizeTechName("OBJ", sType).toLowerCase() + ".abap");
    if (!/\.abap$/i.test(sRawName)) {
      sRawName = sRawName.toLowerCase() + ".abap";
    }
    var sTechName = sRawName.replace(/\.abap$/i, "").toUpperCase();

    return {
      id: (oRaw && oRaw.id) ? String(oRaw.id) : ("idb-" + sPkg.toLowerCase() + "-" + sType.toLowerCase() + "-" + sTechName.toLowerCase()),
      name: sRawName.toLowerCase(),
      techName: sTechName,
      title: (oRaw && oRaw.title) ? String(oRaw.title) : inferTitle(oRaw && oRaw.code, sTechName),
      category: (oRaw && oRaw.category) ? String(oRaw.category) : "Personalizado",
      packageName: sPkg,
      objectType: sType,
      description: (oRaw && oRaw.description) ? String(oRaw.description) : ((OBJECT_TYPE_META[sType] || OBJECT_TYPE_META.PROG).singularLabel + " en paquete " + sPkg),
      code: (oRaw && typeof oRaw.code === "string") ? oRaw.code : "",
      storage: (oRaw && oRaw.storage) || "builtin",
      custom: Boolean(oRaw && oRaw.custom),
      updatedAt: (oRaw && oRaw.updatedAt) || ""
    };
  }

  function createTemplateForType(sObjectType, sTechName, sPackageName, sTitle) {
    var sType = OBJECT_TYPE_META[sObjectType] ? sObjectType : "PROG";
    var sUpper = sanitizeTechName(sTechName, sType);
    var sLower = sUpper.toLowerCase();
    var sPkg = sanitizePackageName(sPackageName || "$TMP");
    var sDesc = (sTitle || ("Objeto " + sUpper)).trim();

    if (sType === "CLAS") {
      return [
        "* @openabap-package: " + sPkg,
        "* @openabap-type: CLAS",
        "* @openabap-title: " + sDesc,
        "*----------------------------------------------------------------------*",
        "* Clase Global CLAS: " + sUpper + " (Paquete: " + sPkg + ")",
        "* Reutilizable desde cualquier programa del repositorio OpenABAP Lab.",
        "*----------------------------------------------------------------------*",
        "CLASS " + sLower + " DEFINITION PUBLIC FINAL CREATE PUBLIC.",
        "  PUBLIC SECTION.",
        "    METHODS ejecutar",
        "      IMPORTING iv_entrada TYPE string",
        "      RETURNING VALUE(rv_resultado) TYPE string.",
        "ENDCLASS.",
        "",
        "CLASS " + sLower + " IMPLEMENTATION.",
        "  METHOD ejecutar.",
        "    rv_resultado = |[" + sUpper + "] Procesado: { to_upper( iv_entrada ) }|.",
        "  ENDMETHOD.",
        "ENDCLASS.",
        "",
        "*--- Prueba directa de ejecución ---*",
        "DATA(lo_inst) = NEW " + sLower + "( ).",
        "out->write( lo_inst->ejecutar( iv_entrada = 'prueba clase global' ) ).",
        ""
      ].join("\n");
    }

    if (sType === "INTF") {
      return [
        "* @openabap-package: " + sPkg,
        "* @openabap-type: INTF",
        "* @openabap-title: " + sDesc,
        "*----------------------------------------------------------------------*",
        "* Interfaz Global INTF: " + sUpper + " (Paquete: " + sPkg + ")",
        "* Contrato abierto reutilizable por clases del repositorio.",
        "*----------------------------------------------------------------------*",
        "INTERFACE " + sLower + ".",
        "  METHODS procesar",
        "    IMPORTING iv_texto TYPE string",
        "    RETURNING VALUE(rv_salida) TYPE string.",
        "ENDINTERFACE.",
        "",
        "CLASS lcl_demo_impl DEFINITION.",
        "  PUBLIC SECTION.",
        "    INTERFACES " + sLower + ".",
        "    METHODS procesar",
        "      IMPORTING iv_texto TYPE string",
        "      RETURNING VALUE(rv_salida) TYPE string.",
        "ENDCLASS.",
        "",
        "CLASS lcl_demo_impl IMPLEMENTATION.",
        "  METHOD procesar.",
        "    rv_salida = |Contrato " + sUpper + " OK -> { iv_texto }|.",
        "  ENDMETHOD.",
        "ENDCLASS.",
        "",
        "DATA(lo_demo) = NEW lcl_demo_impl( ).",
        "out->write( lo_demo->procesar( iv_texto = 'implementación verificada' ) ).",
        ""
      ].join("\n");
    }

    if (sType === "INCL") {
      return [
        "* @openabap-package: " + sPkg,
        "* @openabap-type: INCL",
        "* @openabap-title: " + sDesc,
        "*----------------------------------------------------------------------*",
        "* Include INCL: " + sUpper + " (Paquete: " + sPkg + ")",
        "* Subrutinas FORM reutilizables y declaraciones modulares.",
        "*----------------------------------------------------------------------*",
        "FORM calcular_resumen USING uv_importe TYPE p CHANGING cv_mensaje TYPE string.",
        "  DATA(lv_con_iva) = round( val = uv_importe * 1.21 dec = 2 ).",
        "  cv_mensaje = |Include " + sUpper + ": base { uv_importe } EUR -> con IVA { lv_con_iva } EUR|.",
        "ENDFORM.",
        "",
        "DATA lv_msg TYPE string.",
        "PERFORM calcular_resumen USING 250 CHANGING lv_msg.",
        "out->write( lv_msg ).",
        ""
      ].join("\n");
    }

    if (sType === "FUGR") {
      return [
        "* @openabap-package: " + sPkg,
        "* @openabap-type: FUGR",
        "* @openabap-title: " + sDesc,
        "*----------------------------------------------------------------------*",
        "* Grupo de Funciones FUGR: " + sUpper + " (Paquete: " + sPkg + ")",
        "* Modularización clásica compatible con Clean ABAP en OpenABAP Lab.",
        "*----------------------------------------------------------------------*",
        "FORM fm_calcular_descuento USING uv_bruto TYPE p uv_pct TYPE p CHANGING cv_neto TYPE p.",
        "  cv_neto = round( val = uv_bruto - ( uv_bruto * uv_pct / 100 ) dec = 2 ).",
        "ENDFORM.",
        "",
        "DATA lv_neto TYPE p.",
        "PERFORM fm_calcular_descuento USING 1200 15 CHANGING lv_neto.",
        "out->write( |Grupo de Funciones " + sUpper + " -> Neto tras 15% dto: { lv_neto } EUR| ).",
        ""
      ].join("\n");
    }

    // Default: PROG
    return [
      "* @openabap-package: " + sPkg,
      "* @openabap-type: PROG",
      "* @openabap-title: " + sDesc,
      "REPORT " + sLower + ".",
      "*----------------------------------------------------------------------*",
      "* Programa PROG: " + sUpper + " (Paquete: " + sPkg + ")",
      "* Descripción: " + sDesc,
      "* Entorno OpenABAP Lab — 100% open source, sin componentes SAP.",
      "*----------------------------------------------------------------------*",
      "",
      "START-OF-SELECTION.",
      "  DATA(lv_programa) = '" + sUpper + "'.",
      "  DATA(lv_paquete)  = '" + sPkg + "'.",
      "  out->write( |Ejecutando { lv_programa } en paquete { lv_paquete } ({ sy-datum })| ).",
      "  out->write( 'Programa creado y almacenado en repositorio local IndexedDB.' ).",
      ""
    ].join("\n");
  }

  function openDatabase() {
    if (_dbPromise) {
      return _dbPromise;
    }

    _dbPromise = new Promise(function (resolve) {
      if (typeof window === "undefined" || !window.indexedDB) {
        _usingMemoryFallback = true;
        resolve(null);
        return;
      }

      try {
        var oReq = window.indexedDB.open(DB_NAME, DB_VERSION);

        oReq.onupgradeneeded = function (oEvent) {
          var oDb = oEvent.target.result;
          if (!oDb.objectStoreNames.contains(STORE_NAME)) {
            var oStore = oDb.createObjectStore(STORE_NAME, { keyPath: "id" });
            oStore.createIndex("by_package", "packageName", { unique: false });
            oStore.createIndex("by_type", "objectType", { unique: false });
          }
        };

        oReq.onsuccess = function (oEvent) {
          _usingMemoryFallback = false;
          resolve(oEvent.target.result);
        };

        oReq.onerror = function () {
          _usingMemoryFallback = true;
          resolve(null);
        };

        oReq.onblocked = function () {
          _usingMemoryFallback = true;
          resolve(null);
        };
      } catch (_err) {
        _usingMemoryFallback = true;
        resolve(null);
      }
    });

    return _dbPromise;
  }

  function getAllObjects() {
    return openDatabase().then(function (oDb) {
      if (!oDb) {
        return Object.keys(_memoryFallback).map(function (k) {
          return normalizeObject(_memoryFallback[k]);
        });
      }
      return new Promise(function (resolve) {
        try {
          var oTx = oDb.transaction(STORE_NAME, "readonly");
          var oStore = oTx.objectStore(STORE_NAME);
          var oReq = oStore.getAll();
          oReq.onsuccess = function () {
            var aRes = Array.isArray(oReq.result) ? oReq.result : [];
            resolve(aRes.map(function (item) {
              var oNorm = normalizeObject(item);
              oNorm.storage = "indexeddb";
              return oNorm;
            }));
          };
          oReq.onerror = function () {
            resolve([]);
          };
        } catch (_e) {
          resolve([]);
        }
      });
    });
  }

  function saveObject(oFile) {
    var oRecord = normalizeObject(oFile);
    oRecord.storage = "indexeddb";
    oRecord.updatedAt = new Date().toISOString();

    return openDatabase().then(function (oDb) {
      if (!oDb) {
        _memoryFallback[oRecord.id] = oRecord;
        return oRecord;
      }
      return new Promise(function (resolve, reject) {
        try {
          var oTx = oDb.transaction(STORE_NAME, "readwrite");
          var oStore = oTx.objectStore(STORE_NAME);
          oStore.put(oRecord);
          oTx.oncomplete = function () {
            resolve(oRecord);
          };
          oTx.onerror = function (oErr) {
            reject(oErr);
          };
        } catch (err) {
          _memoryFallback[oRecord.id] = oRecord;
          resolve(oRecord);
        }
      });
    });
  }

  function saveMany(aFiles) {
    var aNormalized = (aFiles || []).map(function (f) {
      var oRec = normalizeObject(f);
      oRec.storage = "indexeddb";
      oRec.updatedAt = new Date().toISOString();
      return oRec;
    });

    return openDatabase().then(function (oDb) {
      if (!oDb) {
        aNormalized.forEach(function (r) {
          _memoryFallback[r.id] = r;
        });
        return aNormalized;
      }
      return new Promise(function (resolve, reject) {
        try {
          var oTx = oDb.transaction(STORE_NAME, "readwrite");
          var oStore = oTx.objectStore(STORE_NAME);
          aNormalized.forEach(function (r) {
            oStore.put(r);
          });
          oTx.oncomplete = function () {
            resolve(aNormalized);
          };
          oTx.onerror = function (oErr) {
            reject(oErr);
          };
        } catch (_e) {
          aNormalized.forEach(function (r) {
            _memoryFallback[r.id] = r;
          });
          resolve(aNormalized);
        }
      });
    });
  }

  function deleteObject(sId) {
    return openDatabase().then(function (oDb) {
      delete _memoryFallback[sId];
      if (!oDb) {
        return true;
      }
      return new Promise(function (resolve) {
        try {
          var oTx = oDb.transaction(STORE_NAME, "readwrite");
          oTx.objectStore(STORE_NAME).delete(sId);
          oTx.oncomplete = function () { resolve(true); };
          oTx.onerror = function () { resolve(false); };
        } catch (_e) {
          resolve(false);
        }
      });
    });
  }

  function clearAll() {
    _memoryFallback = {};
    return openDatabase().then(function (oDb) {
      if (!oDb) {
        return true;
      }
      return new Promise(function (resolve) {
        try {
          var oTx = oDb.transaction(STORE_NAME, "readwrite");
          oTx.objectStore(STORE_NAME).clear();
          oTx.oncomplete = function () { resolve(true); };
          oTx.onerror = function () { resolve(false); };
        } catch (_e) {
          resolve(false);
        }
      });
    });
  }

  function mergeWithBuiltins(aBuiltins, aStored) {
    var oById = {};
    var aOrder = [];

    (aBuiltins || []).forEach(function (f) {
      var oNorm = normalizeObject(f);
      oNorm.storage = "builtin";
      oNorm.custom = false;
      oById[oNorm.id] = oNorm;
      aOrder.push(oNorm.id);
    });

    (aStored || []).forEach(function (s) {
      var oNorm = normalizeObject(s);
      oNorm.storage = "indexeddb";
      if (oById[oNorm.id]) {
        // Override built-in example with user's IndexedDB saved edits
        oNorm.custom = false;
        oById[oNorm.id] = oNorm;
      } else {
        oNorm.custom = true;
        oById[oNorm.id] = oNorm;
        aOrder.push(oNorm.id);
      }
    });

    return aOrder.map(function (id) { return oById[id]; });
  }

  function buildStandardTree(aFiles, sSearchQuery, sDirtyFileId) {
    var sQuery = String(sSearchQuery || "").trim().toLowerCase();
    var oPkgMap = {};

    (aFiles || []).forEach(function (rawFile) {
      var oFile = normalizeObject(rawFile);
      if (sQuery) {
        var sHaystack = [
          oFile.name,
          oFile.techName,
          oFile.title,
          oFile.packageName,
          oFile.objectType,
          oFile.description
        ].join(" ").toLowerCase();
        if (sHaystack.indexOf(sQuery) === -1) {
          return;
        }
      }

      if (!oPkgMap[oFile.packageName]) {
        oPkgMap[oFile.packageName] = {};
      }
      if (!oPkgMap[oFile.packageName][oFile.objectType]) {
        oPkgMap[oFile.packageName][oFile.objectType] = [];
      }
      oPkgMap[oFile.packageName][oFile.objectType].push(oFile);
    });

    var aPkgNames = Object.keys(oPkgMap).sort(function (a, b) {
      var ia = PACKAGE_ORDER.indexOf(a);
      var ib = PACKAGE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) { return ia - ib; }
      if (ia !== -1) { return -1; }
      if (ib !== -1) { return 1; }
      return a.localeCompare(b);
    });

    return aPkgNames.map(function (sPkg) {
      var oTypesMap = oPkgMap[sPkg];
      var aTypeKeys = Object.keys(oTypesMap).sort(function (a, b) {
        var oa = (OBJECT_TYPE_META[a] && OBJECT_TYPE_META[a].order) || 99;
        var ob = (OBJECT_TYPE_META[b] && OBJECT_TYPE_META[b].order) || 99;
        return oa - ob;
      });

      var iPkgTotal = 0;
      var aTypeNodes = aTypeKeys.map(function (sType) {
        var oMeta = OBJECT_TYPE_META[sType] || OBJECT_TYPE_META.PROG;
        var aObjs = oTypesMap[sType].slice().sort(function (x, y) {
          return x.name.localeCompare(y.name);
        });
        iPkgTotal += aObjs.length;

        var aLeafNodes = aObjs.map(function (oObj) {
          var sSuffix = "";
          if (sDirtyFileId && oObj.id === sDirtyFileId) {
            sSuffix += " *";
          }
          if (oObj.storage === "indexeddb") {
            sSuffix += " [IDB]";
          }
          return {
            nodeKey: "OBJ::" + oObj.id,
            nodeType: "OBJECT",
            isLeaf: true,
            fileId: oObj.id,
            packageName: oObj.packageName,
            objectType: oObj.objectType,
            storage: oObj.storage,
            text: oObj.name + sSuffix,
            icon: oMeta.icon
          };
        });

        return {
          nodeKey: "TYPE::" + sPkg + "::" + sType,
          nodeType: "OBJECT_TYPE",
          isLeaf: false,
          packageName: sPkg,
          objectType: sType,
          text: oMeta.folderLabel + " (" + aObjs.length + ")",
          icon: oMeta.folderIcon,
          nodes: aLeafNodes
        };
      });

      var sPkgHint = PACKAGE_DESCRIPTIONS[sPkg] ? (" — " + PACKAGE_DESCRIPTIONS[sPkg]) : "";
      return {
        nodeKey: "PKG::" + sPkg,
        nodeType: "PACKAGE",
        isLeaf: false,
        packageName: sPkg,
        text: sPkg + " (" + iPkgTotal + ")" + (sPkg === "$TMP" ? " · Local" : ""),
        tooltip: sPkg + sPkgHint,
        icon: sPkg === "$TMP" ? "sap-icon://home" : "sap-icon://product",
        nodes: aTypeNodes
      };
    });
  }

  function serializeAbapDownload(oFile) {
    var oNorm = normalizeObject(oFile);
    var sCode = oNorm.code || "";
    var bHasPkg = /^\*\s*@openabap-package:/im.test(sCode);
    var bHasType = /^\*\s*@openabap-type:/im.test(sCode);
    var bHasTitle = /^\*\s*@openabap-title:/im.test(sCode);
    var aHeader = [];

    if (!bHasPkg) {
      aHeader.push("* @openabap-package: " + oNorm.packageName);
    }
    if (!bHasType) {
      aHeader.push("* @openabap-type: " + oNorm.objectType);
    }
    if (!bHasTitle) {
      aHeader.push("* @openabap-title: " + oNorm.title);
    }

    if (aHeader.length === 0) {
      return sCode;
    }
    return aHeader.join("\n") + "\n" + sCode;
  }

  function serializeRepositoryJson(aFiles, sPackageFilter) {
    var aNormalized = (aFiles || []).map(normalizeObject);
    if (sPackageFilter) {
      aNormalized = aNormalized.filter(function (f) {
        return f.packageName === sPackageFilter;
      });
    }

    // Group summary by standard SAP package -> objectType
    var oHierarchy = {};
    aNormalized.forEach(function (f) {
      if (!oHierarchy[f.packageName]) {
        oHierarchy[f.packageName] = {};
      }
      if (!oHierarchy[f.packageName][f.objectType]) {
        oHierarchy[f.packageName][f.objectType] = [];
      }
      oHierarchy[f.packageName][f.objectType].push(f.name);
    });

    return {
      schema: "openabap-lab/repository/v2",
      organizationStandard: "SE80 / ADT (Package -> Object Type [PROG|CLAS|INTF|INCL|FUGR] -> Source)",
      scope: sPackageFilter ? ("PACKAGE:" + sPackageFilter) : "FULL_REPOSITORY",
      uiFramework: "OpenUI5 1.120 LTS (Apache-2.0)",
      author: "Alberto Arce (https://www.linkedin.com/in/albertoarce)",
      disclaimer: "Este entorno no es SAP, no está afiliado a SAP y no sustituye un sistema SAP licenciado.",
      license: "Apache-2.0",
      exportedAt: new Date().toISOString(),
      hierarchy: oHierarchy,
      objects: aNormalized.map(function (f) {
        return {
          id: f.id,
          name: f.name,
          title: f.title,
          category: f.category,
          packageName: f.packageName,
          objectType: f.objectType,
          description: f.description,
          code: f.code
        };
      })
    };
  }

  function parseUploadedFile(sFileName, sContent) {
    var sRawName = String(sFileName || "z_importado.abap").trim();
    var sText = String(sContent || "");

    if (sText.length > MAX_UPLOAD_BYTES) {
      throw new Error("El archivo " + sRawName + " supera el límite seguro de 512 KB.");
    }

    if (/\.json$/i.test(sRawName)) {
      var oParsed;
      try {
        oParsed = JSON.parse(sText, function (key, value) {
          if (key === "__proto__" || key === "constructor" || key === "prototype") {
            return undefined;
          }
          return value;
        });
      } catch (_e) {
        throw new Error("El archivo JSON " + sRawName + " no tiene un formato JSON válido.");
      }

      var aRawItems = [];
      if (oParsed && Array.isArray(oParsed.objects)) {
        aRawItems = oParsed.objects;
      } else if (oParsed && Array.isArray(oParsed.files)) {
        aRawItems = oParsed.files;
      } else if (Array.isArray(oParsed)) {
        aRawItems = oParsed;
      } else {
        throw new Error("El JSON " + sRawName + " no contiene listas 'objects' ni 'files' de OpenABAP Lab.");
      }

      var MAX_IMPORT_OBJECTS = 200;
      var aImported = [];
      aRawItems.slice(0, MAX_IMPORT_OBJECTS).forEach(function (item, idx) {
        if (!item || typeof item.code !== "string") {
          return;
        }
        var sType = (item.objectType && OBJECT_TYPE_META[item.objectType])
          ? item.objectType
          : inferObjectType(item.name, item.code);
        var sPkg = sanitizePackageName(item.packageName || inferPackageName(item.code, "$TMP"));
        var sTech = sanitizeTechName(item.name || ("Z_IMP_" + (idx + 1)), sType);
        var sSafeId = (typeof item.id === "string" && /^[a-zA-Z0-9_$-]{2,80}$/.test(item.id.trim()))
          ? item.id.trim()
          : ("imp-" + sPkg.toLowerCase() + "-" + sType.toLowerCase() + "-" + sTech.toLowerCase());
        aImported.push(normalizeObject({
          id: sSafeId,
          name: sTech.toLowerCase() + ".abap",
          title: String(item.title || inferTitle(item.code, sTech)).slice(0, 100),
          category: String(item.category || "Personalizado").slice(0, 40),
          packageName: sPkg,
          objectType: sType,
          description: String(item.description || ("Importado desde " + sRawName + " (" + sPkg + "/" + sType + ")")).slice(0, 200),
          code: item.code,
          storage: "indexeddb",
          custom: true
        }));
      });

      if (aImported.length === 0) {
        throw new Error("No se encontraron programas ABAP válidos dentro de " + sRawName + ".");
      }
      return aImported;
    }

    // Single .abap or .txt source file
    var sInferredType = inferObjectType(sRawName, sText);
    var sInferredPkg = inferPackageName(sText, "$TMP");
    var sTechName = sanitizeTechName(sRawName, sInferredType);
    var sTitle = inferTitle(sText, "Importado: " + sTechName);

    return [
      normalizeObject({
        id: "imp-" + sInferredPkg.toLowerCase() + "-" + sInferredType.toLowerCase() + "-" + sTechName.toLowerCase(),
        name: sTechName.toLowerCase() + ".abap",
        title: sTitle,
        category: "Personalizado",
        packageName: sInferredPkg,
        objectType: sInferredType,
        description: "Subido desde archivo " + sRawName + " (" + sInferredPkg + " / " + sInferredType + ")",
        code: sText,
        storage: "indexeddb",
        custom: true
      })
    ];
  }

  function getAvailablePackages(aFiles) {
    var oSet = {
      "$TMP": true,
      "ZLAB_AGORA": true,
      "ZLAB_CORE": true,
      "ZLAB_SALES": true,
      "ZLAB_CUSTOM": true
    };
    (aFiles || []).forEach(function (f) {
      if (f && f.packageName) {
        oSet[sanitizePackageName(f.packageName)] = true;
      }
    });
    return Object.keys(oSet).sort(function (a, b) {
      var ia = PACKAGE_ORDER.indexOf(a);
      var ib = PACKAGE_ORDER.indexOf(b);
      if (ia !== -1 && ib !== -1) { return ia - ib; }
      if (ia !== -1) { return -1; }
      if (ib !== -1) { return 1; }
      return a.localeCompare(b);
    }).map(function (sPkg) {
      return {
        key: sPkg,
        text: sPkg + (PACKAGE_DESCRIPTIONS[sPkg] ? (" — " + PACKAGE_DESCRIPTIONS[sPkg]) : " — Paquete personalizado")
      };
    });
  }

  // =========================================================================
  // Zero-dependency abapGit-compatible ZIP Builder (STORED + CRC32)
  // Generates .abapgit.xml + src/<obj>.<type>.abap + README.md
  // =========================================================================
  var _crcTable = null;
  function crc32Bytes(u8) {
    if (!_crcTable) {
      _crcTable = new Uint32Array(256);
      for (var n = 0; n < 256; n++) {
        var c = n;
        for (var k = 0; k < 8; k++) {
          c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
        }
        _crcTable[n] = c >>> 0;
      }
    }
    var crc = 0xffffffff;
    for (var i = 0; i < u8.length; i++) {
      crc = _crcTable[(crc ^ u8[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function createStoredZip(aEntries) {
    var oEnc = new TextEncoder();
    var aLocalParts = [];
    var aCentralParts = [];
    var iOffset = 0;

    aEntries.forEach(function (oEntry) {
      var nameBytes = oEnc.encode(oEntry.path);
      var dataBytes = oEnc.encode(oEntry.content);
      var crc = crc32Bytes(dataBytes);
      var size = dataBytes.length;

      // Local File Header (30 bytes + name)
      var lh = new Uint8Array(30 + nameBytes.length);
      var lhv = new DataView(lh.buffer);
      lhv.setUint32(0, 0x04034b50, true);
      lhv.setUint16(4, 20, true);
      lhv.setUint16(6, 0x0800, true); // UTF-8 flag
      lhv.setUint16(8, 0, true); // STORED
      lhv.setUint16(10, 0, true);
      lhv.setUint16(12, 0, true);
      lhv.setUint32(14, crc, true);
      lhv.setUint32(18, size, true);
      lhv.setUint32(22, size, true);
      lhv.setUint16(26, nameBytes.length, true);
      lhv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);

      aLocalParts.push(lh, dataBytes);

      // Central Directory Header (46 bytes + name)
      var ch = new Uint8Array(46 + nameBytes.length);
      var chv = new DataView(ch.buffer);
      chv.setUint32(0, 0x02014b50, true);
      chv.setUint16(4, 20, true);
      chv.setUint16(6, 20, true);
      chv.setUint16(8, 0x0800, true);
      chv.setUint16(10, 0, true);
      chv.setUint16(12, 0, true);
      chv.setUint16(14, 0, true);
      chv.setUint32(16, crc, true);
      chv.setUint32(20, size, true);
      chv.setUint32(24, size, true);
      chv.setUint16(28, nameBytes.length, true);
      chv.setUint16(30, 0, true);
      chv.setUint16(32, 0, true);
      chv.setUint16(34, 0, true);
      chv.setUint16(36, 0, true);
      chv.setUint32(38, 0, true);
      chv.setUint32(42, iOffset, true);
      ch.set(nameBytes, 46);
      aCentralParts.push(ch);

      iOffset += lh.length + dataBytes.length;
    });

    var iCentralSize = aCentralParts.reduce(function (acc, p) { return acc + p.length; }, 0);
    var eocd = new Uint8Array(22);
    var eocdv = new DataView(eocd.buffer);
    eocdv.setUint32(0, 0x06054b50, true);
    eocdv.setUint16(4, 0, true);
    eocdv.setUint16(6, 0, true);
    eocdv.setUint16(8, aEntries.length, true);
    eocdv.setUint16(10, aEntries.length, true);
    eocdv.setUint32(12, iCentralSize, true);
    eocdv.setUint32(16, iOffset, true);
    eocdv.setUint16(20, 0, true);

    var iTotal = iOffset + iCentralSize + eocd.length;
    var out = new Uint8Array(iTotal);
    var pos = 0;
    aLocalParts.forEach(function (p) { out.set(p, pos); pos += p.length; });
    aCentralParts.forEach(function (p) { out.set(p, pos); pos += p.length; });
    out.set(eocd, pos);
    return out;
  }

  function buildAbapGitZip(aFiles, sPackageFilter, aCdsViews) {
    var aNormalized = (aFiles || []).map(normalizeObject);
    if (sPackageFilter) {
      aNormalized = aNormalized.filter(function (f) { return f.packageName === sPackageFilter; });
    }

    var aEntries = [];
    aEntries.push({
      path: ".abapgit.xml",
      content: [
        '<?xml version="1.0" encoding="utf-8"?>',
        '<asx:abap xmlns:asx="http://www.sap.com/abapxml" version="1.0">',
        ' <asx:values>',
        '  <DATA>',
        '   <MASTER_LANGUAGE>S</MASTER_LANGUAGE>',
        '   <STARTING_FOLDER>/src/</STARTING_FOLDER>',
        '   <FOLDER_LOGIC>PREFIX</FOLDER_LOGIC>',
        '   <IGNORE>',
        '    <item>/README.md</item>',
        '    <item>/.gitignore</item>',
        '   </IGNORE>',
        '  </DATA>',
        ' </asx:values>',
        '</asx:abap>',
        ""
      ].join("\n")
    });

    var mExt = {
      PROG: "prog.abap",
      CLAS: "clas.abap",
      INTF: "intf.abap",
      INCL: "prog.abap",
      FUGR: "fugr.abap"
    };

    var aManifestLines = [];
    aNormalized.forEach(function (f) {
      var sBase = String(f.techName || "z_obj").toLowerCase();
      var sExt = mExt[f.objectType] || "prog.abap";
      var sSubDir = f.packageName === "$TMP" ? "src/" : ("src/" + f.packageName.toLowerCase() + "/");
      var sPath = sSubDir + sBase + "." + sExt;
      aEntries.push({
        path: sPath,
        content: serializeAbapDownload(f)
      });
      aManifestLines.push("- `" + sPath + "` (" + f.packageName + " / " + f.objectType + ") — " + f.title);
    });

    (aCdsViews || []).forEach(function (v) {
      if (!v || !v.name || !v.sourceCode) { return; }
      var sSafeCdsName = String(v.name).toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "") || "zlab_cds_view";
      var sCdsPath = "src/cds/" + sSafeCdsName + ".ddls.asddls";
      aEntries.push({ path: sCdsPath, content: String(v.sourceCode) });
      aManifestLines.push("- `" + sCdsPath + "` (Open CDS DDLS) — " + (v.description || sSafeCdsName));
    });

    aEntries.push({
      path: "README.md",
      content: [
        "# OpenABAP Lab — Exportación compatible con abapGit",
        "",
        "Exportado desde **OpenABAP Lab** (Apache-2.0, 100% open source, sin binarios ni esquemas propietarios de SAP).",
        "",
        "## Objetos incluidos",
        aManifestLines.join("\n"),
        "",
        "> Aviso legal: Este repositorio contiene únicamente código limpio y tablas sintéticas `ZLAB_*`."
      ].join("\n")
    });

    return {
      bytes: createStoredZip(aEntries),
      fileCount: aEntries.length
    };
  }

  return {
    DB_NAME: DB_NAME,
    MAX_UPLOAD_BYTES: MAX_UPLOAD_BYTES,
    OBJECT_TYPE_META: OBJECT_TYPE_META,
    isUsingMemoryFallback: function () { return _usingMemoryFallback; },
    sanitizePackageName: sanitizePackageName,
    sanitizeTechName: sanitizeTechName,
    validateTechName: validateTechName,
    validatePackageName: validatePackageName,
    normalizeObject: normalizeObject,
    createTemplateForType: createTemplateForType,
    getAllObjects: getAllObjects,
    saveObject: saveObject,
    saveMany: saveMany,
    deleteObject: deleteObject,
    clearAll: clearAll,
    mergeWithBuiltins: mergeWithBuiltins,
    buildStandardTree: buildStandardTree,
    serializeAbapDownload: serializeAbapDownload,
    serializeRepositoryJson: serializeRepositoryJson,
    buildAbapGitZip: buildAbapGitZip,
    parseUploadedFile: parseUploadedFile,
    getAvailablePackages: getAvailablePackages
  };
});
