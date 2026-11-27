import type { SandboxFile } from './types';
import { AGORA_COURSE_OBJECTS } from './agoraCourses';

export const SANDBOX_EXAMPLES: SandboxFile[] = [
  {
    id: 'hola-mundo',
    name: 'z_hola_mundo.abap',
    title: 'Hola mundo y Clean ABAP',
    category: 'Básico',
    packageName: 'ZLAB_CORE',
    objectType: 'PROG',
    description: 'Declaraciones inline DATA(...), string templates, expresiones COND # y funciones integradas.',
    code: `REPORT z_hola_mundo.
*----------------------------------------------------------------------*
* Ejemplo 01: Sintaxis moderna ABAP-like (Clean ABAP)
* Entorno OpenABAP Lab — 100% open source, sin componentes SAP.
*----------------------------------------------------------------------*

DATA(lv_usuario) = 'Desarrollador Lab'.
DATA(lv_modulo)  = 'openabap-sandbox'.
DATA(lv_puntaje) = 92.

DATA(lv_nivel) = COND string(
  WHEN lv_puntaje >= 90 THEN 'Avanzado'
  WHEN lv_puntaje >= 70 THEN 'Intermedio'
  ELSE 'Inicial'
).

DATA(lv_saludo) = |Hola, { lv_usuario }! Bienvenido a { to_upper( lv_modulo ) }.|.

cl_demo_output=>write( lv_saludo ).
cl_demo_output=>write( |Nivel evaluado: { lv_nivel } (puntaje = { lv_puntaje })| ).
cl_demo_output=>write( |Longitud del mensaje: { strlen( lv_saludo ) } caracteres| ).
cl_demo_output=>write( |Fecha de sesión sintética: { sy-datum } / Usuario: { sy-uname }| ).
cl_demo_output=>display( ).
`,
  },
  {
    id: 'clase-tests',
    name: 'zcl_calculadora_test.abap',
    title: 'Clases OO, Interfaces y Unit Tests',
    category: 'OO y Tests',
    packageName: 'ZLAB_CORE',
    objectType: 'CLAS',
    description: 'Implementación orientada a objetos con herencia, interfaz y pruebas unitarias con cl_abap_unit_assert.',
    code: `*----------------------------------------------------------------------*
* Ejemplo 02: Clases, interfaces, herencia y ABAP Unit (FOR TESTING)
*----------------------------------------------------------------------*

INTERFACE zif_estrategia_precio.
  METHODS calcular_total
    IMPORTING iv_subtotal TYPE decfloat34
    RETURNING VALUE(rv_total) TYPE decfloat34.
ENDINTERFACE.

CLASS zcl_precio_base DEFINITION.
  PUBLIC SECTION.
    INTERFACES zif_estrategia_precio.
    INTERFACES if_oo_adt_classrun.
    ALIASES calcular_total FOR zif_estrategia_precio~calcular_total.
    METHODS constructor IMPORTING iv_tasa_iva TYPE decfloat34 DEFAULT 21.
  PROTECTED SECTION.
    DATA mv_tasa_iva TYPE p LENGTH 5 DECIMALS 2.
ENDCLASS.

CLASS zcl_precio_enterprise DEFINITION INHERITING FROM zcl_precio_base.
  PUBLIC SECTION.
    METHODS zif_estrategia_precio~calcular_total REDEFINITION.
ENDCLASS.

CLASS zcl_precio_base IMPLEMENTATION.
  METHOD constructor.
    me->mv_tasa_iva = iv_tasa_iva.
  ENDMETHOD.

  METHOD zif_estrategia_precio~calcular_total.
    DATA(lv_impuesto) = iv_subtotal * me->mv_tasa_iva / 100.
    rv_total = round( val = iv_subtotal + lv_impuesto dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    DATA(lo_std) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lo_ent) = NEW zcl_precio_enterprise( iv_tasa_iva = 21 ).
    out->write( |Tarifa estándar (1000 EUR): { lo_std->calcular_total( iv_subtotal = 1000 ) } EUR| ).
    out->write( |Tarifa enterprise (1000 EUR): { lo_ent->calcular_total( iv_subtotal = 1000 ) } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS zcl_precio_enterprise IMPLEMENTATION.
  METHOD zif_estrategia_precio~calcular_total.
    DATA(lv_descuento) = iv_subtotal * 10 / 100.
    DATA(lv_neto) = iv_subtotal - lv_descuento.
    rv_total = super->zif_estrategia_precio~calcular_total( iv_subtotal = lv_neto ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Pruebas Unitarias (ejecuta con el comando "test") ---*
CLASS ltc_precio_unit DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_iva_estandar FOR TESTING.
    METHODS test_descuento_enterprise FOR TESTING.
    METHODS test_cero_devuelve_cero FOR TESTING.
ENDCLASS.

CLASS ltc_precio_unit IMPLEMENTATION.
  METHOD test_iva_estandar.
    DATA(lo_calc) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lv_res)  = lo_calc->calcular_total( iv_subtotal = 100 ).
    cl_abap_unit_assert=>assert_equals(
      act = lv_res
      exp = 121
      msg = 'El cálculo con IVA 21% debe devolver 121'
    ).
  ENDMETHOD.

  METHOD test_descuento_enterprise.
    DATA(lo_ent) = NEW zcl_precio_enterprise( iv_tasa_iva = 21 ).
    DATA(lv_res) = lo_ent->calcular_total( iv_subtotal = 1000 ).
    cl_abap_unit_assert=>assert_equals(
      act = lv_res
      exp = 1089
      msg = 'Enterprise aplica 10% dto (900) + 21% IVA = 1089'
    ).
  ENDMETHOD.

  METHOD test_cero_devuelve_cero.
    DATA(lo_calc) = NEW zcl_precio_base( iv_tasa_iva = 21 ).
    DATA(lv_res)  = lo_calc->calcular_total( iv_subtotal = 0 ).
    cl_abap_unit_assert=>assert_equals( act = lv_res exp = 0 ).
  ENDMETHOD.
ENDCLASS.
`,
  },
  {
    id: 'excepciones',
    name: 'z_excepciones.abap',
    title: 'Manejo de Excepciones',
    category: 'Excepciones',
    packageName: 'ZLAB_CORE',
    objectType: 'PROG',
    description: 'Excepciones personalizadas heredando de cx_static_check, TRY / CATCH / CLEANUP y RAISE EXCEPTION.',
    code: `REPORT z_excepciones.
*----------------------------------------------------------------------*
* Ejemplo 03: Excepciones personalizadas y bloque TRY / CATCH / CLEANUP
*----------------------------------------------------------------------*

CLASS zcx_limite_credito DEFINITION INHERITING FROM cx_static_check.
  PUBLIC SECTION.
    DATA mv_disponible TYPE p LENGTH 13 DECIMALS 2.
    DATA mv_solicitado TYPE p LENGTH 13 DECIMALS 2.
ENDCLASS.

CLASS zcl_validador_credito DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS validar
      IMPORTING iv_disponible TYPE decfloat34
                iv_solicitado TYPE decfloat34
      RETURNING VALUE(rv_aprobado) TYPE abap_bool.
ENDCLASS.

CLASS zcl_validador_credito IMPLEMENTATION.
  METHOD validar.
    IF iv_solicitado <= 0.
      RAISE EXCEPTION TYPE zcx_limite_credito
        EXPORTING
          text = 'El importe solicitado debe ser mayor que cero.'.
    ENDIF.

    IF iv_solicitado > iv_disponible.
      RAISE EXCEPTION TYPE zcx_limite_credito
        EXPORTING
          text = |Límite excedido: solicitado { iv_solicitado } EUR > disponible { iv_disponible } EUR.|.
    ENDIF.

    rv_aprobado = abap_true.
  ENDMETHOD.
ENDCLASS.

*--- Caso 1: Operación válida ---*
TRY.
    DATA(lv_ok) = zcl_validador_credito=>validar( iv_disponible = 15000 iv_solicitado = 4500 ).
    IF lv_ok = abap_true.
      cl_demo_output=>write( 'Caso 1: Solicitud de 4500 EUR aprobada correctamente.' ).
    ENDIF.
  CATCH zcx_limite_credito INTO DATA(lx_err1).
    cl_demo_output=>write( |Error inesperado: { lx_err1->get_text( ) }| ).
ENDTRY.

*--- Caso 2: Excepción controlada con CLEANUP ---*
TRY.
    zcl_validador_credito=>validar( iv_disponible = 5000 iv_solicitado = 12000 ).
  CATCH zcx_limite_credito INTO DATA(lx_err2).
    cl_demo_output=>write( |Caso 2 capturado (ZCX_LIMITE_CREDITO): { lx_err2->get_text( ) }| ).
  CLEANUP.
    cl_demo_output=>write( 'CLEANUP: Recursos temporales de validación liberados.' ).
ENDTRY.

*--- Caso 3: División entre cero estándar ---*
TRY.
    DATA(lv_ratio) = 100 / 0.
    cl_demo_output=>write( lv_ratio ).
  CATCH cx_sy_zerodivide INTO DATA(lx_div).
    cl_demo_output=>write( |Caso 3 capturado (CX_SY_ZERODIVIDE): { lx_div->get_text( ) }| ).
ENDTRY.
cl_demo_output=>display( ).
`,
  },
  {
    id: 'tablas-internas',
    name: 'z_tablas_internas.abap',
    title: 'Tablas Internas y Expresiones',
    category: 'Tablas',
    packageName: 'ZLAB_CORE',
    objectType: 'PROG',
    description: 'Constructores VALUE #, filtrado LOOP AT ... WHERE, SORT, READ TABLE, DELETE y agregación.',
    code: `REPORT z_tablas_internas.
*----------------------------------------------------------------------*
* Ejemplo 04: Tablas internas, tipos estructurados y agregación moderna
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_linea_pedido,
         sku       TYPE string,
         categoria TYPE string,
         cantidad  TYPE i,
         precio    TYPE p LENGTH 13 DECIMALS 2,
       END OF ty_linea_pedido.

TYPES tt_lineas TYPE STANDARD TABLE OF ty_linea_pedido WITH EMPTY KEY.

DATA(lt_lineas) = VALUE tt_lineas(
  ( sku = 'SENS-01' categoria = 'HARDWARE' cantidad = 8  precio = 240 )
  ( sku = 'VALV-04' categoria = 'HARDWARE' cantidad = 3  precio = 680 )
  ( sku = 'TELE-09' categoria = 'IOT'      cantidad = 10 precio = 415 )
  ( sku = 'CABL-00' categoria = 'DESC'     cantidad = 0  precio = 20  )
).

* Eliminar registros con cantidad = 0
DELETE lt_lineas WHERE cantidad = 0.

* Ordenar por precio unitario descendente
SORT lt_lineas BY precio DESCENDING.

cl_demo_output=>write( |Líneas válidas tras depuración: { lines( lt_lineas ) }| ).

DATA(lv_total_hw) = 0.
LOOP AT lt_lineas INTO DATA(ls_linea) WHERE categoria = 'HARDWARE'.
  DATA(lv_subtotal) = ls_linea-cantidad * ls_linea-precio.
  lv_total_hw += lv_subtotal.
  cl_demo_output=>write( |[{ sy-tabix }] { ls_linea-sku } \\| Cant: { ls_linea-cantidad } \\| Subtotal: { lv_subtotal } EUR| ).
ENDLOOP.

cl_demo_output=>write( |Total categoría HARDWARE: { lv_total_hw } EUR| ).

READ TABLE lt_lineas INTO DATA(ls_iot) WITH KEY categoria = 'IOT'.
IF sy-subrc = 0.
  cl_demo_output=>write( |Producto IOT encontrado: { ls_iot-sku } ({ ls_iot-precio } EUR)| ).
ENDIF.
cl_demo_output=>display( ).
`,
  },
  {
    id: 'sql-simulado',
    name: 'z_sql_simulado.abap',
    title: 'ABAP SQL Simulado (BD Sintética)',
    category: 'SQL Simulado',
    packageName: 'ZLAB_SALES',
    objectType: 'PROG',
    description: 'Consultas SELECT, INSERT y UPDATE sobre tablas sintéticas del sandbox (zlab_orders, zlab_products).',
    code: `REPORT z_sql_simulado.
*----------------------------------------------------------------------*
* Ejemplo 05: ABAP SQL simulado sobre tablas sintéticas del laboratorio
* Tablas permitidas: ZLAB_ORDERS, ZLAB_PRODUCTS, ZLAB_CUSTOMERS
* (Prohibido usar tablas/esquemas propietarios de SAP)
*----------------------------------------------------------------------*

* 1. Consulta filtrada y ordenada de pedidos aprobados
SELECT order_id, customer_id, net_amount, status
  FROM zlab_orders
  WHERE status = 'APPROVED'
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_aprobados).

cl_demo_output=>write( |Pedidos APPROVED encontrados: { sy-dbcnt } (sy-subrc = { sy-subrc })| ).

DATA(lv_suma) = 0.
LOOP AT lt_aprobados INTO DATA(ls_ord).
  lv_suma += ls_ord-net_amount.
  cl_demo_output=>write( |  -> { ls_ord-order_id } \\| Cliente { ls_ord-customer_id } \\| { ls_ord-net_amount } EUR| ).
ENDLOOP.
cl_demo_output=>write( |Facturación sintética aprobada: { lv_suma } EUR| ).

* 2. Inserción de un nuevo pedido sintético y actualización de estado
DATA(ls_nuevo) = VALUE #(
  order_id    = 'ORD-1099'
  customer_id = 'CUST-002'
  product_id  = 'PRD-103'
  quantity    = 2
  net_amount  = 830
  currency    = 'EUR'
  status      = 'PENDING'
  created_on  = '2026-11-23'
).

INSERT zlab_orders FROM @ls_nuevo.
UPDATE zlab_orders SET status = 'APPROVED' WHERE order_id = 'ORD-1099'.

SELECT SINGLE order_id, status, net_amount
  FROM zlab_orders
  WHERE order_id = 'ORD-1099'
  INTO @DATA(ls_verificado).

IF sy-subrc = 0.
  cl_demo_output=>write( |Verificación post-UPDATE: { ls_verificado-order_id } => { ls_verificado-status } ({ ls_verificado-net_amount } EUR)| ).
ENDIF.
cl_demo_output=>display( ).
`,
  },
  {
    id: 'api-rest-odata',
    name: 'z_api_rest_odata.abap',
    title: 'Servicio REST / OData v4 Abierto',
    category: 'REST / OData',
    packageName: 'ZLAB_SALES',
    objectType: 'PROG',
    description: 'Construcción de respuesta OData v4 estándar y prueba contra el motor local odata/v4/Orders en el navegador.',
    code: `REPORT z_api_rest_odata.
*----------------------------------------------------------------------*
* Ejemplo 06: Proyección OData v4 / REST con estándares abiertos OASIS
* Nota: Abre la pestaña "REST / OData v4" en el panel inferior para
* invocar GET/POST/DELETE odata/v4/Orders directamente en el navegador
*----------------------------------------------------------------------*

CLASS zcl_odata_order_service DEFINITION.
  PUBLIC SECTION.
    METHODS get_high_value_summary
      IMPORTING iv_min_amount TYPE decfloat34
      RETURNING VALUE(rv_json) TYPE string.
ENDCLASS.

CLASS zcl_odata_order_service IMPLEMENTATION.
  METHOD get_high_value_summary.
    SELECT order_id, customer_id, net_amount, status
      FROM zlab_orders
      WHERE net_amount >= @iv_min_amount
      ORDER BY net_amount DESCENDING
      INTO TABLE @DATA(lt_high).

    DATA(lv_count) = lines( lt_high ).
    DATA(lv_first_id) = 'NONE'.
    IF lv_count > 0.
      READ TABLE lt_high INTO DATA(ls_top) INDEX 1.
      lv_first_id = ls_top-order_id.
    ENDIF.

    rv_json = |"@odata.context": "$metadata#Orders", "@odata.count": { lv_count }, "topOrderId": "{ lv_first_id }"|.
  ENDMETHOD.
ENDCLASS.

DATA(lo_svc) = NEW zcl_odata_order_service( ).
DATA(lv_payload) = lo_svc->get_high_value_summary( iv_min_amount = 2000 ).

cl_demo_output=>write( 'Endpoint Open Standard: GET odata/v4/Orders?$filter=net_amount ge 2000' ).
cl_demo_output=>write( |Resumen OData v4 proyectado: { lv_payload }| ).
cl_demo_output=>display( ).
`,
  },
  {
    id: 'clase-global-servicio',
    name: 'zcl_order_service.abap',
    title: 'Clase Global Repositorio (CLAS)',
    category: 'CDS y Clases',
    packageName: 'ZLAB_CORE',
    objectType: 'CLAS',
    description: 'Clase global reutilizable desde cualquier programa del repositorio con consulta a Open CDS Views y ABAP Unit.',
    code: `*----------------------------------------------------------------------*
* Objeto Global CLAS: ZCL_ORDER_SERVICE (Paquete: ZLAB_CORE)
* Equivalente abierto a clases globales en ADT / ABAP Cloud Trial.
* Cualquier REPORT del sandbox puede instanciar NEW zcl_order_service( ).
*----------------------------------------------------------------------*
CLASS zcl_order_service DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS get_top_country_revenue
      RETURNING VALUE(rv_summary) TYPE string.
    METHODS calculate_net_after_tier
      IMPORTING iv_amount TYPE decfloat34
                iv_tier   TYPE string
      RETURNING VALUE(rv_final) TYPE decfloat34.
ENDCLASS.

CLASS zcl_order_service IMPLEMENTATION.
  METHOD get_top_country_revenue.
    SELECT country, total_orders, total_revenue
      FROM zlab_c_sales_by_country
      ORDER BY total_revenue DESCENDING
      UP TO 1 ROWS
      INTO TABLE @DATA(lt_top).

    IF lines( lt_top ) > 0.
      READ TABLE lt_top INTO DATA(ls_top) INDEX 1.
      rv_summary = |País líder: { ls_top-country } ({ ls_top-total_orders } pedidos \\| { ls_top-total_revenue DECIMALS = 2 } EUR)|.
    ELSE.
      rv_summary = 'Sin ventas sintéticas activas'.
    ENDIF.
  ENDMETHOD.

  METHOD calculate_net_after_tier.
    DATA(lv_factor) = SWITCH decfloat34( iv_tier
      WHEN 'ENTERPRISE' THEN 0.90
      WHEN 'STANDARD'   THEN 0.95
      ELSE 1
    ).
    rv_final = iv_amount * lv_factor.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( me->get_top_country_revenue( ) ).
    out->write( |Simulación ENTERPRISE sobre 5000 EUR: { me->calculate_net_after_tier( iv_amount = 5000 iv_tier = 'ENTERPRISE' ) DECIMALS = 2 } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_order_service DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_enterprise_discount FOR TESTING.
    METHODS test_cds_country_summary FOR TESTING.
ENDCLASS.

CLASS ltc_order_service IMPLEMENTATION.
  METHOD test_enterprise_discount.
    DATA(lo_cut) = NEW zcl_order_service( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calculate_net_after_tier( iv_amount = 1000 iv_tier = 'ENTERPRISE' )
      exp = 900
      msg = 'Descuento ENTERPRISE 10% debe devolver 900'
    ).
  ENDMETHOD.

  METHOD test_cds_country_summary.
    DATA(lo_cut) = NEW zcl_order_service( ).
    DATA(lv_res) = lo_cut->get_top_country_revenue( ).
    cl_abap_unit_assert=>assert_not_initial( act = lv_res msg = 'Resumen CDS no puede estar vacío' ).
  ENDMETHOD.
ENDCLASS.
`,
  },
  {
    id: 'cds-y-debugger',
    name: 'z_cds_y_debugger.abap',
    title: 'Open CDS Views + Clase Global + Debugger',
    category: 'CDS y Clases',
    packageName: 'ZLAB_SALES',
    objectType: 'PROG',
    description: 'Consulta la Open CDS View zlab_i_order_overview, invoca la clase global ZCL_ORDER_SERVICE y captura BREAK-POINT.',
    code: `REPORT z_cds_y_debugger.
*----------------------------------------------------------------------*
* Ejemplo 08: Flujo completo estilo ABAP Cloud Trial 100% Open Source
*  1) Consulta directa a Open CDS View Entity (ZLAB_I_ORDER_OVERVIEW)
*  2) Invocación de clase global del repositorio (ZCL_ORDER_SERVICE)
*  3) Captura en vivo de variables con BREAK-POINT (ver pestaña Depurador)
*----------------------------------------------------------------------*

* 1. Consultar la Open CDS View (JOIN pedidos + clientes + columna calculada)
SELECT order_id, company_name, country, customer_tier, net_amount, status_text, unit_avg
  FROM zlab_i_order_overview
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_overview).

cl_demo_output=>write( |Open CDS zlab_i_order_overview -> { lines( lt_overview ) } registros activos:| ).

* 2. Instanciar clase global ZCL_ORDER_SERVICE definida en el repositorio ZLAB_CORE
DATA(lo_service) = NEW zcl_order_service( ).
DATA(lv_total_desc) = 0.

LOOP AT lt_overview INTO DATA(ls_row).
  DATA(lv_neto) = lo_service->calculate_net_after_tier(
    iv_amount = ls_row-net_amount
    iv_tier   = ls_row-customer_tier
  ).
  lv_total_desc += lv_neto.
  cl_demo_output=>write( |  { ls_row-order_id } ({ ls_row-country }) \\| { ls_row-company_name } \\| { ls_row-status_text } \\| Neto tier: { lv_neto DECIMALS = 2 } EUR| ).
ENDLOOP.

* 3. Punto de interrupción interactivo -> abre la pestaña "Depurador"
BREAK-POINT.

cl_demo_output=>write( |Facturación neta ajustada por tier: { lv_total_desc DECIMALS = 2 } EUR| ).
cl_demo_output=>write( lo_service->get_top_country_revenue( ) ).
cl_demo_output=>display( ).
`,
  },
  {
    id: 'r3-pantalla-clasica',
    name: 'z_r3_pantalla_clasica.abap',
    title: 'R/3 Clásico: Pantalla Selección, Eventos y ALV',
    category: 'Básico',
    packageName: 'ZLAB_CORE',
    objectType: 'PROG',
    description: 'Formación R/3 y ABAP clásico: PARAMETERS, SELECT-OPTIONS, bloques con marco, eventos INITIALIZATION/START-OF-SELECTION, listado con colores y grid Open ALV.',
    code: `REPORT z_r3_pantalla_clasica.
*----------------------------------------------------------------------*
* Ejemplo 09: Formación desde R/3 y ABAP Clásico hasta Open ALV
*  - Pulsa 'run' (F8) para abrir la Pantalla de Selección interactiva
*  - Escribe /h en el campo de comandos para depurar paso a paso
*----------------------------------------------------------------------*

TABLES: zlab_orders.

SELECTION-SCREEN BEGIN OF BLOCK b1 WITH FRAME TITLE 'Filtros de Pedidos Sintéticos (R/3 Clásico)'.
  SELECT-OPTIONS: s_cust FOR zlab_orders-customer_id DEFAULT 'CUST-001' TO 'CUST-004'.
  PARAMETERS: p_status TYPE string DEFAULT 'APPROVED',
              p_minamt TYPE p LENGTH 13 DECIMALS 2 DEFAULT 500 OBLIGATORY,
              p_alv    AS CHECKBOX DEFAULT 'X'.
SELECTION-SCREEN END OF BLOCK b1.

SELECTION-SCREEN BEGIN OF BLOCK b2 WITH FRAME TITLE 'Formato de Salida'.
  PARAMETERS: p_rb_det RADIOBUTTON GROUP grp1 DEFAULT 'X',
              p_rb_res RADIOBUTTON GROUP grp1.
SELECTION-SCREEN END OF BLOCK b2.

INITIALIZATION.
  SET TITLEBAR 'Listado de Pedidos Sintéticos — Formación R/3 & ABAP Clásico'.
  SET PF-STATUS 'ZLAB_STANDARD'.

AT SELECTION-SCREEN.
  IF p_minamt < 0.
    MESSAGE 'El importe mínimo no puede ser negativo.' TYPE 'E'.
  ENDIF.

TOP-OF-PAGE.
  FORMAT COLOR COL_HEADING INTENSIFIED ON.
  WRITE: / 'OPENABAP LAB · INFORME CLÁSICO DE PEDIDOS SINTÉTICOS'.
  WRITE: / |Fecha: { sy-datum } · Usuario: { sy-uname } · Estado: { p_status } · Mínimo: { p_minamt } EUR|.
  FORMAT RESET.
  ULINE.

START-OF-SELECTION.
  DATA lt_orders TYPE STANDARD TABLE OF zlab_orders.
  DATA lv_total  TYPE p LENGTH 13 DECIMALS 2 VALUE 0.

  SELECT order_id, customer_id, product_id, quantity, net_amount, currency, status
    FROM zlab_orders
    WHERE customer_id IN @s_cust
      AND net_amount >= @p_minamt
    ORDER BY net_amount DESCENDING
    INTO TABLE @lt_orders.

  IF lines( lt_orders ) = 0.
    MESSAGE 'No se encontraron pedidos para los criterios indicados.' TYPE 'W'.
    LEAVE LIST-PROCESSING.
  ENDIF.

  IF p_rb_det = abap_true.
    LOOP AT lt_orders INTO DATA(ls_ord).
      IF p_status IS NOT INITIAL AND ls_ord-status <> p_status.
        CONTINUE.
      ENDIF.
      lv_total += ls_ord-net_amount.
      IF ls_ord-status = 'APPROVED'.
        FORMAT COLOR COL_POSITIVE INTENSIFIED OFF.
      ELSE.
        FORMAT COLOR COL_GROUP INTENSIFIED OFF.
      ENDIF.
      WRITE: / |{ ls_ord-order_id } \\| Cliente: { ls_ord-customer_id } \\| Cant: { ls_ord-quantity } \\| Importe: { ls_ord-net_amount } { ls_ord-currency } \\| { ls_ord-status }|.
    ENDLOOP.
  ELSE.
    LOOP AT lt_orders INTO DATA(ls_res).
      lv_total += ls_res-net_amount.
    ENDLOOP.
    FORMAT COLOR COL_KEY INTENSIFIED ON.
    WRITE: / |Modo resumen: { lines( lt_orders ) } pedido(s) analizado(s).|.
  ENDIF.

  FORMAT RESET.
  ULINE.
  FORMAT COLOR COL_TOTAL INTENSIFIED ON.
  WRITE: / |TOTAL GENERAL SELECCIONADO: { lv_total DECIMALS = 2 } EUR|.
  FORMAT RESET.

  IF p_alv = abap_true.
    DATA lo_alv TYPE REF TO cl_salv_table.
    cl_salv_table=>factory(
      IMPORTING r_salv_table = lo_alv
      CHANGING  t_table      = lt_orders
    ).
    lo_alv->get_display_settings( )->set_list_header( 'Open ALV Educativo — Pedidos Sintéticos' ).
    lo_alv->get_functions( )->set_all( abap_true ).
    lo_alv->get_columns( )->set_optimize( abap_true ).
    lo_alv->display( ).
  ENDIF.

  MESSAGE |Informe finalizado correctamente ({ lines( lt_orders ) } filas).| TYPE 'S'.
`,
  },
  {
    id: 'debug-step-by-step',
    name: 'z_debug_step_by_step.abap',
    title: 'Taller Depurador /h (F5/F6/F7/F8)',
    category: 'OO y Tests',
    packageName: 'ZLAB_CORE',
    objectType: 'PROG',
    description: 'Práctica guiada del depurador /h paso a paso con subrutinas FORM, métodos OO, tablas internas, SY-TABIX, SY-SUBRC y BREAK-POINT.',
    code: `REPORT z_debug_step_by_step.
*----------------------------------------------------------------------*
* Ejemplo 10: Práctica de Depuración Paso a Paso (/h)
*  1) Escribe /h en el campo de comandos (o activa el botón /h Debug)
*  2) Pulsa 'run' (F8) y usa:
*     - F5 (Paso simple): entra en FORM / METHOD
*     - F6 (Ejecutar): salta sobre la llamada completa
*     - F7 (Retornar): sale de la subrutina o método actual
*     - F8 (Continuar): avanza hasta el siguiente BREAK-POINT o fin
*----------------------------------------------------------------------*

CLASS zcl_descuento_debug DEFINITION.
  PUBLIC SECTION.
    METHODS aplicar_descuento
      IMPORTING iv_importe    TYPE decfloat34
                iv_porcentaje TYPE decfloat34
      RETURNING VALUE(rv_neto) TYPE decfloat34.
ENDCLASS.

CLASS zcl_descuento_debug IMPLEMENTATION.
  METHOD aplicar_descuento.
    DATA(lv_dto) = round( val = iv_importe * iv_porcentaje / 100 dec = 2 ).
    rv_neto = iv_importe - lv_dto.
  ENDMETHOD.
ENDCLASS.

FORM calcular_acumulado USING iv_valor TYPE decfloat34 CHANGING cv_total TYPE decfloat34.
  DATA lv_incremento TYPE p LENGTH 13 DECIMALS 2.
  lv_incremento = iv_valor.
  cv_total = cv_total + lv_incremento.
ENDFORM.

START-OF-SELECTION.
  TYPES: BEGIN OF ty_linea,
           codigo  TYPE string,
           importe TYPE p LENGTH 13 DECIMALS 2,
           neto    TYPE p LENGTH 13 DECIMALS 2,
         END OF ty_linea.

  DATA lt_lineas TYPE STANDARD TABLE OF ty_linea.
  DATA lv_acum   TYPE p LENGTH 13 DECIMALS 2 VALUE 0.
  DATA(lo_calc)  = NEW zcl_descuento_debug( ).

  APPEND VALUE ty_linea( codigo = 'POS-01' importe = 1000 ) TO lt_lineas.
  APPEND VALUE ty_linea( codigo = 'POS-02' importe = 2500 ) TO lt_lineas.
  APPEND VALUE ty_linea( codigo = 'POS-03' importe = 1800 ) TO lt_lineas.

  " Punto de parada para practicar F5 (entrar en método/FORM), F6 y F7
  BREAK-POINT.

  LOOP AT lt_lineas ASSIGNING FIELD-SYMBOL(<ls_linea>).
    <ls_linea>-neto = lo_calc->aplicar_descuento(
      iv_importe    = <ls_linea>-importe
      iv_porcentaje = 10
    ).
    PERFORM calcular_acumulado USING <ls_linea>-neto CHANGING lv_acum.
    WRITE: / |Fila { sy-tabix }: { <ls_linea>-codigo } -> Bruto { <ls_linea>-importe } / Neto { <ls_linea>-neto } (Acum: { lv_acum })|.
  ENDLOOP.

  MESSAGE |Depuración completada. Total acumulado: { lv_acum } EUR.| TYPE 'S'.
`,
  },
  {
    id: 'cloud-classrun-trial',
    name: 'zcl_cloud_classrun_demo.abap',
    title: 'ABAP Cloud (IF_OO_ADT_CLASSRUN) — Migración BTP Trial',
    category: 'CDS y Clases',
    packageName: 'ZLAB_CORE',
    objectType: 'CLAS',
    description: 'Clase compatible con el patrón estándar de SAP BTP ABAP Trial (INTERFACES if_oo_adt_classrun) con Open CDS, out->write( ) y pruebas ABAP Unit.',
    code: `* @openabap-package: ZLAB_CORE
* @openabap-type: CLAS
* @openabap-title: ABAP Cloud IF_OO_ADT_CLASSRUN (Migración BTP Trial)
*----------------------------------------------------------------------*
* Ejemplo 11: Migración directa desde SAP BTP ABAP Environment Trial
* Ejecuta automáticamente METHOD if_oo_adt_classrun~main al pulsar Run.
* 100% Clean Core (0 sentencias R/3 obsoletas) · Datos sintéticos ZLAB_*
*----------------------------------------------------------------------*

CLASS zcl_cloud_classrun_demo DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS calcular_margen_vip
      IMPORTING iv_neto        TYPE decfloat34
      RETURNING VALUE(rv_vip)  TYPE decfloat34.
ENDCLASS.

CLASS zcl_cloud_classrun_demo IMPLEMENTATION.
  METHOD calcular_margen_vip.
    rv_vip = round( val = iv_neto * 85 / 100 dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== ABAP Cloud Console (IF_OO_ADT_CLASSRUN) ===' ).
    out->write( |Ejecución instantánea sin expiración de licencia · Fecha { sy-datum }| ).

    " 1. Consulta sobre Open CDS View definida en el Workbench
    SELECT order_id, customer_id, net_amount, status
      FROM zlab_orders
      WHERE status = 'APPROVED'
      ORDER BY net_amount DESCENDING
      INTO TABLE @DATA(lt_approved).

    out->write( data = lt_approved name = 'Pedidos APPROVED (ABAP Cloud)' ).

    " 2. Cálculo funcional REDUCE sobre resultados
    DATA(lv_total) = REDUCE decfloat34(
      INIT sum = 0
      FOR ls_ord IN lt_approved
      NEXT sum = sum + ls_ord-net_amount
    ).
    DATA(lv_vip) = me->calcular_margen_vip( iv_neto = lv_total ).
    out->write( |Total aprobado: { lv_total } EUR · Tarifa VIP (-15%): { lv_vip } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_cloud_classrun DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_margen_vip FOR TESTING.
ENDCLASS.

CLASS ltc_cloud_classrun IMPLEMENTATION.
  METHOD test_margen_vip.
    DATA(lo_cut) = NEW zcl_cloud_classrun_demo( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_margen_vip( iv_neto = 1000 )
      exp = 850
      msg = 'El cálculo VIP debe aplicar exactamente 15% de descuento'
    ).
  ENDMETHOD.
ENDCLASS.
`,
  },
  {
    id: 'modular-fugr-luw',
    name: 'z_modular_fugr_demo.abap',
    title: 'Módulos de Función (CALL FUNCTION) y LUW (COMMIT / ROLLBACK)',
    category: 'SQL Simulado',
    packageName: 'ZLAB_SALES',
    objectType: 'PROG',
    description: 'Demuestra FUNCTION / ENDFUNCTION, CALL FUNCTION con EXCEPTIONS (sy-subrc) y control transaccional COMMIT WORK / ROLLBACK WORK sobre BD sintética.',
    code: `REPORT z_modular_fugr_demo.
*----------------------------------------------------------------------*
* Ejemplo 12: CALL FUNCTION + EXCEPTIONS + LUW (COMMIT / ROLLBACK WORK)
* Reimplementación educativa clean-room (sin BAPIs propietarias de SAP).
*----------------------------------------------------------------------*

FUNCTION z_lab_validar_credito.
  IF iv_importe <= 0.
    RAISE importe_invalido.
  ENDIF.
  IF iv_importe > iv_limite.
    RAISE limite_excedido.
  ENDIF.
  ev_margen_libre = iv_limite - iv_importe.
  ev_estado = 'AUTORIZADO'.
ENDFUNCTION.

START-OF-SELECTION.
  DATA lv_margen TYPE p LENGTH 13 DECIMALS 2.
  DATA lv_estado TYPE string.

  " 1. Llamada válida a módulo de función Z_LAB_VALIDAR_CREDITO
  CALL FUNCTION 'Z_LAB_VALIDAR_CREDITO'
    EXPORTING
      iv_importe      = 12500
      iv_limite       = 50000
    IMPORTING
      ev_margen_libre = lv_margen
      ev_estado       = lv_estado
    EXCEPTIONS
      importe_invalido = 1
      limite_excedido  = 2
      OTHERS           = 3.

  cl_demo_output=>write( |Caso 1 -> sy-subrc={ sy-subrc } · Estado={ lv_estado } · Margen={ lv_margen } EUR| ).

  " 2. Llamada con excepción clásica capturada vía sy-subrc = 2
  CALL FUNCTION 'Z_LAB_VALIDAR_CREDITO'
    EXPORTING
      iv_importe      = 95000
      iv_limite       = 50000
    IMPORTING
      ev_margen_libre = lv_margen
      ev_estado       = lv_estado
    EXCEPTIONS
      importe_invalido = 1
      limite_excedido  = 2
      OTHERS           = 3.

  cl_demo_output=>write( |Caso 2 (exceso límite) -> sy-subrc={ sy-subrc } (esperado = 2)| ).

  " 3. Prueba transaccional LUW: INSERT + ROLLBACK WORK revierte el cambio
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_antes).
  DATA(ls_tmp) = VALUE #(
    order_id    = 'ORD-TEMP-LUW'
    customer_id = 'CUST-001'
    product_id  = 'PRD-101'
    quantity    = 1
    net_amount  = 999
    currency    = 'EUR'
    status      = 'DRAFT'
    created_on  = sy-datum
  ).
  INSERT zlab_orders FROM ls_tmp.
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_durante).
  ROLLBACK WORK.
  SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_despues).

  cl_demo_output=>write( |LUW sintética -> Antes: { lv_antes } · Tras INSERT: { lv_durante } · Tras ROLLBACK WORK: { lv_despues }| ).
  cl_demo_output=>display( ).
  MESSAGE 'Validación de CALL FUNCTION y ROLLBACK WORK completada con éxito.' TYPE 'S'.
`,
  },
  {
    id: 'demo-rap-auth-trace',
    name: 'z_demo_rap_auth_trace.abap',
    title: 'RAP EML + SE91 + PFCG + Traza ST05/SAT',
    category: 'REST / OData',
    packageName: 'ZLAB_SALES',
    objectType: 'PROG',
    description:
      'Demostración integral de las capacidades educativas equivalentes a ABAP Trial: clases de mensajes SE91 (MESSAGE ID), autorizaciones PFCG/SU53 (AUTHORITY-CHECK), operaciones RAP EML (READ/MODIFY/COMMIT ENTITIES) y trazas ST05/SAT.',
    code: `REPORT z_demo_rap_auth_trace.
* =========================================================================
* OpenABAP Lab — Demo RAP EML + Mensajes SE91 + PFCG/SU53 + Traza ST05/SAT
* Cambia tu perfil activo en Workbench -> Autorizaciones (PFCG / SU53)
* y vuelve a pulsar Ejecutar (F8) para ver el cambio de sy-subrc en vivo.
* =========================================================================

FORM log_banner USING iv_title TYPE string.
  cl_demo_output=>write( |--- { iv_title } ---| ).
ENDFORM.

PERFORM log_banner USING '1. AUTORIZACIONES SIMULADAS (AUTHORITY-CHECK / SU53)'.

AUTHORITY-CHECK OBJECT 'ZLAB_ORD'
  ID 'ACTVT' FIELD '01'
  ID 'COUNTRY' FIELD 'ES'.
DATA(lv_subrc_create) = sy-subrc.

IF lv_subrc_create = 0.
  cl_demo_output=>write( 'Crear pedido en ES (ACTVT=01): AUTORIZADO (sy-subrc = 0)' ).
ELSE.
  MESSAGE ID 'ZLAB_MSG' TYPE 'W' NUMBER '002' WITH 'ZLAB_ORD' '01' 'ES' INTO DATA(lv_auth_warn).
  cl_demo_output=>write( |Crear pedido en ES: DENEGADO (sy-subrc = { lv_subrc_create }) -> { lv_auth_warn }| ).
ENDIF.

AUTHORITY-CHECK OBJECT 'ZLAB_ORD'
  ID 'ACTVT' FIELD '06'
  ID 'COUNTRY' FIELD 'DE'.
cl_demo_output=>write( |Borrar pedido en DE (ACTVT=06): sy-subrc = { sy-subrc } (consulta pestaña Traza ST05/SAT/SU53)| ).

PERFORM log_banner USING '2. CLASE DE MENSAJES SE91 (ZLAB_MSG)'.
MESSAGE ID 'ZLAB_MSG' TYPE 'S' NUMBER '001' WITH 'ORD-EML-01' '1450' 'EUR' INTO DATA(lv_msg_txt).
cl_demo_output=>write( |Plantilla SE91 resuelta: { lv_msg_txt }| ).

PERFORM log_banner USING '3. RAP EML (CREATE + VALIDACIÓN + ACTION approveOrder + READ)'.

* A) Intentar crear pedido con importe negativo -> bloqueado por validation validateAmount
DATA(lt_invalid) = VALUE #( ( order_id = 'ORD-BAD-01' customer_id = 'CUST-001' net_amount = -50 currency = 'EUR' ) ).
MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  CREATE WITH lt_invalid
  FAILED DATA(lt_failed_val)
  REPORTED DATA(lt_reported_val).

cl_demo_output=>write( |Validación BDEF validateAmount -> fallidos: { lines( lt_failed_val ) }| ).
LOOP AT lt_reported_val INTO DATA(ls_rep).
  cl_demo_output=>write( |  [REPORTED { ls_rep-severity }] { ls_rep-message }| ).
ENDLOOP.

* B) Crear pedido válido y aprobarlo mediante la acción RAP approveOrder
DATA(lt_new_ord) = VALUE #( ( order_id = 'ORD-EML-01' customer_id = 'CUST-001' product_id = 'PRD-101' quantity = 2 net_amount = 1450 currency = 'EUR' status = 'PENDING' ) ).
MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  CREATE WITH lt_new_ord
  MAPPED DATA(lt_mapped)
  FAILED DATA(lt_failed).

MODIFY ENTITIES OF zlab_i_order_overview
  ENTITY Order
  EXECUTE approveOrder FROM VALUE #( ( order_id = 'ORD-EML-01' ) )
  RESULT DATA(lt_approved)
  REPORTED DATA(lt_rep_act).

COMMIT ENTITIES.

* C) Leer entidad con READ ENTITIES OF ...
READ ENTITIES OF zlab_i_order_overview
  ENTITY Order
  FIELDS ( order_id customer_id net_amount status )
  WITH VALUE #( ( order_id = 'ORD-EML-01' ) )
  RESULT DATA(lt_read_res).

LOOP AT lt_read_res INTO DATA(ls_ord).
  cl_demo_output=>write( |EML READ -> { ls_ord-order_id } \\| Cliente: { ls_ord-customer_id } \\| Importe: { ls_ord-net_amount } \\| Estado: { ls_ord-status }| ).
ENDLOOP.

PERFORM log_banner USING '4. CONSULTA SQL PARA TRAZA ST05 Y PERFILADOR SAT'.
SELECT status, COUNT( * ) AS total_rows, SUM( net_amount ) AS total_eur
  FROM zlab_orders
  GROUP BY status
  ORDER BY total_eur DESCENDING
  INTO TABLE @DATA(lt_stats).

LOOP AT lt_stats INTO DATA(ls_stat).
  cl_demo_output=>write( |  Estado { ls_stat-status }: { ls_stat-total_rows } pedidos · { ls_stat-total_eur } EUR| ).
ENDLOOP.
cl_demo_output=>display( ).

MESSAGE s004(zlab_msg) WITH 'ORD-EML-01' 'approveOrder'.
`,
  },
  ...AGORA_COURSE_OBJECTS,
];




