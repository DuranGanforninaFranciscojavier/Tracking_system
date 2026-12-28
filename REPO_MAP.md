# REPO_MAP — Tracking System v3.2 (TS-13)

Actualizado: 2026-12-28 · Tope duro: `<= 300` líneas por archivo `.js`/`.css`/`.gs`/`.mjs` · Cero DOM fuera de `js/main.js`, `js/ui/` y `js/views/`.

## Árbol, líneas exactas (`wc -l`) y símbolos exportados

| Archivo | Líneas | Exportaciones / Rol |
|---|---:|---|
| `ARCHITECTURE.md` | 65 | Doc |
| `README.md` | 47 | Doc |
| `apps-script/BackupRaw.gs` | 94 | Recurso |
| `apps-script/Code.gs` | 176 | `doGet`, `doPost` |
| `apps-script/Planificacion.gs` | 298 | Recurso |
| `css/components.css` | 251 | Estilos |
| `css/controls.css` | 298 | Estilos |
| `css/layout.css` | 214 | Estilos |
| `css/tasks.css` | 220 | Estilos |
| `css/tokens.css` | 48 | Estilos |
| `css/views-extra.css` | 217 | Estilos |
| `css/views.css` | 277 | Estilos |
| `icon.svg` | 9 | Recurso |
| `index.html` | 70 | Recurso |
| `js/catalogs/axes-tags.js` | 119 | `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags` |
| `js/catalogs/habits.js` | 222 | `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay` |
| `js/catalogs/task-presets.js` | 167 | `PRESET_LAYOUTS`, `PRESET_GROUPINGS`, `PRESET_ORDERS`, `DEFAULT_TASK_PRESETS`, `INBOX_VIEW_PRESET`, `ARCHIVO_VIEW_PRESET`, `normalizeTaskPreset`, `applyPresetToTasks`, `groupByPriorityBands` |
| `js/catalogs/templates.js` | 229 | `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `normalizeTemplateConfig`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog` |
| `js/main.js` | 114 | `navigateTo`, `initApp` |
| `js/migrate.js` | 296 | `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3` |
| `js/projections.js` | 276 | `FICHAS_DIARIAS_HEADERS`, `EVENT_HEADERS`, `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv`, `buildAtomicEvents` |
| `js/rebuild.js` | 97 | `buildTelemetryRebuildPayload`, `rebuildTelemetryFromRaw` |
| `js/schema.js` | 283 | `SCHEMA_VERSION`, `VIEW_IDS`, `CHECKIN_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord` |
| `js/store-io.js` | 121 | `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `applyFullBackup` |
| `js/store.js` | 283 | `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getHechasPorPadre`, `setHechasPorPadre`, `getTaskPresets`, `saveTaskPresets`, `getActiveLivePresetId`, `setActiveLivePresetId`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `remapTaskIdsAcrossDays`, `exportFullBackup`, `importFullBackup`, `getState` |
| `js/sync.js` | 254 | `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `fetchAllRawDays`, `postRebuildTelemetry`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync` |
| `js/ui/block-card-layers.js` | 235 | `buildBlockLayers` |
| `js/ui/block-card.js` | 193 | `createBlockCard`, `createBlockCardElement` |
| `js/ui/checkins-panel.js` | 259 | `CHECKIN_META`, `buildAdaptiveCheckinPanel`, `renderCheckinsCard` |
| `js/ui/compact-picker.js` | 79 | `createCompactMultiSelect` |
| `js/ui/dom.js` | 91 | `el`, `setChildren`, `showToast`, `applyAppearanceToDom` |
| `js/ui/drive-panel.js` | 129 | `renderDrivePanel` |
| `js/ui/dual-range.js` | 180 | `createDualTimeRange` |
| `js/ui/emotion-editor.js` | 173 | `buildEmotionGrid`, `buildFactorSelector` |
| `js/ui/ficha-tasks-card.js` | 166 | `renderFichaTasksCard` |
| `js/ui/float-slider.js` | 150 | `createFloatSlider` |
| `js/ui/habits-config.js` | 193 | `renderHabitsConfigPanel` |
| `js/ui/header-bar.js` | 145 | `initHeaderBar` |
| `js/ui/inspector-panel.js` | 64 | `renderInspectorPanel` |
| `js/ui/live-console.js` | 203 | `startLinkedLiveSession`, `renderLiveConsole` |
| `js/ui/nonlinear-slider.js` | 109 | `createNonlinearPctSlider` |
| `js/ui/preset-editor.js` | 139 | `createPresetEditorForm` |
| `js/ui/sleep-panel.js` | 158 | `buildDespertarAdaptiveBody`, `buildAcostarseAdaptiveBody` |
| `js/ui/task-editor.js` | 157 | `upsertTaskAction`, `completeTaskAction`, `createTaskEditorForm` |
| `js/ui/task-list-renderer.js` | 148 | `renderPresetTaskList` |
| `js/ui/task-row.js` | 100 | `createTaskRow` |
| `js/ui/tasks-habits-panel.js` | 251 | `renderTasksAndHabits` |
| `js/ui/view-help.js` | 61 | `buildViewHelpCard` |
| `js/utils/curves.js` | 103 | `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote` |
| `js/utils/tasks.js` | 229 | `MAX_TASK_DEPTH`, `TASK_ESTADOS`, `TASK_MODOS`, `TASK_ENTORNOS`, `TASK_AREAS`, `TASK_PESOS`, `TASK_PESO_DOTS`, `TASK_PESO_ORDER`, `TASK_ENTORNO_META`, `TASK_MODO_META`, `formatShortTaskLabel`, `resolveTaskShortLabel`, `normalizeTaskNode`, `buildTaskTree`, `getValidParentOptions`, `filterTasksForBlockMode` |
| `js/utils/time.js` | 261 | `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds` |
| `js/views/ajustes.js` | 218 | `viewMeta`, `renderView` |
| `js/views/emocional.js` | 188 | `viewMeta`, `renderView` |
| `js/views/ficha.js` | 230 | `viewMeta`, `renderView` |
| `js/views/live.js` | 44 | `viewMeta`, `renderView` |
| `js/views/timeline.js` | 281 | `viewMeta`, `renderView` |
| `manifest.json` | 19 | Recurso |
| `sw.js` | 111 | Recurso |
| `tests/verify-apps-script.mjs` | 246 | `runAppsScriptTests` |
| `tests/verify-core.mjs` | 291 | Recurso |
