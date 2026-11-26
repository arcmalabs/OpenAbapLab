sap.ui.define([
  "sap/ui/core/mvc/Controller",
  "sap/ui/core/Theming",
  "sap/m/MessageToast",
  "sap/m/Dialog",
  "sap/m/Button",
  "sap/m/VBox",
  "sap/m/HBox",
  "sap/m/Label",
  "sap/m/Text",
  "sap/m/Link",
  "sap/m/MessageStrip",
  "sap/m/CheckBox",
  "sap/m/Switch",
  "sap/m/Title",
  "sap/m/Image",
  "openabap/lab/model/windowBus",
  "openabap/lab/model/analyticsConsent"
], function (
  Controller,
  Theming,
  MessageToast,
  Dialog,
  Button,
  VBox,
  HBox,
  Label,
  Text,
  Link,
  MessageStrip,
  CheckBox,
  Switch,
  Title,
  Image,
  windowBus,
  analyticsConsent
) {
  "use strict";

  var ABOUT_HIDE_STORAGE_KEY = "openabap_hide_about_on_start";

  var VIEW_ID_MAP = {
    sandbox: "sandboxView",
    workbench: "workbenchView",
    architecture: "architectureView",
    iac: "iacView",
    compatibility: "compatibilityView",
    trialStrategy: "trialStrategyView",
    security: "securityView"
  };

  var SECTION_KEY_MAP = {
    sandbox: "navSandbox",
    workbench: "sectionWorkbench",
    architecture: "navArchitecture",
    iac: "navIac",
    compatibility: "navCompatibility",
    trialStrategy: "navTrialStrategy",
    security: "navSecurity"
  };

  var THEME_CATALOG = {
    sap_horizon: { labelKey: "themeHorizon", editorTheme: "tomorrow" },
    sap_horizon_dark: { labelKey: "themeHorizonDark", editorTheme: "tomorrow_night" },
    sap_horizon_hcb: { labelKey: "themeHorizonHcb", editorTheme: "tomorrow_night" },
    sap_horizon_hcw: { labelKey: "themeHorizonHcw", editorTheme: "tomorrow" },
    sap_fiori_3: { labelKey: "themeFiori3", editorTheme: "tomorrow" },
    sap_fiori_3_dark: { labelKey: "themeFiori3Dark", editorTheme: "tomorrow_night" }
  };

  return Controller.extend("openabap.lab.controller.App", {
    onInit: function () {
      this._fnUnsubBus = windowBus.subscribe(this._onBusMessage.bind(this));
      this._fnUnsubConsent = analyticsConsent.subscribe(this._syncCookieUiState.bind(this));
      this._syncCookieUiState();
      this._syncActiveAuxTabUrl();
    },

    _t: function (sKey, aArgs) {
      var oComp = this.getOwnerComponent();
      var oI18n = (oComp && oComp.getModel("i18n")) || (this.getView() && this.getView().getModel("i18n"));
      var oBundle = oI18n && oI18n.getResourceBundle && oI18n.getResourceBundle();
      if (oBundle && typeof oBundle.getText === "function") {
        return oBundle.getText(sKey, aArgs);
      }
      return sKey;
    },

    _destroyCachedDialogs: function () {
      if (this._oAboutDialog) {
        this._oAboutDialog.destroy();
        this._oAboutDialog = null;
        this._oAboutDontShowCheckBox = null;
      }
      if (this._oCookieDialog) {
        this._oCookieDialog.destroy();
        this._oCookieDialog = null;
        this._oAnalyticsSwitch = null;
        this._oGaConfigStrip = null;
      }
      if (this._oShortcutsDialog) {
        this._oShortcutsDialog.destroy();
        this._oShortcutsDialog = null;
      }
    },

    _syncCookieUiState: function () {
      var oUi = this.getView() && this.getView().getModel("ui");
      if (!oUi) { return; }
      oUi.setProperty("/showCookieBanner", !windowBus.isAuxMode() && !analyticsConsent.hasDecided());
      oUi.setProperty("/analyticsGranted", analyticsConsent.isAnalyticsGranted());
    },

    onAcceptAllCookies: function () {
      analyticsConsent.saveConsent(true);
      this._syncCookieUiState();
      var oUi = this.getView() && this.getView().getModel("ui");
      var sKey = (oUi && oUi.getProperty("/selectedKey")) || "sandbox";
      analyticsConsent.trackPageView(sKey, this._t(SECTION_KEY_MAP[sKey] || "navSandbox"));
      MessageToast.show(this._t("cookieToastAccepted"));
    },

    onRejectCookies: function () {
      analyticsConsent.saveConsent(false);
      this._syncCookieUiState();
      MessageToast.show(this._t("cookieToastRejected"));
    },

    onOpenCookieSettingsDialog: function () {
      if (!this._oCookieDialog) {
        this._oAnalyticsSwitch = new Switch({
          state: analyticsConsent.isAnalyticsGranted(),
          customTextOn: this._t("switchYes"),
          customTextOff: this._t("switchNo")
        });

        this._oGaConfigStrip = new MessageStrip({
          type: "Information",
          showIcon: true
        }).addStyleClass("sapUiSmallMarginTop");

        this._oCookieDialog = new Dialog({
          title: this._t("cookieDialogTitle"),
          contentWidth: "38rem",
          verticalScrolling: true,
          content: [
            new VBox({
              items: [
                new Text({
                  text: this._t("cookieDialogIntro")
                }).addStyleClass("sapUiSmallMarginBottom"),

                new VBox({
                  items: [
                    new HBox({
                      justifyContent: "SpaceBetween",
                      alignItems: "Center",
                      items: [
                        new Title({ text: this._t("cookieCatTechTitle"), level: "H6" }),
                        new Switch({
                          state: true,
                          enabled: false,
                          customTextOn: this._t("switchYes"),
                          customTextOff: this._t("switchNo")
                        })
                      ]
                    }),
                    new Text({
                      text: this._t("cookieCatTechDesc")
                    }).addStyleClass("sapUiTinyMarginTop")
                  ]
                }).addStyleClass("openabapDisclaimerBox sapUiSmallMarginBottom"),

                new VBox({
                  items: [
                    new HBox({
                      justifyContent: "SpaceBetween",
                      alignItems: "Center",
                      items: [
                        new Title({ text: this._t("cookieCatAnalyticsTitle"), level: "H6" }),
                        this._oAnalyticsSwitch
                      ]
                    }),
                    new Text({
                      text: this._t("cookieCatAnalyticsDesc")
                    }).addStyleClass("sapUiTinyMarginTop")
                  ]
                }).addStyleClass("openabapDisclaimerBox"),

                this._oGaConfigStrip,

                new HBox({
                  alignItems: "Center",
                  items: [
                    new Link({
                      text: this._t("cookieViewLegalLink"),
                      press: function () {
                        this._oCookieDialog.close();
                        this.onOpenAboutDialog();
                      }.bind(this)
                    })
                  ]
                }).addStyleClass("sapUiSmallMarginTop")
              ]
            }).addStyleClass("sapUiMediumMargin")
          ],
          buttons: [
            new Button({
              text: this._t("cookieBtnRejectOptional"),
              type: "Default",
              press: function () {
                if (this._oAnalyticsSwitch) {
                  this._oAnalyticsSwitch.setState(false);
                }
                this.onRejectCookies();
                this._oCookieDialog.close();
              }.bind(this)
            }),
            new Button({
              text: this._t("cookieBtnSavePrefs"),
              type: "Emphasized",
              press: function () {
                var bAllow = this._oAnalyticsSwitch ? Boolean(this._oAnalyticsSwitch.getState()) : false;
                if (bAllow) {
                  this.onAcceptAllCookies();
                } else {
                  this.onRejectCookies();
                }
                this._oCookieDialog.close();
              }.bind(this)
            }),
            new Button({
              text: this._t("cookieBtnAcceptAll"),
              type: "Accept",
              press: function () {
                if (this._oAnalyticsSwitch) {
                  this._oAnalyticsSwitch.setState(true);
                }
                this.onAcceptAllCookies();
                this._oCookieDialog.close();
              }.bind(this)
            })
          ]
        });
        this.getView().addDependent(this._oCookieDialog);
      }

      if (this._oAnalyticsSwitch) {
        this._oAnalyticsSwitch.setState(analyticsConsent.isAnalyticsGranted());
      }
      if (this._oGaConfigStrip) {
        if (analyticsConsent.isGaConfigured()) {
          this._oGaConfigStrip.setText(
            this._t("cookieGaConfigured", [
              analyticsConsent.getMeasurementId(),
              this._t(analyticsConsent.isAnalyticsGranted() ? "cookieGaStatusActive" : "cookieGaStatusBlocked")
            ])
          );
          this._oGaConfigStrip.setType(analyticsConsent.isAnalyticsGranted() ? "Success" : "Information");
        } else {
          this._oGaConfigStrip.setText(this._t("cookieGaNotConfigured"));
          this._oGaConfigStrip.setType("Information");
        }
      }

      this._oCookieDialog.open();
    },

    onAfterRendering: function () {
      if (this._bStartupAboutChecked) { return; }
      this._bStartupAboutChecked = true;
      if (!windowBus.isAuxMode() && !this._isAboutHiddenOnStart()) {
        setTimeout(function () {
          this.onOpenAboutDialog();
        }.bind(this), 250);
      }
    },

    _isAboutHiddenOnStart: function () {
      try {
        return window.localStorage && window.localStorage.getItem(ABOUT_HIDE_STORAGE_KEY) === "1";
      } catch (_e) {
        return false;
      }
    },

    _setAboutHiddenOnStart: function (bHide) {
      try {
        if (!window.localStorage) { return; }
        if (bHide) {
          window.localStorage.setItem(ABOUT_HIDE_STORAGE_KEY, "1");
        } else {
          window.localStorage.removeItem(ABOUT_HIDE_STORAGE_KEY);
        }
      } catch (_e) {}
    },

    _withSandboxController: function (fnCallback) {
      var oSandboxView = this.byId("sandboxView");
      if (!oSandboxView) { return; }
      var fnRun = function () {
        var oCtrl = oSandboxView.getController && oSandboxView.getController();
        if (oCtrl) {
          fnCallback(oCtrl);
        }
      };
      if (typeof oSandboxView.loaded === "function") {
        oSandboxView.loaded().then(fnRun);
      } else {
        fnRun();
      }
    },

    _onBusMessage: function (oMsg) {
      if (!oMsg) { return; }

      if (oMsg.type === "theme" && oMsg.theme && THEME_CATALOG[oMsg.theme]) {
        var oMeta = THEME_CATALOG[oMsg.theme];
        var oUi = this.getView() && this.getView().getModel("ui");
        Theming.setTheme(oMsg.theme);
        if (oUi) {
          oUi.setProperty("/theme", oMsg.theme);
          oUi.setProperty("/themeLabel", this._t(oMeta.labelKey));
          oUi.setProperty("/editorTheme", oMeta.editorTheme);
        }
        this._syncActiveAuxTabUrl();
        return;
      }

      if (oMsg.type === "language" && oMsg.language && windowBus.VALID_LANGUAGES[oMsg.language]) {
        this._applyLanguage(oMsg.language, true);
        return;
      }

      if (oMsg.type === "workbench_refresh") {
        var oComp = this.getOwnerComponent();
        if (oComp && oComp.refreshLiveDatabase) {
          oComp.refreshLiveDatabase();
        }
        return;
      }

      if (oMsg.type === "command" && oMsg.command) {
        this._withSandboxController(function (oCtrl) {
          if (oCtrl.handleRemoteTabCommand) {
            oCtrl.handleRemoteTabCommand(oMsg.command, oMsg.payload || {});
          }
        });
        return;
      }

      if (oMsg.type === "snapshot" && oMsg.snapshot) {
        this._withSandboxController(function (oCtrl) {
          if (oCtrl.applyExternalSnapshot) {
            oCtrl.applyExternalSnapshot(oMsg.snapshot);
          }
        });
      }
    },

    _resolveCurrentAuxTarget: function () {
      var oUiModel = this.getView() && this.getView().getModel("ui");
      var sNavKey = oUiModel ? oUiModel.getProperty("/selectedKey") : "sandbox";
      if (sNavKey === "sandbox") {
        var oSb = this.getOwnerComponent() && this.getOwnerComponent().getModel("sandbox");
        return (oSb && oSb.getProperty("/activeInspectorTab")) || "console";
      }
      if (sNavKey === "workbench") {
        var oWb = this.getOwnerComponent() && this.getOwnerComponent().getModel("workbench");
        var sWbTab = (oWb && oWb.getProperty("/activeTab")) || "ddic";
        return "wb-" + sWbTab;
      }
      return sNavKey || "architecture";
    },

    _syncActiveAuxTabUrl: function () {
      var oUiModel = this.getView() && this.getView().getModel("ui");
      if (!oUiModel) { return; }
      var sTheme = oUiModel.getProperty("/theme") || windowBus.getCurrentTheme();
      var sLang = oUiModel.getProperty("/language") || windowBus.getCurrentLanguage();
      var sTarget = this._resolveCurrentAuxTarget();
      oUiModel.setProperty("/editorTabUrl", windowBus.buildAuxUrl("editor", { theme: sTheme, lang: sLang }));
      oUiModel.setProperty("/memoryTabUrl", windowBus.buildAuxUrl("memory", { theme: sTheme, lang: sLang }));
      oUiModel.setProperty("/activeAuxTabUrl", windowBus.buildAuxUrl(sTarget, { theme: sTheme, lang: sLang }));
    },

    onBeforeTopAuxTabPress: function () {
      this._syncActiveAuxTabUrl();
      this._withSandboxController(function (oCtrl) {
        if (oCtrl._syncPopoutSnapshot) {
          oCtrl._syncPopoutSnapshot(true);
        }
      });
    },

    onMenuAction: function (oEvent) {
      var oItem = oEvent.getParameter("item");
      if (!oItem) { return; }
      var sKey = oItem.getKey() || "";

      if (sKey.indexOf("nav:") === 0) {
        this._navigateTo(sKey.slice(4));
        return;
      }

      if (sKey.indexOf("theme:") === 0) {
        this._applyTheme(sKey.slice(6));
        return;
      }

      if (sKey.indexOf("lang:") === 0) {
        this._applyLanguage(sKey.slice(5), false);
        return;
      }

      if (sKey.indexOf("tab:") === 0) {
        var sTarget = sKey.slice(4);
        var oUi = this.getView().getModel("ui");
        var sTheme = (oUi && oUi.getProperty("/theme")) || windowBus.getCurrentTheme();
        var sLang = (oUi && oUi.getProperty("/language")) || windowBus.getCurrentLanguage();
        var oSbView = this.byId("sandboxView");
        var oSbCtrl = oSbView && oSbView.getController && oSbView.getController();
        if (oSbCtrl && oSbCtrl._syncPopoutSnapshot) {
          oSbCtrl._syncPopoutSnapshot(true);
        }
        windowBus.openInNewTab(sTarget, { theme: sTheme, lang: sLang });
        MessageToast.show(this._t("toastOpeningTab"));
        return;
      }

      if (sKey === "help:about") {
        this.onOpenAboutDialog();
        return;
      }
      if (sKey === "help:cookies") {
        this.onOpenCookieSettingsDialog();
        return;
      }
      if (sKey === "help:shortcuts") {
        this._openShortcutsDialog();
        return;
      }

      // All file/edit/run/view commands route cleanly to SandboxIde
      var that = this;
      this._navigateTo("sandbox");
      this._withSandboxController(function (oCtrl) {
        switch (sKey) {
          case "file:new": oCtrl.onOpenNewObjectDialog(); break;
          case "file:save": oCtrl.onSaveActiveToIndexedDb(); break;
          case "file:upload": oCtrl.onTriggerUploadFiles(); break;
          case "file:dl-file": oCtrl.downloadByMode("file"); break;
          case "file:dl-package": oCtrl.downloadByMode("package"); break;
          case "file:dl-repo": oCtrl.downloadByMode("repo"); break;
          case "file:dl-abapgit": oCtrl.downloadByMode("abapgit"); break;
          case "file:seed": oCtrl.onSeedDb(); break;
          case "file:reset": oCtrl.onResetSandbox(); break;
          case "edit:format": oCtrl.onFormatCode(); break;
          case "edit:lint": oCtrl.onLintCode(); break;
          case "edit:bp-toggle": oCtrl.onToggleBreakpointAtCursor(); break;
          case "edit:bp-insert": oCtrl.onInsertBreakPointStatement(); break;
          case "edit:bp-clear": oCtrl.onClearBreakpoints(); break;
          case "run:execute": oCtrl.onRunCode(); break;
          case "run:toggle-debug": oCtrl.toggleDebugArmedFromMenu(); break;
          case "run:test": oCtrl.onTestCode(); break;
          case "run:f5": oCtrl.onDebugStepInto(); break;
          case "run:f6": oCtrl.onDebugStepOver(); break;
          case "run:f7": oCtrl.onDebugStepOut(); break;
          case "run:f8": oCtrl.onMemoryPanelRunOrContinue(); break;
          case "run:stop": oCtrl.onDebugStop(); break;
          case "run:ex-debug": oCtrl.onOpenDebugExample(); break;
          case "run:ex-screen": oCtrl.onOpenClassicScreenExample(); break;
          case "run:ex-test": oCtrl.onOpenUnitTestExample(); break;
          case "view:toggle-se80": oCtrl.onToggleSe80Panel(); break;
          case "view:toggle-memory": oCtrl.onToggleMemoryPanel(); break;
          case "view:toggle-maximize": oCtrl.onToggleMaximizeInspector(); break;
          default:
            that._syncActiveAuxTabUrl();
            break;
        }
      });
    },

    _applyLanguage: function (sLangKey, bSilent) {
      var sCode = sLangKey === "en" ? "en" : "es";
      var oComp = this.getOwnerComponent();
      if (oComp && typeof oComp.applyLanguage === "function") {
        oComp.applyLanguage(sCode);
      }
      this._destroyCachedDialogs();
      if (!bSilent) {
        windowBus.publishLanguage(sCode);
      }
      this._syncActiveAuxTabUrl();
      if (!bSilent) {
        analyticsConsent.trackEvent("language_change", { language: sCode });
        var sLabel = this._t(sCode === "en" ? "langEnglish" : "langSpanish");
        MessageToast.show(this._t("toastLanguageChanged", [sLabel]));
      }
    },

    _applyTheme: function (sThemeKey) {
      var oMeta = THEME_CATALOG[sThemeKey];
      if (!oMeta) { return; }

      var sLabel = this._t(oMeta.labelKey);
      var oUiModel = this.getView().getModel("ui");
      Theming.setTheme(sThemeKey);
      oUiModel.setProperty("/theme", sThemeKey);
      oUiModel.setProperty("/themeLabel", sLabel);
      oUiModel.setProperty("/editorTheme", oMeta.editorTheme);

      windowBus.publishTheme(sThemeKey);
      this._syncActiveAuxTabUrl();
      analyticsConsent.trackEvent("theme_change", { theme: sThemeKey });
      MessageToast.show(this._t("toastThemeApplied", [sLabel]));
    },

    _openShortcutsDialog: function () {
      if (!this._oShortcutsDialog) {
        this._oShortcutsDialog = new Dialog({
          title: this._t("shortcutsTitle"),
          contentWidth: "30rem",
          content: [
            new VBox({
              items: [
                new Text({ text: this._t("shortcutsF8") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsF9") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsGutter") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsF5") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsF6") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsF7") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsSave") }).addStyleClass("openabapMonoText sapUiTinyMarginBottom"),
                new Text({ text: this._t("shortcutsEsc") }).addStyleClass("openabapMonoText")
              ]
            }).addStyleClass("sapUiMediumMargin")
          ],
          endButton: new Button({
            text: this._t("btnClose"),
            type: "Emphasized",
            press: function () {
              this._oShortcutsDialog.close();
            }.bind(this)
          })
        });
        this.getView().addDependent(this._oShortcutsDialog);
      }
      this._oShortcutsDialog.open();
    },

    onOpenAboutDialog: function () {
      if (!this._oAboutDialog) {
        this._oAboutDontShowCheckBox = new CheckBox({
          text: this._t("aboutDontShowCheck"),
          selected: this._isAboutHiddenOnStart(),
          select: function (oEv) {
            this._setAboutHiddenOnStart(Boolean(oEv.getParameter("selected")));
          }.bind(this)
        }).addStyleClass("sapUiSmallMarginTop");

        this._oAboutDialog = new Dialog({
          title: this._t("aboutTitle"),
          contentWidth: "42rem",
          verticalScrolling: true,
          content: [
            new VBox({
              items: [
                new HBox({
                  alignItems: "Center",
                  wrap: "Wrap",
                  items: [
                    new Image({
                      src: "./assets/openabap-lab-logo.png",
                      alt: this._t("aboutLogoAlt"),
                      width: "5.25rem",
                      height: "5.25rem",
                      decorative: false
                    }).addStyleClass("openabapAboutLogo"),
                    new VBox({
                      items: [
                        new Title({
                          text: this._t("appTitle"),
                          level: "H4"
                        }),
                        new Text({
                          text: this._t("appSubtitle")
                        }).addStyleClass("sapUiTinyMarginBottom"),
                        new HBox({
                          alignItems: "Center",
                          items: [
                            new Label({ text: this._t("authorLabel"), design: "Bold" }).addStyleClass("sapUiTinyMarginEnd"),
                            new Link({
                              text: this._t("authorName"),
                              href: this._t("authorUrl"),
                              target: "_blank",
                              emphasized: true
                            })
                          ]
                        }),
                        new HBox({
                          alignItems: "Center",
                          items: [
                            new Label({ text: this._t("aboutLinkedInLabel"), design: "Bold" }).addStyleClass("sapUiTinyMarginEnd"),
                            new Link({
                              text: this._t("authorUrl"),
                              href: this._t("authorUrl"),
                              target: "_blank"
                            })
                          ]
                        })
                      ]
                    }).addStyleClass("openabapAboutHeroMeta")
                  ]
                }).addStyleClass("openabapAboutHero sapUiSmallMarginBottom"),

                new Label({ text: this._t("aboutPlatformTitle"), design: "Bold" }),
                new Text({
                  text: this._t("aboutPlatformText")
                }).addStyleClass("sapUiSmallMarginBottom"),

                new MessageStrip({
                  text: this._t("aboutDisclaimerStrip"),
                  type: "Information",
                  showIcon: true
                }).addStyleClass("sapUiSmallMarginBottom"),

                new VBox({
                  items: [
                    new Title({ text: this._t("aboutLegalHeading"), level: "H6" }).addStyleClass("sapUiTinyMarginBottom"),
                    new Text({
                      text: this._t("aboutLegalBullet1")
                    }).addStyleClass("sapUiTinyMarginBottom"),
                    new Text({
                      text: this._t("aboutLegalBullet2")
                    }).addStyleClass("sapUiTinyMarginBottom"),
                    new Text({
                      text: this._t("aboutLegalBullet3")
                    })
                  ]
                }).addStyleClass("openabapDisclaimerBox"),

                this._oAboutDontShowCheckBox
              ]
            }).addStyleClass("sapUiMediumMargin")
          ],
          beginButton: new Button({
            text: this._t("aboutManageCookies"),
            icon: "sap-icon://shield",
            press: function () {
              if (this._oAboutDontShowCheckBox) {
                this._setAboutHiddenOnStart(Boolean(this._oAboutDontShowCheckBox.getSelected()));
              }
              this._oAboutDialog.close();
              this.onOpenCookieSettingsDialog();
            }.bind(this)
          }),
          endButton: new Button({
            text: this._t("btnClose"),
            type: "Emphasized",
            press: function () {
              if (this._oAboutDontShowCheckBox) {
                this._setAboutHiddenOnStart(Boolean(this._oAboutDontShowCheckBox.getSelected()));
              }
              this._oAboutDialog.close();
            }.bind(this)
          })
        });
        this.getView().addDependent(this._oAboutDialog);
      } else if (this._oAboutDontShowCheckBox) {
        this._oAboutDontShowCheckBox.setSelected(this._isAboutHiddenOnStart());
      }
      this._oAboutDialog.open();
    },

    onExit: function () {
      if (this._fnUnsubBus) {
        this._fnUnsubBus();
        this._fnUnsubBus = null;
      }
      if (this._fnUnsubConsent) {
        this._fnUnsubConsent();
        this._fnUnsubConsent = null;
      }
      this._destroyCachedDialogs();
    },

    onPrimaryAction: function () {
      var oUiModel = this.getView().getModel("ui");
      var sKey = oUiModel.getProperty("/selectedKey");

      if (sKey === "sandbox") {
        this._withSandboxController(function (oCtrl) {
          if (oCtrl.onRunCode) {
            oCtrl.onRunCode();
          }
        });
      } else {
        this._navigateTo("sandbox");
      }
    },

    _navigateTo: function (sKey) {
      var oUiModel = this.getView().getModel("ui");
      var oNavContainer = this.byId("pageContainer");
      var sViewId = VIEW_ID_MAP[sKey] || "sandboxView";
      var oTargetPage = this.byId(sViewId);
      var sSectionLabel = this._t(SECTION_KEY_MAP[sKey] || "appTitle");

      oUiModel.setProperty("/selectedKey", sKey);
      oUiModel.setProperty("/activeSectionLabel", sSectionLabel);
      oUiModel.setProperty(
        "/primaryActionText",
        this._t(sKey === "sandbox" ? "btnRunF8" : "btnGoSandbox")
      );

      if (oNavContainer && oTargetPage) {
        oNavContainer.to(oTargetPage);
      }
      this._syncActiveAuxTabUrl();
      analyticsConsent.trackPageView(sKey, sSectionLabel);
    },

    openSnippetInSandbox: function (sCode, sFileName) {
      this._navigateTo("sandbox");
      this._withSandboxController(function (oCtrl) {
        if (oCtrl.openCustomSnippet) {
          oCtrl.openCustomSnippet(sCode, sFileName);
        }
      });
    }
  });
});
