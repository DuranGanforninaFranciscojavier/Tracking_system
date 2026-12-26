# REPO_MAP — Tracking System v3.0

Actualizado: 2026-12-26 · Entrega 1 completada (`TS-02` + `TS-03`) · Respaldo v2.3: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada entrega/ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/rules/tracking-system.md (38 L)  — Regla always_on v3.0
├── apps-script/Code.gs             (281 L) — Backend v3.0 (43 cols Fichas_Diarias + Pendientes A:I)
├── css/
│   ├── components.css              (107 L) — Tarjetas, badges, listas y pestañas
│   ├── layout.css                  (89 L)  — Cascarón móvil y nav inferior fija
│   └── tokens.css                  (41 L)  — Tokens tema oscuro y colores Capa 1
├── js/
│   ├── catalogs/
│   │   ├── axes-tags.js            (119 L) — Metadatos 4 ejes y matriz chips eje_1×eje_2 (sin DOM)
│   │   ├── habits.js               (208 L) — 15 hábitos evolutivos rescatados v2.3 (sin DOM)
│   │   └── templates.js            (207 L) — Plantillas, factores y Russell/GEW (sin DOM)
│   ├── utils/
│   │   ├── curves.js               (103 L) — Curva no lineal 5–25%, roundFloat2, nota '|' (sin DOM)
│   │   └── time.js                 (184 L) — Día lógico 05:00, zoom sueño, hueco tarde (sin DOM)
│   ├── views/
│   │   ├── ajustes.js              (51 L)  — Stub vista Ajustes (Entrega 3 / TS-08)
│   │   ├── buenos-dias.js          (52 L)  — Stub vista Buenos días (Entrega 2 / TS-04)
│   │   ├── emocional.js            (52 L)  — Stub vista Emocional (Entrega 3 / TS-06)
│   │   ├── ficha.js                (52 L)  — Stub vista Ficha (Entrega 3 / TS-07)
│   │   └── timeline.js             (53 L)  — Stub vista Timeline (Entrega 2 / TS-05)
│   ├── main.js                     (85 L)  — Router hash 5 vistas y registro SW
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
├── index.html                      (56 L)  — Cascarón HTML5 ES Modules
├── manifest.json                   (19 L)  — Manifiesto PWA
├── README.md                       (41 L)  — Guía v3.0, verificación y 3 entregas
├── REPO_MAP.md                     (70 L)  — Este mapa del repositorio
└── sw.js                           (61 L)  — Service Worker caché tracking-system-v3-ts03
```

## Contratos y Símbolos Exportados

- **`js/utils/time.js`:** `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`.
- **`js/utils/curves.js`:** `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote`.
- **`js/catalogs/axes-tags.js`:** `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags`.
- **`js/catalogs/habits.js`:** `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay`.
- **`js/catalogs/templates.js`:** `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog`.
- **`js/schema.js`:** `SCHEMA_VERSION`, `VIEW_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord`.
- **`js/projections.js`:** `FICHAS_DIARIAS_HEADERS` (`43` cols), `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv`, `buildAtomicEvents`.
- **`js/migrate.js`:** `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3`.
- **`js/store-io.js`:** `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup`.
- **`js/store.js`:** `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState`.
- **`js/sync.js`:** `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync`.
- **`js/main.js`:** `navigateTo`, `initApp`.
- **`js/views/*`:** `viewMeta` (`{ id, title, subtitle, ticket }`) y `renderView(container)`.

## Verificación (`Entrega 1`)

- Todos los archivos `.js`, `.css` y `.gs` están en **≤ 281 líneas** (`apps-script/Code.gs` máx. `281 L`; `js/migrate.js` máx. JS `278 L`).
- Cero referencias a `document.` fuera de `js/main.js` y `js/views/*`.
- `node tests/verify-core.mjs`: **OK** (paridad 1:1 de `43` columnas en `Code.gs`, invariante emocional blindado, migración `v2.3` y sync roundtrip simulado).
