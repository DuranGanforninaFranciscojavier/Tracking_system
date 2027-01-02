# REPO_MAP — Tracking System v4.0 (TS-24 · rama next/v4)

Actualizado: 2027-01-02 · Tope duro: `<= 300` líneas por archivo `.js`/`.css`/`.gs`/`.mjs` · Cero DOM fuera de `js/main.js`, `js/ui/` y `js/views/`.

## Árbol, líneas exactas (`wc -l`) y símbolos exportados

| Archivo | Líneas | Exportaciones / Rol |
|---|---:|---|
| `.agent/rules/tracking-system.md` | 38 | Doc |
| `.gitattributes` | 2 | Recurso |
| `.gitignore` | 3 | Recurso |
| `apps-script/BackupRaw.gs` | 134 | Recurso |
| `apps-script/Code.gs` | 176 | `doGet`, `doPost` |
| `apps-script/Planificacion.gs` | 284 | Recurso |
| `ARCHITECTURE.md` | 65 | Doc |
| `css/components.css` | 251 | Estilos |
| `css/controls.css` | 298 | Estilos |
| `css/layout.css` | 214 | Estilos |
| `css/live-block.css` | 194 | Estilos |
| `css/tasks.css` | 237 | Estilos |
| `css/tokens.css` | 48 | Estilos |
| `css/views-extra.css` | 272 | Estilos |
| `css/views.css` | 294 | Estilos |
| `icon.svg` | 9 | Recurso |
| `index.html` | 71 | Recurso |
| `js/catalogs/axes-tags.js` | 118 | `EJE_1_META`, `EJE_2_META`, `COACTIVIDAD_META`, `OBJECT_TAGS_MATRIX`, `getSuggestedObjectTags` |
| `js/catalogs/config-files.js` | 199 | `COACTIVIDADES_V4`, `DEFAULT_WORK_CALENDAR`, `normalizeWorkCalendar`, `getWeekdayKey`, `resolveWorkCalendarForDate`, `normalizeRecurringCommitments`, `resolveCommitmentsForDate`, `DEFAULT_ALLOWED_COACTIVITIES`, `normalizeAllowedCoactivities`, `getAllowedCoactivities`, `filterValidCoactivities` |
| `js/catalogs/habits.js` | 188 | `HABITS_CFG_HEADERS`, `HABIT_ROLES`, `HABIT_MODOS`, `HABIT_ESTADOS_VIDA`, `HABIT_CADENCIAS`, `HABIT_REF_JORNADA`, `HABIT_TIPOS`, `HABIT_FRANJAS`, `HABIT_GRUPOS`, `HABIT_FUNCTIONAL_GROUPS`, `HABIT_FUNCTIONAL_GROUP_META`, `MAX_RECOMMENDED_ACTIVE_HABITS`, `FRANJA_ORDER`, `FRANJA_LABELS`, `DEFAULT_HABITS_CATALOG`, `SPAN_MILESTONE_IDS`, `SPAN_MILESTONE_HABITS`, `isSpanMilestoneId`, `getSpanMilestoneDef`, `isSpanMilestoneBlock`, `getHabitFunctionalGroup`, `getHabitGroup`, `isHabitLinkable`, `normalizeHabitDefinition`, `getActiveHabitsForDay` |
| `js/catalogs/task-views.js` | 300 | `PRIMARY_TASK_VIEWS`, `SECONDARY_TASK_VIEWS`, `ALL_TASK_VIEWS`, `TASK_VIEW_IDS`, `DEFAULT_EXPLORER_WAGONS`, `EXPLORER_WAGON_META`, `EXPLORER_ORDERS`, `ESTIMADO_BUCKETS`, `SOFA_ENTORNOS`, `SALIDAS_ENTORNOS`, `getTaskViewById`, `normalizeExplorerWagons`, `reorderExplorerWagons`, `getEstimadoBucketId`, `compareTaskNodes`, `getMissingFieldsForNode`, `formatMissingFieldsHint`, `partitionByUniversalInboxRule`, `groupByImportanceBands`, `groupByEstimadoBuckets`, `computeAhoraView`, `computeSofaView`, `computeSalidasView`, `computeMapaView`, `computeArchivoView`, `computeExplorerStep` |
| `js/catalogs/templates.js` | 183 | `TEMPLATES_CFG_HEADERS`, `MAX_EMOTIONS_PER_RECORD`, `MAX_FACTORS_PER_RECORD`, `DEFAULT_FACTOR_CATALOGS`, `DEFAULT_EMOTIONS`, `EMOTION_ICONS`, `BLOCK_SYNTHESIS_TEMPLATE`, `DEFAULT_TEMPLATES_CATALOG`, `parsePriorityEmotions`, `normalizeTemplateConfig`, `getTemplateById`, `mergeFactorCatalog`, `mergeEmotionCatalog` |
| `js/main.js` | 117 | `navigateTo`, `initApp` |
| `js/migrate.js` | 237 | `LEGACY_COACT_MAP`, `migrateLegacyBlockToV3`, `migrateRecordToV3`, `migrateFullBackupToV3` |
| `js/projections.js` | 272 | `FICHAS_DIARIAS_HEADERS`, `EVENT_HEADERS`, `computeDayMetrics`, `projectDayToSheetRow`, `buildDailyCsv`, `buildAtomicEvents` |
| `js/rebuild.js` | 99 | `buildTelemetryRebuildPayload`, `rebuildTelemetryFromRaw` |
| `js/schema.js` | 273 | `SCHEMA_VERSION`, `VIEW_IDS`, `CHECKIN_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `NO_PRIMARY_TASK_MODES`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `HABIT_RECORD_STATES`, `VALID_FONT_SIZES`, `normalizeFontSize`, `FONT_FAMILIES`, `generateId`, `clearPrimaryTaskIfRelaxMode`, `createTimeBlock`, `splitTimeBlockAtMidpoint`, `createActiveSession`, `finalizeActiveSession`, `createEmotionalRecord`, `createEmptyDayRecord`, `validateDayRecord` |
| `js/store-io.js` | 191 | `STORE_KEYS`, `getStorage`, `readJson`, `writeJson`, `removeKey`, `listDayKeys`, `remapTaskIdsInStorage`, `buildFullBackup`, `readWorkSchedule`, `writeWorkSchedule`, `readPlanningConfig`, `writePlanningConfig`, `readWorkCalendarCfg`, `writeWorkCalendarCfg`, `readRecurringCommitmentsCfg`, `writeRecurringCommitmentsCfg`, `readAllowedCoactivitiesCfg`, `writeAllowedCoactivitiesCfg`, `readAllLocalDayRecords`, `applyFullBackup` |
| `js/store.js` | 219 | `setTaskSyncTrigger`, `triggerImmediateTaskSync`, `getActiveDateIso`, `setActiveDateIso`, `subscribe`, `getDayRecord`, `ensureDayRecord`, `getSyncQueue`, `enqueueDaySync`, `dequeueDaySync`, `saveDayRecord`, `saveDayPatch`, `startActiveSession`, `resetDayRecord`, `getHabitsCfg`, `saveHabitsCfg`, `getTemplatesCfg`, `saveTemplatesCfg`, `getHechasPorPadre`, `setHechasPorPadre`, `getActiveTaskView`, `setActiveTaskView`, `getExplorerWagons`, `saveExplorerWagons`, `getCustomCatalog`, `saveCustomCatalog`, `getAppearance`, `saveAppearance`, `getTasksCache`, `setTasksCache`, `getTasksQueue`, `setTasksQueue`, `enqueueTaskMutation`, `clearTasksQueue`, `getPendingCloseIds`, `setPendingCloseIds`, `getRecentHechasCache`, `setRecentHechasCache`, `getConsolidatedBlockIds`, `setConsolidatedBlockIds`, `readLegacyTasksExtRaw`, `deleteLegacyTasksExtRaw`, `remapTaskIdsAcrossDays`, `getWorkSchedule`, `saveWorkSchedule`, `getPlanningConfig`, `savePlanningConfig`, `getWorkCalendarCfg`, `saveWorkCalendarCfg`, `getRecurringCommitmentsCfg`, `saveRecurringCommitmentsCfg`, `getAllowedCoactivitiesCfg`, `saveAllowedCoactivitiesCfg`, `listLocalDayRecords`, `exportFullBackup`, `importFullBackup`, `getState` |
| `js/sync.js` | 264 | `getSyncConfig`, `setSyncConfig`, `isSyncConfigured`, `pingSync`, `pushDayRecord`, `pullDayRecord`, `pullPendientes`, `pullBootstrap`, `fetchAllRawDays`, `postRebuildTelemetry`, `pushHabitsConfig`, `pushTemplatesConfig`, `pushCalendarConfig`, `pushCommitmentsConfig`, `pushCoactivitiesConfig`, `flushTasksMutations`, `flushSyncQueue`, `scheduleAutoSync` |
| `js/task-gate.js` | 216 | `REOPEN_WINDOW_DAYS`, `applyChainUnblockingLocal`, `migrateLegacyTasksExtOnce`, `filterIncomingPendientes`, `ackPendingCloseIds`, `upsertTask`, `closeTask`, `reopenTask`, `consolidateBlockTasks` |
| `js/ui/action-block-list.js` | 133 | `renderAhoraActionBlocks` |
| `js/ui/block-card-layers.js` | 282 | `buildBlockLayers` |
| `js/ui/block-card.js` | 202 | `createBlockCard`, `createBlockCardElement` |
| `js/ui/block-close-modal.js` | 220 | `openBlockCloseModal` |
| `js/ui/block-deviations.js` | 249 | `createBlockDeviationsBar` |
| `js/ui/checkin-timer.js` | 281 | `buildSpanMilestoneAdaptivePanel` |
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
| `js/ui/live-block-card.js` | 292 | `renderLiveBlockCard` |
| `js/ui/live-block-context.js` | 279 | `buildHabitActionBody`, `buildLiveContextAccordion` |
| `js/ui/live-console.js` | 123 | `startLinkedLiveSession`, `renderLiveConsole` |
| `js/ui/nonlinear-slider.js` | 109 | `createNonlinearPctSlider` |
| `js/ui/planning-panel.js` | 136 | `buildPlanningCapacityCard` |
| `js/ui/sleep-panel.js` | 158 | `buildDespertarAdaptiveBody`, `buildAcostarseAdaptiveBody` |
| `js/ui/span-block-layers.js` | 210 | `buildSpanBlockLayers` |
| `js/ui/steps-editor.js` | 99 | `buildStepsEditor` |
| `js/ui/task-editor.js` | 181 | `upsertTaskAction`, `completeTaskAction`, `createTaskEditorForm` |
| `js/ui/task-explorer.js` | 195 | `renderExplorerView` |
| `js/ui/task-item.js` | 283 | `createTaskItem` |
| `js/ui/task-list-renderer.js` | 202 | `renderMissingInboxBanner`, `renderTaskViewContent` |
| `js/ui/task-row.js` | 151 | `createTaskRow` |
| `js/ui/task-views-nav.js` | 69 | `buildTaskViewsNav` |
| `js/ui/tasks-habits-panel.js` | 287 | `renderTasksAndHabits` |
| `js/ui/thermal-pulse.js` | 221 | `createThermalPulseButton` |
| `js/ui/view-help.js` | 61 | `buildViewHelpCard` |
| `js/utils/block-container.js` | 207 | `VALID_MODOS`, `VALID_TASK_BLOCK_ESTADOS`, `VALID_TIME_ORIGINS`, `DEFAULT_HEALTHY_DRIFT_PCT`, `normalizeBlockSegments`, `normalizeBlockTasks`, `convertLegacyDispersionToSegment`, `evaluateHealthyDrift`, `closeBlockContainer` |
| `js/utils/block-policies.js` | 178 | `DEFAULT_BLOCK_POLICIES`, `DEFAULT_MICROBREAK_CONFIG`, `evaluateBlockPolicy`, `computeProrrogaMetrics`, `computeMicroBreakBudget`, `classifyMicroBreakMinutes` |
| `js/utils/calibration.js` | 182 | `DEFAULT_ORACLE_CONFIG`, `DEFAULT_PLANNING_CONFIG`, `normalizeOracleConfig`, `normalizePlanningConfig`, `exportOracleConfigJson`, `parseOracleConfigJson`, `computeTaskCalibration`, `computeCalibrationSummary` |
| `js/utils/curves.js` | 103 | `roundFloat2`, `sliderPosToPct`, `pctToSliderPos`, `projectCoactivityMinutes`, `appendAccumulativeNote` |
| `js/utils/day-slots.js` | 107 | `DEFAULT_WORK_SCHEDULE`, `FRANJA_META`, `normalizeWorkSchedule`, `resolveFranja`, `formatFranjaLabel`, `extractHHMMFromIso`, `buildTimestampIsoForHHMM` |
| `js/utils/episodes.js` | 117 | `DEFAULT_EPISODE_WINDOW_M`, `DEFAULT_THERMAL_MIN_MS`, `DEFAULT_THERMAL_MAX_MS`, `DEFAULT_THERMAL_EXPONENT`, `computeThermalHoldIntensity`, `computeEpisodeMetrics`, `recordEpisodePulse` |
| `js/utils/habits-day.js` | 139 | `HABIT_ACCION_ESTADOS`, `HABIT_REGLA_ESTADOS`, `HABIT_MARCO_ESTADOS`, `normalizeHabitDayEntry`, `setHabitDayState`, `setHabitDayOverride`, `applyBedtimeToFloatingHabits`, `deriveHabitWindowStatus` |
| `js/utils/leisure-provider.js` | 99 | `DEFAULT_LEISURE_CONFIG`, `evaluateLeisureProvision` |
| `js/utils/live-block-close.js` | 235 | `computeHybridCloseAllocation`, `buildClosedBlockBundle` |
| `js/utils/live-block-deviations.js` | 176 | `getLiveDeviationSplit`, `getBreakBudgetForSession`, `computeLiveBlockTiming`, `stopLiveDeviation`, `stopAllLiveTimers`, `startLiveDeviation`, `toggleLiveTaskTimer`, `checkTaskMacroOverflow`, `adjustDeviationPostHocMicro`, `computeBlockBreakBreakdown` |
| `js/utils/live-block-state.js` | 186 | `PAUSE_ACTIVITY_TAGS`, `MACRO_DELTAS_M`, `MICRO_DELTAS_M`, `MIN_LOGICAL_M`, `MAX_LOGICAL_M`, `clampInt`, `normTags`, `deriveLiveTaskEntryState`, `getLiveTaskMinutes`, `computeCompletedDiffM`, `normalizeLiveTaskEntry`, `normalizeLiveSessionExtras`, `deriveEmbeddedRuleAutoState`, `applyTaskElapsedMacroDelta`, `shiftBlockStartAndTrimPrevious`, `adjustBlockClockMacro`, `adjustStepMicroMinutes` |
| `js/utils/oracle-clock.js` | 276 | `computeBlockFocusPurity`, `computeTaskTimeState`, `computeBiologicalMinutes`, `computeWorkMinutes`, `computePendingBioToday`, `computeDayCapacityMetrics`, `buildOracleHorizonClock` |
| `js/utils/oracle-layer1.js` | 291 | `computeDroughtState`, `extractDependencyIds`, `computeUrgencyBonus`, `propagateReverseDeadlines`, `evaluateLayer1` |
| `js/utils/oracle-layer2.js` | 212 | `canAbsorbEnvironment`, `canElevateEnvironment`, `computeSharedEnvWeight`, `computeSharedModeWeight`, `computeSharedFriccionWeight`, `computeAttraction`, `orderBlockEntriesDeterministically`, `buildActionBlocksLayer2` |
| `js/utils/oracle-layer3.js` | 207 | `computeBlockMetricsLayer3`, `computeBlockMetricsFromExplicitDeadline`, `orderAndPackBlocksLayer3` |
| `js/utils/oracle-layer4-inputs.js` | 244 | `floor15`, `ceil15`, `round15`, `remainingDaysOfWeek`, `resolveAsymmetricDayContext`, `computeWeeklyHabitOffsets`, `extractHabitPlanItems`, `extractCommitmentPlanItems`, `prepareTaskBlocksWithOverrides` |
| `js/utils/oracle-layer4.js` | 251 | `buildActionListLayer4` |
| `js/utils/scheduler.js` | 238 | `buildSchedulePlan`, `buildAhoraBlocksModel` |
| `js/utils/span-milestones.js` | 212 | `SCREEN_COACT_TYPES`, `hasScreenCoactivity`, `findSpanMilestoneBlock`, `getActiveSpanMilestoneId`, `getSpanMilestoneStatus`, `deriveDuchaMomentoFromBlock`, `deriveMealNoPhoneState`, `closeActiveSessionIntoDay`, `startSpanMilestoneOnDay`, `finishSpanMilestoneOnDay`, `upsertManualSpanMilestoneBlock` |
| `js/utils/task-fields.js` | 101 | `TASK_ID_RE`, `TASK_HEADERS_27`, `parseFlag01`, `parseExactMinutes`, `parseDependenciasIds`, `serializeDependenciasIds`, `parsePasosJson`, `serializePasosJson`, `sumPasosMinutes` |
| `js/utils/tasks.js` | 271 | `MAX_TASK_DEPTH`, `TASK_ESTADOS`, `TASK_MODOS`, `TASK_ENTORNOS`, `TASK_AREAS`, `TASK_PESOS`, `TASK_PESO_DOTS`, `TASK_PESO_ORDER`, `TASK_ENTORNO_META`, `TASK_MODO_META`, `formatShortTaskLabel`, `resolveTaskShortLabel`, `LEGACY_PESO_TO_MIN`, `parseImportancia`, `parseEstimadoM`, `formatEstimadoM`, `normalizeTaskNode`, `buildTaskTree`, `getValidParentOptions`, `filterTasksForBlockMode`, `TASK_HEADERS_27`, `parseDependenciasIds`, `parseExactMinutes`, `parseFlag01`, `parsePasosJson`, `serializeDependenciasIds`, `serializePasosJson`, `sumPasosMinutes` |
| `js/utils/time.js` | 277 | `LOGICAL_DAY_CUTOFF_M`, `LOGICAL_DAY_END_M`, `AFTERNOON_WINDOW_MIN_M`, `AFTERNOON_WINDOW_MAX_M`, `SUENO_ZOOM_LAB`, `SUENO_ZOOM_FINDE`, `pad2`, `computeLogicalDayIso`, `shiftIsoDate`, `isWeekendIso`, `inferDaySegment`, `minsToHHMM`, `hhmmToLogicalMins`, `nowLogicalMins`, `clampRetroactiveStartM`, `formatDurationHM`, `computeAutoSleepMinutes`, `computeUncoveredWindowMinutes`, `inferSmartMilestone`, `getTimelineAxisBounds` |
| `js/views/ajustes.js` | 253 | `viewMeta`, `renderView` |
| `js/views/emocional.js` | 218 | `viewMeta`, `renderView` |
| `js/views/ficha.js` | 242 | `viewMeta`, `renderView` |
| `js/views/live.js` | 59 | `viewMeta`, `renderView` |
| `js/views/timeline.js` | 288 | `viewMeta`, `renderView` |
| `manifest.json` | 19 | Recurso |
| `README.md` | 47 | Doc |
| `sw.js` | 144 | Recurso |
| `tests/verify-apps-script.mjs` | 249 | `runAppsScriptTests` |
| `tests/verify-core.mjs` | 252 | Recurso |
| `tests/verify-ts14.mjs` | 138 | `runTs14Tests` |
| `tests/verify-ts15.mjs` | 159 | `runTs15Tests` |
| `tests/verify-ts16.mjs` | 110 | `runTs16Tests` |
| `tests/verify-ts17.mjs` | 134 | `runTs17Tests` |
| `tests/verify-ts18.mjs` | 53 | `runTs18Tests` |
| `tests/verify-ts19.mjs` | 198 | `runTs19Tests` |
| `tests/verify-ts20.mjs` | 101 | `runTs20Tests` |
| `tests/verify-ts21.mjs` | 105 | `runTs21Tests` |
| `tests/verify-ts22.mjs` | 203 | `runTs22Tests` |
| `tests/verify-ts23.mjs` | 251 | `runTs23Tests` |
| `tests/verify-ts24.mjs` | 220 | `runTs24Tests` |
| `util/laboratorio_or_culo_r2_simulador_y_atlas_de_f_rmulas.html` | 2372 | Recurso |
| `util/laboratorio_or_culo_r2_simulador_y_gr_ficas_de_calibraci_n.html` | 1787 | Recurso |
