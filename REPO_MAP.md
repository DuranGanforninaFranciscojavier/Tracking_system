# REPO_MAP — Tracking System v3.9 (TS-22)

Actualizado: 2027-01-01 · Tope duro: `<= 300` líneas por archivo `.js`/`.css`/`.gs`/`.mjs` · Cero DOM fuera de `js/main.js`, `js/ui/` y `js/views/`.

## Árbol, líneas exactas (`wc -l`) y símbolos exportados

| Archivo | Líneas | Exportaciones / Rol |
|---|---:|---|
| `ARCHITECTURE.md` | 65 | Doc |
| `README.md` | 47 | Doc |
| `apps-script/BackupRaw.gs` | 94 | Recurso |
| `apps-script/Code.gs` | 176 | `doGet`, `doPost` |
| `apps-script/Planificacion.gs` | 284 | Recurso |
| `css/components.css` | 251 | Estilos |
| `css/controls.css` | 298 | Estilos |
| `css/layout.css` | 214 | Estilos |
| `css/tasks.css` | 237 | Estilos |
| `css/tokens.css` | 48 | Estilos |
| `css/views-extra.css` | 272 | Estilos |
| `css/views.css` | 294 | Estilos |
| `icon.svg` | 9 | Recurso |
| `index.html` | 70 | Recurso |
| `js/catalogs/axes-tags.js` | 119 | `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags` |
| `js/catalogs/habits.js` | 278 | `HABIT_TIPOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `HABIT_FUNCTIONAL_GROUPS`, `HABIT_FUNCTIONAL_GROUP_META`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `SPAN_MILESTONE_IDS`, `SPAN_MILESTONE_HABITS`, `isSpanMilestoneId`, `getSpanMilestoneDef`, `isSpanMilestoneBlock`, `getHabitFunctionalGroup`, `normalizeHabitDefinition`, `getHabitGroup`, `isHabitLinkable`, `getActiveHabitsForDay` |
| `js/catalogs/task-views.js` | 296 | `PRIMARY_TASK_VIEWS`, `SECONDARY_TASK_VIEWS`, `ALL_TASK_VIEWS`, `TASK_VIEW_IDS`, `DEFAULT_EXPLORER_WAGONS`, `EXPLORER_WAGON_META`, `EXPLORER_ORDERS`, `ESTIMADO_BUCKETS`, `SOFA_ENTORNOS`, `SALIDAS_ENTORNOS`, `getTaskViewById`, `normalizeExplorerWagons`, `reorderExplorerWagons`, `getEstimadoBucketId`, `compareTaskNodes`, `getMissingFieldsForNode`, `formatMissingFieldsHint`, `partitionByUniversalInboxRule`, `groupByImportanceBands`, `groupByEstimadoBuckets`, `computeAhoraView`, `computeSofaView`, `computeSalidasView`, `computeMapaView`, `computeArchivoView`, `computeExplorerStep` |
| `js/catalogs/templates.js` | 229 | `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `normalizeTemplateConfig`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog` |
| `js/main.js` | 117 | `navigateTo`, `initApp` |
| `js/migrate.js` | 296 | `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3` |
| `js/projections.js` | 283 | `FICHAS_DIARIAS_HEADERS`, `EVENT_HEADERS`, `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv`, `buildAtomicEvents` |
| `js/rebuild.js` | 97 | `buildTelemetryRebuildPayload`, `rebuildTelemetryFromRaw` |
| `js/schema.js` | 290 | `SCHEMA_VERSION`, `VIEW_IDS`, `CHECKIN_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `NO_PRIMARY_TASK_MODES`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `clearPrimaryTaskIfRelaxMode`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord` |
| `js/store-io.js` | 174 | `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `removeKey`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `readWorkSchedule`, `writeWorkSchedule`, `readPlanningConfig`, `writePlanningConfig`, `readAllLocalDayRecords`, `applyFullBackup` |
| `js/store.js` | 206 | `setTaskSyncTrigger`, `triggerImmediateTaskSync`, `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `startActiveSession`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getHechasPorPadre`, `setHechasPorPadre`, `getActiveTaskView`, `setActiveTaskView`, `getExplorerWagons`, `saveExplorerWagons`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `setTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `getPendingCloseIds`, `setPendingCloseIds`, `getRecentHechasCache`, `setRecentHechasCache`, `getConsolidatedBlockIds`, `setConsolidatedBlockIds`, `readLegacyTasksExtRaw`, `deleteLegacyTasksExtRaw`, `remapTaskIdsAcrossDays`, `getWorkSchedule`, `saveWorkSchedule`, `getPlanningConfig`, `savePlanningConfig`, `listLocalDayRecords`, `exportFullBackup`, `importFullBackup`, `getState` |
| `js/sync.js` | 237 | `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `fetchAllRawDays`, `postRebuildTelemetry`, `pushHabitsConfig`, `pushTemplatesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync` |
| `js/task-gate.js` | 207 | `REOPEN_WINDOW_DAYS`, `applyChainUnblockingLocal`, `migrateLegacyTasksExtOnce`, `filterIncomingPendientes`, `ackPendingCloseIds`, `upsertTask`, `closeTask`, `reopenTask`, `consolidateBlockTasks` |
| `js/ui/action-block-list.js` | 133 | `renderAhoraActionBlocks` |
| `js/ui/block-card-layers.js` | 280 | `buildBlockLayers` |
| `js/ui/block-card.js` | 202 | `createBlockCard`, `createBlockCardElement` |
| `js/ui/checkin-timer.js` | 279 | `buildSpanMilestoneAdaptivePanel` |
| `js/ui/checkins-panel.js` | 238 | `CHECKIN_META`, `buildAdaptiveCheckinPanel`, `renderCheckinsCard` |
| `js/ui/compact-picker.js` | 79 | `createCompactMultiSelect` |
| `js/ui/dom.js` | 91 | `el`, `setChildren`, `showToast`, `applyAppearanceToDom` |
| `js/ui/drive-panel.js` | 129 | `renderDrivePanel` |
| `js/ui/dual-range.js` | 180 | `createDualTimeRange` |
| `js/ui/emotion-editor.js` | 173 | `buildEmotionGrid`, `buildFactorSelector` |
| `js/ui/float-slider.js` | 150 | `createFloatSlider` |
| `js/ui/habits-config.js` | 223 | `renderHabitsConfigPanel` |
| `js/ui/header-bar.js` | 145 | `initHeaderBar` |
| `js/ui/inspector-panel.js` | 64 | `renderInspectorPanel` |
| `js/ui/live-console.js` | 260 | `startLinkedLiveSession`, `renderLiveConsole` |
| `js/ui/nonlinear-slider.js` | 109 | `createNonlinearPctSlider` |
| `js/ui/planning-panel.js` | 136 | `buildPlanningCapacityCard` |
| `js/ui/sleep-panel.js` | 158 | `buildDespertarAdaptiveBody`, `buildAcostarseAdaptiveBody` |
| `js/ui/span-block-layers.js` | 207 | `buildSpanBlockLayers` |
| `js/ui/steps-editor.js` | 99 | `buildStepsEditor` |
| `js/ui/task-editor.js` | 181 | `upsertTaskAction`, `completeTaskAction`, `createTaskEditorForm` |
| `js/ui/task-explorer.js` | 195 | `renderExplorerView` |
| `js/ui/task-list-renderer.js` | 202 | `renderMissingInboxBanner`, `renderTaskViewContent` |
| `js/ui/task-row.js` | 151 | `createTaskRow` |
| `js/ui/task-views-nav.js` | 69 | `buildTaskViewsNav` |
| `js/ui/tasks-habits-panel.js` | 284 | `renderTasksAndHabits` |
| `js/ui/view-help.js` | 61 | `buildViewHelpCard` |
| `js/utils/calibration.js` | 182 | `DEFAULT_ORACLE_CONFIG`, `DEFAULT_PLANNING_CONFIG`, `normalizeOracleConfig`, `normalizePlanningConfig`, `exportOracleConfigJson`, `parseOracleConfigJson`, `computeTaskCalibration`, `computeCalibrationSummary` |
| `js/utils/curves.js` | 103 | `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote` |
| `js/utils/day-slots.js` | 107 | `DEFAULT_WORK_SCHEDULE`, `FRANJA_META`, `normalizeWorkSchedule`, `resolveFranja`, `formatFranjaLabel`, `extractHHMMFromIso`, `buildTimestampIsoForHHMM` |
| `js/utils/oracle-clock.js` | 276 | `computeBlockFocusPurity`, `computeTaskTimeState`, `computeBiologicalMinutes`, `computeWorkMinutes`, `computePendingBioToday`, `computeDayCapacityMetrics`, `buildOracleHorizonClock` |
| `js/utils/oracle-layer1.js` | 291 | `computeDroughtState`, `extractDependencyIds`, `computeUrgencyBonus`, `propagateReverseDeadlines`, `evaluateLayer1` |
| `js/utils/oracle-layer2.js` | 212 | `canAbsorbEnvironment`, `canElevateEnvironment`, `computeSharedEnvWeight`, `computeSharedModeWeight`, `computeSharedFriccionWeight`, `computeAttraction`, `orderBlockEntriesDeterministically`, `buildActionBlocksLayer2` |
| `js/utils/oracle-layer3.js` | 207 | `computeBlockMetricsLayer3`, `computeBlockMetricsFromExplicitDeadline`, `orderAndPackBlocksLayer3` |
| `js/utils/scheduler.js` | 238 | `buildSchedulePlan`, `buildAhoraBlocksModel` |
| `js/utils/span-milestones.js` | 210 | `SCREEN_COACT_TYPES`, `hasScreenCoactivity`, `findSpanMilestoneBlock`, `getActiveSpanMilestoneId`, `getSpanMilestoneStatus`, `deriveDuchaMomentoFromBlock`, `deriveMealNoPhoneState`, `closeActiveSessionIntoDay`, `startSpanMilestoneOnDay`, `finishSpanMilestoneOnDay`, `upsertManualSpanMilestoneBlock` |
| `js/utils/task-fields.js` | 101 | `TASK_ID_RE`, `TASK_HEADERS_27`, `parseFlag01`, `parseExactMinutes`, `parseDependenciasIds`, `serializeDependenciasIds`, `parsePasosJson`, `serializePasosJson`, `sumPasosMinutes` |
| `js/utils/tasks.js` | 271 | `MAX_TASK_DEPTH`, `TASK_ESTADOS`, `TASK_MODOS`, `TASK_ENTORNOS`, `TASK_AREAS`, `TASK_PESOS`, `TASK_PESO_DOTS`, `TASK_PESO_ORDER`, `TASK_ENTORNO_META`, `TASK_MODO_META`, `formatShortTaskLabel`, `resolveTaskShortLabel`, `LEGACY_PESO_TO_MIN`, `parseImportancia`, `parseEstimadoM`, `formatEstimadoM`, `normalizeTaskNode`, `buildTaskTree`, `getValidParentOptions`, `filterTasksForBlockMode` |
| `js/utils/time.js` | 277 | `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `clampRetroactiveStartM`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds` |
| `js/views/ajustes.js` | 247 | `viewMeta`, `renderView` |
| `js/views/emocional.js` | 218 | `viewMeta`, `renderView` |
| `js/views/ficha.js` | 249 | `viewMeta`, `renderView` |
| `js/views/live.js` | 59 | `viewMeta`, `renderView` |
| `js/views/timeline.js` | 288 | `viewMeta`, `renderView` |
| `manifest.json` | 19 | Recurso |
| `sw.js` | 126 | Recurso |
| `tests/verify-apps-script.mjs` | 262 | `runAppsScriptTests` |
| `tests/verify-core.mjs` | 291 | Recurso |
| `tests/verify-ts14.mjs` | 138 | `runTs14Tests` |
| `tests/verify-ts15.mjs` | 158 | `runTs15Tests` |
| `tests/verify-ts16.mjs` | 110 | `runTs16Tests` |
| `tests/verify-ts17.mjs` | 134 | `runTs17Tests` |
| `tests/verify-ts18.mjs` | 53 | `runTs18Tests` |
| `tests/verify-ts19.mjs` | 198 | `runTs19Tests` |
| `tests/verify-ts20.mjs` | 101 | `runTs20Tests` |
| `tests/verify-ts21.mjs` | 105 | `runTs21Tests` |
| `tests/verify-ts22.mjs` | 203 | `runTs22Tests` |
| `util/laboratorio_or_culo_r2_simulador_y_atlas_de_f_rmulas.html` | 2372 | Recurso |
| `util/laboratorio_or_culo_r2_simulador_y_gr_ficas_de_calibraci_n.html` | 1787 | Recurso |
