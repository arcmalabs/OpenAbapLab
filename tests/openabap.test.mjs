import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const RUNTIME_PATH = path.join(ROOT, 'public/openui5/model/abapBrowserRuntime.js');
const INITIAL_DATA_PATH = path.join(ROOT, 'public/openui5/model/initialData.js');
const BLUEPRINT_PATH = path.join(ROOT, 'lib/abap/blueprintData.json');

function loadAmdModule(filePath) {
  const src = fs.readFileSync(filePath, 'utf8');
  let exported;
  const sap = {
    ui: {
      define(_deps, factory) {
        exported = factory();
      },
    },
  };
  new Function('sap', src)(sap);
  assert.ok(exported, `AMD module ${filePath} did not export a value`);
  return exported;
}

const runtime = loadAmdModule(RUNTIME_PATH);
const initialData = loadAmdModule(INITIAL_DATA_PATH);
const blueprintJson = JSON.parse(fs.readFileSync(BLUEPRINT_PATH, 'utf8'));

const REPO_SOURCES = initialData.examples
  .filter((e) => ['CLAS', 'INTF', 'INCL', 'FUGR'].includes(e.objectType || ''))
  .map((e) => e.code);

describe('OpenABAP Lab — Built-in Examples & ZLAB_AGORA Curriculum', () => {
  beforeEach(() => {
    runtime.execute({ action: 'reset' });
  });

  it('includes 29 built-in examples and courses in initialData.js', () => {
    assert.equal(initialData.examples.length, 29);
  });

  it('has 0 lint errors and 0 Senior-ABAP antipattern warnings (TYPE-P-DEC, PERF-FAE, SYNTAX-OUT) across all built-in examples and katas', () => {
    const antiPatternRules = new Set(['TYPE-P-DEC', 'PERF-FAE', 'SYNTAX-OUT']);
    for (const ex of initialData.examples) {
      const lint = runtime.execute({ action: 'lint', code: ex.code });
      const bad = lint.lintIssues.filter((i) => i.severity === 'error' || antiPatternRules.has(i.ruleId));
      assert.equal(bad.length, 0, `Antipattern/error in ${ex.name}: ${JSON.stringify(bad)}`);
    }
    for (const kata of blueprintJson.migrationKatas) {
      const lint = runtime.execute({ action: 'lint', code: kata.code });
      const bad = lint.lintIssues.filter((i) => i.severity === 'error' || antiPatternRules.has(i.ruleId));
      assert.equal(bad.length, 0, `Antipattern/error in kata ${kata.id}: ${JSON.stringify(bad)}`);
    }
  });

  for (const ex of initialData.examples) {
    it(`executes ${ex.name} (${ex.id}) without runtime or syntax errors`, () => {
      runtime.execute({ action: 'reset' });
      const res = runtime.execute({
        action: 'run',
        code: ex.code,
        repositorySources: REPO_SOURCES,
        skipSelectionScreen: true,
        persistSql: false,
      });
      assert.equal(
        res.success,
        true,
        `Expected ${ex.name} to succeed, got errors: ${JSON.stringify(res.errors)}`
      );
      assert.equal(res.errors.length, 0);
      const hasOutput =
        (Array.isArray(res.output) && res.output.length > 0) ||
        Boolean(res.screen && (res.screen.listLines?.length || res.screen.alvTables?.length || res.screen.messages?.length));
      assert.ok(hasOutput, `Expected ${ex.name} to produce console or screen output`);
    });

    if (ex.code.includes('FOR TESTING')) {
      it(`passes all ABAP Unit tests in ${ex.name}`, () => {
        runtime.execute({ action: 'reset' });
        const res = runtime.execute({
          action: 'test',
          code: ex.code,
          repositorySources: REPO_SOURCES,
          persistSql: false,
        });
        assert.equal(res.success, true, `ABAP Unit execution error in ${ex.name}: ${JSON.stringify(res.errors)}`);
        assert.ok(res.unitTests.length > 0, `Expected unit tests in ${ex.name}`);
        const failed = res.unitTests.filter((t) => t.status === 'failed');
        assert.equal(failed.length, 0, `Failed tests in ${ex.name}: ${JSON.stringify(failed)}`);
      });
    }
  }
});

describe('OpenABAP Lab — Migration Katas', () => {
  for (const kata of blueprintJson.migrationKatas) {
    it(`executes kata "${kata.title}" cleanly`, () => {
      runtime.execute({ action: 'reset' });
      const res = runtime.execute({
        action: 'run',
        code: kata.code,
        repositorySources: REPO_SOURCES,
        persistSql: false,
      });
      assert.equal(res.success, true, `Kata ${kata.id} failed: ${JSON.stringify(res.errors)}`);
      if (kata.code.includes('FOR TESTING')) {
        const testRes = runtime.execute({
          action: 'test',
          code: kata.code,
          repositorySources: REPO_SOURCES,
          persistSql: false,
        });
        assert.equal(testRes.success, true);
        assert.ok(testRes.unitTests.length > 0);
        assert.equal(testRes.unitTests.filter((t) => t.status === 'failed').length, 0);
      }
    });
  }
});

describe('OpenABAP Lab — Core Interpreter & Safety Quotas', () => {
  beforeEach(() => {
    runtime.execute({ action: 'reset' });
  });

  it('supports modern ABAP expressions (DATA inline, COND, REDUCE, FIELD-SYMBOLS)', () => {
    const code = `
REPORT z_test_modern.
TYPES: BEGIN OF ty_item,
         qty TYPE i,
         price TYPE i,
       END OF ty_item.
TYPES tt_items TYPE STANDARD TABLE OF ty_item WITH EMPTY KEY.
DATA(lt_items) = VALUE tt_items( ( qty = 2 price = 100 ) ( qty = 3 price = 50 ) ).
LOOP AT lt_items ASSIGNING FIELD-SYMBOL(<ls_item>).
  <ls_item>-price = <ls_item>-price + 10.
ENDLOOP.
DATA(lv_sum) = REDUCE i( INIT s = 0 FOR ls IN lt_items NEXT s = s + ls-qty * ls-price ).
DATA(lv_tag) = COND string( WHEN lv_sum > 300 THEN 'HIGH' ELSE 'LOW' ).
out->write( |{ lv_sum }:{ lv_tag }| ).
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.deepEqual(res.output, ['400:HIGH']);
  });

  it('supports OO inheritance, REDEFINITION, super-> and exceptions TRY/CATCH/CLEANUP', () => {
    const code = `
REPORT z_test_oo_exc.
CLASS zcx_custom DEFINITION INHERITING FROM cx_static_check.
ENDCLASS.
CLASS zcl_parent DEFINITION.
  PUBLIC SECTION.
    METHODS calc IMPORTING iv_x TYPE i RETURNING VALUE(rv_y) TYPE i.
ENDCLASS.
CLASS zcl_parent IMPLEMENTATION.
  METHOD calc.
    rv_y = iv_x * 2.
  ENDMETHOD.
ENDCLASS.
CLASS zcl_child DEFINITION INHERITING FROM zcl_parent.
  PUBLIC SECTION.
    METHODS calc REDEFINITION.
ENDCLASS.
CLASS zcl_child IMPLEMENTATION.
  METHOD calc.
    IF iv_x < 0.
      RAISE EXCEPTION TYPE zcx_custom EXPORTING text = 'NEG'.
    ENDIF.
    rv_y = super->calc( iv_x ) + 1.
  ENDMETHOD.
ENDCLASS.
DATA(lo) = NEW zcl_child( ).
out->write( lo->calc( 5 ) ).
TRY.
    lo->calc( -1 ).
  CATCH zcx_custom INTO DATA(lx).
    out->write( lx->get_text( ) ).
  CLEANUP.
    out->write( 'CLEANED' ).
ENDTRY.
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.deepEqual(res.output, ['11', 'NEG', 'CLEANED']);
  });

  it('supports SQL INSERT + ROLLBACK WORK without leaking uncommitted rows', () => {
    const code = `
REPORT z_test_luw.
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_before).
DATA(ls_ord) = VALUE #( order_id = 'ORD-9999' customer_id = 'CUST-001' product_id = 'PRD-101' quantity = 1 net_amount = 100 currency = 'EUR' status = 'DRAFT' created_on = '2026-11-27' ).
INSERT zlab_orders FROM @ls_ord.
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_during).
ROLLBACK WORK.
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_after).
out->write( |{ lv_before }-{ lv_during }-{ lv_after }| ).
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.deepEqual(res.output, ['5-6-5']);
  });

  it('evaluates AUTHORITY-CHECK according to the active PFCG profile', () => {
    runtime.workbenchAction({ action: 'set_auth_profile', profileId: 'Z_DISPLAY_ONLY' });
    const code = `
REPORT z_test_auth.
AUTHORITY-CHECK OBJECT 'ZLAB_ORD' ID 'ACTVT' FIELD '03' ID 'COUNTRY' FIELD 'ES'.
DATA(lv_read) = sy-subrc.
AUTHORITY-CHECK OBJECT 'ZLAB_ORD' ID 'ACTVT' FIELD '06' ID 'COUNTRY' FIELD 'ES'.
DATA(lv_del) = sy-subrc.
out->write( |read={ lv_read },del={ lv_del }| ).
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.deepEqual(res.output, ['read=0,del=4']);
    assert.equal(res.authTrace.length, 2);
  });

  it('captures deterministic debugTrace steps when BREAK-POINT is present', () => {
    const code = `
REPORT z_test_dbg.
DATA(lv_a) = 10.
BREAK-POINT.
lv_a = lv_a + 5.
out->write( lv_a ).
`;
    const res = runtime.execute({ action: 'run', code, debugMode: true, persistSql: false });
    assert.equal(res.success, true);
    assert.ok(Array.isArray(res.debugTrace) && res.debugTrace.length >= 3);
    assert.ok(res.debugTrace.some((s) => s.isBreakpoint));
  });

  it('supports READ TABLE ... BINARY SEARCH on sorted tables and warns on unsorted tables', () => {
    const sortedCode = `
REPORT z_test_bs_ok.
TYPES: BEGIN OF ty_k, k TYPE i, v TYPE string, END OF ty_k.
DATA lt TYPE STANDARD TABLE OF ty_k.
lt = VALUE #( ( k = 30 v = 'C' ) ( k = 10 v = 'A' ) ( k = 20 v = 'B' ) ).
SORT lt BY k ASCENDING.
READ TABLE lt INTO DATA(ls) WITH KEY k = 20 BINARY SEARCH.
cl_demo_output=>write( |subrc={ sy-subrc } v={ ls-v }| ).
cl_demo_output=>display( ).
`;
    const okRes = runtime.execute({ action: 'run', code: sortedCode, persistSql: false });
    assert.equal(okRes.success, true, JSON.stringify(okRes.errors));
    assert.deepEqual(okRes.output, ['subrc=0 v=B']);

    const unsortedCode = `
REPORT z_test_bs_warn.
TYPES: BEGIN OF ty_k, k TYPE i, END OF ty_k.
DATA lt TYPE STANDARD TABLE OF ty_k.
lt = VALUE #( ( k = 30 ) ( k = 10 ) ( k = 20 ) ).
READ TABLE lt INTO DATA(ls) WITH KEY k = 10 BINARY SEARCH.
cl_demo_output=>write( |subrc={ sy-subrc }| ).
cl_demo_output=>display( ).
`;
    const warnRes = runtime.execute({ action: 'run', code: unsortedCode, persistSql: false });
    assert.equal(warnRes.success, true, JSON.stringify(warnRes.errors));
    assert.ok(warnRes.output.some((l) => l.includes('[AVISO SAP REAL]') && l.includes('BINARY SEARCH')));
  });

  it('supports authentic INTERFACE implementation (METHOD zif~...) with ALIASES and REDEFINITION', () => {
    const code = `
INTERFACE zif_calc.
  METHODS compute IMPORTING iv_x TYPE i RETURNING VALUE(rv_r) TYPE i.
ENDINTERFACE.
CLASS zcl_base DEFINITION.
  PUBLIC SECTION.
    INTERFACES zif_calc.
    ALIASES compute FOR zif_calc~compute.
ENDCLASS.
CLASS zcl_sub DEFINITION INHERITING FROM zcl_base.
  PUBLIC SECTION.
    METHODS zif_calc~compute REDEFINITION.
ENDCLASS.
CLASS zcl_base IMPLEMENTATION.
  METHOD zif_calc~compute.
    rv_r = iv_x * 10.
  ENDMETHOD.
ENDCLASS.
CLASS zcl_sub IMPLEMENTATION.
  METHOD zif_calc~compute.
    rv_r = super->zif_calc~compute( iv_x ) + 5.
  ENDMETHOD.
ENDCLASS.
DATA(lo_b) = NEW zcl_base( ).
DATA(lo_s) = NEW zcl_sub( ).
cl_demo_output=>write( |{ lo_b->compute( 3 ) }/{ lo_b->zif_calc~compute( 3 ) }/{ lo_s->compute( 3 ) }| ).
cl_demo_output=>display( ).
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.deepEqual(res.output, ['30/30/35']);
  });

  it('terminates infinite loops deterministically with a quota error', () => {
    const code = `
REPORT z_test_infinite.
DATA(lv_i) = 0.
DO.
  lv_i += 1.
ENDDO.
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, false);
    assert.ok(res.errors.some((e) => e.type === 'quota'));
  });
});

describe('OpenABAP Lab — Linter, Open CDS & OData v4', () => {
  beforeEach(() => {
    runtime.execute({ action: 'reset' });
  });

  it('replicates real SAP behavior for FOR ALL ENTRIES with an empty driver table and emits an educational warning', () => {
    const code = `
REPORT z_test_fae_empty.
SELECT customer_id FROM zlab_customers WHERE tier = 'NON_EXISTENT' INTO TABLE @DATA(lt_empty).
SELECT order_id FROM zlab_orders FOR ALL ENTRIES IN @lt_empty WHERE customer_id = @lt_empty-customer_id INTO TABLE @DATA(lt_all).
cl_demo_output=>write( |rows={ lines( lt_all ) }| ).
`;
    const res = runtime.execute({ action: 'run', code, persistSql: false });
    assert.equal(res.success, true, JSON.stringify(res.errors));
    assert.ok(res.output.some((line) => line.includes('[AVISO SAP REAL]') && line.includes('IS NOT INITIAL')));
    assert.ok(res.output.includes('rows=5'), `Expected all 5 zlab_orders rows on empty FAE, got: ${JSON.stringify(res.output)}`);
  });

  it('flags SAP standard tables, secrets, obsolete syntax, classic R/3 statements and Senior-ABAP antipatterns', () => {
    const dirtyCode = `
REPORT z_dirty.
DATA(lv_secret) = 'ok'.
DATA lv_bad_amt TYPE p VALUE 10.
password = 'supersecretvalue'.
MOVE lv_secret TO lv_other.
SELECT * FROM mara INTO TABLE @DATA(lt_mara).
SELECT order_id FROM zlab_orders FOR ALL ENTRIES IN @lt_empty WHERE customer_id = @lt_empty-customer_id INTO TABLE @DATA(lt_o).
out->write( 'invalid in report' ).
WRITE / 'classic'.
`;
    const res = runtime.execute({ action: 'lint', code: dirtyCode });
    const ruleIds = new Set(res.lintIssues.map((i) => i.ruleId));
    assert.ok(ruleIds.has('SEC-001'));
    assert.ok(ruleIds.has('CLEAN-001'));
    assert.ok(ruleIds.has('LEGAL-SAP-TBL'));
    assert.ok(ruleIds.has('CLOUD-001'));
    assert.ok(ruleIds.has('TYPE-P-DEC'));
    assert.ok(ruleIds.has('PERF-FAE'));
    assert.ok(ruleIds.has('SYNTAX-OUT'));
  });

  it('previews default Open CDS views and rejects invalid CDS syntax', () => {
    const snap = runtime.getWorkbenchSnapshot();
    assert.ok(snap.cdsViews.length >= 3);
    for (const view of snap.cdsViews) {
      const res = runtime.workbenchAction({ action: 'preview_cds', sourceCode: view.sourceCode });
      assert.equal(res.ok, true);
      assert.equal(res.data.success, true, `CDS ${view.name} failed: ${res.data.preview?.error}`);
      assert.ok(res.data.preview.rows.length > 0);
    }

    const bad = runtime.workbenchAction({ action: 'preview_cds', sourceCode: 'SELECT * FROM nothing' });
    assert.equal(bad.data.success, false);
  });

  it('queries OData v4 Orders with $filter, $orderby, $top and $count', () => {
    const res = runtime.odataOrders('GET', {
      $filter: "status eq 'APPROVED'",
      $orderby: 'net_amount desc',
      $top: '1',
      $count: 'true',
    });
    assert.equal(res.ok, true);
    assert.equal(res.data['@odata.count'], 2);
    assert.equal(res.data.value.length, 1);
    assert.equal(res.data.value[0].order_id, 'ORD-1003');
  });
});

describe('OpenABAP Lab — ATC (check_transport) & SE09 (release_transport) with IndexedDB user objects', () => {
  beforeEach(() => {
    runtime.execute({ action: 'reset' });
  });

  it('blocks ATC release when a custom IndexedDB object references a forbidden SAP standard table', () => {
    const resp = runtime.workbenchAction({
      action: 'check_transport',
      userObjects: [
        {
          id: 'custom-bad-sap',
          name: 'z_user_bad_sql.abap',
          objectType: 'PROG',
          packageName: 'ZLAB_CUSTOM',
          code: 'REPORT z_user_bad_sql.\nSELECT * FROM mara INTO TABLE @DATA(lt_m).\n',
        },
      ],
    });
    assert.equal(resp.ok, true);
    assert.equal(resp.data.readyToRelease, false);
    assert.equal(resp.data.summary.userObjectsChecked, 1);
    assert.ok(resp.data.summary.totalLintErrors >= 1);
    assert.ok(
      resp.data.details.some(
        (d) => d.object.includes('Z_USER_BAD_SQL.ABAP') && d.object.includes('[SE80 Local]') && d.status === 'ERROR'
      )
    );
  });

  it('blocks ATC release when a custom IndexedDB class has a failing ABAP Unit test', () => {
    const resp = runtime.workbenchAction({
      action: 'check_transport',
      userObjects: [
        {
          id: 'custom-fail-ut',
          name: 'zcl_user_fail_ut.abap',
          objectType: 'CLAS',
          packageName: 'ZLAB_CUSTOM',
          code: `
CLASS ltc_user_fail DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_should_fail FOR TESTING.
ENDCLASS.
CLASS ltc_user_fail IMPLEMENTATION.
  METHOD test_should_fail.
    cl_abap_unit_assert=>assert_equals( act = 1 exp = 2 msg = 'Intentional failure' ).
  ENDMETHOD.
ENDCLASS.
`,
        },
      ],
    });
    assert.equal(resp.ok, true);
    assert.equal(resp.data.readyToRelease, false);
    assert.equal(resp.data.summary.totalTestsFailed, 1);
    assert.ok(
      resp.data.details.some(
        (d) => d.object.includes('ZCL_USER_FAIL_UT.ABAP') && d.check === 'ABAP Unit Suite' && d.status === 'ERROR'
      )
    );
  });

  it('passes ATC and includes custom IndexedDB objects in release_transport exportBundle', () => {
    const customObj = {
      id: 'custom-good-ut',
      name: 'zcl_user_ok.abap',
      objectType: 'CLAS',
      packageName: 'ZLAB_CUSTOM',
      code: `
CLASS zcl_user_ok DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    METHODS double IMPORTING iv_n TYPE i RETURNING VALUE(rv_r) TYPE i.
ENDCLASS.
CLASS zcl_user_ok IMPLEMENTATION.
  METHOD double.
    rv_r = iv_n * 2.
  ENDMETHOD.
ENDCLASS.
CLASS ltc_user_ok DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_double FOR TESTING.
ENDCLASS.
CLASS ltc_user_ok IMPLEMENTATION.
  METHOD test_double.
    DATA(lo) = NEW zcl_user_ok( ).
    cl_abap_unit_assert=>assert_equals( act = lo->double( 21 ) exp = 42 ).
  ENDMETHOD.
ENDCLASS.
`,
    };

    const atc = runtime.workbenchAction({ action: 'check_transport', userObjects: [customObj] });
    assert.equal(atc.ok, true);
    assert.equal(atc.data.readyToRelease, true);
    assert.equal(atc.data.summary.userObjectsChecked, 1);

    const rel = runtime.workbenchAction({
      action: 'release_transport',
      transportId: 'ZLABK900001',
      userObjects: [customObj],
    });
    assert.equal(rel.ok, true);
    const exported = rel.data.exportBundle.programsAndClasses;
    const found = exported.find((p) => p.name === 'zcl_user_ok.abap' && p.storage === 'indexeddb');
    assert.ok(found, 'Expected custom IndexedDB object to be included in release_transport exportBundle');
  });
});

describe('OpenABAP Lab — Build Sync & Honest Claims Guardrails', () => {
  it('keeps initialData.js synchronized with lib/abap/blueprintData.json', () => {
    assert.deepEqual(initialData.blueprint, blueprintJson);
  });

  it('does not contain exaggerated parity labels in trialEquivalenceMatrix', () => {
    const forbidden = new Set(['Superior al Trial', 'Paridad Alta']);
    for (const row of blueprintJson.trialEquivalenceMatrix) {
      assert.equal(
        forbidden.has(row.parity),
        false,
        `Found exaggerated parity label "${row.parity}" in dimension "${row.dimension}"`
      );
    }
  });

  it('enforces GDPR Consent Mode v2 in analyticsConsent.js (no cookies/hits before accept, SameSite=Lax;Secure & send_to after accept)', () => {
    const consentSrc = fs.readFileSync(path.join(ROOT, 'public/openui5/model/analyticsConsent.js'), 'utf8');
    const storage = {};
    const appendedScripts = [];
    const mockWin = {
      location: {
        protocol: 'https:',
        search: '',
        origin: 'https://arcmalabs.github.io',
        pathname: '/OpenAbapLab/',
        hostname: 'arcmalabs.github.io',
      },
      localStorage: {
        getItem: (k) => (Object.prototype.hasOwnProperty.call(storage, k) ? storage[k] : null),
        setItem: (k, v) => { storage[k] = String(v); },
        removeItem: (k) => { delete storage[k]; },
      },
    };
    const mockDoc = {
      cookie: '',
      head: { appendChild: (el) => appendedScripts.push(el) },
      createElement: (tag) => ({ tag }),
      getElementById: () => null,
      querySelector: (sel) =>
        sel === 'meta[name="openabap-ga-id"]' ? { getAttribute: () => 'G-TEST123456' } : null,
    };

    let consentMod;
    const sapShim = { ui: { define: (_d, fn) => { consentMod = fn(); } } };
    new Function('sap', 'window', 'document', consentSrc)(sapShim, mockWin, mockDoc);

    // 1. Before user decision: no script loaded, no page_view sent, no ga-disable poisoning pre-accept
    consentMod.init();
    assert.equal(consentMod.isGaConfigured(), true);
    assert.equal(consentMod.isAnalyticsGranted(), false);
    assert.equal(appendedScripts.length, 0);
    assert.equal(mockWin['ga-disable-G-TEST123456'], undefined);

    // 2. After explicit user opt-in: loads gtag/js, grants analytics_storage, uses SameSite=Lax;Secure, sends explicit page_view with send_to
    consentMod.saveConsent(true);
    consentMod.trackPageView('sandbox', 'Sandbox IDE');
    assert.equal(consentMod.isAnalyticsGranted(), true);
    assert.equal(appendedScripts.length, 1);
    assert.ok(appendedScripts[0].src.includes('googletagmanager.com/gtag/js?id=G-TEST123456'));
    const dl = mockWin.dataLayer.map((args) => Array.from(args));
    const updateEntry = dl.find((e) => e[0] === 'consent' && e[1] === 'update');
    assert.equal(updateEntry?.[2]?.analytics_storage, 'granted');
    const cfgEntry = dl.find((e) => e[0] === 'config' && e[1] === 'G-TEST123456');
    assert.equal(cfgEntry?.[2]?.cookie_flags, 'SameSite=Lax;Secure');
    assert.equal(cfgEntry?.[2]?.send_page_view, false);
    const pvEntry = dl.find((e) => e[0] === 'event' && e[1] === 'page_view');
    assert.equal(pvEntry?.[2]?.send_to, 'G-TEST123456');

    // 3. After user revokes consent: sets ga-disable and consent update denied
    consentMod.saveConsent(false);
    assert.equal(consentMod.isAnalyticsGranted(), false);
    assert.equal(mockWin['ga-disable-G-TEST123456'], true);
    const lastConsent = mockWin.dataLayer
      .map((a) => Array.from(a))
      .filter((e) => e[0] === 'consent' && e[1] === 'update')
      .pop();
    assert.equal(lastConsent?.[2]?.analytics_storage, 'denied');
  });
});
