# REPO_MAP — Tracking System v3.1

Actualizado: 2026-12-26 · **`v3.1` (`TS-09`) en `main`** (Vista Live, 6 hitos fijos + panel inferior adaptativo, Timeline dinámico con edición manual de horas y energía unificada `-10..+10`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on de ingeniería
├── apps-script/Code.gs             (281 L) — Backend v3.1 (44 cols Fichas_Diarias + Pendientes A:I)
├── css/
│   ├── components.css              (250 L) — Botones, píldoras, chips, formularios y tabs
│   ├── controls.css                (226 L) — Float slider, curva no lineal, dual-range + inputs HH:MM
│   ├── layout.css                  (175 L) — Cascarón móvil, daybar, nav fija y toast
│   ├── tokens.css                  (48 L)  — Tokens tema oscuro, estados y colores Capa 1
│   ├── views-extra.css             (206 L) — Estilos emocional, ficha (acordeones) y ajustes
│   └── views.css                   (223 L) — Estilos Live (grid 3×2 hitos) y Timeline
├── js/
│   ├── catalogs/
│   │   ├── axes-tags.js            (119 L) — Metadatos 4 ejes y matriz chips eje_1×eje_2 (sin DOM)
│   │   ├── habits.js               (213 L) — Hábitos evolutivos + cenar_sin_movil (sin DOM)
│   │   └── templates.js            (206 L) — Plantillas (energía -10..+10), factores y Russell/GEW (sin DOM)
│   ├── ui/
│   │   ├── block-card.js           (283 L) — Tarjeta editable 4 capas + síntesis de bloque
│   │   ├── checkins-panel.js       (245 L) — Tarjeta 6 hitos fijos + pestaña inferior adaptativa
│   │   ├── dom.js                  (93 L)  — Helpers el(), setChildren(), showToast y apariencia DOM
│   │   ├── dual-range.js           (168 L) — Slider doble punto dinámico + edición manual HH:MM
│   │   ├── emotion-editor.js       (170 L) — Cuadrícula Russell/GEW y factores por familias
│   │   ├── float-slider.js         (142 L) — Slider float Poka-Yoke null ('—') vs 0.00 / ×
│   │   ├── habits-config.js        (193 L) — CRUD hábitos evolutivos + aviso >5 activos
│   │   ├── header-bar.js           (144 L) — Daybar fecha_iso, jornada, ⭐, sync y live dot
│   │   ├── live-console.js         (178 L) — Consola Live separada de 4 ejes con tope Poka-Yoke
│   │   ├── nonlinear-slider.js     (109 L) — Slider no lineal Capa 4 (zoom 5–25%)
│   │   ├── sleep-panel.js          (227 L) — Cuerpos adaptativos Despertar (sueño ayer→hoy) y Acostarse
│   │   └── tasks-habits-panel.js   (269 L) — Bandeja Pendientes A:I y Hábitos de hoy (A/B/C)
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   └── time.js                 (241 L) — Día lógico 05:00, hito inteligente, eje Timeline dinámico (sin DOM)
│   ├── views/
│   │   ├── ajustes.js              (253 L) — Vista Ajustes completa (Drive, Hábitos, Plantillas, Estilo, Backup)
│   │   ├── emocional.js            (243 L) — Vista Emocional unificada (energía -10..+10, blindada)
│   │   ├── ficha.js                (235 L) — Vista Ficha 4 acordeones e inspector CSV (43 cols)
│   │   ├── live.js                 (43 L)  — Vista 1: Live (Hitos, Consola Live, Pendientes y Hábitos)
│   │   └── timeline.js             (259 L) — Vista Timeline dinámica desde despertar y bloques 4 capas
│   ├── main.js                     (93 L)  — Router hash (#live por defecto), apariencia, daybar y SW
│   ├── migrate.js                  (280 L) — Migrador v1/v2.x/v3.0 -> v3.1 preservando null (sin DOM)
│   ├── projections.js              (272 L) — Métricas, 44 cols Sheets, 43 CSV y Eventos (sin DOM)
│   ├── schema.js                   (278 L) — Esquema v3.1, 6 hitos, energía unificada, tope Poka-Yoke (sin DOM)
│   ├── store-io.js                 (117 L) — I/O localStorage/memoria, remapeo, backup (sin DOM)
│   ├── store.js                    (244 L) — Store reactivo offline-first y colas (sin DOM)
│   └── sync.js                     (235 L) — Cliente Code.gs bidireccional + bootstrap (sin DOM)
├── tests/verify-core.mjs           (288 L) — Suite automática v3.1 + paridad Code.gs (44 cols)
├── .gitattributes                  (2 L)   — Atributos Git
├── .gitignore                      (3 L)   — Exclusiones Git
├── ARCHITECTURE.md                 (63 L)  — Constitución técnica y reconciliación v2.3/v3.x
├── icon.svg                        (9 L)   — Icono SVG PWA
├── index.html                      (63 L)  — Cascarón HTML5 ES Modules v3.1 (pestaña Live)
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (41 L)  — Guía de uso y verificación
├── REPO_MAP.md                     (101 L) — Este mapa del repositorio
└── sw.js                           (76 L)  — Service Worker caché tracking-system-v3-1
```

## Contratos y Símbolos Exportados

- **Núcleo puro (sin DOM):**
  - `js/utils/time.js`: `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds`.
  - `js/utils/curves.js`: `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
  - `js/catalogs/axes-tags.js`: `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
  - `js/catalogs/habits.js`: `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
  - `js/catalogs/templates.js`: `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
  - `js/schema.js`: `SCHEMA_VERSION` (`'3.1'`), `VIEW_IDS` (`['live', ...]`), `CHECKIN_IDS` (`6`), `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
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
  - `js/ui/block-card.js`: `createBlockCardElement`.
  - `js/ui/emotion-editor.js`: `buildEmotionGrid`, `buildFactorSelector`.
  - `js/ui/habits-config.js`: `renderHabitsConfigPanel`.
  - `js/main.js`: `navigateTo`, `initApp`.
  - `js/views/*`: `viewMeta` (`{ id, title, subtitle }`) y `renderView(container)`.

## Verificación (`v3.1` — `TS-09`)

- Todos los archivos `.js`, `.css` y `.gs` están en **≤ 283 líneas** (`js/ui/block-card.js` máx. `283 L`).
- Cero referencias a `document.` fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** (`44` columnas en paridad exacta con `apps-script/Code.gs`, `43` columnas CSV, migración `v2.3`/`v3.0 -> v3.1` preservando `null`).
- Navegador local E2E (`#live`, `#timeline`, `#emocional`, `#ficha`, `#ajustes` + persistencia tras recarga): **PASS** (`0` errores de consola, `0` badges internos visibles, `0` nodos `"null"`).
