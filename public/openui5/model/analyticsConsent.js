sap.ui.define([], function () {
  "use strict";

  var CONSENT_STORAGE_KEY = "openabap_cookie_consent_v1";
  var CONSENT_VERSION = 1;
  var GA_ID_REGEX = /^G-[A-Z0-9]{4,20}$/i;

  var _sResolvedGaId = null;
  var _bScriptLoaded = false;
  var _bGtagConfigured = false;
  var _aListeners = [];

  function sanitizeGaId(sCandidate) {
    if (!sCandidate || typeof sCandidate !== "string") {
      return "";
    }
    var sTrimmed = sCandidate.trim().toUpperCase();
    return GA_ID_REGEX.test(sTrimmed) ? sTrimmed : "";
  }

  function resolveMeasurementId() {
    if (_sResolvedGaId !== null) {
      return _sResolvedGaId;
    }

    var sFound = "";

    // 1. URL query parameter (?ga=G-XXXXXXXXXX) passed from Next.js host or link
    try {
      var oParams = new URLSearchParams(window.location.search || "");
      sFound = sanitizeGaId(oParams.get("ga"));
    } catch (_e1) {}

    // 2. Meta tag in public/openui5/index.html (<meta name="openabap-ga-id" content="G-..." />)
    if (!sFound) {
      try {
        var oMeta = document.querySelector('meta[name="openabap-ga-id"]');
        if (oMeta) {
          sFound = sanitizeGaId(oMeta.getAttribute("content"));
        }
      } catch (_e2) {}
    }

    // 3. Optional window global (for custom static hosting setups)
    if (!sFound && typeof window !== "undefined") {
      sFound = sanitizeGaId(window.OPENABAP_GA_MEASUREMENT_ID);
    }

    _sResolvedGaId = sFound;
    return _sResolvedGaId;
  }

  function ensureGtagStub() {
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== "function") {
      window.gtag = function () {
        window.dataLayer.push(arguments);
      };
    }
  }

  function expireCookie(sName) {
    try {
      var sBase = sName + "=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; SameSite=Lax";
      document.cookie = sBase;
      var sHost = window.location.hostname || "";
      if (sHost && sHost.indexOf(".") !== -1) {
        var aParts = sHost.split(".");
        for (var i = 0; i < aParts.length - 1; i++) {
          var sDomain = "." + aParts.slice(i).join(".");
          document.cookie = sBase + "; domain=" + sDomain;
        }
      }
    } catch (_e) {}
  }

  function clearGoogleAnalyticsCookies() {
    try {
      var sRaw = document.cookie || "";
      if (!sRaw) { return; }
      var aCookies = sRaw.split(";");
      aCookies.forEach(function (sPair) {
        var sName = sPair.split("=")[0].trim();
        if (sName === "_ga" || sName === "_gid" || sName === "_gat" || sName.indexOf("_ga_") === 0 || sName.indexOf("_gat_") === 0) {
          expireCookie(sName);
        }
      });
    } catch (_e) {}
  }

  function readConsent() {
    try {
      if (!window.localStorage) { return null; }
      var sRaw = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (!sRaw) { return null; }
      var oParsed = JSON.parse(sRaw);
      if (!oParsed || oParsed.version !== CONSENT_VERSION || typeof oParsed.analytics !== "boolean") {
        return null;
      }
      return {
        version: CONSENT_VERSION,
        necessary: true,
        analytics: Boolean(oParsed.analytics),
        updatedAt: oParsed.updatedAt || ""
      };
    } catch (_e) {
      return null;
    }
  }

  function writeConsent(bAnalytics) {
    var oRecord = {
      version: CONSENT_VERSION,
      necessary: true,
      analytics: Boolean(bAnalytics),
      updatedAt: new Date().toISOString()
    };
    try {
      if (window.localStorage) {
        window.localStorage.setItem(CONSENT_STORAGE_KEY, JSON.stringify(oRecord));
      }
    } catch (_e) {}
    return oRecord;
  }

  function notifyListeners(oConsent) {
    _aListeners.forEach(function (fn) {
      try {
        fn(oConsent);
      } catch (_e) {}
    });
  }

  function enableGoogleAnalytics() {
    var sGaId = resolveMeasurementId();
    if (!sGaId) {
      return false;
    }

    window["ga-disable-" + sGaId] = false;
    ensureGtagStub();

    if (!_bGtagConfigured) {
      window.gtag("consent", "default", {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
      });
    }

    window.gtag("consent", "update", {
      analytics_storage: "granted",
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied"
    });

    if (!_bScriptLoaded) {
      _bScriptLoaded = true;
      var oScript = document.createElement("script");
      oScript.async = true;
      oScript.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(sGaId);
      oScript.id = "openabap-ga4-script";
      document.head.appendChild(oScript);
    }

    if (!_bGtagConfigured) {
      _bGtagConfigured = true;
      window.gtag("js", new Date());
      window.gtag("config", sGaId, {
        anonymize_ip: true,
        send_page_view: true,
        cookie_flags: "SameSite=None;Secure"
      });
    }

    return true;
  }

  function disableGoogleAnalytics() {
    var sGaId = resolveMeasurementId();
    if (sGaId) {
      window["ga-disable-" + sGaId] = true;
    }
    if (typeof window.gtag === "function") {
      window.gtag("consent", "update", {
        analytics_storage: "denied",
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied"
      });
    }
    clearGoogleAnalyticsCookies();
  }

  return {
    init: function () {
      var oConsent = readConsent();
      if (oConsent && oConsent.analytics) {
        enableGoogleAnalytics();
      } else {
        // Strict opt-in: never load gtag.js until explicit user consent
        var sGaId = resolveMeasurementId();
        if (sGaId) {
          window["ga-disable-" + sGaId] = true;
        }
      }
      return oConsent;
    },

    getConsent: function () {
      return readConsent();
    },

    hasDecided: function () {
      return readConsent() !== null;
    },

    isAnalyticsGranted: function () {
      var oConsent = readConsent();
      return Boolean(oConsent && oConsent.analytics);
    },

    getMeasurementId: function () {
      return resolveMeasurementId();
    },

    isGaConfigured: function () {
      return Boolean(resolveMeasurementId());
    },

    saveConsent: function (bAnalytics) {
      var oConsent = writeConsent(Boolean(bAnalytics));
      if (oConsent.analytics) {
        enableGoogleAnalytics();
      } else {
        disableGoogleAnalytics();
      }
      notifyListeners(oConsent);
      return oConsent;
    },

    subscribe: function (fnListener) {
      if (typeof fnListener !== "function") {
        return function () {};
      }
      _aListeners.push(fnListener);
      return function () {
        _aListeners = _aListeners.filter(function (fn) { return fn !== fnListener; });
      };
    },

    trackPageView: function (sSectionKey, sSectionTitle) {
      if (!this.isAnalyticsGranted() || !this.isGaConfigured() || typeof window.gtag !== "function") {
        return;
      }
      try {
        window.gtag("event", "page_view", {
          page_title: "OpenABAP Lab — " + (sSectionTitle || sSectionKey || "Sandbox"),
          page_location: window.location.origin + window.location.pathname + "#/" + (sSectionKey || "sandbox"),
          page_path: "/" + (sSectionKey || "sandbox")
        });
      } catch (_e) {}
    },

    trackEvent: function (sEventName, oParams) {
      if (!this.isAnalyticsGranted() || !this.isGaConfigured() || typeof window.gtag !== "function") {
        return;
      }
      try {
        window.gtag("event", sEventName, oParams || {});
      } catch (_e) {}
    }
  };
});
