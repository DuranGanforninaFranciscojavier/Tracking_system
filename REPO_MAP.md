# REPO_MAP — Tracking System v3.1

Actualizado: 2026-12-27 · **`v3.1` (`TS-10`) en `main`** (Live filtrado/toggle/Despertar limpio, `descanso_m10_10` bipolar, Timeline acotado despertar→acostarse con `Guardar`/`Actualizar` y tarjetas colapsables, Inspector en Ajustes, fuentes reales + `<select>` `16.5–19.5 px`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on de ingeniería
├── apps-script/Code.gs             (281 L) — Backend v3.1 (44 cols Fichas_Diarias + Pendientes A:I)
├── css/
│   ├── components.css              (251 L) — Botones, píldoras (.pill[hidden]), chips, formularios y tabs
│   ├── controls.css                (228 L) — Float slider, curva no lineal, dual-range + inputs HH:MM
│   ├── layout.css                  (175 L) — Cascarón móvil, daybar, nav fija y toast
│   ├── tokens.css                  (48 L)  — Tokens tema oscuro, estados, colores Capa 1 y fuentes reales
│   ├── views-extra.css             (217 L) — Estilos emocional, ficha, Ajustes (grid 3×2) y preview fuentes
│   └── views.css                   (277 L) — Estilos Live, Timeline, toolbar colapsable y save bar
├── js/
│   ├── catalogs/
│   │   ├── axes-tags.js            (119 L) — Metadatos 4 ejes y matriz chips eje_1×eje_2 (sin DOM)
│   │   ├── habits.js               (213 L) — Hábitos evolutivos + cenar_sin_movil (sin DOM)
│   │   └── templates.js            (206 L) — Plantillas (energía -10..+10), factores y Russell/GEW (sin DOM)
│   ├── ui/
│   │   ├── block-card-layers.js    (236 L) — Capas 1–4 y síntesis sobre draftBlock sin perder foco
│   │   ├── block-card.js           (187 L) — Tarjeta colapsable de bloque con Guardar/Actualizar explícito
│   │   ├── checkins-panel.js       (258 L) — Hitos filtrados por jornada + pestaña inferior toggleable
│   │   ├── dom.js                  (91 L)  — Helpers el(), setChildren(), showToast y apariencia DOM
│   │   ├── dual-range.js           (179 L) — Slider doble punto acotado mutable + edición manual HH:MM
│   │   ├── emotion-editor.js       (170 L) — Cuadrícula Russell/GEW y factores por familias
│   │   ├── float-slider.js         (150 L) — Slider float Poka-Yoke null ('—') vs 0.00 / × + labelBadge
│   │   ├── habits-config.js        (193 L) — CRUD hábitos evolutivos + aviso >5 activos
│   │   ├── header-bar.js           (145 L) — Daybar fecha_iso, jornada (onJornadaChange), ⭐, sync y dot
│   │   ├── inspector-panel.js      (64 L)  — Inspector técnico (CSV 43 cols, Eventos y Raw JSON)
│   │   ├── live-console.js         (178 L) — Consola Live separada de 4 ejes con tope Poka-Yoke
│   │   ├── nonlinear-slider.js     (109 L) — Slider no lineal Capa 4 (zoom 5–25%)
│   │   ├── sleep-panel.js          (158 L) — Despertar limpio (Descanso bipolar + sueño) y Acostarse
│   │   └── tasks-habits-panel.js   (269 L) — Bandeja Pendientes A:I y Hábitos de hoy (A/B/C)
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   └── time.js                 (261 L) — Día lógico 05:00, hito inteligente, eje doble despertar→acostarse
│   ├── views/
│   │   ├── ajustes.js              (265 L) — Ajustes 6 sub-pestañas (Inspector + fuentes reales + <select>)
│   │   ├── emocional.js            (243 L) — Vista Emocional unificada (energía -10..+10, blindada)
│   │   ├── ficha.js                (199 L) — Vista Ficha 4 acordeones limpia (sin Inspector técnico)
│   │   ├── live.js                 (43 L)  — Vista 1: Live (Hitos, Consola Live, Pendientes y Hábitos)
│   │   └── timeline.js             (279 L) — Vista Timeline acotada, Guardar/Actualizar y colapsables
│   ├── main.js                     (94 L)  — Router hash (#live), onJornadaChange, apariencia, daybar y SW
│   ├── migrate.js                  (288 L) — Migrador v1/v2.x/v3.0 -> v3.1 (descanso_0_10→m10_10, null)
│   ├── projections.js              (274 L) — Métricas, 44 cols Sheets, 43 CSV y Eventos (sin DOM)
│   ├── schema.js                   (286 L) — Esquema v3.1, descanso_m10_10, normalizeFontSize (sin DOM)
│   ├── store-io.js                 (117 L) — I/O localStorage/memoria, remapeo, backup (sin DOM)
│   ├── store.js                    (244 L) — Store reactivo offline-first y colas (sin DOM)
│   └── sync.js                     (235 L) — Cliente Code.gs bidireccional + bootstrap (sin DOM)
├── tests/verify-core.mjs           (296 L) — Suite automática v3.1 + paridad Code.gs (44 cols)
├── .gitattributes                  (2 L)   — Atributos Git
├── .gitignore                      (3 L)   — Exclusiones Git
├── ARCHITECTURE.md                 (63 L)  — Constitución técnica y reconciliación v2.3/v3.x
├── icon.svg                        (9 L)   — Icono SVG PWA
├── index.html                      (66 L)  — Cascarón HTML5 ES Modules v3.1 + Google Fonts
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (41 L)  — Guía de uso y verificación
├── REPO_MAP.md                     (105 L) — Este mapa del repositorio
└── sw.js                           (99 L)  — Service Worker v3-1-1 + caché Google Fonts SWR
```

## Contratos y Símbolos Exportados

- **Núcleo puro (sin DOM):**
  - `js/utils/time.js`: `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds`.
  - `js/utils/curves.js`: `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
  - `js/catalogs/axes-tags.js`: `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
  - `js/catalogs/habits.js`: `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
  - `js/catalogs/templates.js`: `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
  - `js/schema.js`: `SCHEMA_VERSION` (`'3.1'`), `VIEW_IDS` (`['live', ...]`), `CHECKIN_IDS` (`6`), `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES` (`16.5..19.5`), `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
  - `js/projections.js`: `FICHAS_DIARIAS_HEADERS` (`44` cols), `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv` (`43` cols sin `raw_state_json`), `buildAtomicEvents`.
  - `js/migrate.js`: `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3`.
  - `js/store-io.js`: `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup`.
  - `js/store.js`: `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState`.
  - `js/sync.js`: `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync`.
- **Capa UI y Vistas:**
  - `js/ui/dom.js`: `el`, `setChildren`, `showToast`, `applyAppearanceToDom`.
  - `js/ui/float-slider.js`: `createFloatSlider`.
  - `js/ui/nonlinear-slider.js`: `createNonlinearPctSlider`.
  - `js/ui/dual-range.js`: `createDualTimeRange`.
  - `js/ui/header-bar.js`: `initHeaderBar`.
  - `js/ui/sleep-panel.js`: `buildDespertarAdaptiveBody`, `buildAcostarseAdaptiveBody`.
  - `js/ui/checkins-panel.js`: `CHECKIN_META`, `buildAdaptiveCheckinPanel`, `renderCheckinsCard`.
  - `js/ui/live-console.js`: `startLinkedLiveSession`, `renderLiveConsole`.
  - `js/ui/tasks-habits-panel.js`: `renderTasksAndHabits`.
  - `js/ui/block-card-layers.js`: `buildBlockLayers`, `buildBlockSynthDrawer`.
  - `js/ui/block-card.js`: `createBlockCard`, `createBlockCardElement`.
  - `js/ui/emotion-editor.js`: `buildEmotionGrid`, `buildFactorSelector`.
  - `js/ui/habits-config.js`: `renderHabitsConfigPanel`.
  - `js/ui/inspector-panel.js`: `renderInspectorPanel`.
  - `js/main.js`: `navigateTo`, `initApp`.
  - `js/views/*`: `viewMeta` (`{ id, title, subtitle }`) y `renderView(container)`.

## Verificación (`v3.1` — `TS-10`)

- Todos los archivos `.js`, `.css` y `.gs` están en **≤ 296 líneas** (`tests/verify-core.mjs` máx. `296 L`, `js/migrate.js` `288 L`).
- Cero referencias a `document.` fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** (`44` columnas en paridad exacta con `apps-script/Code.gs`, `43` columnas CSV con `descanso_m10_10`, migración `descanso_0_10 -> descanso_m10_10` preservando `null`).
- Navegador local E2E (`#live`, `#timeline`, `#ficha`, `#ajustes` → `Inspector` y `Estilo` + persistencia tras recarga + 5 fuentes Google Fonts reales): **PASS** (`0` errores de consola).
