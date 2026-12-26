# REPO_MAP — Tracking System v3.0

Actualizado: 2026-12-26 · **`v3.0` completa en `main`** (Entregas 1–3 cerradas: `TS-01` a `TS-08`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on v3.0
├── apps-script/Code.gs             (281 L) — Backend v3.0 (43 cols Fichas_Diarias + Pendientes A:I)
├── css/
│   ├── components.css              (250 L) — Botones, píldoras, chips, formularios y tabs
│   ├── controls.css                (201 L) — Float slider, curva no lineal, dual-range, barra 24h
│   ├── layout.css                  (175 L) — Cascarón móvil, daybar, nav fija y toast
│   ├── tokens.css                  (48 L)  — Tokens tema oscuro, estados y colores Capa 1
│   ├── views-extra.css             (206 L) — Estilos emocional, ficha (acordeones) y ajustes
│   └── views.css                   (217 L) — Estilos buenos-dias (TS-04) y timeline (TS-05)
├── js/
│   ├── catalogs/
│   │   ├── axes-tags.js            (119 L) — Metadatos 4 ejes y matriz chips eje_1×eje_2 (sin DOM)
│   │   ├── habits.js               (208 L) — 15 hábitos evolutivos rescatados v2.3 (sin DOM)
│   │   └── templates.js            (207 L) — Plantillas, factores y Russell/GEW (sin DOM)
│   ├── ui/
│   │   ├── block-card.js           (281 L) — Tarjeta editable 4 capas + síntesis de bloque
│   │   ├── checkins-panel.js       (155 L) — Hitos adaptativos (despertar/llegada/comer/ducha)
│   │   ├── dom.js                  (77 L)  — Helper seguro el(), showToast y apariencia DOM
│   │   ├── dual-range.js           (107 L) — Slider doble punto 05:00–05:00+1 (paso 5m)
│   │   ├── emotion-editor.js       (170 L) — Cuadrícula Russell/GEW y factores por familias
│   │   ├── float-slider.js         (142 L) — Slider float Poka-Yoke null ('—') vs 0.00 / ×
│   │   ├── habits-config.js        (193 L) — CRUD hábitos evolutivos + aviso >5 activos
│   │   ├── header-bar.js           (144 L) — Daybar fecha_iso, jornada, ⭐, sync y live dot
│   │   ├── live-console.js         (204 L) — Consola en vivo 4 capas con tope Poka-Yoke
│   │   ├── nonlinear-slider.js     (109 L) — Slider no lineal Capa 4 (zoom 5–25%)
│   │   └── tasks-habits-panel.js   (269 L) — Bandeja Pendientes A:I y Hábitos de hoy (A/B/C)
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   └── time.js                 (184 L) — Día lógico 05:00, zoom sueño, hueco tarde (sin DOM)
│   ├── views/
│   │   ├── ajustes.js              (254 L) — Vista Ajustes completa (TS-08)
│   │   ├── buenos-dias.js          (206 L) — Vista Buenos días completa (TS-04)
│   │   ├── emocional.js            (295 L) — Vista Emocional blindada completa (TS-06)
│   │   ├── ficha.js                (233 L) — Vista Ficha 4 acordeones e inspector (TS-07)
│   │   └── timeline.js             (238 L) — Vista Timeline 4 capas completa (TS-05)
│   ├── main.js                     (92 L)  — Router hash, apariencia, daybar y registro SW
│   ├── migrate.js                  (278 L) — Migrador v1/v2.x -> v3.0 sin pérdida (sin DOM)
│   ├── projections.js              (270 L) — Métricas, 43 cols Sheets, CSV y Eventos (sin DOM)
│   ├── schema.js                   (270 L) — Esquema v3.0, 4 capas, Poka-Yoke tope (sin DOM)
│   ├── store-io.js                 (117 L) — I/O localStorage/memoria, remapeo, backup (sin DOM)
│   ├── store.js                    (240 L) — Store reactivo offline-first y colas (sin DOM)
│   └── sync.js                     (235 L) — Cliente Code.gs bidireccional + bootstrap (sin DOM)
├── tests/verify-core.mjs           (216 L) — Suite automática L1/L2/7.0 + paridad Code.gs
├── .gitattributes                  (2 L)   — Atributos Git
├── .gitignore                      (3 L)   — Exclusiones Git
├── ARCHITECTURE.md                 (63 L)  — Constitución técnica y reconciliación v2.3/v3.0
├── icon.svg                        (9 L)   — Icono SVG PWA
├── index.html                      (63 L)  — Cascarón HTML5 ES Modules + daybar + toast
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (41 L)  — Guía v3.0, verificación y 3 entregas
├── REPO_MAP.md                     (98 L)  — Este mapa del repositorio
└── sw.js                           (75 L)  — Service Worker caché tracking-system-v3-0
```

## Contratos y Símbolos Exportados

- **Núcleo puro (sin DOM):**
  - `js/utils/time.js`: `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`.
  - `js/utils/curves.js`: `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
  - `js/catalogs/axes-tags.js`: `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
  - `js/catalogs/habits.js`: `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
  - `js/catalogs/templates.js`: `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
  - `js/schema.js`: `SCHEMA_VERSION`, `VIEW_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
  - `js/projections.js`: `FICHAS_DIARIAS_HEADERS` (`43` cols), `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv`, `buildAtomicEvents`.
  - `js/migrate.js`: `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3`.
  - `js/store-io.js`: `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup`.
  - `js/store.js`: `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState`.
  - `js/sync.js`: `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync`.
- **Capa UI y Vistas:**
  - `js/ui/dom.js`: `el`, `showToast`, `applyAppearanceToDom`.
  - `js/ui/float-slider.js`: `createFloatSlider`.
  - `js/ui/nonlinear-slider.js`: `createNonlinearPctSlider`.
  - `js/ui/dual-range.js`: `createDualTimeRange`.
  - `js/ui/header-bar.js`: `initHeaderBar`.
  - `js/ui/checkins-panel.js`: `CHECKIN_META`, `buildAdaptiveCheckinPanel`.
  - `js/ui/live-console.js`: `startLinkedLiveSession`, `renderLiveConsole`.
  - `js/ui/tasks-habits-panel.js`: `renderTasksAndHabits`.
  - `js/ui/block-card.js`: `createBlockCardElement`.
  - `js/ui/emotion-editor.js`: `buildEmotionGrid`, `buildFactorSelector`.
  - `js/ui/habits-config.js`: `renderHabitsConfigPanel`.
  - `js/main.js`: `navigateTo`, `initApp`.
  - `js/views/*`: `viewMeta` (`{ id, title, subtitle, ticket }`) y `renderView(container)`.

## Verificación (`v3.0` Completa)

- Todos los archivos `.js`, `.css` y `.gs` están en **≤ 295 líneas** (`js/views/emocional.js` máx. `295 L`).
- Cero referencias a `document.` fuera de `js/main.js`, `js/ui/*` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** · Navegador local E2E (las 5 vistas + persistencia tras recarga): **PASS** (`0` errores de consola).
