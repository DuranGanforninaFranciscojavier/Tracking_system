# Tracking System v3.0

PWA modular *mobile-first* de captura diaria de baja fricción (HTML5, CSS3 y ES Modules nativos, sin *bundlers*) con sincronización bidireccional offline-first hacia Google Sheets vía `apps-script/Code.gs`.

> **Seguridad:** este repositorio público no contiene datos personales, IDs de hojas privadas ni credenciales. La URL `/exec` y `API_TOKEN` viven únicamente en **Propiedades del Script** y `localStorage`.

## Qué hay en `main` ahora (Entrega 1 completada)

La versión monolítica anterior (`Pulso v2.3`) queda intacta en la rama **`legacy-v2`** (`51026bd`). En **`main`** se está construyendo `v3.0` en 3 entregas para usarla a diario y continuar `L3`–`L6` después en una rama aparte (`next`/`feat/*`):

- **Entrega 1 (Completada — `TS-02` + `TS-03`):** núcleo puro completo (`L1` + `L2` + `Sección 7.0`), catálogos rescatados de `v2.3` (15 hábitos evolutivos, plantillas propuestas/libres/síntesis, factores en familias y 4 cuadrantes Russell/GEW), migrador `v2.x → v3.0`, `store.js` offline-first, `sync.js`, `apps-script/Code.gs` v3.0 (`43` columnas en `Fichas_Diarias` + `Pendientes A:I` intacto) y suite automática `tests/verify-core.mjs`.
- **Entrega 2 (Completada — `TS-04` + `TS-05`):** controles táctiles (`float-slider`, `nonlinear-slider`, `dual-range`, `header-bar`) y vistas `buenos-dias` (sueño zoom, hitos adaptativos, consola en vivo 4 ejes con tope Poka-Yoke, `Pendientes` y `Hábitos`) + `timeline` (barra 24h, bloques 4 capas y coactividades globales).
- **Entrega 3 (`TS-06` + `TS-07` + `TS-08`, siguiente):** vistas `emocional`, `ficha` (4 acordeones + inspector CSV/JSON/Raw) y `ajustes` (Drive, CRUD hábitos, plantillas, apariencia `16–20.5 px` y respaldo JSON).

Documentación del repositorio:
- [`ARCHITECTURE.md`](./ARCHITECTURE.md): constitución técnica, reconciliación `v2.3` → `v3.0` y contrato de 43 columnas.
- [`REPO_MAP.md`](./REPO_MAP.md): árbol completo, `wc -l` exacto y símbolos exportados.
- [`.agent/rules/tracking-system.md`](./.agent/rules/tracking-system.md): reglas obligatorias de ingeniería.

## Verificación y Ejecución Local

Validar el núcleo (sin dependencias externas, requiere Node 18+):

```bash
node tests/verify-core.mjs
```

Servir la PWA localmente (no requiere compilación):

```bash
python3 -m http.server 8080
```

## Despliegue

1. **GitHub Pages:** `Settings` → `Pages` → rama `main`, carpeta `/ (root)` *(mientras completamos las Entregas 2 y 3, puede apuntarse temporalmente a `legacy-v2` si se prefiere usar la interfaz `v2.3` a diario)*.
2. **Google Apps Script (`apps-script/Code.gs` v3.0):**
   - Abre `Tracking System - Base de Datos` → `Extensiones` → `Apps Script`.
   - Pega `apps-script/Code.gs` y define `API_TOKEN` (y opcionalmente `PENDIENTES_SHEET_ID`) en **Propiedades del script**.
   - Publica como aplicación web (`Ejecutar como: Yo`, `Acceso: Cualquier persona`).
   - Guarda la URL `/exec` y el token únicamente en `Ajustes` del dispositivo (`localStorage`).
