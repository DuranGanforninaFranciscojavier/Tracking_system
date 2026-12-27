# REPO_MAP — Tracking System v3.1

Actualizado: 2026-12-27 · **`v3.1` (`TS-12`) en `main`** (arquitectura 3 capas: `Backup_Raw` inmutable en Drive + `Planificación Personal` con `Proyectos` y `Config_Plantillas` 6 cols + telemetría desechable con reconstrucción desde Raw, bug `micro_victorias_n` corregido, `sw.js` `v3-1-6`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on de ingeniería
├── apps-script/
│   ├── BackupRaw.gs                (94 L)  — Capa 1: Backup_Raw/YYYY/MM/*.json y /config/*.json en Drive
│   ├── Code.gs                     (176 L) — Capa 3: Telemetría desechable (42/8 cols) + router doGet/doPost (upsertDay sin pisar config)
│   └── Planificacion.gs            (223 L) — Capa 2: Planificación Personal (Pendientes, Hechas, Log, Proyectos, Config 14/6 cols)
├── css/
│   ├── components.css              (251 L) — Botones, píldoras (.pill[hidden]), chips, formularios y tabs
│   ├── controls.css                (298 L) — Float slider, curva no lineal, dual-range, subsecciones y picker compacto
│   ├── layout.css                  (214 L) — Cascarón móvil, botón ⓘ (.info-only/.info-help-card), daybar, nav fija y toast
│   ├── tokens.css                  (48 L)  — Tokens tema oscuro, estados, colores ejes y fuentes reales
│   ├── views-extra.css             (217 L) — Estilos emocional, ficha, Ajustes (grid 3×2) y preview fuentes
│   └── views.css                   (277 L) — Estilos Live, Timeline, toolbar colapsable y save bar
├── js/
│   ├── catalogs/
│   │   ├── axes-tags.js            (119 L) — Metadatos 4 ejes y matriz chips eje_1×eje_2 (sin DOM)
│   │   ├── habits.js               (213 L) — Hábitos evolutivos + cenar_sin_movil (sin DOM)
│   │   └── templates.js            (229 L) — Plantillas cortas + normalizeTemplateConfig con icono (sin DOM)
│   ├── ui/
│   │   ├── block-card-layers.js    (200 L) — Fila Actividad+Compañía y 3 subsecciones colapsables a la derecha
│   │   ├── block-card.js           (193 L) — Tarjeta compacta 2 niveles (🗑️ y toggle a la derecha, síntesis vacía no se guarda)
│   │   ├── checkins-panel.js       (259 L) — Hitos filtrados por jornada + pestaña inferior toggleable limpia
│   │   ├── compact-picker.js       (79 L)  — Selección múltiple compacta en 1 fila (píldoras activas + botón '+')
│   │   ├── dom.js                  (91 L)  — Helpers el(), setChildren(), showToast y apariencia DOM
│   │   ├── drive-panel.js          (129 L) — Sub-pestaña Drive + Reconstruir BD desde Raw (confirmación 2 pasos)
│   │   ├── dual-range.js           (180 L) — Slider doble punto acotado + HH:MM + headerExtra (✂️)
│   │   ├── emotion-editor.js       (173 L) — Cuadrícula Russell/GEW y factores por familias (etiquetas limpias)
│   │   ├── float-slider.js         (150 L) — Slider float Poka-Yoke null ('—') vs 0.00 / × + labelBadge
│   │   ├── habits-config.js        (193 L) — CRUD hábitos evolutivos (ayuda tras ⓘ)
│   │   ├── header-bar.js           (145 L) — Daybar fecha_iso, jornada (onJornadaChange), ⭐, sync y dot
│   │   ├── inspector-panel.js      (64 L)  — Inspector técnico (CSV 41 cols, Eventos y Raw JSON)
│   │   ├── live-console.js         (183 L) — Consola Live limpia con tareas legibles y tope automático
│   │   ├── nonlinear-slider.js     (109 L) — Slider no lineal paralelo (zoom 5–25%)
│   │   ├── sleep-panel.js          (158 L) — Despertar limpio (Descanso bipolar + sueño) y Acostarse
│   │   ├── tasks-habits-panel.js   (298 L) — Tareas (≤3 palabras, sin IDs) y Hábitos colapsables a la derecha
│   │   └── view-help.js            (61 L)  — Tarjetas de ayuda contextual visibles solo con ⓘ
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   ├── tasks.js                (36 L)  — Etiquetas cortas ≤3 palabras de tareas sin IDs (sin DOM)
│   │   └── time.js                 (261 L) — Día lógico 05:00, hito inteligente, eje doble despertar→acostarse
│   ├── views/
│   │   ├── ajustes.js              (218 L) — Ajustes 6 sub-pestañas (delega Drive a drive-panel.js, icono en Plantillas)
│   │   ├── emocional.js            (188 L) — Formulario único arrancando en Nota libre (<select> Tipo, 8 opciones)
│   │   ├── ficha.js                (218 L) — Ficha 4 acordeones limpia (sin Clima del día, tareas legibles)
│   │   ├── live.js                 (43 L)  — Vista 1: Live (Hitos, Tramo, Tareas y Hábitos)
│   │   └── timeline.js             (281 L) — Vista Timeline acotada, compacta y colapsable
│   ├── main.js                     (114 L) — Router hash (#live), toggle global ⓘ (reset al navegar), apariencia y SW
│   ├── migrate.js                  (295 L) — Migrador v1/v2.x/v3.0 -> v3.1 (hasLegacyClima estricto, sin emitir clima nuevo)
│   ├── projections.js              (276 L) — Métricas (micro_victorias_n blindado), 42 cols Sheets, 8 EVENT_HEADERS, 41 CSV
│   ├── rebuild.js                  (97 L)  — Migración/proyección pura desde Backup_Raw para rebuildTelemetry (sin DOM)
│   ├── schema.js                   (283 L) — Esquema v3.1 sin clima_emocional, normalizeFontSize (sin DOM)
│   ├── store-io.js                 (118 L) — I/O localStorage/memoria + PROJECTS_CACHE, remapeo, backup (sin DOM)
│   ├── store.js                    (256 L) — Store reactivo + templates icono + proyectos cache (sin DOM)
│   └── sync.js                     (252 L) — Cliente 3 capas (bootstrap proyectos, getAllRawDays, rebuildTelemetry; upsertDay aislado)
├── tests/
│   ├── verify-apps-script.mjs      (208 L) — Mocks DriveApp/SpreadsheetApp/PropertiesService para 3 capas .gs
│   └── verify-core.mjs             (244 L) — Suite automática v3.1 + regresión micro_victorias_n + rebuild + límites ≤300 L
├── .gitattributes                  (2 L)   — Atributos Git
├── .gitignore                      (3 L)   — Exclusiones Git
├── ARCHITECTURE.md                 (64 L)  — Constitución técnica v3.1 (3 capas, 42 cols, micro_victorias_n blindado)
├── icon.svg                        (9 L)   — Icono SVG PWA
├── index.html                      (69 L)  — Cascarón HTML5 ES Modules v3.1 + botón ⓘ + Google Fonts
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (47 L)  — Guía de uso, verificación y despliegue 3 capas (.gs)
├── REPO_MAP.md                     (120 L) — Este mapa del repositorio
└── sw.js                           (104 L) — Service Worker v3-1-8 (no-cache revalidation + Google Fonts SWR)
```

## Contratos y Símbolos Exportados

- **Núcleo puro (sin DOM):**
  - `js/utils/time.js`: `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds`.
  - `js/utils/curves.js`: `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
  - `js/utils/tasks.js`: `formatShortTaskLabel`, `resolveTaskShortLabel`.
  - `js/catalogs/axes-tags.js`: `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
  - `js/catalogs/habits.js`: `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
  - `js/catalogs/templates.js`: `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `normalizeTemplateConfig`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
  - `js/schema.js`: `SCHEMA_VERSION` (`'3.1'`), `VIEW_IDS` (`['live', ...]`), `CHECKIN_IDS` (`6`), `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES` (`16.5..19.5`), `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
  - `js/projections.js`: `FICHAS_DIARIAS_HEADERS` (`42` cols), `EVENT_HEADERS` (`8` cols), `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv` (`41` cols sin `raw_state_json`), `buildAtomicEvents`.
  - `js/migrate.js`: `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3`.
  - `js/rebuild.js`: `buildTelemetryRebuildPayload`, `rebuildTelemetryFromRaw`.
  - `js/store-io.js`: `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup`.
  - `js/store.js`: `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getProjectsCache`, `setProjectsCache`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState`.
  - `js/sync.js`: `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `fetchAllRawDays`, `postRebuildTelemetry`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync`.
- **Capa UI y Vistas:**
  - `js/ui/dom.js`: `el`, `setChildren`, `showToast`, `applyAppearanceToDom`.
  - `js/ui/view-help.js`: `buildViewHelpCard`.
  - `js/ui/compact-picker.js`: `createCompactMultiSelect`.
  - `js/ui/drive-panel.js`: `renderDrivePanel`.
  - `js/ui/float-slider.js`: `createFloatSlider`.
  - `js/ui/nonlinear-slider.js`: `createNonlinearPctSlider`.
  - `js/ui/dual-range.js`: `createDualTimeRange`.
  - `js/ui/header-bar.js`: `initHeaderBar`.
  - `js/ui/sleep-panel.js`: `buildDespertarAdaptiveBody`, `buildAcostarseAdaptiveBody`.
  - `js/ui/checkins-panel.js`: `CHECKIN_META`, `buildAdaptiveCheckinPanel`, `renderCheckinsCard`.
  - `js/ui/live-console.js`: `startLinkedLiveSession`, `renderLiveConsole`.
  - `js/ui/tasks-habits-panel.js`: `renderTasksAndHabits`.
  - `js/ui/block-card-layers.js`: `buildBlockLayers`.
  - `js/ui/block-card.js`: `createBlockCard`, `createBlockCardElement`.
  - `js/ui/emotion-editor.js`: `buildEmotionGrid`, `buildFactorSelector`.
  - `js/ui/habits-config.js`: `renderHabitsConfigPanel`.
  - `js/ui/inspector-panel.js`: `renderInspectorPanel`.
  - `js/main.js`: `navigateTo`, `initApp`.
  - `js/views/*`: `viewMeta` (`{ id, title, subtitle }`) y `renderView(container)`.

## Verificación (`v3.1` — `TS-12`)

- Todos los archivos `.js`, `.css`, `.gs` y `.mjs` están en **≤ 298 líneas** (`css/controls.css` `298 L`, `js/migrate.js` `295 L`).
- Cero referencias a `document.` fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** (paridad `42` cols `Fichas_Diarias` y `8` cols `Eventos_Atomicos`, `Config_Plantillas` 6 cols con `icono`, regresión `micro_victorias_n` blindado, `Backup_Raw` + `Planificación Personal` + `rebuildTelemetry` en sandbox mock, `buildTelemetryRebuildPayload` con sueño entre días).
- Navegador local E2E (`430×932`, `#timeline` → `⭐ 0`, `#ficha` → `⭐ 0 · 0`, `#ajustes` → `☁️ Drive` `Reconstruir BD desde Raw`, `✍️ Plantillas`, `🔬 Inspector` 41 cols y sin `clima_emocional`): **PASS** (`0` errores JS; aviso 403 externo en `icon.svg` del proxy de pruebas).
