# REPO_MAP — Tracking System v3.1

Actualizado: 2026-12-27 · **`v3.1` (`TS-11`) en `main`** (botón `ⓘ` global y UI sin explicaciones fijas, Timeline compacto 2 niveles con selectores 1 fila y subsecciones colapsables, tareas legibles ≤3 palabras sin IDs visibles, Emocional sin *Clima del día* arrancando en *Nota libre*, `Code.gs` 42 cols / CSV 41 cols, `sw.js` `v3-1-3` con revalidación `no-cache`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on de ingeniería
├── apps-script/Code.gs             (281 L) — Backend v3.1 (42 cols Fichas_Diarias + Pendientes A:I)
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
│   │   └── templates.js            (206 L) — Plantillas cortas (Nota libre, energía -10..+10), factores y Russell/GEW (sin DOM)
│   ├── ui/
│   │   ├── block-card-layers.js    (200 L) — Fila Actividad+Compañía y 3 subsecciones colapsables a la derecha (Detalle, Paralelo, Síntesis)
│   │   ├── block-card.js           (193 L) — Tarjeta compacta 2 niveles (🗑️ y toggle a la derecha, ✂️ en Horario, síntesis vacía no se guarda)
│   │   ├── checkins-panel.js       (259 L) — Hitos filtrados por jornada + pestaña inferior toggleable limpia
│   │   ├── compact-picker.js       (79 L)  — Selección múltiple compacta en 1 fila (píldoras activas + botón '+')
│   │   ├── dom.js                  (91 L)  — Helpers el(), setChildren(), showToast y apariencia DOM
│   │   ├── dual-range.js           (180 L) — Slider doble punto acotado + HH:MM + headerExtra (✂️)
│   │   ├── emotion-editor.js       (173 L) — Cuadrícula Russell/GEW y factores por familias (etiquetas limpias)
│   │   ├── float-slider.js         (150 L) — Slider float Poka-Yoke null ('—') vs 0.00 / × + labelBadge
│   │   ├── habits-config.js        (193 L) — CRUD hábitos evolutivos (ayuda tras ⓘ)
│   │   ├── header-bar.js           (145 L) — Daybar fecha_iso, jornada (onJornadaChange), ⭐, sync y dot
│   │   ├── inspector-panel.js      (64 L)  — Inspector técnico (CSV 41 cols, Eventos y Raw JSON)
│   │   ├── live-console.js         (183 L) — Consola Live limpia con tareas legibles y tope automático
│   │   ├── nonlinear-slider.js     (109 L) — Slider no lineal paralelo (zoom 5–25%)
│   │   ├── sleep-panel.js          (158 L) — Despertar limpio (Descanso bipolar + sueño) y Acostarse
│   │   ├── tasks-habits-panel.js   (270 L) — Tareas (≤3 palabras, sin IDs) y Hábitos de hoy
│   │   └── view-help.js            (61 L)  — Tarjetas de ayuda contextual visibles solo con ⓘ
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   ├── tasks.js                (36 L)  — Etiquetas cortas ≤3 palabras de tareas sin IDs (sin DOM)
│   │   └── time.js                 (261 L) — Día lógico 05:00, hito inteligente, eje doble despertar→acostarse
│   ├── views/
│   │   ├── ajustes.js              (265 L) — Ajustes 6 sub-pestañas (ayuda tras ⓘ, Inspector y fuentes reales)
│   │   ├── emocional.js            (188 L) — Formulario único arrancando en Nota libre (<select> Tipo, 8 opciones)
│   │   ├── ficha.js                (218 L) — Ficha 4 acordeones limpia (sin Clima del día, tareas legibles)
│   │   ├── live.js                 (43 L)  — Vista 1: Live (Hitos, Tramo, Tareas y Hábitos)
│   │   └── timeline.js             (281 L) — Vista Timeline acotada, compacta y colapsable
│   ├── main.js                     (114 L) — Router hash (#live), toggle global ⓘ (reset al navegar), apariencia y SW
│   ├── migrate.js                  (295 L) — Migrador v1/v2.x/v3.0 -> v3.1 (preserva clima_emocional legado en raw)
│   ├── projections.js              (271 L) — Métricas, 42 cols Sheets, 41 CSV y Eventos (sin DOM)
│   ├── schema.js                   (283 L) — Esquema v3.1 sin clima_emocional, normalizeFontSize (sin DOM)
│   ├── store-io.js                 (117 L) — I/O localStorage/memoria, remapeo, backup (sin DOM)
│   ├── store.js                    (243 L) — Store reactivo offline-first y colas (sin DOM)
│   └── sync.js                     (235 L) — Cliente Code.gs bidireccional + bootstrap (sin DOM)
├── tests/verify-core.mjs           (289 L) — Suite automática v3.1 + paridad Code.gs (42 cols) + labels tareas
├── .gitattributes                  (2 L)   — Atributos Git
├── .gitignore                      (3 L)   — Exclusiones Git
├── ARCHITECTURE.md                 (63 L)  — Constitución técnica y reconciliación v2.3/v3.x
├── icon.svg                        (9 L)   — Icono SVG PWA
├── index.html                      (69 L)  — Cascarón HTML5 ES Modules v3.1 + botón ⓘ + Google Fonts
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (41 L)  — Guía de uso y verificación
├── REPO_MAP.md                     (111 L) — Este mapa del repositorio
└── sw.js                           (102 L) — Service Worker v3-1-5 (no-cache revalidation + Google Fonts SWR)
```

## Contratos y Símbolos Exportados

- **Núcleo puro (sin DOM):**
  - `js/utils/time.js`: `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds`.
  - `js/utils/curves.js`: `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
  - `js/utils/tasks.js`: `formatShortTaskLabel`, `resolveTaskShortLabel`.
  - `js/catalogs/axes-tags.js`: `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
  - `js/catalogs/habits.js`: `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
  - `js/catalogs/templates.js`: `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
  - `js/schema.js`: `SCHEMA_VERSION` (`'3.1'`), `VIEW_IDS` (`['live', ...]`), `CHECKIN_IDS` (`6`), `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES` (`16.5..19.5`), `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
  - `js/projections.js`: `FICHAS_DIARIAS_HEADERS` (`42` cols), `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv` (`41` cols sin `raw_state_json`), `buildAtomicEvents`.
  - `js/migrate.js`: `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3`.
  - `js/store-io.js`: `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup`.
  - `js/store.js`: `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState`.
  - `js/sync.js`: `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync`.
- **Capa UI y Vistas:**
  - `js/ui/dom.js`: `el`, `setChildren`, `showToast`, `applyAppearanceToDom`.
  - `js/ui/view-help.js`: `buildViewHelpCard`.
  - `js/ui/compact-picker.js`: `createCompactMultiSelect`.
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

## Verificación (`v3.1` — `TS-11`)

- Todos los archivos `.js`, `.css` y `.gs` están en **≤ 295 líneas** (`js/migrate.js` máx. `295 L`, `tests/verify-core.mjs` `289 L`).
- Cero referencias a `document.` fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** (`42` columnas en paridad exacta con `apps-script/Code.gs`, `41` columnas CSV sin `valencia_m10_10`/`energia_m10_10`, `clima_emocional` retirado de fichas nuevas y preservado en `raw_state_json` legado, helpers de etiquetas de tareas ≤3 palabras).
- Navegador local E2E (`430×932`, `#live`, `#timeline`, `#emocional`, `#ficha`, `#ajustes` → `Inspector` + actualización en vivo `sw.js` `v3-1-3` + persistencia tras recarga): **PASS** (`0` errores de consola).
