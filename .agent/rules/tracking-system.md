---
trigger: always_on
description: Constitución técnica obligatoria de Tracking System v3.0 (modularidad, límite de líneas, modelo L1/L2, seguridad y REPO_MAP.md)
---

# Reglas de Ingeniería — Tracking System v3.0

Estas reglas son obligatorias en cualquier cambio sobre este repositorio:

## 1. Stack y Límites Modulares
- **Stack nativo sin bundler:** usar únicamente HTML5, CSS3 y JavaScript ES Modules nativos (`<script type="module">`), compatibles directamente con GitHub Pages. No introducir Node build steps, bundlers ni dependencias externas innecesarias.
- **Tope duro anti-monolito:** ningún archivo `.js` o `.css` puede superar `~300` líneas. Si un módulo crece hacia ese límite, divídelo en submódulos cohesivos antes de añadir nueva lógica. En tickets de esqueleto (`TS-01`), mantener los archivos nuevos bajo `120` líneas.
- **Separación estricta de capas:**
  - `index.html`: únicamente cascarón semántico, navegación y carga de `./js/main.js`.
  - `css/tokens.css`, `css/layout.css`, `css/components.css`: tokens, maquetación y componentes separados.
  - `js/schema.js`, `js/store.js`, `js/sync.js`, `js/utils/*`: **prohibido tocar el DOM** (`document`, `window` solo si aplica almacenamiento/red en `store`/`sync`, nunca nodos UI).
  - `js/views/`: un archivo independiente por vista (`buenos-dias.js`, `timeline.js`, `emocional.js`, `ficha.js`, `ajustes.js`).
  - `apps-script/Code.gs`: backend aislado con contrato explícito hacia `Fichas_Diarias`.

## 2. Convenciones de Datos y Reglas de Negocio (`L1` y `L2`)
- **Sufijos de unidad obligatorios:**
  - `_m` para minutos (ej. `sueno_m`, `foco_m`).
  - `_d` para días (ej. `racha_d`).
  - `_pct` para porcentaje `0–100` (ej. `trabajo_movil_pct`).
  - `_c` para monedas (reservado para `L5`).
  - Reservar `min` y `max` únicamente para extremos de rango (ej. `hora_min`, `hora_max`), nunca para minutos.
- **Precisión:** sliders continuos en `float` con máximo 2 decimales.
- **Regla estricta de huecos:** dato ausente o sin rellenar = `null` en JSON y celda vacía en Google Sheets. Nunca escribir `0` falso (`0` significa ausencia verificada).
- **Versionado y clave primaria:** toda ficha lleva `schema_version: "3.0"` y `fecha_iso` (`YYYY-MM-DD`).
- **Modelo de 4 capas ortogonales:**
  - Capa 1 (`eje_1_intencion`, excluyente): `foco` | `gestion` | `cuidado` | `ocio` | `descanso` | `deriva`.
  - Capa 2 (`eje_2_compania`, ortogonal no aditiva): `solo` (defecto) | `familia` | `amigos` | `conocidos`.
  - Capa 3 (opcional): `objeto_ref_id`, `objeto_tags`, `objeto_texto`, `micro_cierres_ids`.
  - Capa 4 (`coactividad_dispersion`): `{ tipo, pct_0_100 }` en `trabajo_movil` | `comunicacion` | `audio_fondo` | `video` | `feed_scroll` | `dispersion`. Proyección: `round(duracion_bloque_m * pct_0_100 / 100)`.
- **Invariante blindado:** el registro emocional (`valencia_m10_10`, `energia_0_10`, `cansancio_0_10`, tags) es puramente descriptivo. Nunca puede penalizar ni bonificar métricas de disciplina ni la economía futura de `L5`.

## 3. Alcance, Seguridad y Puente con Drive
- **Control de vigencia:** implementar únicamente lo marcado `[VIGENTE]` (`L1`, `L2`). Prohibido adelantar código de libros `[PENDIENTE]` (`L3`–`L6`) antes de la Puerta de Realidad (Hito 3).
- **Seguridad:** cero tokens, URLs `/exec` privadas, IDs de Sheets personales o datos privados en GitHub. Esos valores viven solo en Script Properties y `localStorage`.
- **Cero código en Drive:** el código fuente reside únicamente aquí; nunca copiar código fuente a Google Docs.
- **Actualización obligatoria de `REPO_MAP.md`:** al cerrar cada ticket, regenerar `REPO_MAP.md` en la raíz con el árbol completo, el conteo exacto de líneas (`wc -l`) por archivo y los símbolos/contratos exportados, sin pegar código fuente.
