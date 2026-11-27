import type { SandboxFile } from './types';

export const AGORA_COURSE_OBJECTS: SandboxFile[] = [
  // =========================================================================
  // CURSO 1 · PRINCIPIANTE — FUNDAMENTOS DE ABAP
  // =========================================================================
  {
    id: 'ago-c1-01-variables-tipos',
    name: 'z_ago_c1_01_variables_tipos.abap',
    title: 'Curso 1 · L01: Variables, Constantes, Tipos y SY-*',
    category: 'Básico',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Principiante (Curso 1 · Lección 1): Declaración clásica y moderna (DATA inline), CONSTANTS, tipos elementales (i, p, string, abap_bool), aritmética y variables de sistema SY-*.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L01: Variables, Constantes, Tipos y SY-*
REPORT z_ago_c1_01_variables_tipos.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 01
* Tema: Variables, Constantes, Tipos Elementales y Variables de Sistema
*
* Objetivos de aprendizaje:
*   1) Declarar variables de forma clásica (DATA lv_x TYPE ...) y moderna
*      con inferencia de tipo (DATA(lv_y) = ...).
*   2) Usar CONSTANTS para valores inmutables (ej. tasa de IVA).
*   3) Realizar operaciones aritméticas y redondeo con round( ).
*   4) Consultar variables de sistema estándar: sy-datum, sy-uzeit, sy-uname.
*----------------------------------------------------------------------*

" 1. CONSTANTS: valores fijos que no cambian durante la ejecución
"    Nota SAP real: en TYPE p especifica siempre LENGTH y DECIMALS
"    (sin DECIMALS, SAP redondea a 0 decimales y pierde los céntimos).
CONSTANTS lc_tasa_iva TYPE p LENGTH 5 DECIMALS 2 VALUE 21.
CONSTANTS lc_moneda   TYPE string VALUE 'EUR'.

" 2. Declaración clásica de variables elementales (convención lv_ = local variable)
DATA lv_alumno   TYPE string VALUE 'Estudiante Agora'.
DATA lv_unidades TYPE i VALUE 4.
DATA lv_precio   TYPE p LENGTH 13 DECIMALS 2 VALUE 125.
DATA lv_activo   TYPE abap_bool VALUE abap_true.

" 3. Declaración inline moderna (ABAP 7.40+): el compilador infiere el tipo
DATA(lv_subtotal) = lv_unidades * lv_precio.
DATA(lv_iva)      = round( val = lv_subtotal * lc_tasa_iva / 100 dec = 2 ).
DATA(lv_total)    = lv_subtotal + lv_iva.

" 4. Salida en un REPORT real: usa cl_demo_output=>write( ) o WRITE /
"    (out->write( ) pertenece exclusivamente a clases ABAP Cloud IF_OO_ADT_CLASSRUN)
cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 01: VARIABLES Y TIPOS ===' ).
cl_demo_output=>write( |Alumno: { lv_alumno } · Matrícula activa: { lv_activo }| ).
cl_demo_output=>write( |Cálculo -> { lv_unidades } uds x { lv_precio } { lc_moneda } = { lv_subtotal } { lc_moneda }| ).
cl_demo_output=>write( |IVA ({ lc_tasa_iva }%): { lv_iva DECIMALS = 2 } { lc_moneda }| ).
cl_demo_output=>write( |Total factura: { lv_total DECIMALS = 2 } { lc_moneda }| ).

" 5. Variables de sistema (estructura SY disponible en todo programa ABAP)
cl_demo_output=>write( |Sistema -> Fecha: { sy-datum } · Hora: { sy-uzeit } · Usuario: { sy-uname }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade una constante lc_descuento = 10 (%) y calcula un nuevo campo
*   lv_total_dto restando el 10% sobre lv_subtotal antes de aplicar el IVA.
*----------------------------------------------------------------------*
`,
  },
  {
    id: 'ago-c1-02-strings-funciones',
    name: 'z_ago_c1_02_strings_funciones.abap',
    title: 'Curso 1 · L02: Cadenas, Templates y Funciones de Texto',
    category: 'Básico',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Principiante (Curso 1 · Lección 2): String templates |...|, funciones to_upper, to_lower, strlen, condense, substring, replace, reverse, contains y segment.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L02: Cadenas, Templates y Funciones de Texto
REPORT z_ago_c1_02_strings_funciones.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 02
* Tema: Manipulación de Cadenas de Texto y Funciones Integradas
*
* Objetivos de aprendizaje:
*   1) Construir cadenas dinámicas con String Templates |... { expr } ...|.
*   2) Limpiar y normalizar texto: condense( ), to_upper( ), to_lower( ).
*   3) Extraer, buscar y reemplazar fragmentos: substring( ), replace( ),
*      segment( ), contains( ) y reverse( ).
*----------------------------------------------------------------------*

DATA(lv_bruto) = '   abap   moderno   en   agora   '.
DATA(lv_limpio) = condense( val = lv_bruto ).

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 02: CADENAS Y FUNCIONES ===' ).
cl_demo_output=>write( |Texto original   : "{ lv_bruto }" (len={ strlen( lv_bruto ) })| ).
cl_demo_output=>write( |Tras condense( ) : "{ lv_limpio }" (len={ strlen( lv_limpio ) })| ).
cl_demo_output=>write( |Mayúsculas       : { to_upper( lv_limpio ) }| ).
cl_demo_output=>write( |Minúsculas       : { to_lower( lv_limpio ) }| ).

" Extracción por posición (base 0 en funciones modernas ABAP)
DATA(lv_codigo) = 'ES-2026-AGORA-001'.
DATA(lv_pais)   = substring( val = lv_codigo off = 0 len = 2 ).
DATA(lv_anio)   = substring( val = lv_codigo off = 3 len = 4 ).

" Extracción por delimitador con segment( )
DATA(lv_escuela) = segment( val = lv_codigo index = 3 sep = '-' ).
DATA(lv_numero)  = segment( val = lv_codigo index = 4 sep = '-' ).

cl_demo_output=>write( |Código analizado : { lv_codigo }| ).
cl_demo_output=>write( |  País={ lv_pais } · Año={ lv_anio } · Academia={ lv_escuela } · Nº={ lv_numero }| ).

" Búsqueda y sustitución
DATA(lv_actualizado) = replace( val = lv_codigo sub = '2026' with = '2027' ).
cl_demo_output=>write( |Código renovado  : { lv_actualizado }| ).

IF contains( val = lv_codigo sub = 'AGORA' ).
  cl_demo_output=>write( 'Verificación contains( ): el código pertenece a la academia AGORA.' ).
ENDIF.

cl_demo_output=>write( |Palabra invertida: { reverse( 'ABAP' ) }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Cambia lv_codigo a 'MX-2026-CLOUD-042' y verifica cómo cambian
*   automáticamente lv_pais, lv_escuela y el mensaje de contains( ).
*----------------------------------------------------------------------*
`,
  },
  {
    id: 'ago-c1-03-control-flujo',
    name: 'z_ago_c1_03_control_flujo.abap',
    title: 'Curso 1 · L03: Control de Flujo (IF, CASE, DO, WHILE, COND)',
    category: 'Básico',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Principiante (Curso 1 · Lección 3): Decisiones con IF/ELSEIF, CASE, expresiones COND/SWITCH y bucles DO/WHILE con sy-index, CONTINUE y EXIT.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L03: Control de Flujo (IF, CASE, DO, WHILE, COND)
REPORT z_ago_c1_03_control_flujo.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 03
* Tema: Estructuras de Control de Flujo y Expresiones Condicionales
*
* Objetivos de aprendizaje:
*   1) Evaluar condiciones con IF / ELSEIF / ELSE y CASE / WHEN.
*   2) Simplificar asignaciones usando COND #( ) y SWITCH #( ).
*   3) Iterar con DO ... TIMES y WHILE usando sy-index, CONTINUE y EXIT.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 03: CONTROL DE FLUJO ===' ).

" 1. IF / ELSEIF / ELSE clásico
DATA(lv_nota) = 86.
DATA lv_calificacion TYPE string.

IF lv_nota >= 90.
  lv_calificacion = 'Sobresaliente'.
ELSEIF lv_nota >= 75.
  lv_calificacion = 'Notable'.
ELSEIF lv_nota >= 50.
  lv_calificacion = 'Aprobado'.
ELSE.
  lv_calificacion = 'Necesita refuerzo'.
ENDIF.
cl_demo_output=>write( |Evaluación IF -> Nota: { lv_nota } => { lv_calificacion }| ).

" 2. Equivalente moderno en una sola expresión: COND
DATA(lv_badge) = COND string(
  WHEN lv_nota >= 90 THEN 'ORO'
  WHEN lv_nota >= 75 THEN 'PLATA'
  WHEN lv_nota >= 50 THEN 'BRONCE'
  ELSE 'EN_PROGRESO'
).
cl_demo_output=>write( |Insignia COND -> { lv_badge }| ).

" 3. CASE y SWITCH para valores discretos
DATA(lv_nivel_codigo) = 'B2'.
DATA(lv_ruta) = SWITCH string( lv_nivel_codigo
  WHEN 'A1' THEN 'Curso 1: Principiante'
  WHEN 'B1' THEN 'Curso 2: Intermedio'
  WHEN 'B2' THEN 'Curso 3: Avanzado OO'
  WHEN 'C1' THEN 'Curso 4: Experto ABAP Cloud'
  ELSE 'Nivel personalizado'
).
cl_demo_output=>write( |Itinerario SWITCH ({ lv_nivel_codigo }) -> { lv_ruta }| ).

" 4. Bucle DO ... TIMES con sy-index, CONTINUE (saltar pares) y EXIT
DATA(lv_suma_impares) = 0.
DO 10 TIMES.
  DATA(lv_resto) = sy-index MOD 2.
  IF lv_resto = 0.
    CONTINUE.
  ENDIF.
  lv_suma_impares += sy-index.
  IF sy-index = 7.
    cl_demo_output=>write( |Bucle DO detenido anticipadamente en sy-index={ sy-index } con EXIT.| ).
    EXIT.
  ENDIF.
ENDDO.
cl_demo_output=>write( |Suma acumulada de impares (1+3+5+7) = { lv_suma_impares }| ).

" 5. Bucle WHILE controlado por condición
DATA(lv_cuenta) = 3.
WHILE lv_cuenta > 0.
  cl_demo_output=>write( |Cuenta atrás WHILE: { lv_cuenta }...| ).
  lv_cuenta -= 1.
ENDWHILE.
cl_demo_output=>write( 'Despegue completado.' ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Quita el bloque IF sy-index = 7 ... EXIT para sumar todos los
*   impares del 1 al 10 y comprueba que el resultado pasa a ser 25.
*----------------------------------------------------------------------*
`,
  },
  {
    id: 'ago-c1-04-estructuras-tablas',
    name: 'z_ago_c1_04_estructuras_tablas.abap',
    title: 'Curso 1 · L04: Estructuras y Tablas Internas',
    category: 'Tablas',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Principiante (Curso 1 · Lección 4): Definición de TYPES, estructuras (ls_), tablas internas (lt_), VALUE #, APPEND, SORT, LOOP AT ... WHERE, READ TABLE y DELETE.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 1 · L04: Estructuras y Tablas Internas
REPORT z_ago_c1_04_estructuras_tablas.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 1 (PRINCIPIANTE) · LECCIÓN 04
* Tema: Estructuras (Work Areas) y Tablas Internas en Memoria
*
* Objetivos de aprendizaje:
*   1) Definir tipos estructurados (TYPES: BEGIN OF ... END OF) y tipos
*      de tabla (TYPES tt_* TYPE STANDARD TABLE OF ... WITH EMPTY KEY).
*   2) Poblar tablas internas con VALUE #( ) y APPEND.
*   3) Filtrar, ordenar, leer y eliminar filas con LOOP AT ... WHERE,
*      SORT, READ TABLE (revisando sy-subrc) y DELETE.
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_modulo_curso,
         codigo TYPE string,
         titulo TYPE string,
         nivel  TYPE string,
         horas  TYPE i,
       END OF ty_modulo_curso.

TYPES tt_modulos TYPE STANDARD TABLE OF ty_modulo_curso WITH EMPTY KEY.

" 1. Inicialización declarativa moderna con constructor VALUE
DATA(lt_modulos) = VALUE tt_modulos(
  ( codigo = 'M01' titulo = 'Sintaxis Base y Tipos'     nivel = 'BASICO'     horas = 6 )
  ( codigo = 'M02' titulo = 'Tablas Internas y SQL'     nivel = 'INTERMEDIO' horas = 10 )
  ( codigo = 'M03' titulo = 'ABAP Orientado a Objetos'  nivel = 'AVANZADO'   horas = 14 )
  ( codigo = 'M04' titulo = 'Borrador Obsoleto'         nivel = 'ARCHIVADO'  horas = 0 )
).

" 2. Añadir una fila dinámicamente con APPEND VALUE
APPEND VALUE ty_modulo_curso(
  codigo = 'M05'
  titulo = 'Open CDS y ABAP Cloud'
  nivel  = 'AVANZADO'
  horas  = 12
) TO lt_modulos.

" 3. Depurar registros obsoletos y ordenar por horas descendentes
DELETE lt_modulos WHERE horas = 0.
SORT lt_modulos BY horas DESCENDING.

cl_demo_output=>write( '=== CURSO 1 · LECCIÓN 04: TABLAS INTERNAS ===' ).
cl_demo_output=>write( |Catálogo activo ({ lines( lt_modulos ) } módulos):| ).

DATA(lv_total_horas) = 0.
LOOP AT lt_modulos INTO DATA(ls_mod).
  lv_total_horas += ls_mod-horas.
  cl_demo_output=>write( |  [{ sy-tabix }] { ls_mod-codigo } · { ls_mod-titulo } ({ ls_mod-nivel }) -> { ls_mod-horas }h| ).
ENDLOOP.
cl_demo_output=>write( |Duración total del itinerario: { lv_total_horas } horas| ).

" 4. Búsqueda puntual con READ TABLE y verificación obligatoria de sy-subrc
READ TABLE lt_modulos INTO DATA(ls_buscado) WITH KEY codigo = 'M03'.
IF sy-subrc = 0.
  cl_demo_output=>write( |READ TABLE OK (sy-subrc=0): encontrado "{ ls_buscado-titulo }" ({ ls_buscado-horas }h)| ).
ELSE.
  cl_demo_output=>write( |READ TABLE sin resultados (sy-subrc={ sy-subrc })| ).
ENDIF.

" 5. Recorrido filtrado con LOOP AT ... WHERE
cl_demo_output=>write( 'Módulos de nivel AVANZADO:' ).
LOOP AT lt_modulos INTO DATA(ls_adv) WHERE nivel = 'AVANZADO'.
  cl_demo_output=>write( |  * { ls_adv-codigo } - { ls_adv-titulo }| ).
ENDLOOP.
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade un módulo M06 de nivel 'INTERMEDIO' con 8 horas y calcula
*   las horas totales solo de los módulos que tengan horas >= 10.
*----------------------------------------------------------------------*
`,
  },

  // =========================================================================
  // CURSO 2 · INTERMEDIO — MODULARIZACIÓN, SQL, PANTALLAS R/3 Y DEPURACIÓN
  // =========================================================================
  {
    id: 'ago-c2-01-modularizacion',
    name: 'z_ago_c2_01_modularizacion.abap',
    title: 'Curso 2 · L01: Modularización (FORM y CALL FUNCTION)',
    category: 'Básico',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Intermedio (Curso 2 · Lección 1): Subrutinas FORM/PERFORM con USING/CHANGING y módulos de función FUNCTION/CALL FUNCTION con EXCEPTIONS y sy-subrc.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L01: Modularización (FORM y CALL FUNCTION)
REPORT z_ago_c2_01_modularizacion.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 01
* Tema: Modularización Clásica — Subrutinas FORM y Módulos de Función
*
* Objetivos de aprendizaje:
*   1) Reutilizar lógica con FORM ... USING / CHANGING y PERFORM.
*   2) Definir e invocar módulos FUNCTION con CALL FUNCTION.
*   3) Controlar errores clásicos mediante RAISE y EXCEPTIONS (sy-subrc).
*----------------------------------------------------------------------*

" 1. Subrutina local clásica (FORM / ENDFORM)
FORM calcular_precio_final
  USING    iv_base    TYPE decfloat34
           iv_dto_pct TYPE decfloat34
  CHANGING cv_final   TYPE decfloat34.
  DATA(lv_dto) = round( val = iv_base * iv_dto_pct / 100 dec = 2 ).
  cv_final = iv_base - lv_dto.
ENDFORM.

" 2. Módulo de función educativo con excepciones clásicas
FUNCTION z_ago_validar_cupo.
  IF iv_inscritos < 0 OR iv_capacidad <= 0.
    RAISE parametros_invalidos.
  ENDIF.
  IF iv_inscritos >= iv_capacidad.
    RAISE aula_completa.
  ENDIF.
  ev_plazas_libres = iv_capacidad - iv_inscritos.
  ev_estado = 'DISPONIBLE'.
ENDFUNCTION.

START-OF-SELECTION.
  cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 01: MODULARIZACIÓN ===' ).

  " Invocación de subrutina FORM
  DATA lv_matricula TYPE p LENGTH 13 DECIMALS 2 VALUE 0.
  PERFORM calcular_precio_final USING 600 15 CHANGING lv_matricula.
  cl_demo_output=>write( |PERFORM calcular_precio_final (600 EUR - 15%): { lv_matricula DECIMALS = 2 } EUR| ).

  " Caso A: CALL FUNCTION exitoso (sy-subrc = 0)
  DATA lv_libres TYPE i.
  DATA lv_estado TYPE string.

  CALL FUNCTION 'Z_AGO_VALIDAR_CUPO'
    EXPORTING
      iv_inscritos     = 18
      iv_capacidad     = 25
    IMPORTING
      ev_plazas_libres = lv_libres
      ev_estado        = lv_estado
    EXCEPTIONS
      parametros_invalidos = 1
      aula_completa        = 2
      OTHERS               = 3.

  cl_demo_output=>write( |CALL FUNCTION Caso A -> sy-subrc={ sy-subrc } · Estado={ lv_estado } · Libres={ lv_libres }| ).

  " Caso B: CALL FUNCTION con excepción clásica aula_completa (sy-subrc = 2)
  CALL FUNCTION 'Z_AGO_VALIDAR_CUPO'
    EXPORTING
      iv_inscritos     = 25
      iv_capacidad     = 25
    IMPORTING
      ev_plazas_libres = lv_libres
      ev_estado        = lv_estado
    EXCEPTIONS
      parametros_invalidos = 1
      aula_completa        = 2
      OTHERS               = 3.

  IF sy-subrc = 2.
    cl_demo_output=>write( 'CALL FUNCTION Caso B -> sy-subrc=2 capturado: el aula ha alcanzado su aforo máximo.' ).
  ENDIF.
  cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Añade un Caso C pasando iv_capacidad = 0 y comprueba que sy-subrc
*   devuelve 1 (parametros_invalidos).
*----------------------------------------------------------------------*
`,
  },
  {
    id: 'ago-c2-02-abap-sql-luw',
    name: 'z_ago_c2_02_abap_sql_luw.abap',
    title: 'Curso 2 · L02: ABAP SQL y Transacciones LUW',
    category: 'SQL Simulado',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Intermedio (Curso 2 · Lección 2): Consultas SELECT, SELECT SINGLE, COUNT(*), INSERT, UPDATE y control transaccional LUW (COMMIT WORK / ROLLBACK WORK) sobre tablas ZLAB_*.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L02: ABAP SQL y Transacciones LUW
REPORT z_ago_c2_02_abap_sql_luw.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 02
* Tema: ABAP SQL Moderno (@host variables) y Control Transaccional LUW
*
* Tablas sintéticas del laboratorio:
*   ZLAB_ORDERS, ZLAB_PRODUCTS, ZLAB_CUSTOMERS
*
* Objetivos de aprendizaje:
*   1) Consultar conjuntos con SELECT ... INTO TABLE @DATA(...) y variables
*      de host con prefijo @.
*   2) Usar SELECT SINGLE, ORDER BY, UP TO n ROWS y SELECT COUNT(*).
*   3) Modificar datos con INSERT/UPDATE y entender ROLLBACK WORK vs COMMIT WORK.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 02: ABAP SQL Y LUW ===' ).

" 1. SELECT con variable host (@lv_min_importe) y ordenación descendente
DATA(lv_min_importe) = 1500.
SELECT order_id, customer_id, net_amount, status
  FROM zlab_orders
  WHERE net_amount >= @lv_min_importe
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_grandes).

cl_demo_output=>write( |Pedidos >= { lv_min_importe } EUR: { sy-dbcnt } registros (sy-subrc={ sy-subrc })| ).
LOOP AT lt_grandes INTO DATA(ls_ord).
  cl_demo_output=>write( |  -> { ls_ord-order_id } · Cliente { ls_ord-customer_id } · { ls_ord-net_amount } EUR [{ ls_ord-status }]| ).
ENDLOOP.

" 2. SELECT SINGLE para recuperar un único registro por clave
SELECT SINGLE customer_id, company_name, country, tier
  FROM zlab_customers
  WHERE customer_id = 'CUST-001'
  INTO @DATA(ls_cliente).

IF sy-subrc = 0.
  cl_demo_output=>write( |SELECT SINGLE -> { ls_cliente-company_name } ({ ls_cliente-country }) · Tier: { ls_cliente-tier }| ).
ENDIF.

" 3. Práctica transaccional LUW: INSERT + UPDATE + ROLLBACK WORK
"    (mantiene la BD limpia al deshacer la operación de prueba)
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_antes).

DATA(ls_prueba) = VALUE #(
  order_id    = 'ORD-AGORA-99'
  customer_id = 'CUST-002'
  product_id  = 'PRD-102'
  quantity    = 3
  net_amount  = 2040
  currency    = 'EUR'
  status      = 'DRAFT'
  created_on  = sy-datum
).

INSERT zlab_orders FROM @ls_prueba.
UPDATE zlab_orders SET status = 'APPROVED' WHERE order_id = 'ORD-AGORA-99'.

SELECT SINGLE order_id, status, net_amount
  FROM zlab_orders
  WHERE order_id = 'ORD-AGORA-99'
  INTO @DATA(ls_verif).
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_durante).

cl_demo_output=>write( |Dentro de la LUW -> { ls_verif-order_id }={ ls_verif-status } · Total filas: { lv_total_durante }| ).

" Revertimos la transacción de práctica con ROLLBACK WORK
ROLLBACK WORK.
SELECT COUNT(*) FROM zlab_orders INTO @DATA(lv_total_despues).
cl_demo_output=>write( |Tras ROLLBACK WORK -> Antes: { lv_total_antes } · Durante: { lv_total_durante } · Después: { lv_total_despues }| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Consulta la tabla ZLAB_PRODUCTS filtrando category = 'HARDWARE' y
*   muestra los productos con stock < 50 ordenados por stock ascendente.
*----------------------------------------------------------------------*
`,
  },
  {
    id: 'ago-c2-03-seleccion-y-alv',
    name: 'z_ago_c2_03_seleccion_y_alv.abap',
    title: 'Curso 2 · L03: Pantalla de Selección, Eventos y Open ALV',
    category: 'Básico',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Intermedio (Curso 2 · Lección 3): Ciclo de eventos R/3 (INITIALIZATION, AT SELECTION-SCREEN, TOP-OF-PAGE, START-OF-SELECTION), PARAMETERS, SELECT-OPTIONS y Open ALV.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L03: Pantalla de Selección, Eventos y Open ALV
REPORT z_ago_c2_03_seleccion_y_alv.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 03
* Tema: Informes Clásicos — Pantalla de Selección, Eventos y Open ALV
*
* Cómo practicar:
*   Pulsa 'run' (F8) -> se abrirá la Pantalla de Selección (Dynpro 1000)
*   en la pestaña "Pantalla / ALV". Ajusta los filtros y pulsa Ejecutar.
*----------------------------------------------------------------------*

TABLES: zlab_products.

SELECTION-SCREEN BEGIN OF BLOCK b_filtros WITH FRAME TITLE 'Curso 2 · Filtros de Catálogo Sintético'.
  SELECT-OPTIONS: s_prod FOR zlab_products-product_id DEFAULT 'PRD-101' TO 'PRD-104'.
  PARAMETERS: p_cat   TYPE string DEFAULT 'HARDWARE',
              p_maxpr TYPE p LENGTH 13 DECIMALS 2 DEFAULT 1000 OBLIGATORY,
              p_alv   AS CHECKBOX DEFAULT 'X'.
SELECTION-SCREEN END OF BLOCK b_filtros.

INITIALIZATION.
  SET TITLEBAR 'Academia Agora — Informe Clásico de Catálogo y Open ALV'.
  SET PF-STATUS 'ZLAB_STANDARD'.

AT SELECTION-SCREEN.
  IF p_maxpr <= 0.
    MESSAGE 'El precio máximo debe ser mayor que cero.' TYPE 'E'.
  ENDIF.

TOP-OF-PAGE.
  FORMAT COLOR COL_HEADING INTENSIFIED ON.
  WRITE: / 'ACADEMIA ZLAB_AGORA · INFORME DE CATÁLOGO DE PRODUCTOS'.
  WRITE: / |Categoría: { p_cat } · Precio máx: { p_maxpr } EUR · Fecha: { sy-datum }|.
  FORMAT RESET.
  ULINE.

START-OF-SELECTION.
  DATA lt_productos TYPE STANDARD TABLE OF zlab_products.
  DATA lv_valor_inv TYPE p LENGTH 13 DECIMALS 2 VALUE 0.

  SELECT product_id, sku, name, category, unit_price, currency, stock
    FROM zlab_products
    WHERE product_id IN @s_prod
      AND unit_price <= @p_maxpr
    ORDER BY unit_price DESCENDING
    INTO TABLE @lt_productos.

  IF lines( lt_productos ) = 0.
    MESSAGE 'No hay productos que cumplan el criterio seleccionado.' TYPE 'W'.
    LEAVE LIST-PROCESSING.
  ENDIF.

  LOOP AT lt_productos INTO DATA(ls_prod).
    IF p_cat IS NOT INITIAL AND ls_prod-category <> p_cat.
      CONTINUE.
    ENDIF.
    DATA(lv_val_linea) = ls_prod-unit_price * ls_prod-stock.
    lv_valor_inv += lv_val_linea.
    IF ls_prod-stock < 40.
      FORMAT COLOR COL_NEGATIVE INTENSIFIED OFF.
    ELSE.
      FORMAT COLOR COL_POSITIVE INTENSIFIED OFF.
    ENDIF.
    WRITE: / |{ ls_prod-product_id } · { ls_prod-sku } · { ls_prod-name } · Precio: { ls_prod-unit_price } { ls_prod-currency } · Stock: { ls_prod-stock }|.
  ENDLOOP.

  FORMAT RESET.
  ULINE.
  FORMAT COLOR COL_TOTAL INTENSIFIED ON.
  WRITE: / |VALORACIÓN TOTAL DE INVENTARIO FILTRADO: { lv_valor_inv DECIMALS = 2 } EUR|.
  FORMAT RESET.

  IF p_alv = abap_true.
    DATA lo_alv TYPE REF TO cl_salv_table.
    cl_salv_table=>factory(
      IMPORTING r_salv_table = lo_alv
      CHANGING  t_table      = lt_productos
    ).
    lo_alv->get_display_settings( )->set_list_header( 'Open ALV — Catálogo Sintético ZLAB_PRODUCTS' ).
    lo_alv->get_functions( )->set_all( abap_true ).
    lo_alv->get_columns( )->set_optimize( abap_true ).
    lo_alv->display( ).
  ENDIF.

  MESSAGE |Informe generado con { lines( lt_productos ) } producto(s).| TYPE 'S'.
`,
  },
  {
    id: 'ago-c2-04-field-symbols-debug',
    name: 'z_ago_c2_04_field_symbols_debug.abap',
    title: 'Curso 2 · L04: FIELD-SYMBOLS y Taller de Depuración /h',
    category: 'Tablas',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Intermedio (Curso 2 · Lección 4): Modificación in-place sin copias con ASSIGNING FIELD-SYMBOL(<...>) y práctica guiada del depurador interactivo /h con BREAK-POINT.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 2 · L04: FIELD-SYMBOLS y Taller de Depuración /h
REPORT z_ago_c2_04_field_symbols_debug.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 2 (INTERMEDIO) · LECCIÓN 04
* Tema: FIELD-SYMBOLS en Tablas Internas y Depuración Interactiva (/h)
*
* Por qué usar FIELD-SYMBOLS:
*   - LOOP AT lt INTO ls copia cada fila en una estructura auxiliar.
*   - LOOP AT lt ASSIGNING FIELD-SYMBOL(<ls>) apunta directamente a la
*     fila en memoria: evita copias y modifica la tabla en caliente.
*
* Cómo practicar el depurador:
*   Pulsa 'run' (F8) o activa '/h Debug': el programa se detendrá en
*   BREAK-POINT. Usa F5 (paso) y observa el panel "Variables en Memoria".
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_evaluacion,
         alumno   TYPE string,
         teoria   TYPE p LENGTH 5 DECIMALS 2,
         practica TYPE p LENGTH 5 DECIMALS 2,
         media    TYPE p LENGTH 5 DECIMALS 2,
         apto     TYPE string,
       END OF ty_evaluacion.

TYPES tt_evaluaciones TYPE STANDARD TABLE OF ty_evaluacion WITH EMPTY KEY.

DATA(lt_clase) = VALUE tt_evaluaciones(
  ( alumno = 'Ana Gómez'    teoria = 80 practica = 92 )
  ( alumno = 'Carlos Ruiz'  teoria = 55 practica = 64 )
  ( alumno = 'Lucía Vidal'  teoria = 94 practica = 98 )
  ( alumno = 'Mateo Silva'  teoria = 40 practica = 50 )
).

cl_demo_output=>write( '=== CURSO 2 · LECCIÓN 04: FIELD-SYMBOLS Y DEBUG /h ===' ).

" Punto de interrupción didáctico: inspecciona LT_CLASE antes y durante el bucle
BREAK-POINT.

DATA(lv_aprobados) = 0.
LOOP AT lt_clase ASSIGNING FIELD-SYMBOL(<ls_eval>).
  <ls_eval>-media = round( val = ( <ls_eval>-teoria * 40 + <ls_eval>-practica * 60 ) / 100 dec = 2 ).
  IF <ls_eval>-media >= 60.
    <ls_eval>-apto = 'APTO'.
    lv_aprobados += 1.
  ELSE.
    <ls_eval>-apto = 'REVISAR'.
  ENDIF.
ENDLOOP.

" Comprobación: los cambios hechos a través de <ls_eval> quedaron guardados en lt_clase
LOOP AT lt_clase INTO DATA(ls_final).
  cl_demo_output=>write( |  [{ sy-tabix }] { ls_final-alumno } · Media ponderada: { ls_final-media DECIMALS = 2 } -> { ls_final-apto }| ).
ENDLOOP.
cl_demo_output=>write( |Resumen del grupo: { lv_aprobados } de { lines( lt_clase ) } alumnos aptos.| ).
cl_demo_output=>display( ).

*----------------------------------------------------------------------*
* RETO PRÁCTICO PARA EL ALUMNO:
*   Coloca un breakpoint manual haciendo clic en el número de línea del
*   cálculo de <ls_eval>-media y observa en memoria cómo cambia cada fila.
*----------------------------------------------------------------------*
`,
  },

  // =========================================================================
  // CURSO 3 · AVANZADO — ABAP ORIENTADO A OBJETOS, EXCEPCIONES Y ABAP UNIT
  // =========================================================================
  {
    id: 'ago-c3-01-interfaz',
    name: 'zif_ago_c3_estrategia.abap',
    title: 'Curso 3 · L01: Interfaces Globales (Diseño por Contrato)',
    category: 'OO y Tests',
    packageName: 'ZLAB_AGORA',
    objectType: 'INTF',
    description:
      'Avanzado (Curso 3 · Lección 1): Definición de una interfaz global INTF para desacoplar contratos de negocio e implementarla en múltiples clases.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: INTF
* @openabap-title: Curso 3 · L01: Interfaces Globales (Diseño por Contrato)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 01
* Objeto Global INTF: ZIF_AGO_C3_ESTRATEGIA
* Tema: Interfaces y Diseño por Contrato en ABAP Orientado a Objetos
*
* Objetivos de aprendizaje:
*   1) Declarar un contrato reutilizable (INTERFACE ... ENDINTERFACE)
*      sin acoplarlo a ninguna implementación concreta.
*   2) Implementar el contrato en clases concretas mediante INTERFACES.
*----------------------------------------------------------------------*

INTERFACE zif_ago_c3_estrategia.
  METHODS calcular_precio_neto
    IMPORTING iv_importe_bruto TYPE decfloat34
    RETURNING VALUE(rv_neto)   TYPE decfloat34.

  METHODS get_nombre_tarifa
    RETURNING VALUE(rv_nombre) TYPE string.
ENDINTERFACE.

" Demostración directa ejecutando una implementación local del contrato
CLASS lcl_tarifa_academica DEFINITION.
  PUBLIC SECTION.
    INTERFACES zif_ago_c3_estrategia.
    ALIASES calcular_precio_neto FOR zif_ago_c3_estrategia~calcular_precio_neto.
    ALIASES get_nombre_tarifa    FOR zif_ago_c3_estrategia~get_nombre_tarifa.
ENDCLASS.

CLASS lcl_tarifa_academica IMPLEMENTATION.
  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    rv_neto = round( val = iv_importe_bruto * 80 / 100 dec = 2 ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = 'Tarifa Académica (-20%)'.
  ENDMETHOD.
ENDCLASS.

DATA(lo_demo) = NEW lcl_tarifa_academica( ).
cl_demo_output=>write( '=== CURSO 3 · LECCIÓN 01: INTERFACES GLOBALES ===' ).
cl_demo_output=>write( |Contrato implementado: { lo_demo->get_nombre_tarifa( ) }| ).
cl_demo_output=>write( |Precio neto sobre 500 EUR: { lo_demo->calcular_precio_neto( iv_importe_bruto = 500 ) DECIMALS = 2 } EUR| ).
cl_demo_output=>display( ).
`,
  },
  {
    id: 'ago-c3-02-oo-herencia',
    name: 'zcl_ago_c3_oo_herencia.abap',
    title: 'Curso 3 · L02: Clases, Encapsulación, Herencia y Polimorfismo',
    category: 'OO y Tests',
    packageName: 'ZLAB_AGORA',
    objectType: 'CLAS',
    description:
      'Avanzado (Curso 3 · Lección 2): Clases globales con PUBLIC/PROTECTED/PRIVATE SECTION, constructor, herencia (INHERITING FROM), REDEFINITION y super->.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 3 · L02: Clases, Encapsulación, Herencia y Polimorfismo
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 02
* Objeto Global CLAS: ZCL_AGO_C3_OO_HERENCIA
* Tema: Clases, Visibilidad, Constructor, Herencia y Redefinición
*
* Objetivos de aprendizaje:
*   1) Encapsular estado en PROTECTED/PRIVATE SECTION (convención mv_*).
*   2) Inicializar objetos con METHODS constructor.
*   3) Extender comportamiento con INHERITING FROM, REDEFINITION y super->.
*   4) Implementar la interfaz global ZIF_AGO_C3_ESTRATEGIA del paquete.
*----------------------------------------------------------------------*

CLASS zcl_ago_c3_oo_herencia DEFINITION PUBLIC CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES zif_ago_c3_estrategia.
    INTERFACES if_oo_adt_classrun.
    ALIASES calcular_precio_neto FOR zif_ago_c3_estrategia~calcular_precio_neto.
    ALIASES get_nombre_tarifa    FOR zif_ago_c3_estrategia~get_nombre_tarifa.
    METHODS constructor
      IMPORTING iv_dto_pct TYPE decfloat34 DEFAULT 5.
  PROTECTED SECTION.
    DATA mv_dto_pct TYPE p LENGTH 5 DECIMALS 2.
ENDCLASS.

" Subclase que hereda de zcl_ago_c3_oo_herencia y redefine el cálculo
CLASS lcl_tarifa_vip DEFINITION INHERITING FROM zcl_ago_c3_oo_herencia.
  PUBLIC SECTION.
    METHODS constructor
      IMPORTING iv_dto_pct  TYPE decfloat34 DEFAULT 10
                iv_bono_vip TYPE decfloat34 DEFAULT 50.
    METHODS zif_ago_c3_estrategia~calcular_precio_neto REDEFINITION.
    METHODS zif_ago_c3_estrategia~get_nombre_tarifa    REDEFINITION.
  PRIVATE SECTION.
    DATA mv_bono_vip TYPE p LENGTH 13 DECIMALS 2.
ENDCLASS.

CLASS zcl_ago_c3_oo_herencia IMPLEMENTATION.
  METHOD constructor.
    me->mv_dto_pct = iv_dto_pct.
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    DATA(lv_dto) = iv_importe_bruto * me->mv_dto_pct / 100.
    rv_neto = round( val = iv_importe_bruto - lv_dto dec = 2 ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = |Tarifa Estándar (-{ me->mv_dto_pct }%)|.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 3 · LECCIÓN 02: ABAP OO Y HERENCIA ===' ).
    DATA(lo_base) = NEW zcl_ago_c3_oo_herencia( iv_dto_pct = 10 ).
    DATA(lo_vip)  = NEW lcl_tarifa_vip( iv_dto_pct = 10 iv_bono_vip = 50 ).

    out->write( |{ lo_base->get_nombre_tarifa( ) } sobre 1000 EUR -> { lo_base->calcular_precio_neto( iv_importe_bruto = 1000 ) DECIMALS = 2 } EUR| ).
    out->write( |{ lo_vip->get_nombre_tarifa( ) } sobre 1000 EUR -> { lo_vip->calcular_precio_neto( iv_importe_bruto = 1000 ) DECIMALS = 2 } EUR| ).
  ENDMETHOD.
ENDCLASS.

CLASS lcl_tarifa_vip IMPLEMENTATION.
  METHOD constructor.
    super->constructor( iv_dto_pct = iv_dto_pct ).
    me->mv_bono_vip = iv_bono_vip.
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~calcular_precio_neto.
    DATA(lv_tras_dto) = super->zif_ago_c3_estrategia~calcular_precio_neto( iv_importe_bruto = iv_importe_bruto ).
    rv_neto = COND decfloat34(
      WHEN lv_tras_dto > me->mv_bono_vip THEN lv_tras_dto - me->mv_bono_vip
      ELSE 0
    ).
  ENDMETHOD.

  METHOD zif_ago_c3_estrategia~get_nombre_tarifa.
    rv_nombre = |Tarifa VIP (-{ me->mv_dto_pct }% y bono -{ me->mv_bono_vip } EUR)|.
  ENDMETHOD.
ENDCLASS.
`,
  },
  {
    id: 'ago-c3-03-excepciones',
    name: 'z_ago_c3_03_excepciones.abap',
    title: 'Curso 3 · L03: Excepciones Basadas en Clases (TRY/CATCH/CLEANUP)',
    category: 'Excepciones',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Avanzado (Curso 3 · Lección 3): Creación de clases de excepción ZCX_* heredando de cx_static_check, propagación con RAISE EXCEPTION TYPE y bloques TRY/CATCH/CLEANUP.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 3 · L03: Excepciones Basadas en Clases (TRY/CATCH/CLEANUP)
REPORT z_ago_c3_03_excepciones.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 03
* Tema: Manejo Moderno de Excepciones Basadas en Clases (CX_*)
*
* Objetivos de aprendizaje:
*   1) Definir excepciones de dominio heredando de cx_static_check.
*   2) Lanzar excepciones tipadas con RAISE EXCEPTION TYPE ... EXPORTING.
*   3) Capturar errores específicos y generales en bloques TRY / CATCH /
*      CLEANUP y recuperar mensajes con lx_err->get_text( ).
*----------------------------------------------------------------------*

CLASS zcx_ago_stock DEFINITION INHERITING FROM cx_static_check.
  PUBLIC SECTION.
    DATA mv_sku TYPE string.
ENDCLASS.

CLASS lcl_gestor_almacen DEFINITION.
  PUBLIC SECTION.
    CLASS-METHODS reservar_stock
      IMPORTING iv_sku        TYPE string
                iv_disponible TYPE i
                iv_solicitado TYPE i
      RETURNING VALUE(rv_restante) TYPE i.
ENDCLASS.

CLASS lcl_gestor_almacen IMPLEMENTATION.
  METHOD reservar_stock.
    IF iv_solicitado <= 0.
      RAISE EXCEPTION TYPE zcx_ago_stock
        EXPORTING
          text = |Cantidad solicitada inválida ({ iv_solicitado }) para SKU { iv_sku }.|.
    ENDIF.

    IF iv_solicitado > iv_disponible.
      RAISE EXCEPTION TYPE zcx_ago_stock
        EXPORTING
          text = |Stock insuficiente en { iv_sku }: pedido { iv_solicitado } > disponible { iv_disponible }.|.
    ENDIF.

    rv_restante = iv_disponible - iv_solicitado.
  ENDMETHOD.
ENDCLASS.

cl_demo_output=>write( '=== CURSO 3 · LECCIÓN 03: EXCEPCIONES BASADAS EN CLASES ===' ).

" Caso 1: Reserva correcta
TRY.
    DATA(lv_queda) = lcl_gestor_almacen=>reservar_stock(
      iv_sku        = 'SENS-IND-01'
      iv_disponible = 85
      iv_solicitado = 20
    ).
    cl_demo_output=>write( |Caso 1 OK -> Reserva confirmada. Stock restante: { lv_queda } uds.| ).
  CATCH zcx_ago_stock INTO DATA(lx_ok).
    cl_demo_output=>write( |Error inesperado: { lx_ok->get_text( ) }| ).
ENDTRY.

" Caso 2: Error de negocio capturado con bloque CLEANUP
TRY.
    lcl_gestor_almacen=>reservar_stock(
      iv_sku        = 'VALV-CTRL-04'
      iv_disponible = 12
      iv_solicitado = 30
    ).
  CATCH zcx_ago_stock INTO DATA(lx_stock).
    cl_demo_output=>write( |Caso 2 capturado (ZCX_AGO_STOCK): { lx_stock->get_text( ) }| ).
  CLEANUP.
    cl_demo_output=>write( '  CLEANUP ejecutado: bloqueo temporal de inventario liberado.' ).
ENDTRY.

" Caso 3: Excepción estándar del kernel ABAP (división por cero)
TRY.
    DATA(lv_media) = 1000 / 0.
    cl_demo_output=>write( lv_media ).
  CATCH cx_sy_zerodivide INTO DATA(lx_zero).
    cl_demo_output=>write( |Caso 3 capturado (CX_SY_ZERODIVIDE): { lx_zero->get_text( ) }| ).
ENDTRY.
cl_demo_output=>display( ).
`,
  },
  {
    id: 'ago-c3-04-tdd-unit',
    name: 'zcl_ago_c3_tdd_unit.abap',
    title: 'Curso 3 · L04: Testing Profesional y TDD con ABAP Unit',
    category: 'OO y Tests',
    packageName: 'ZLAB_AGORA',
    objectType: 'CLAS',
    description:
      'Avanzado (Curso 3 · Lección 4): Pruebas unitarias automatizadas con FOR TESTING y cl_abap_unit_assert (assert_equals, assert_true, assert_false, assert_not_initial).',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 3 · L04: Testing Profesional y TDD con ABAP Unit
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 3 (AVANZADO) · LECCIÓN 04
* Objeto Global CLAS: ZCL_AGO_C3_TDD_UNIT
* Tema: Testing Automatizado y TDD con ABAP Unit
*
* Cómo practicar:
*   Pulsa el botón 'test' en la barra superior para lanzar la suite
*   ABAP Unit y consultar el informe detallado en la pestaña "Pruebas Unit".
*----------------------------------------------------------------------*

CLASS zcl_ago_c3_tdd_unit DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.
    METHODS es_codigo_valido
      IMPORTING iv_codigo       TYPE string
      RETURNING VALUE(rv_valid) TYPE abap_bool.

    METHODS calcular_envio
      IMPORTING iv_peso_kg      TYPE decfloat34
                iv_importe      TYPE decfloat34
      RETURNING VALUE(rv_coste) TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c3_tdd_unit IMPLEMENTATION.
  METHOD es_codigo_valido.
    DATA(lv_clean) = to_upper( condense( val = iv_codigo ) ).
    IF strlen( lv_clean ) >= 5 AND contains( val = lv_clean sub = 'ORD-' ).
      rv_valid = abap_true.
    ELSE.
      rv_valid = abap_false.
    ENDIF.
  ENDMETHOD.

  METHOD calcular_envio.
    " Envío gratuito para pedidos de importe >= 2000 EUR
    IF iv_importe >= 2000.
      rv_coste = 0.
      RETURN.
    ENDIF.
    rv_coste = round( val = 9 + ( iv_peso_kg * 2 ) dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 3 · LECCIÓN 04: ABAP UNIT (TDD) ===' ).
    out->write( |Envío 5 kg / 450 EUR  -> { me->calcular_envio( iv_peso_kg = 5 iv_importe = 450 ) } EUR| ).
    out->write( |Envío 12 kg / 2500 EUR -> { me->calcular_envio( iv_peso_kg = 12 iv_importe = 2500 ) } EUR (gratis)| ).
    out->write( 'Pulsa el botón "test" para ejecutar los 4 casos ABAP Unit.' ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Pruebas ABAP Unit (ejecuta con el botón "test") ---*
CLASS ltc_ago_tdd_suite DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_codigo_pedido_valido   FOR TESTING.
    METHODS test_codigo_pedido_invalido FOR TESTING.
    METHODS test_envio_estandar         FOR TESTING.
    METHODS test_envio_gratis_alto_imp  FOR TESTING.
ENDCLASS.

CLASS ltc_ago_tdd_suite IMPLEMENTATION.
  METHOD test_codigo_pedido_valido.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_true(
      act = lo_cut->es_codigo_valido( iv_codigo = 'ORD-1001' )
      msg = 'ORD-1001 debe considerarse un código válido'
    ).
  ENDMETHOD.

  METHOD test_codigo_pedido_invalido.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_false(
      act = lo_cut->es_codigo_valido( iv_codigo = 'ABC' )
      msg = 'ABC sin prefijo ORD- debe ser rechazado'
    ).
  ENDMETHOD.

  METHOD test_envio_estandar.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_envio( iv_peso_kg = 5 iv_importe = 450 )
      exp = 19
      msg = 'Envío estándar (9 + 5*2) debe ser 19 EUR'
    ).
  ENDMETHOD.

  METHOD test_envio_gratis_alto_imp.
    DATA(lo_cut) = NEW zcl_ago_c3_tdd_unit( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_envio( iv_peso_kg = 12 iv_importe = 2500 )
      exp = 0
      msg = 'Pedidos >= 2000 EUR deben tener portes gratuitos'
    ).
  ENDMETHOD.
ENDCLASS.
`,
  },

  // =========================================================================
  // CURSO 4 · EXPERTO — ABAP 7.40+ FUNCIONAL, OPEN CDS Y ABAP CLOUD
  // =========================================================================
  {
    id: 'ago-c4-01-expresiones-740',
    name: 'z_ago_c4_01_expresiones_740.abap',
    title: 'Curso 4 · L01: ABAP 7.40+ Funcional (FOR, REDUCE, GROUP BY)',
    category: 'Tablas',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Experto (Curso 4 · Lección 1): Expresiones funcionales modernas VALUE con FOR ... WHERE, agregaciones REDUCE y agrupación LOOP AT ... GROUP BY.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 4 · L01: ABAP 7.40+ Funcional (FOR, REDUCE, GROUP BY)
REPORT z_ago_c4_01_expresiones_740.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · LECCIÓN 01
* Tema: Programación Funcional en ABAP 7.40+ (FOR, REDUCE, GROUP BY)
*
* Objetivos de aprendizaje:
*   1) Transformar y filtrar tablas en una sola expresión con VALUE + FOR.
*   2) Calcular sumatorios y contadores sin bucles manuales usando REDUCE.
*   3) Agrupar registros por clave analítica con LOOP AT ... GROUP BY.
*----------------------------------------------------------------------*

TYPES: BEGIN OF ty_venta,
         region  TYPE string,
         cliente TYPE string,
         importe TYPE p LENGTH 13 DECIMALS 2,
         estado  TYPE string,
       END OF ty_venta.

TYPES tt_ventas TYPE STANDARD TABLE OF ty_venta WITH EMPTY KEY.

DATA(lt_ventas) = VALUE tt_ventas(
  ( region = 'EMEA' cliente = 'Norte S.A.'   importe = 3200 estado = 'CERRADA' )
  ( region = 'EMEA' cliente = 'Iberia Tech'  importe = 1850 estado = 'CERRADA' )
  ( region = 'LATAM' cliente = 'Andes Lab'   importe = 2700 estado = 'CERRADA' )
  ( region = 'LATAM' cliente = 'Delta Corp'  importe = 950  estado = 'ANULADA' )
  ( region = 'EMEA' cliente = 'Nordic Grid'  importe = 4100 estado = 'CERRADA' )
).

cl_demo_output=>write( '=== CURSO 4 · LECCIÓN 01: ABAP 7.40+ FUNCIONAL ===' ).

" 1. Proyección funcional con VALUE + FOR ... WHERE (solo ventas CERRADA)
DATA(lt_validas) = VALUE tt_ventas(
  FOR ls_v IN lt_ventas WHERE ( estado = 'CERRADA' )
  ( ls_v )
).
cl_demo_output=>write( |Ventas válidas (FOR ... WHERE): { lines( lt_validas ) } de { lines( lt_ventas ) }| ).

" 2. Agregación funcional con REDUCE (sin variables acumuladoras mutables)
DATA(lv_facturacion) = REDUCE decfloat34(
  INIT suma = 0
  FOR ls_ok IN lt_validas
  NEXT suma = suma + ls_ok-importe
).
DATA(lv_max_venta) = REDUCE decfloat34(
  INIT maxv = 0
  FOR ls_ok IN lt_validas
  NEXT maxv = nmax( val1 = maxv val2 = ls_ok-importe )
).
cl_demo_output=>write( |REDUCE Facturación total: { lv_facturacion DECIMALS = 2 } EUR · Venta máxima: { lv_max_venta DECIMALS = 2 } EUR| ).

" 3. Agrupación analítica por región con LOOP AT ... GROUP BY
cl_demo_output=>write( 'Desglose analítico por región (LOOP AT ... GROUP BY):' ).
LOOP AT lt_validas INTO DATA(ls_row)
  GROUP BY ( region = ls_row-region ) INTO DATA(ls_grupo).

  DATA(lv_sub_region) = 0.
  DATA(lv_num_ops) = 0.
  LOOP AT GROUP ls_grupo INTO DATA(ls_miembro).
    lv_sub_region += ls_miembro-importe.
    lv_num_ops += 1.
  ENDLOOP.

  cl_demo_output=>write( |  Región { ls_grupo-region }: { lv_num_ops } operaciones · Subtotal { lv_sub_region DECIMALS = 2 } EUR| ).
ENDLOOP.
cl_demo_output=>display( ).
`,
  },
  {
    id: 'ago-c4-02-open-cds-odata',
    name: 'z_ago_c4_02_open_cds_odata.abap',
    title: 'Curso 4 · L02: Open CDS Views, Analítica y Proyección OData v4',
    category: 'CDS y Clases',
    packageName: 'ZLAB_AGORA',
    objectType: 'PROG',
    description:
      'Experto (Curso 4 · Lección 2): Consumo de Open CDS View Entities del Workbench (ZLAB_I_ORDER_OVERVIEW y ZLAB_C_SALES_BY_COUNTRY) y preparación de respuestas OData v4.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: PROG
* @openabap-title: Curso 4 · L02: Open CDS Views, Analítica y Proyección OData v4
REPORT z_ago_c4_02_open_cds_odata.
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · LECCIÓN 02
* Tema: Code-to-Data con Open CDS Views y Proyección OData v4
*
* Consejos didácticos:
*   - Abre la sección "Workbench -> Vistas Open CDS" para ver el DDL
*     de ZLAB_I_ORDER_OVERVIEW y ZLAB_C_SALES_BY_COUNTRY.
*   - Abre "Workbench -> Service Bindings" para previsualizar el servicio
*     OData v4 generado sobre estas vistas.
*----------------------------------------------------------------------*

cl_demo_output=>write( '=== CURSO 4 · LECCIÓN 02: OPEN CDS VIEWS Y ODATA V4 ===' ).

" 1. Consumir la vista analítica agregada por país (JOIN + GROUP BY en CDS)
SELECT country, total_orders, total_units, total_revenue
  FROM zlab_c_sales_by_country
  ORDER BY total_revenue DESCENDING
  INTO TABLE @DATA(lt_paises).

cl_demo_output=>write( |1) Open CDS ZLAB_C_SALES_BY_COUNTRY -> { lines( lt_paises ) } países activos:| ).
LOOP AT lt_paises INTO DATA(ls_pais).
  cl_demo_output=>write( |   { ls_pais-country } · Pedidos: { ls_pais-total_orders } · Uds: { ls_pais-total_units } · Ingresos: { ls_pais-total_revenue DECIMALS = 2 } EUR| ).
ENDLOOP.

" 2. Consumir la vista compuesta con columnas calculadas (status_text, unit_avg)
SELECT order_id, company_name, country, customer_tier, net_amount, status_text, unit_avg
  FROM zlab_i_order_overview
  WHERE customer_tier = 'ENTERPRISE'
  ORDER BY net_amount DESCENDING
  INTO TABLE @DATA(lt_enterprise).

cl_demo_output=>write( |2) Open CDS ZLAB_I_ORDER_OVERVIEW (Tier ENTERPRISE): { lines( lt_enterprise ) } pedidos:| ).
LOOP AT lt_enterprise INTO DATA(ls_ent).
  cl_demo_output=>write( |   { ls_ent-order_id } · { ls_ent-company_name } ({ ls_ent-country }) · { ls_ent-status_text } · Medio/ud: { ls_ent-unit_avg DECIMALS = 2 } EUR| ).
ENDLOOP.

" 3. Proyección resumida estilo OASIS OData v4
DATA(lv_ent_total) = REDUCE decfloat34(
  INIT s = 0
  FOR ls_e IN lt_enterprise
  NEXT s = s + ls_e-net_amount
).
cl_demo_output=>write( |3) Payload OData v4 -> "@odata.count": { lines( lt_enterprise ) }, "enterpriseRevenueEur": { lv_ent_total DECIMALS = 2 }| ).
cl_demo_output=>display( ).
`,
  },
  {
    id: 'ago-c4-03-cloud-proyecto',
    name: 'zcl_ago_c4_cloud_proyecto.abap',
    title: 'Curso 4 · L03: Proyecto Final ABAP Cloud (IF_OO_ADT_CLASSRUN)',
    category: 'CDS y Clases',
    packageName: 'ZLAB_AGORA',
    objectType: 'CLAS',
    description:
      'Experto (Curso 4 · Lección 3): Proyecto integrador 100% Clean Core con IF_OO_ADT_CLASSRUN, consumo de Open CDS, lógica OO, excepciones tipadas y pruebas ABAP Unit.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 4 · L03: Proyecto Final ABAP Cloud (IF_OO_ADT_CLASSRUN)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 (EXPERTO) · PROYECTO FINAL
* Objeto Global CLAS: ZCL_AGO_C4_CLOUD_PROYECTO
* Tema: Arquitectura Clean Core / ABAP Cloud (IF_OO_ADT_CLASSRUN)
*
* Integra todos los conocimientos de los Cursos 1 al 4:
*   - Patrón ejecutable de consola ABAP Cloud (if_oo_adt_classrun~main)
*   - Consulta a Open CDS View Entity (ZLAB_I_PRODUCT_CATALOG)
*   - Programación funcional (REDUCE, COND, SWITCH)
*   - Validación con excepción tipada (ZCX_AGO_CLOUD_ERR)
*   - Suite de certificación ABAP Unit (pulsa "test" para validarla)
*----------------------------------------------------------------------*

CLASS zcx_ago_cloud_err DEFINITION INHERITING FROM cx_static_check.
ENDCLASS.

CLASS zcl_ago_c4_cloud_proyecto DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.

    METHODS clasificar_riesgo_stock
      IMPORTING iv_stock         TYPE i
      RETURNING VALUE(rv_riesgo) TYPE string.

    METHODS calcular_margen_objetivo
      IMPORTING iv_valor_inventario TYPE decfloat34
                iv_categoria        TYPE string
      RETURNING VALUE(rv_margen)    TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c4_cloud_proyecto IMPLEMENTATION.
  METHOD clasificar_riesgo_stock.
    IF iv_stock < 0.
      RAISE EXCEPTION TYPE zcx_ago_cloud_err
        EXPORTING
          text = 'El stock no puede ser negativo en el modelo Clean Core.'.
    ENDIF.

    rv_riesgo = COND string(
      WHEN iv_stock < 40  THEN 'CRITICO'
      WHEN iv_stock < 70  THEN 'MEDIO'
      ELSE 'OPTIMO'
    ).
  ENDMETHOD.

  METHOD calcular_margen_objetivo.
    DATA(lv_pct) = SWITCH decfloat34( iv_categoria
      WHEN 'HARDWARE'  THEN 22
      WHEN 'IOT'       THEN 30
      WHEN 'SERVICIOS' THEN 45
      ELSE 18
    ).
    rv_margen = round( val = iv_valor_inventario * lv_pct / 100 dec = 2 ).
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== ACADEMIA ZLAB_AGORA · PROYECTO FINAL ABAP CLOUD ===' ).

    " 1. Leer catálogo enriquecido desde Open CDS View ZLAB_I_PRODUCT_CATALOG
    SELECT product_id, sku, product_name, category, stock, inventory_value, stock_health
      FROM zlab_i_product_catalog
      ORDER BY inventory_value DESCENDING
      INTO TABLE @DATA(lt_catalogo).

    out->write( |Artículos evaluados desde Open CDS: { lines( lt_catalogo ) }| ).

    DATA(lv_margen_total) = 0.
    LOOP AT lt_catalogo INTO DATA(ls_art).
      DATA(lv_riesgo) = me->clasificar_riesgo_stock( iv_stock = ls_art-stock ).
      DATA(lv_margen) = me->calcular_margen_objetivo(
        iv_valor_inventario = ls_art-inventory_value
        iv_categoria        = ls_art-category
      ).
      lv_margen_total += lv_margen.
      out->write( |  { ls_art-sku } ({ ls_art-category }) · Valor: { ls_art-inventory_value } EUR · Margen est.: { lv_margen DECIMALS = 2 } EUR · Riesgo: { lv_riesgo }| ).
    ENDLOOP.

    DATA(lv_valor_total) = REDUCE decfloat34(
      INIT total = 0
      FOR ls_c IN lt_catalogo
      NEXT total = total + ls_c-inventory_value
    ).

    out->write( |Valor total inventario: { lv_valor_total DECIMALS = 2 } EUR · Margen proyectado: { lv_margen_total DECIMALS = 2 } EUR| ).
    out->write( '¡Enhorabuena! Siguiente paso: Curso 4 · L04 (Puente a SAP Real y Eclipse ADT).' ).
  ENDMETHOD.
ENDCLASS.

*--- Suite de Certificación ABAP Unit ---*
CLASS ltc_ago_proyecto_final DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_riesgo_critico FOR TESTING.
    METHODS test_riesgo_optimo  FOR TESTING.
    METHODS test_margen_iot     FOR TESTING.
ENDCLASS.

CLASS ltc_ago_proyecto_final IMPLEMENTATION.
  METHOD test_riesgo_critico.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->clasificar_riesgo_stock( iv_stock = 25 )
      exp = 'CRITICO'
      msg = 'Stock < 40 debe clasificarse como CRITICO'
    ).
  ENDMETHOD.

  METHOD test_riesgo_optimo.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->clasificar_riesgo_stock( iv_stock = 90 )
      exp = 'OPTIMO'
      msg = 'Stock >= 70 debe clasificarse como OPTIMO'
    ).
  ENDMETHOD.

  METHOD test_margen_iot.
    DATA(lo_cut) = NEW zcl_ago_c4_cloud_proyecto( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->calcular_margen_objetivo( iv_valor_inventario = 10000 iv_categoria = 'IOT' )
      exp = 3000
      msg = 'La categoría IOT debe aplicar 30% de margen objetivo'
    ).
  ENDMETHOD.
ENDCLASS.
`,
  },
  {
    id: 'ago-c4-04-puente-sap-real',
    name: 'zcl_ago_c4_puente_sap_real.abap',
    title: 'Curso 4 · L04: Puente a SAP Real y Eclipse ADT (Qué cambia mañana)',
    category: 'CDS y Clases',
    packageName: 'ZLAB_AGORA',
    objectType: 'CLAS',
    description:
      'Guía práctica de salto a un sistema SAP real: FOR ALL ENTRIES seguro (IS NOT INITIAL), precisión TYPE p LENGTH/DECIMALS, Eclipse ADT, MANDT/ALPHA, tablas HASHED/SORTED, RAP real y Clean Core.',
    code: `* @openabap-package: ZLAB_AGORA
* @openabap-type: CLAS
* @openabap-title: Curso 4 · L04: Puente a SAP Real y Eclipse ADT (Qué cambia mañana)
*----------------------------------------------------------------------*
* ACADEMIA ZLAB_AGORA — CURSO 4 · LECCIÓN 04 (PUENTE A SAP REAL)
* Objeto Global CLAS: ZCL_AGO_C4_PUENTE_SAP_REAL
*
* OpenABAP Lab es tu pista de entrenamiento de kilómetro cero, NO un
* sistema SAP real. Esta clase resume en código ejecutable los hábitos
* críticos que evitarán dumps y errores el primer día en un SAP real:
*   1) FOR ALL ENTRIES IN siempre protegido con IF lt_tab IS NOT INITIAL.
*   2) Importes con TYPE p LENGTH 13 DECIMALS 2 o TYPE decfloat34 (nunca
*      TYPE p a pelo, que en SAP real trunca a 0 decimales).
*   3) Separación real: IF_OO_ADT_CLASSRUN (out->write) en ABAP Cloud vs
*      cl_demo_output / WRITE en REPORTs clásicos.
*   4) Qué te encontrarás al abrir Eclipse ADT y S/4HANA en empresa.
*----------------------------------------------------------------------*

CLASS zcl_ago_c4_puente_sap_real DEFINITION PUBLIC FINAL CREATE PUBLIC.
  PUBLIC SECTION.
    INTERFACES if_oo_adt_classrun.

    TYPES ty_importe TYPE p LENGTH 13 DECIMALS 2.

    METHODS buscar_pedidos_por_tier
      IMPORTING iv_tier         TYPE string
      RETURNING VALUE(rv_total) TYPE decfloat34.
ENDCLASS.

CLASS zcl_ago_c4_puente_sap_real IMPLEMENTATION.
  METHOD buscar_pedidos_por_tier.
    SELECT customer_id
      FROM zlab_customers
      WHERE tier = @iv_tier
      INTO TABLE @DATA(lt_clientes).

    " REGLA DE ORO EN SAP REAL:
    " Si lt_clientes está vacía y ejecutas FOR ALL ENTRIES sin este IF,
    " SAP ignora el WHERE y lee TODA la tabla zlab_orders en producción.
    IF lt_clientes IS NOT INITIAL.
      SELECT order_id, customer_id, net_amount
        FROM zlab_orders
        FOR ALL ENTRIES IN @lt_clientes
        WHERE customer_id = @lt_clientes-customer_id
        INTO TABLE @DATA(lt_pedidos).

      rv_total = REDUCE decfloat34(
        INIT s = 0
        FOR ls_p IN lt_pedidos
        NEXT s = s + ls_p-net_amount
      ).
    ELSE.
      rv_total = 0.
    ENDIF.
  ENDMETHOD.

  METHOD if_oo_adt_classrun~main.
    out->write( '=== CURSO 4 · L04: PUENTE A SAP REAL Y ECLIPSE ADT ===' ).

    DATA(lv_ent)   = me->buscar_pedidos_por_tier( iv_tier = 'ENTERPRISE' ).
    DATA(lv_vacio) = me->buscar_pedidos_por_tier( iv_tier = 'INEXISTENTE' ).

    out->write( |1) FOR ALL ENTRIES protegido -> ENTERPRISE: { lv_ent DECIMALS = 2 } EUR · INEXISTENTE: { lv_vacio DECIMALS = 2 } EUR| ).

    DATA lv_precio_seguro TYPE p LENGTH 13 DECIMALS 2 VALUE 125.
    DATA(lv_con_iva) = round( val = lv_precio_seguro * 121 / 100 dec = 2 ).
    out->write( |2) Precisión decimal explícita (TYPE p LENGTH 13 DECIMALS 2): { lv_precio_seguro } -> con IVA { lv_con_iva DECIMALS = 2 } EUR| ).

    out->write( '--- CHECKLIST AL DAR EL SALTO A TU PRIMER PROYECTO SAP REAL ---' ).
    out->write( '  [ADT]  Aprende Eclipse ADT: Ctrl+Shift+A (abrir objeto), Ctrl+1 (quick-fix), Ctrl+Shift+G (where-used).' ).
    out->write( '  [DDIC] En SAP real los tipos son estrictos: MANDT, ceros a la izquierda (ALPHA), fechas DATS y DECIMALS.' ).
    out->write( '  [ITAB] Usa HASHED/SORTED TABLE con claves reales (evita bucles O(N^2) y BINARY SEARCH sin SORT).' ).
    out->write( '  [RAP]  Aquí BDEF/EML es simulación guiada; en S/4HANA escribirás Behavior Pools (zbp_*), drafts y projections.' ).
    out->write( '  [CORE] Clean Core real = usar Released APIs (SAP Business Accelerator Hub), no solo evitar WRITE/PERFORM.' ).
    out->write( '  [OPS]  Domina ST22 (dumps), ST05 real (plan HANA), SM37 (jobs), SM12 (bloqueos) y leer código legacy.' ).
  ENDMETHOD.
ENDCLASS.

CLASS ltc_puente_sap_real DEFINITION FOR TESTING.
  PRIVATE SECTION.
    METHODS test_tier_existente   FOR TESTING.
    METHODS test_tier_inexistente FOR TESTING.
ENDCLASS.

CLASS ltc_puente_sap_real IMPLEMENTATION.
  METHOD test_tier_existente.
    DATA(lo_cut) = NEW zcl_ago_c4_puente_sap_real( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->buscar_pedidos_por_tier( iv_tier = 'ENTERPRISE' )
      exp = 8280
      msg = 'Clientes ENTERPRISE deben sumar 8280 EUR (ORD-1001 + ORD-1003 + ORD-1004)'
    ).
  ENDMETHOD.

  METHOD test_tier_inexistente.
    DATA(lo_cut) = NEW zcl_ago_c4_puente_sap_real( ).
    cl_abap_unit_assert=>assert_equals(
      act = lo_cut->buscar_pedidos_por_tier( iv_tier = 'NO_EXISTE' )
      exp = 0
      msg = 'Con tabla driver vacía protegida por IS NOT INITIAL debe devolver 0 y no leer toda la tabla'
    ).
  ENDMETHOD.
ENDCLASS.
`,
  },
];
