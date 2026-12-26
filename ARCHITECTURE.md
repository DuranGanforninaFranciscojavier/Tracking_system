# Arquitectura — Tracking System v3.0 (Constitución Técnica)

Actualizado: 2026-12-26 · Estado: `TS-01` (Hito 0, Ruta B)

Este documento resume las bases vigentes (`L1` y `L2`) que sustituyen a `Pulso v2` (respaldado íntegro en la rama `legacy-v2`).

## 1. Transición `legacy-v2` → `v3.0` y Frontera de Niveles

- **Fin del monolito (Ruta B):** se retiran `app.js` (4.890 líneas), `styles.css` (2.004 líneas) y el `index.html` previo. El frontend se reconstruye como módulos ES nativos sobre `Tracking System - Base de Datos` limpia (coste cero de migración).
- **Nivel 1 — Bitutoría (Google Drive):** cogobernanza, supervisión vespertina, `00 - Dashboard`, `02 - Mesa de Coordinación`, `03 - Perfil Operativo` y `Pendientes Compartidos` (rango caliente `A:I` intacto para Muse). `Eventos diarios` queda retirado.
- **Nivel 2 — Tracking System (Drive + GitHub):** documentación funcional en `01 - Biblia/` (`L1`–`L6`) bajo el principio de **Ley Consolidada** (sobrescritura única por dominio). El código fuente vive exclusivamente en GitHub.
- **Control de vigencia:**
  - `[VIGENTE]`: `L1` (Núcleo, Filosofía y Datos) y `L2` (Captura Diaria y 4 Ejes). Únicos dominios en alcance de v3.0.
  - `[PENDIENTE]`: `L3` (UX/Insights), `L4` (Planificación Anti-H6), `L5` (Economía/Constitución) y `L6` (Satélite Android). Prohibido programarlos antes de superar la **Puerta de Realidad** (Hito 3: 7 días seguidos de uso real móvil sin tocar arquitectura).
  - `[BORRADOR]`: ideas en exploración; no son norma hasta consolidarse.

## 2. Primeros Principios y Reglas de Datos (`L1`)

- **Cero fricción antes que riqueza teórica:** los valores por defecto cubren el caso habitual con 0 toques. Registrar un bloque estándar exige 2–3 toques.
- **Invariante blindado (hechos vs. percepción):** las métricas observables de tiempo y conducta jamás se mezclan con sliders subjetivos. Ningún dato emocional bonifica ni penaliza métricas de disciplina ni la futura economía de `L5`.
- **Sufijos de unidad obligatorios en esquemas y columnas:**
  - `_m`: minutos (ej. `sueno_m`, `foco_m`).
  - `_d`: días (ej. `racha_d`).
  - `_pct`: porcentaje de 0 a 100 (ej. `trabajo_movil_pct`).
  - `_c`: monedas (reservado para `L5`).
  - `min` y `max` se reservan exclusivamente para extremos de rango (ej. `hora_min`, `hora_max`), nunca como abreviatura de minutos.
- **Precisión numérica:** sliders continuos en formato `float` con máximo 2 decimales (ej. `7.25`, `-3.50`).
- **Regla estricta de huecos:** cualquier apartado no rellenado o día sin registro se guarda como `null` en JSON y celda vacía en Google Sheets. Nunca se escribe `0` falso; `0` significa exclusivamente ausencia verificada.

## 3. Modelo de Captura Diaria (`L2`)

### 3.1 Las 5 Vistas Activas (Mobile-First, Tema Oscuro `#121212`)

1. **`buenos-dias`:** selector visual de sueño 24h con zoom, slider continuo `descanso_0_10` (`0.00`–`10.00`), `jornada_tipo` (`laborable` | `finde` | `festivo` | `atipico`) y nota breve opcional.
2. **`timeline`:** línea temporal editable/divisible con slider de doble punto y bloques de 4 capas ortogonales.
3. **`emocional`:** captura unificada con `valencia_m10_10` (`-10.00` a `+10.00`), `energia_0_10` (`0.00`–`10.00`), `cansancio_0_10` (`0.00`–`10.00`), chips de emoción y contexto breve. Puramente descriptiva y blindada.
4. **`ficha`:** consolidado en 4 apartados (Sueño y Jornada, Bloques 4 Ejes/Coactividades, Clima Emocional, Estado de Sincronización) con selector bidireccional para revisar o corregir cualquier `fecha_iso`.
5. **`ajustes`:** URL WebApp `Code.gs` y token personal en `localStorage`, estado de cola offline, reintento manual y exportación JSON.

### 3.2 Bloques de Tiempo: 4 Capas Ortogonales

Separa dimensiones independientes para no enfrentar categorías incompatibles (como «Social» frente a «Ocio» o «Gestión»):

- **Capa 1 — `eje_1_intencion` (excluyente; suma 100% del tiempo libre):** `foco` | `gestion` | `cuidado` | `ocio` | `descanso` | `deriva`.
- **Capa 2 — `eje_2_compania` (ortogonal; no suma horas al reloj):** `solo` (por defecto, 0 toques) | `familia` | `amigos` | `conocidos`.
- **Capa 3 — Objeto y micro-cierres (opcional):** `objeto_ref_id` (tarea `P-XXX` o hábito), `objeto_tags` / `objeto_texto` (chips filtrados por cruce `eje_1` + `eje_2`) y `micro_cierres_ids`.
- **Capa 4 — `coactividad_dispersion` (opcional):** lista `{ tipo, pct_0_100 }` con `tipo` en `trabajo_movil` | `comunicacion` | `audio_fondo` | `video` | `feed_scroll` | `dispersion`. El slider usa **curva no lineal** (alta resolución en `5–25%` y `100%` separado). Proyección efectiva: `round(duracion_bloque_m * pct_0_100 / 100)`.

## 4. Persistencia Offline-First y Contrato `Code.gs`

- **Identidad y estado:** `schema_version: "3.0"`, clave primaria única `fecha_iso` (`YYYY-MM-DD`). Cada edición se guarda al instante en `localStorage`, entra en cola offline con reintento automático y admite lectura/edición bidireccional de fechas pasadas.
- **Upsert en pestaña `Fichas_Diarias` (`Tracking System - Base de Datos`):**
  - Base: `fecha_iso`, `schema_version`, `sueno_m`, `descanso_0_10`, `jornada_tipo`.
  - Capa 1: `foco_m`, `gestion_m`, `cuidado_m`, `ocio_m`, `descanso_m`, `deriva_m`.
  - Capa 2 (informativa, no aditiva): `comp_solo_m`, `comp_familia_m`, `comp_amigos_m`, `comp_conocidos_m`.
  - Capa 4 (minutos efectivos): `coact_trabajo_movil_m`, `coact_comunicacion_m`, `coact_audio_fondo_m`, `coact_video_m`, `coact_feed_scroll_m`, `coact_dispersion_m`.
  - Clima emocional: `valencia_m10_10`, `energia_0_10`, `cansancio_0_10`, `emociones_tags`.
  - Respaldo: `raw_state_json`, `updated_at_iso`.

## 5. Constitución Modular del Código y Puente Drive ↔ GitHub

- **Stack sin fricción:** HTML5 + CSS3 + JavaScript ES Modules nativos (`<script type="module">`), sin bundlers ni compilación; 100% compatible con GitHub Pages.
- **Límite duro anti-monolito:** ningún archivo `.js` o `.css` supera `~300` líneas (en `TS-01`, `< 120` líneas por archivo nuevo). Si un módulo se acerca al límite, se divide antes de añadir funcionalidad.
- **Separación estricta de responsabilidades:**
  - `index.html`: cascarón de navegación, `#view-root` y carga de `js/main.js`.
  - `css/`: `tokens.css`, `layout.css`, `components.css`.
  - `js/schema.js`, `js/store.js`, `js/sync.js`, `js/utils/`: lógica pura de datos, estado, red y utilidades (**prohibido tocar el DOM**).
  - `js/views/`: un archivo independiente por vista (`buenos-dias.js`, `timeline.js`, `emocional.js`, `ficha.js`, `ajustes.js`).
  - `apps-script/Code.gs`: backend aislado (v2.3 conservado intacto en `TS-01`; adaptación a v3.0 en `TS-02`/`TS-03`).
- **Seguridad y sincronía:** cero código fuente en Drive; cero secretos, tokens o IDs privados en GitHub. Al cerrar cada ticket se actualiza obligatoriamente `REPO_MAP.md` (árbol, líneas exactas y símbolos exportados, sin código fuente).

## 6. Roadmap Resumido

- **Hito 0 (`TS-01`, actual):** respaldo `legacy-v2`, reglas/docs núcleo y esqueleto ES Modules + `REPO_MAP.md`.
- **Hito 1 (`TS-02`–`TS-03`):** núcleo `L1` (`schema`, `store`, `sync`, `Code.gs` v3.0) y prueba ida/vuelta con 1 ficha real.
- **Hito 2 (`TS-04`–`TS-08`):** vistas `L2` (1 vista por ticket).
- **Hito 3:** Puerta de Realidad (7 días de uso real móvil sin cambios estructurales).
- **Hito 4+:** destilar y construir `L6`, `L4`, `L5` y `L3` de forma secuencial.
