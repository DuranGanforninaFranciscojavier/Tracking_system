# Arquitectura — Tracking System v3.2 (Constitución Técnica)

Actualizado: 2026-12-28 · **`v3.2` (`TS-13`) en `main`** (arquitectura en 3 capas, `Planificación Personal` con árbol unificado de 20 cols `A:T` sin pestaña `Proyectos`, presets configurables, filtrado por modo y telemetría desechable 42/8 cols).

## 1. Modelo de Ramas y Evolución

- **`legacy-v2` (`51026bd`):** respaldo congelado de `Pulso v2.3` monolítico.
- **`main`:** aplicación `v3.2` estable en uso diario en GitHub Pages (`TS-01`–`TS-13` cerrados y verificados E2E).
- **`next` / `feat/*`:** desarrollo futuro (`L3`–`L6`) en rama separada sin romper `main`.
- **Hitos cerrados en `main`:**
  - **Entregas 1–3 (`TS-02`–`TS-08`):** núcleo modular puro (`L1`/`L2`/`7.0`), controles táctiles, 5 vistas y sincronización offline-first.
  - **`TS-09`–`TS-11` (`v3.1`):** vista **Live** (hitos filtrados por jornada con panel inferior adaptativo toggleable), escalas bipolares perceptivas `-10.00..+10.00` (`descanso_m10_10`, `lab_energia_m10_10`, `acostarse_energia_m10_10`), Timeline acotado `despertar→acostarse` con tarjetas compactas de 2 niveles (colapsables a la derecha, síntesis vacía no almacenada), botón **`ⓘ`** global (UI limpia sin textos explicativos fijos), tareas legibles (`≤ 3` palabras, cero IDs visibles), Emocional arrancando en **Nota libre** (sin *Clima del día*), Inspector técnico en Ajustes y 5 fuentes reales (`16.5–19.5 px`).
  - **`TS-12` (3 Capas + Reconstrucción Raw):** separación estricta en `Backup_Raw` (Drive) + `Planificación Personal` (maestro) + `Tracking System - Base de Datos` (telemetría desechable), `Config_Plantillas` de 6 cols con `icono`, desacoplamiento de `upsertDay` respecto a configuración y blindaje definitivo de `micro_victorias_n`.
  - **`TS-13` (`v3.2` — Árbol 20 cols + Presets):** migración de `Pendientes`/`Hechas` a **20 cols `A:T`** (paridad 1:1, retirada pestaña `Proyectos`), `hechas_por_padre` ligero en `getPendientes`/`getBootstrap`, `recoger_habitacion` movido a `gestion`, árbol autorreferenciado con `padre_id` (tope 3 niveles, anti-ciclos, herencia en cascada de `prioridad`/`area`/`modo_vinculado`, contenedores vs. hojas, archivo operativo `pausa + P1`, progreso anti-H6), tarjeta global **Tareas y Presets** en Ficha (6 presets base + CRUD + Inbox/Archivo), bucle único en Live, filas compactas de 1 línea con bandas `P5`/`P3–4`/`P1–2` y filtrado por modo activo con toggle **`Todas`**.

## 2. Arquitectura de 3 Capas en Google Drive / Apps Script

Todo el backend vive en un **único proyecto de Apps Script** enlazado a `Tracking System - Base de Datos`, dividido en 3 archivos `.gs` (`≤ 298` L cada uno):

1. **Capa 1 — Respaldo Raw inmutable (`apps-script/BackupRaw.gs`):**
   - Propiedad `BACKUP_RAW_FOLDER_ID` → carpeta `Backup_Raw/` en Drive.
   - Cada `upsertDay` escribe/actualiza `Backup_Raw/YYYY/MM/YYYY-MM-DD.json` con el JSON íntegro del día.
   - `saveHabitsCfg`, `saveTemplatesCfg` y `rebuildTelemetry` guardan snapshots en `Backup_Raw/config/` (`habitos.json`, `plantillas.json`, `schema_actual.json`).
2. **Capa 2 — Libro Maestro `Planificación Personal` (`apps-script/Planificacion.gs`):**
   - Propiedad `PLANIFICACION_SHEET_ID` (con fallback automático a `PENDIENTES_SHEET_ID`).
   - Aloja todos los datos semi-permanentes: `Pendientes` y `Hechas` (**20 cols `A:T`**, paridad 1:1, sin pestaña `Proyectos`, devolviendo mapa ligero `hechas_por_padre` para progreso anti-H6), `Log_Pendientes` (6 cols), `Config_Habitos` (14 cols) y `Config_Plantillas` (**6 cols**: `id, icono, nombre, rol, estado_vida, updated_at_iso`).
   - **Aislamiento de escritura:** `upsertDay` jamás sobrescribe `Config_Habitos` ni `Config_Plantillas`; solo se actualizan cuando el usuario los edita en **Ajustes** (`saveHabitsCfg` / `saveTemplatesCfg`).
3. **Capa 3 — Telemetría desechable y reconstruible (`apps-script/Code.gs`):**
   - `Tracking System - Base de Datos` contiene únicamente **`Fichas_Diarias`** (42 cols) y **`Eventos_Atomicos`** (8 cols).
   - La plantilla de columnas y el migrador viven únicamente en la app (`js/schema.js`, `js/migrate.js`, `js/projections.js`, `js/rebuild.js`), sin duplicar parsers en Apps Script.
   - `doGet` `action=getAllRawDays` + `doPost` `action=rebuildTelemetry` permiten reconstruir desde cero toda la telemetría desde **Ajustes → Drive → `🔄 Reconstruir BD desde Raw`** sin tocar `Planificación Personal`.

## 3. Reglas de Datos (`L1`) e Invariante Blindado

- **Día lógico:** corte a las **`05:00`** locales (`300..1740` m). `sueno_m` automático = `despertar(hoy) − acostarse(ayer)` (`60..960` m).
- **Sufijos de unidad:** `_m` (minutos), `_d` (días), `_pct` (`0–100`), `_c` (monedas reservadas `L5`). `min`/`max` solo para extremos de rango.
- **Regla estricta de huecos:** dato ausente = `null` en JSON y celda vacía en Sheets; nunca `0` falso. Día sin bloques proyecta `null` en columnas `_m` de Capa 1/2/`sin_dato_tarde_m`. `nota_breve` concatena con `' | '` sin sobrescribir ni duplicar.
- **Precisión numérica:** sliders continuos en `float` con máx. 2 decimales (`roundFloat2`), escalas perceptivas bipolares en `-10.00..+10.00` con `0` neutro y Poka-Yoke `null` vs `0.00`.
- **Invariante emocional y `micro_victorias_n` blindados:** todo registro emocional (`nota_libre`, `sintesis_bloque`, plantillas, Russell/GEW) es puramente descriptivo. `micro_victorias_n` solo suma hábitos/hitos verificables marcados como `micro_victoria: true` (en `ducha`, solo `antes_comer`); nunca suma por bloques de `foco` ni por métricas emocionales.

## 4. Modelo de 4 Capas Ortogonales (`L2` / `Sección 7.0`)

- **Capa 1 (`eje_1_intencion`, excluyente):** `foco` | `gestion` | `cuidado` | `ocio` | `descanso` | `deriva`.
- **Capa 2 (`eje_2_compania`, ortogonal no aditiva):** `solo` (defecto) | `familia` | `amigos` | `conocidos`.
- **Capa 3 (opcional):** `objeto_ref_tipo` (`tarea`|`habito`|`null`), `objeto_ref_id`, `vinculos`, `objeto_tags` (`eje_1 × eje_2`), `objeto_texto`, `micro_cierres_ids`. En UI se muestran como **Tarea** y **Hechas de paso** en ≤ 3 palabras sin IDs `P-XXX`/`local_*`.
- **Capa 4 (`coactividad_dispersion`):** `{ tipo, pct_0_100 }` en `trabajo_movil` | `comunicacion` | `audio_fondo` | `video` | `feed_scroll` | `dispersion`. Curva no lineal (45% del recorrido en `5–25%`, `100%` separado); proyección `round(duracion_m * pct / 100)`.
- **Tope Poka-Yoke en vivo:** un `tope_m` vencido en `descanso`/`ocio` divide el exceso automáticamente a `deriva`.

## 5. Contrato `Fichas_Diarias` v3.1 (42 Columnas Exactas)

Paridad 1:1 validada automáticamente entre `js/projections.js` y `apps-script/Code.gs` (`41` cols CSV excluyendo `raw_state_json`):

- **Base (7):** `fecha_iso`, `schema_version`, `jornada_tipo`, `sueno_m`, `descanso_m10_10`, `hora_acostarse`, `hora_despertar`.
- **Capa 1 + hueco (7):** `foco_m`, `gestion_m`, `cuidado_m`, `ocio_m`, `descanso_m`, `deriva_m`, `sin_dato_tarde_m`.
- **Capa 2 (4):** `comp_solo_m`, `comp_familia_m`, `comp_amigos_m`, `comp_conocidos_m`.
- **Capa 4 (6):** `coact_trabajo_movil_m`, `coact_comunicacion_m`, `coact_audio_fondo_m`, `coact_video_m`, `coact_feed_scroll_m`, `coact_dispersion_m`.
- **Hábitos y tareas (7):** `ducha_momento`, `ducha_fria_pct`, `comer_sin_movil`, `cenar_sin_movil`, `habitos_cumplidos_n`, `micro_victorias_n`, `tareas_vinculadas`.
- **Plantillas y registros descriptivos (8):** `acostarse_energia_m10_10`, `lab_balance_m10_10`, `lab_energia_m10_10`, `recepcion_hogar_m10_10`, `cierre_dia_m10_10`, `cierre_ahora_m10_10`, `emociones_tags`, `registros_emocionales_n`.
- **Respaldo (3):** `nota_breve`, `raw_state_json`, `updated_at_iso`.
- **Endpoints:** `doGet` (`ping`, `getDay`, `getPendientes`, `getBootstrap`, `getAllRawDays`) y `doPost` con `API_TOKEN` + `LockService` (`upsertDay`, `saveHabitsCfg`, `saveTemplatesCfg`, `mutatePendientes`, `rebuildTelemetry`).

## 6. Reglas Modulares y Seguridad

- Stack nativo HTML5 + CSS3 + ES Modules sin bundler, tope duro `<= 300` L por archivo `.js`/`.css`/`.gs`/`.mjs`, **cero acceso al DOM** fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- Cero secretos, IDs privados ni URLs `/exec` en GitHub; cero código fuente en Drive; `REPO_MAP.md` regenerado y `node tests/verify-core.mjs` en verde en cada cierre.
