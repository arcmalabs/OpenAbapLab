<p align="center">
  <img src="public/openui5/assets/openabap-lab-logo.png" alt="OpenABAP Lab Logo" width="300">
</p>


# OpenABAP Lab

**Aprende, practica y depura ABAP moderno, Open CDS, RAP y OpenUI5 directamente en tu navegador — abierto y sin servidores.**  
*Learn, practice, and debug modern ABAP, Open CDS, RAP, and OpenUI5 right in your browser — open-source, and 100% serverless.*

[Español](#español) · [English](#english) · [Capturas / Snapshots](#capturas-de-pantalla--application-snapshots) · [Licencia / License](#licencia--license)

---

> **Aviso legal / Legal Notice:** OpenABAP Lab es un proyecto educativo independiente de código abierto (*clean-room*, licencia **Apache-2.0**). **No es SAP**, **no está afiliado ni avalado por SAP SE** y **no sustituye un sistema SAP licenciado**. / OpenABAP Lab is an independent clean-room open-source educational project (**Apache-2.0**). It is **not SAP**, is **not affiliated with or endorsed by SAP SE**, and **does not replace a licensed SAP system**.  
> **Autor / Author:** [Alberto Arce](https://www.linkedin.com/in/albertoarce)

---

https://github.com/user-attachments/assets/42e7b0e9-ecab-4d50-a147-8bb430da6455

---
## Español

### ¿Por qué existe OpenABAP Lab?

Quien haya intentado aprender o enseñar ABAP sabe lo frustrante que puede ser empezar: cuentas trial que caducan cada 90 días, máquinas Docker que piden 32 GB de RAM o entornos de formación difíciles de mantener.

**OpenABAP Lab** nace para quitar toda esa fricción. Abre el navegador y en menos de un segundo tienes un laboratorio educativo completo para practicar desde **ABAP clásico (R/3)** hasta **ABAP moderno, Open CDS, RAP y Fiori Elements**, sin instalar nada, sin backend y guardando tu progreso de forma privada en tu propio navegador (`IndexedDB` + `localStorage`).

---

### Qué puedes hacer aquí

#### Escribir y organizar código como en SE80
- **Entorno OpenUI5 1.120 LTS** con barra de menús clásica, modo español/inglés, 6 temas visuales (claro, oscuro y alto contraste) y editor basado en Ace con formateador (*Pretty Printer*) y análisis estático (*Clean ABAP / Clean Core Linter*).
- **Repositorio SE80 local en `IndexedDB`:** organiza tus `PROG`, `CLAS`, `INTF`, `INCL` y `FUGR` por paquetes (`$TMP`, `ZLAB_AGORA`, `ZLAB_CORE`, `ZLAB_SALES`, `ZLAB_CUSTOM`).
- **29 ejemplos y cursos listos para ejecutar:** incluye el itinerario guiado **`ZLAB_AGORA`** (4 cursos, 16 lecciones progresivas de principiante a ABAP Cloud + lección puente hacia SAP real y Eclipse ADT) más 13 talleres avanzados.
- **Importación y exportación:** trabaja con `.abap`, copias `.json` o exporta tu paquete en **ZIP compatible con abapGit**.
- **Modo multipantalla:** abre el editor, la memoria, el depurador, la pantalla/ALV o cualquier vista del Workbench en pestañas separadas sincronizadas en vivo (`BroadcastChannel`).

#### Depurar paso a paso (`/h`) y analizar rendimiento
- **Depurador interactivo `/h`:** pon *breakpoints* en el margen (`F9`) o escribe `BREAK-POINT.` en el código y recorre la ejecución línea a línea (`F5`, `F6`, `F7`, `F8`).
- **Memoria en vivo y pila de llamadas:** inspecciona variables, estructuras, tablas internas y variables `SY-*` en cada paso.
- **Trazas educativas (`ST05` / `SAT` / `SU53`):** revisa las sentencias Open SQL y EML ejecutadas, los tiempos por método o subrutina y los chequeos de autorización.

#### Pantallas clásicas, Open ALV y pruebas unitarias
- **Pantallas de selección y listados:** soporte para `PARAMETERS`, `SELECT-OPTIONS`, eventos clásicos (`INITIALIZATION`, `AT SELECTION-SCREEN`, `START-OF-SELECTION`, `TOP-OF-PAGE`, `AT USER-COMMAND`), listados `WRITE`/`FORMAT COLOR` y mensajes `SE91`.
- **Open ALV (`cl_salv_table`)** interactivo con búsqueda y exportación a CSV.
- **ABAP Unit integrado:** ejecuta clases `FOR TESTING` y consulta al instante las aserciones aprobadas y fallidas.

#### OpenABAP Workbench (100 % en el navegador)
- **Diccionario de Datos (`SE11` / `SE16N` / `SE91`):** crea tablas sintéticas `ZLAB_*`, edita registros, define dominios con valores fijos, elementos de datos y clases de mensajes (`ZLAB_MSG`).
- **Open CDS Views (DDL):** escribe, previsualiza y activa vistas con `JOIN`, `CASE`, `WHERE`, `GROUP BY` y agregaciones (`COUNT`, `SUM`, `AVG`), listas para consultar desde ABAP y OData v4.
- **RAP (`BDEF`) y EML educativo:** define comportamientos (`create`, `update`, `delete`, acciones y validaciones) e invócalos desde ABAP con `READ`/`MODIFY`/`COMMIT`/`ROLLBACK ENTITIES`.
- **Fiori Elements y OData v4:** previsualiza un *List Report* + *Object Page* con filtros, KPIs y acciones RAP, y prueba consultas `$filter`, `$orderby`, `$top`, `$count`, `$search` y `$metadata` XML.
- **Autorizaciones (`PFCG` / `AUTHORITY-CHECK` / `SU53`):** cambia de perfil (`Z_DEV_FULL`, `Z_SALES_CLERK`, `Z_DISPLAY_ONLY`), ajusta objetos de autorización y revisa el log `SU53`.
- **Transportes (`SE09`) y Control de Calidad:** pasa validaciones de Linter, ABAP Unit y CDS (incluyendo tus propios objetos guardados en `IndexedDB`) antes de liberar y exportar órdenes reproducibles.

#### Documentación de arquitectura y despliegue estático integrada
Desde el menú **Plataforma** puedes consultar la matriz de compatibilidad *clean-room*, una comparativa honesta frente a SAP ABAP Trial (con límites claros y katas cargables en el Sandbox), el modelo de seguridad y las plantillas **IaC 100 % sin backend** (AWS S3 privado + CloudFront OAC en Terraform, `Dockerfile` estático con Nginx non-root y workflow de GitHub Pages).

---

### Arquitectura actual (100 % cliente, cero backend)

El proyecto está diseñado para ser lo más ligero y fácil de mantener posible: **no hay servidor Node.js, ni base de datos externa, ni dependencias de runtime en `npm`**.

```text
openabaplab/
├── lib/abap/                         # Motor ABAP, CDS, RAP, Linter, cursos y blueprintData.json
├── scripts/
│   └── build-abap-browser-runtime.mjs # Compila lib/abap/*.ts y regenera abapBrowserRuntime.js + initialData.js
├── tests/
│   └── openabap.test.mjs             # Suite automatizada (node:test) de motor, 29 ejemplos, katas, CDS, linter y ATC/SE09
├── public/openui5/                   # Aplicación estática completa (lista para desplegar)
│   ├── index.html & Component.js     # Arranque OpenUI5 1.120 LTS (ES/EN)
│   ├── view/ & controller/           # Vistas XML y controladores MVC
│   ├── model/                        # Runtime compilado, initialData generado, IndexedDB SE80, BroadcastChannel y GA4 opt-in
│   └── i18n/ & css/ & assets/        # Internacionalización, estilos y recursos
├── .github/workflows/
│   └── deploy-github-pages.yml       # Typecheck, build, tests automatizados, chequeo JS/XML y publicación en GitHub Pages
├── package.json                      # Solo TypeScript en devDependencies (0 dependencias de runtime)
└── tsconfig.json                     # Validación de tipos sobre lib/**/*.ts
```

- **Privacidad por diseño:** todos los datos (`ZLAB_*`) son sintéticos y nunca salen de tu navegador.
- **Cookies analíticas opcionales (RGPD / Consent Mode v2):** cuando configuras `GA_MEASUREMENT_ID` en GitHub Actions, el despliegue inyecta Google Consent Mode v2 en `<head>` con `analytics_storage: "denied"` por defecto (cero cookies ni `page_view` hasta que el usuario pulse «Aceptar» en el banner).

---

### Cómo probarlo en local

Solo necesitas servir la carpeta `public/openui5` como sitio estático:

```bash
# Opción 1 (con npm)
npm run serve

# Opción 2 (directamente con Python, sin instalar nada)
python3 -m http.server 8080 --directory public/openui5
```

Después abre **http://localhost:8080** en tu navegador.

#### Si editas el motor TypeScript (`lib/abap/*.ts`) o los metadatos (`blueprintData.json`)

Instala `typescript` (única dependencia de desarrollo), valida tipos, regenera los artefactos del navegador (`abapBrowserRuntime.js` e `initialData.js`) y pasa la suite de pruebas automatizadas:

```bash
npm install
npm run verify
# Equivale a: npm run typecheck && npm run build:runtime && npm test
```

#### Despliegue gratuito en GitHub Pages:
Activa **Settings → Pages → Source: GitHub Actions** en la rama `main`. El workflow [.github/workflows/deploy-github-pages.yml](.github/workflows/deploy-github-pages.yml) ejecuta `typecheck`, compila el motor y `initialData.js`, pasa `npm test`, valida los ficheros JS/XML de OpenUI5 y publica `public/openui5/` automáticamente. Si tienes curiosidad (como yo) por ver quien visita la herramienta debes activar GA4 *opt-in*, define `GA_MEASUREMENT_ID` (`G-XXXXXXXXXX`) en **Actions → Variables**.

---

### Atajos de teclado

| Atajo | Acción |
| --- | --- |
| `F8` / `Ctrl + Enter` | Ejecutar programa / Continuar hasta el siguiente *breakpoint* |
| `F9` | Poner o quitar *breakpoint* en la línea actual |
| `F5` / `F6` / `F7` | Depurador `/h`: Paso a paso (*Step Into* / *Over* / *Out*) |
| `Ctrl + S` / `Cmd + S` | Guardar el objeto actual en `IndexedDB` |
| `Esc` | Restaurar vista dividida si el panel de salida está maximizado |

---

### Fase 3 — Hoja de ruta y mejoras futuras (`TODO`)

OpenABAP Lab cubre hoy el «kilómetro cero» educativo para empezar en ABAP sin fricción, pero tiene limitaciones técnicas deliberadas y margen de evolución. Estas son las líneas abiertas para una **Fase 3 / v2**:

- [ ] **Evaluar `@abaplint/core` + `@abaplint/transpiler` para el motor v2:** sustituir o complementar el actual intérprete basado en patrones/regex por una gramática formal de ABAP que aporte tipado estático real, aritmética de fechas/horas (`TYPE d`/`t`), ceros a la izquierda (`TYPE n`), precisión empaquetada (`TYPE p DECIMALS`) y tablas `SORTED`/`HASHED` con validación real de claves únicas.
- [ ] **Modularizar el código fuente para facilitar contribuciones:** dividir el monolito [lib/abap/interpreter.ts](lib/abap/interpreter.ts) y los controladores grandes de OpenUI5 (`SandboxIde`, `AuxShell`, `Workbench`) en módulos pequeños y desacoplados con pruebas unitarias por módulo.
- [ ] **Modo 100 % offline / intranet cerrada:** ofrecer un build opcional que empaquete el runtime de OpenUI5 en local en lugar de depender del CDN público `sdk.openui5.org` para aulas sin acceso a Internet.
- [ ] **Depurador `/h` interactivo en vivo:** evolucionar de la traza determinista pregrabada (1.500 pasos) a una ejecución pausable con *Watchpoints* y modificación de variables en caliente.
- [ ] **Open CDS, OData v4 y RAP más ricos:** añadir asociaciones CDS (`association to`), parámetros, filtros OData v4 compuestos (`and`/`or`/`contains`, `$expand`, `$select`) y soporte educativo para clases *Behavior Handler* simples escritas por el alumno.
- [ ] **Ecosistema de katas comunitarias y modo aula:** permitir importar packs de ejercicios desde GitHub / `abapGit` y exportar resultados de ABAP Unit en JSON/CSV para docentes y *bootcamps*.

---

## English

### Why OpenABAP Lab?

Anyone who has tried learning or teaching ABAP knows how high the barrier to entry can be: trial accounts expiring every 90 days, 32 GB RAM Docker images, or heavy training systems that are hard to keep alive.

**OpenABAP Lab** removes that friction. Open your browser and within a second you have a complete educational lab covering everything from **classic R/3 ABAP** to **modern ABAP, Open CDS, RAP, and Fiori Elements** — zero install, zero backend, and private local persistence in your browser (`IndexedDB` + `localStorage`).

---

### What You Can Do

#### Code & Organize Like SE80
- **OpenUI5 1.120 LTS Workspace** with a classic top menu bar, full Spanish/English i18n, 6 themes (light, dark, high contrast), and an Ace-powered editor with *Pretty Printer* and *Clean ABAP / Clean Core Linter*.
- **Local SE80 Repository (`IndexedDB`):** organize `PROG`, `CLAS`, `INTF`, `INCL`, and `FUGR` objects across packages (`$TMP`, `ZLAB_AGORA`, `ZLAB_CORE`, `ZLAB_SALES`, `ZLAB_CUSTOM`).
- **29 Ready-to-Run Programs & Lessons:** includes the **`ZLAB_AGORA`** curriculum (4 courses, 16 hands-on lessons from beginner to ABAP Cloud + a bridge lesson to real SAP systems and Eclipse ADT) plus 13 advanced demos.
- **Import & Export:** work with `.abap` files, `.json` backups, or export an **abapGit-compatible ZIP**.
- **Synchronized Multi-Window Mode:** pop out the editor, memory inspector, debugger, screen/ALV, or Workbench modules into live-synced browser tabs (`BroadcastChannel`).

#### Step-by-Step `/h` Debugging & Traces
- **Interactive `/h` Debugger:** toggle gutter breakpoints (`F9`) or add `BREAK-POINT.` and step through code (`F5`, `F6`, `F7`, `F8`).
- **Live Memory & Call Stack:** inspect scalars, structures, internal tables, and `SY-*` system fields at every step.
- **Educational Traces (`ST05` / `SAT` / `SU53`):** inspect Open SQL and EML calls, performance breakdown per method/subroutine, and authorization checks.

#### Selection Screens, Open ALV & Unit Testing
- **Selection Screens & Classical Lists:** supports `PARAMETERS`, `SELECT-OPTIONS`, classic events (`INITIALIZATION`, `AT SELECTION-SCREEN`, `START-OF-SELECTION`, `TOP-OF-PAGE`, `AT USER-COMMAND`), `WRITE`/`FORMAT COLOR`, and `SE91` messages.
- **Interactive Open ALV (`cl_salv_table`)** with search and CSV export.
- **Built-in ABAP Unit:** run `FOR TESTING` classes with instant pass/fail assertion reports.

#### OpenABAP Workbench (100% Browser-Based)
- **Data Dictionary (`SE11` / `SE16N` / `SE91`):** create synthetic `ZLAB_*` transparent tables, maintain rows, define domains with fixed values, data elements, and message classes (`ZLAB_MSG`).
- **Open CDS Views (DDL):** edit, preview, and activate views with `JOIN`, `CASE`, `WHERE`, `GROUP BY`, and aggregations (`COUNT`, `SUM`, `AVG`), immediately queryable from ABAP and OData v4.
- **Educational RAP (`BDEF`) & EML:** configure behaviors (`create`, `update`, `delete`, actions, validations) and run `READ`/`MODIFY`/`COMMIT`/`ROLLBACK ENTITIES` directly from ABAP.
- **Fiori Elements & OData v4:** preview a *List Report* + *Object Page* with filters, KPIs, and live RAP actions, plus an OData v4 explorer (`$filter`, `$orderby`, `$top`, `$count`, `$search`, `$metadata` XML).
- **Simulated Authorizations (`PFCG` / `AUTHORITY-CHECK` / `SU53`):** switch profiles (`Z_DEV_FULL`, `Z_SALES_CLERK`, `Z_DISPLAY_ONLY`), edit authorization objects, and inspect live `SU53` logs.
- **Transport Organizer (`SE09`) & Quality Gate:** run Linter, ABAP Unit, and CDS checks (including your own custom objects saved in `IndexedDB`) before releasing reproducible transport bundles.

#### Built-In Architecture & Static Hosting Blueprints
Under the **Platform** menu you will find the honest clean-room compatibility matrix, a transparent comparison against SAP ABAP Trial (with explicit limits and runnable migration katas), security & risk docs, and **100% backend-free IaC templates** (AWS S3 + CloudFront OAC Terraform, static non-root Nginx `Dockerfile`, and GitHub Pages CI/CD).

---

### Current Architecture (100% Client-Side, Zero Backend)

OpenABAP Lab is intentionally minimal: **no Node.js server, no external database, and zero npm runtime dependencies**.

```text
openabaplab/
├── lib/abap/                         # Pure TypeScript ABAP, CDS, RAP, Linter, curriculum & blueprintData.json
├── scripts/
│   └── build-abap-browser-runtime.mjs # Compiles lib/abap/*.ts and regenerates abapBrowserRuntime.js + initialData.js
├── tests/
│   └── openabap.test.mjs             # Automated test suite (node:test) for engine, 29 examples, katas, CDS, linter & ATC/SE09
├── public/openui5/                   # Self-contained static app (ready to host anywhere)
│   ├── index.html & Component.js     # OpenUI5 1.120 LTS bootstrap (ES/EN)
│   ├── view/ & controller/           # XML views & MVC controllers
│   ├── model/                        # Compiled runtime, generated initialData, SE80 IndexedDB, BroadcastChannel & opt-in GA4
│   └── i18n/ & css/ & assets/        # Localization, styles, and static assets
├── .github/workflows/
│   └── deploy-github-pages.yml       # Automated typecheck, runtime build, test suite, JS/XML checks & GitHub Pages deployment
├── package.json                      # TypeScript only in devDependencies (0 runtime dependencies)
└── tsconfig.json                     # Strict TypeScript checking for lib/**/*.ts
```

- **Privacy by design:** all fixtures (`ZLAB_*`) are synthetic and stay inside your browser.
- **Optional analytics cookies (GDPR / Consent Mode v2):** when `GA_MEASUREMENT_ID` is configured in GitHub Actions, the Pages deploy injects Google Consent Mode v2 in `<head>` with `analytics_storage: "denied"` by default (zero cookies or `page_view` hits until the user explicitly accepts in the banner).

---

### Running Locally

Serve the `public/openui5` directory with any static HTTP server:

```bash
# Option 1 (npm script)
npm run serve

# Option 2 (Python, no Node.js required)
python3 -m http.server 8080 --directory public/openui5
```

Then open **http://localhost:8080** in your browser.

#### Rebuilding the TypeScript Engine (`lib/abap/*.ts`) or Blueprint Metadata

Install `typescript` (the sole dev dependency), typecheck, rebuild the browser artifacts (`abapBrowserRuntime.js` and `initialData.js`), and run the automated test suite:

```bash
npm install
npm run verify
# Equivalent to: npm run typecheck && npm run build:runtime && npm test
```

#### Free GitHub Pages Deployment
Enable **Settings → Pages → Source: GitHub Actions** on `main`. [.github/workflows/deploy-github-pages.yml](.github/workflows/deploy-github-pages.yml) runs `typecheck`, builds the runtime and `initialData.js`, executes `npm test`, checks OpenUI5 JS/XML syntax, and publishes `public/openui5/`. If you're curious (like me) about who visits the tool, you need to enable GA4 opt-in by setting `GA_MEASUREMENT_ID` (`G-XXXXXXXXXX`) under **Actions → Variables** for opt-in Google Analytics 4.

---

### Keyboard Shortcuts

| Shortcut | Action |
| --- | --- |
| `F8` / `Ctrl + Enter` | Run program / Continue to next breakpoint |
| `F9` | Toggle breakpoint on the current line |
| `F5` / `F6` / `F7` | `/h` Debugger: Step Into / Step Over / Step Out |
| `Ctrl + S` / `Cmd + S` | Save active object to `IndexedDB` |
| `Esc` | Restore split view when output panel is maximized |

---

### Phase 3 — Roadmap & Future Improvements (`TODO`)

OpenABAP Lab is built to remove "day-zero" friction for learners getting started with ABAP, while staying transparent about its current technical limits. These are the planned priorities for **Phase 3 / v2**:

- [ ] **Evaluate `@abaplint/core` + `@abaplint/transpiler` for a v2 engine:** replace or augment the current pattern/regex-based interpreter with a formal ABAP grammar delivering strict static typing, real calendar date/time arithmetic (`TYPE d`/`t`), leading-zero `TYPE n`, enforced `TYPE p DECIMALS`, and true `SORTED`/`HASHED` unique-key semantics.
- [ ] **Modularize large source files for easier open-source contributions:** split [lib/abap/interpreter.ts](lib/abap/interpreter.ts) and the large OpenUI5 controllers (`SandboxIde`, `AuxShell`, `Workbench`) into smaller, testable modules.
- [ ] **True 100% offline / air-gapped classroom mode:** provide an optional build that self-hosts the OpenUI5 runtime instead of loading from the public `sdk.openui5.org` CDN.
- [ ] **Live interactive `/h` debugger:** evolve from pre-recorded deterministic trace replay (1,500 steps) to suspendable execution with live variable editing and *Watchpoints*.
- [ ] **Richer Open CDS, OData v4 & RAP pedagogy:** support CDS associations (`association to`) and parameters, compound OData v4 `$filter` (`and`/`or`/`contains`, `$expand`, `$select`), and lightweight student-authored RAP behavior handler classes.
- [ ] **Community kata packs & classroom mode:** one-click import of exercise packs from GitHub / `abapGit` plus JSON/CSV export of ABAP Unit results for instructors and bootcamps.

---

## Capturas de pantalla / Application Snapshots

### 1. IDE Sandbox ABAP y Repositorio SE80 / ABAP Sandbox IDE & SE80 Repository
_Vista principal con menú superior, árbol SE80 (`ZLAB_AGORA`), editor ABAP y salida Open ALV._  
_Main workspace showing top menu bar, SE80 tree (`ZLAB_AGORA`), ABAP editor, and Open ALV output._

![OpenABAP Lab — IDE Sandbox](docs/screenshots/01-ide-sandbox.png)

### 2. Depurador interactivo `/h`, Memoria y Traza `ST05`/`SAT` / Interactive `/h` Debugger, Memory & `ST05`/`SAT` Trace
_Ejecución detenida en breakpoint con inspección de variables en memoria y pestaña de trazas `ST05` / `SAT`._  
_Paused execution at a breakpoint with live memory inspector and `ST05` / `SAT` trace panel._

![OpenABAP Lab — Debugger and Trace](docs/screenshots/02-debugger-trace.png)

### 3. Workbench DDIC (`SE11`/`SE91`) y Vistas Open CDS / DDIC Workbench (`SE11`/`SE91`) & Open CDS Views
_Gestión de tablas `ZLAB_*`, dominios, elementos de datos, mensajes `SE91` y previsualización de vistas Open CDS._  
_`ZLAB_*` tables, domains, data elements, `SE91` message classes, and live Open CDS preview._

![OpenABAP Lab — DDIC and Open CDS](docs/screenshots/03-workbench-ddic-cds.png)

### 4. RAP (`BDEF`/EML), Fiori Elements y OData v4 / RAP (`BDEF`/EML), Fiori Elements & OData v4
_Behavior Definition, List Report + Object Page con acciones RAP y simulador OData v4._  
_Behavior Definition, List Report + Object Page with RAP actions, and OData v4 explorer._

![OpenABAP Lab — RAP and Fiori Elements](docs/screenshots/04-rap-fiori-odata.png)

### 5. Autorizaciones `PFCG`/`SU53` y Transportes `SE09` / `PFCG`/`SU53` Authorizations & `SE09` Transports
_Perfiles de autorización simulados, registro `SU53` y control de calidad antes de liberar transportes._  
_Simulated authorization profiles, `SU53` audit log, and transport release quality gate._

![OpenABAP Lab — PFCG and Transports](docs/screenshots/05-pfcg-se09.png)

---

## Licencia / License

Distribuido bajo licencia **Apache-2.0** / Licensed under **Apache-2.0**.  
Desarrollado por **Alberto Arce** ([LinkedIn](https://www.linkedin.com/in/albertoarce)).
