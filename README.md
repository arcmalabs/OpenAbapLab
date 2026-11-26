![OpenABAP Lab Logo](public/openui5/assets/openabap-lab-logo.png)

# OpenABAP Lab

**Laboratorio educativo abierto, gratuito y 100 % en el navegador para ABAP moderno, Open CDS, RAP y OpenUI5**  
*Open, free, 100% browser-based educational lab for modern ABAP, Open CDS, RAP, and OpenUI5*

[Español](#español) · [English](#english) · [Snapshots](#capturas-de-pantalla--application-snapshots) · [Apache-2.0](#licencia--license)

---

> **Aviso legal / Legal Notice:** OpenABAP Lab es un proyecto educativo independiente de código abierto (*clean-room*, licencia **Apache-2.0**). **No es SAP**, **no está afiliado ni avalado por SAP SE** y **no sustituye un sistema SAP licenciado**. / OpenABAP Lab is an independent open-source clean-room educational project (**Apache-2.0**). It is **not SAP**, is **not affiliated with or endorsed by SAP SE**, and **does not replace a licensed SAP system**.  
> **Autor / Author:** [Alberto Arce](https://www.linkedin.com/in/albertoarce)

---

## Español

**OpenABAP Lab** permite aprender, practicar y depurar sintaxis ABAP moderna, modelado de datos, servicios OData v4, RAP y Fiori Elements directamente desde el navegador — sin servidores, sin máquinas virtuales y con almacenamiento local aislado por alumno (`IndexedDB` + `localStorage`).

### Funcionalidades principales

#### 1. IDE Sandbox ABAP y Repositorio estilo SE80
- **Interfaz de escritorio en OpenUI5:** Barra de menú superior clásica (`Archivo`, `Edición`, `Ejecutar`, `Depurar`, `Ventana`, `Workbench`, `Ayuda`) diseñada para maximizar el área de código, compatible con múltiples temas de OpenUI5.
- **Navegador de repositorio SE80 (IndexedDB):** Organiza programas, clases, interfaces, includes y grupos de funciones (`PROG`, `CLAS`, `INTF`, `INCL`, `FUGR`) por paquetes (`$TMP`, `ZLAB_AGORA`, `ZLAB_CORE`, `ZLAB_SALES`, `ZLAB_CUSTOM`).
- **Itinerario formativo `ZLAB_AGORA`:** Colección progresiva de ejercicios prácticos desde nivel inicial hasta patrones avanzados.
- **Editor ABAP con Ace Editor:** Resaltado de sintaxis, formateador automático (*Pretty Printer*), análisis estático (*Clean ABAP Linter*) y gestión visual de puntos de interrupción en el margen.
- **Importación y exportación:** Soporta ficheros `.abap`, copias de seguridad `.json` y exportación **ZIP compatible con abapGit**.
- **Modo multipantalla sincronizado:** Permite abrir el editor, el panel de memoria, la pantalla/ALV, la consola, el depurador o cualquier módulo del Workbench en pestañas o ventanas independientes sincronizadas en tiempo real (`BroadcastChannel`).

#### 2. Depurador `/h`, Traza SQL `ST05` y Perfilador `SAT`
- **Depuración paso a paso (`/h`):** Coloca *breakpoints* manuales haciendo clic en el número de línea (o con `F9`) o mediante la sentencia `BREAK-POINT`. Avanza paso a paso (`F5`) o salta al siguiente punto de parada (`F8`).
- **Inspector de memoria en vivo:** Panel colapsable para inspeccionar variables escalares, estructuras, tablas internas y pila de llamadas en cada paso.
- **Análisis de rendimiento (`ST05` / `SAT` / `SU53`):** Registra sentencias Open SQL y EML ejecutadas, tiempos y reparto porcentual por método o subrutina, y auditoría de comprobaciones de autorización.

#### 3. Pantallas de selección, Listados clásicos y Open ALV
- **Pantallas dinámicas:** Soporte para `PARAMETERS`, `SELECT-OPTIONS`, eventos interactivos (`AT USER-COMMAND`, `SY-UCOMM`) y mensajes `SE91` (`MESSAGE ID ... NUMBER ... WITH ...`).
- **Listados y tablas Open ALV:** Emulación de listados clásicos (`WRITE`, `FORMAT COLOR`, `ULINE`, `SKIP`, `TOP-OF-PAGE`) y visor tabular **Open ALV** con exportación a CSV.
- **Pruebas unitarias (`ABAP Unit`):** Ejecución integrada de clases de test `FOR TESTING` con informe de aserciones aprobadas y fallidas.

#### 4. OpenABAP Workbench (100 % en el navegador)
- **Diccionario de Datos (`SE11` / `SE16N` / `SE91`):**
  - Creación y edición de tablas transparentes sintéticas `ZLAB_*` y mantenimiento de registros.
  - Gestión de **Dominios** con valores fijos, **Elementos de Datos** con etiquetas de interfaz y **Clases de Mensajes** (`ZLAB_MSG`).
- **Vistas Open CDS (DDL):** Definición, previsualización y activación de vistas declarativas con `INNER JOIN`, `LEFT JOIN`, `CASE`, `WHERE`, `GROUP BY` y agregaciones (`COUNT`, `SUM`, `AVG`), consumibles desde `SELECT` en ABAP y desde OData v4.
- **RAP Behavior Definitions (`BDEF`) y EML:** Edición y activación de comportamientos (`create`, `update`, `delete`, `action`, `validation`) y ejecución desde código ABAP mediante `READ ENTITIES`, `MODIFY ENTITIES`, `COMMIT ENTITIES` y `ROLLBACK ENTITIES`.
- **Fiori Elements (*List Report* + *Object Page*) y OData v4:** Previsualización interactiva con filtros, KPIs, insignias semánticas, página de detalle (*Object Page*) y acciones RAP en vivo, además de cliente OData v4 con `$filter`, `$orderby`, `$top`, `$count`, `$search` y documento `$metadata` XML.
- **Autorizaciones simuladas (`PFCG` / `AUTHORITY-CHECK` / `SU53`):** Cambio de perfil activo (`Z_DEV_FULL`, `Z_SALES_CLERK`, `Z_DISPLAY_ONLY`), edición de objetos de autorización y registro `SU53` en directo.
- **Transport Organizer (`SE09`) y Control de Calidad:** Validación automática de Linter, ABAP Unit y vistas CDS antes de liberar y exportar órdenes reproducibles.

#### 5. Privacidad, seguridad y ejecución sin servidor
- **100 % cliente:** Cero backend y cero datos reales; todos los datos de ejemplo (`ZLAB_*`) son sintéticos y el progreso permanece en el navegador del usuario.
- **Gestión de cookies opcional (RGPD / LSSI-CE):** Banner de consentimiento explícito (*opt-in*) para Google Analytics 4 y aviso legal integrado en *Acerca de*.

### Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `F8` | Ejecutar programa / Continuar hasta el siguiente breakpoint |
| `F9` | Activar o desactivar breakpoint en la línea actual |
| `F5` | Avanzar un paso en el depurador `/h` |
| `Ctrl + S` / `Cmd + S` | Guardar el objeto actual en IndexedDB |

### Puesta en marcha rápida

- **Servidor estático local (sin Node.js):**
  ```bash
  python3 -m http.server 8080 --directory public/openui5
  ```
- **GitHub Pages (despliegue automático):** Activa **Settings → Pages → Source: GitHub Actions** en la rama `main` (el workflow `.github/workflows/deploy-github-pages.yml` compila el motor ABAP y publica `public/openui5/`). Opcionalmente, define la variable `GA_MEASUREMENT_ID` (`G-XXXXXXXXXX`) en **Actions → Variables** si deseas activar Google Analytics 4.
- **Recompilar el motor ABAP TypeScript** (si editas `lib/abap/*.ts`):
  ```bash
  npm run build:runtime
  ```

---

## English

**OpenABAP Lab** lets you learn, practice, and debug modern ABAP syntax, data modeling, OData v4 services, RAP, and Fiori Elements directly in your browser — with zero servers, zero virtual machines, and isolated per-student local persistence (`IndexedDB` + `localStorage`).

### Key Features

#### 1. ABAP Sandbox IDE & SE80-Style Repository
- **Desktop-style OpenUI5 Workspace:** Classic top menu bar (`File`, `Edit`, `Run`, `Debug`, `Window`, `Workbench`, `Help`) built to maximize code space, supporting multiple OpenUI5 themes.
- **SE80 Repository Browser (IndexedDB):** Organizes programs, classes, interfaces, includes, and function groups (`PROG`, `CLAS`, `INTF`, `INCL`, `FUGR`) by package (`$TMP`, `ZLAB_AGORA`, `ZLAB_CORE`, `ZLAB_SALES`, `ZLAB_CUSTOM`).
- **`ZLAB_AGORA` Learning Path:** Progressive curriculum of hands-on ABAP exercises from beginner fundamentals to advanced patterns.
- **Ace-Powered ABAP Editor:** Syntax highlighting, automatic formatting (*Pretty Printer*), static code analysis (*Clean ABAP Linter*), and click-to-toggle gutter breakpoints.
- **Import & Export:** Supports `.abap` source files, `.json` workspace backups, and **abapGit-compatible ZIP** export.
- **Synchronized Multi-Window Mode:** Detach the source editor, memory inspector, screen/ALV output, console, debugger, or any Workbench tool into separate browser tabs synced in real time (`BroadcastChannel`).

#### 2. `/h` Interactive Debugger, `ST05` SQL Trace & `SAT` Profiler
- **Step-by-Step Debugging (`/h`):** Set breakpoints directly in the editor gutter (`F9`) or via `BREAK-POINT`. Step line by line (`F5`) or resume to the next breakpoint (`F8`).
- **Live Memory Inspector:** Collapsible side panel displaying scalar variables, structures, internal tables, and the call stack at every step.
- **Performance & Security Traces (`ST05` / `SAT` / `SU53`):** Captures executed Open SQL and EML statements, execution time breakdown by method/subroutine, and authorization check traces.

#### 3. Selection Screens, Classical Lists & Open ALV
- **Interactive Screens:** Supports `PARAMETERS`, `SELECT-OPTIONS`, interactive commands (`AT USER-COMMAND`, `SY-UCOMM`), and `SE91` messages (`MESSAGE ID ... NUMBER ... WITH ...`).
- **Classical Lists & Open ALV:** Clean-room rendering for `WRITE`, `FORMAT COLOR`, `ULINE`, `SKIP`, and `TOP-OF-PAGE`, plus an interactive **Open ALV** grid with CSV export.
- **Built-in `ABAP Unit` Runner:** Runs `FOR TESTING` test classes and reports passed/failed assertions immediately.

#### 4. OpenABAP Workbench (100% Client-Side)
- **Data Dictionary (`SE11` / `SE16N` / `SE91`):**
  - Create and maintain synthetic transparent tables (`ZLAB_*`) and table records.
  - Define **Domains** with fixed values, **Data Elements** with UI labels, and **Message Classes** (`ZLAB_MSG`).
- **Open CDS Views (DDL):** Write, preview, and activate declarative views featuring `INNER JOIN`, `LEFT JOIN`, `CASE`, `WHERE`, `GROUP BY`, and aggregations (`COUNT`, `SUM`, `AVG`), immediately queryable from ABAP `SELECT` and OData v4.
- **RAP Behavior Definitions (`BDEF`) & EML:** Edit and activate RAP behaviors (`create`, `update`, `delete`, `action`, `validation`) and invoke them from ABAP with `READ ENTITIES`, `MODIFY ENTITIES`, `COMMIT ENTITIES`, and `ROLLBACK ENTITIES`.
- **Fiori Elements (*List Report* + *Object Page*) & OData v4:** Live preview with filters, KPIs, semantic status badges, Object Page detail view, and executable RAP actions, plus an OData v4 explorer supporting `$filter`, `$orderby`, `$top`, `$count`, `$search`, and `$metadata` XML.
- **Simulated Authorizations (`PFCG` / `AUTHORITY-CHECK` / `SU53`):** Switch active user profiles (`Z_DEV_FULL`, `Z_SALES_CLERK`, `Z_DISPLAY_ONLY`), customize authorization objects, and inspect live `SU53` logs.
- **Transport Organizer (`SE09`) & Quality Gate:** Runs Linter, ABAP Unit, and CDS checks before releasing and exporting reproducible transport bundles.

#### 5. Privacy, Security & Serverless Architecture
- **100% Browser Execution:** Zero backend attack surface and zero real enterprise data; all fixtures (`ZLAB_*`) are synthetic and stay local to each user's browser.
- **Optional Cookie Consent (GDPR / Consent Mode v2):** Explicit opt-in banner for Google Analytics 4 and full legal disclaimer in the *About* dialog.

### Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `F8` | Run program / Continue to next breakpoint |
| `F9` | Toggle breakpoint on the current line |
| `F5` | Step into next line in `/h` debugger |
| `Ctrl + S` / `Cmd + S` | Save current object to IndexedDB |

### Quick Start

- **Run locally with any static HTTP server (no Node.js required):**
  ```bash
  python3 -m http.server 8080 --directory public/openui5
  ```
- **Deploy free on GitHub Pages:** Enable **Settings → Pages → Source: GitHub Actions** on `main` (`.github/workflows/deploy-github-pages.yml` builds the browser runtime and publishes `public/openui5/`). Optionally add `GA_MEASUREMENT_ID` (`G-XXXXXXXXXX`) under **Actions → Variables** to enable opt-in Google Analytics 4.
- **Rebuild the TypeScript ABAP browser runtime** (after editing `lib/abap/*.ts`):
  ```bash
  npm run build:runtime
  ```

---

## Capturas de pantalla / Application Snapshots

> _Guarda tus capturas en `docs/screenshots/` y quita las comillas invertidas (`` ` ``) de cada enlace de imagen para mostrarlas._  
> _Save your screenshots in `docs/screenshots/` and remove the backticks (`` ` ``) around each image link to display them._

### 1. IDE Sandbox ABAP y Repositorio SE80 / ABAP Sandbox IDE & SE80 Repository
_Vista principal con menú superior, árbol SE80 (`ZLAB_AGORA`), editor ABAP y salida Open ALV._  
_Main workspace showing top menu bar, SE80 tree (`ZLAB_AGORA`), ABAP editor, and Open ALV output._

`![OpenABAP Lab — IDE Sandbox](docs/screenshots/01-ide-sandbox.png)`

### 2. Depurador interactivo `/h`, Memoria y Traza `ST05`/`SAT` / Interactive `/h` Debugger, Memory & `ST05`/`SAT` Trace
_Ejecución detenida en breakpoint con inspección de variables en memoria y pestaña de trazas `ST05` / `SAT`._  
_Paused execution at a breakpoint with live memory inspector and `ST05` / `SAT` trace panel._

`![OpenABAP Lab — Debugger and Trace](docs/screenshots/02-debugger-trace.png)`

### 3. Workbench DDIC (`SE11`/`SE91`) y Vistas Open CDS / DDIC Workbench (`SE11`/`SE91`) & Open CDS Views
_Gestión de tablas `ZLAB_*`, dominios, elementos de datos, mensajes `SE91` y previsualización de vistas Open CDS._  
_`ZLAB_*` tables, domains, data elements, `SE91` message classes, and live Open CDS preview._

`![OpenABAP Lab — DDIC and Open CDS](docs/screenshots/03-workbench-ddic-cds.png)`

### 4. RAP (`BDEF`/EML), Fiori Elements y OData v4 / RAP (`BDEF`/EML), Fiori Elements & OData v4
_Behavior Definition, List Report + Object Page con acciones RAP y simulador OData v4._  
_Behavior Definition, List Report + Object Page with RAP actions, and OData v4 explorer._

`![OpenABAP Lab — RAP and Fiori Elements](docs/screenshots/04-rap-fiori-odata.png)`

### 5. Autorizaciones `PFCG`/`SU53` y Transportes `SE09` / `PFCG`/`SU53` Authorizations & `SE09` Transports
_Perfiles de autorización simulados, registro `SU53` y control de calidad antes de liberar transportes._  
_Simulated authorization profiles, `SU53` audit log, and transport release quality gate._

`![OpenABAP Lab — PFCG and Transports](docs/screenshots/05-pfcg-se09.png)`

---

## Licencia / License

Distribuido bajo licencia **Apache-2.0** / Licensed under **Apache-2.0**.  
Desarrollado por **Alberto Arce** ([LinkedIn](https://www.linkedin.com/in/albertoarce)).
