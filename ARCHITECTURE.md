# Arquitectura — Tracking System v3.0 (Constitución Técnica)

Actualizado: 2026-12-26 · Entrega 1 completada (`TS-02` + `TS-03`: Núcleo `L1`/`L2`/`7.0`, catálogos rescatados de `v2.3`, migrador y `Code.gs` v3.0).

## 1. Modelo de Ramas y Plan de Entregas

- **`legacy-v2` (`51026bd`):** respaldo congelado de `Pulso v2.3` monolítico.
- **`main`:** aplicación `v3.0` estable para uso diario en GitHub Pages (incluyendo los 7 días de contraste real).
- **`next` / `feat/*`:** una vez cerrada la Entrega 3 en `main`, el desarrollo futuro (`L3`–`L6`) continúa inmediatamente en una rama separada sin congelar trabajo ni romper el uso diario.
- **3 Entregas modulares en `main`:**
  - **Entrega 1 (Hecho — `TS-02` + `TS-03`):** núcleo puro (`utils`, `catalogs`, `schema`, `projections`, `migrate`, `store-io`, `store`, `sync`), `Code.gs` v3.0, `sw.js` y `tests/verify-core.mjs`.
  - **Entrega 2 (`TS-04` + `TS-05`):** controles táctiles reutilizables (`float-slider`, `nonlinear-slider`, `dual-range`, barra superior de fecha/estado), vista `buenos-dias` (sueño 24h con zoom, hitos adaptativos, consola en vivo 4 ejes con tope Poka-Yoke, `Pendientes A:I` y `Hábitos de hoy`) y vista `timeline` (barra 24h, división/edición 4 capas y coactividades globales).
  - **Entrega 3 (`TS-06` + `TS-07` + `TS-08`):** vista `emocional` (clima base + plantillas propuestas/libres/síntesis, factores y Russell/GEW), vista `ficha` (4 acordeones, navegador de fechas e inspector CSV/JSON/Raw) y vista `ajustes` (Drive, CRUD hábitos con aviso `> 5` activos, plantillas, apariencia `16–20.5 px` y respaldo JSON).

## 2. Reconciliación `Pulso v2.3` + `L1`/`L2` + `Sección 7.0`

- **Donde había conflicto, manda `v3.0` (`L1`/`L2`/`7.0`):**
  - Desaparecen las categorías planas con «Social» y la pureza separada; rige el bloque de **4 capas ortogonales**.
  - En `Tracking System` y `Fichas_Diarias` rigen sufijos `_m` (minutos), `_d` (días), `_pct` (`0–100`), `_c` (monedas reservadas `L5`). `min`/`max` se reservan solo para extremos de rango (`hora_min`, `hora_max`).
  - `Eventos diarios` queda retirado; `Pendientes Compartidos` (Nivel 1) mantiene intactas sus **16 columnas actuales** (`A:I` calientes para Muse + `J:P` extendidas, `Hechas`, `Log_Pendientes`).
- **Todo lo rescatado de `v2.3` sin conflicto:**
  - Día lógico con corte a las **`05:00`** (`300..1740` m lógicos), zoom contextual de sueño (`21:30–01:00` laborable, `22:00–04:30` finde, `Ver 24h`) y cálculo cruzado `sueno_m = despertar(hoy) − acostarse(ayer)` (`60..960` m).
  - Consola de sesión en vivo con cronómetro, 4 ejes y **tope Poka-Yoke** en `descanso`/`ocio` (al vencer sin ampliarse antes, divide automáticamente en bloque limpio hasta `tope_m` + bloque `deriva` por el exceso).
  - Hitos adaptativos rápidos (`llegada` con recepción del hogar, `comer` sin móvil, `ducha` con momento y `% fría`).
  - Bandeja offline-first de `Pendientes Compartidos` (`create`/`complete`/`postpone`, remapeo `local_* -> P-XXX` y `minutos_acumulados`).
  - 15 hábitos evolutivos (Tipos A `accion`, B `restriccion`, C `con_datos`; grupos `cuidado`/`gestion`/`foco`; estados `activo`/`sugerencia`/`pausado`; micro-victorias `⭐`; aviso si `> 5` activos).
  - `RegistroEmocional` unificado blindado (clima base + `cierre_laboral`, `recepcion_hogar`, `cierre_nocturno`, `nota_libre`, `friccion`, `satisfaccion`, `bloqueo`, `idea_captura`, `sintesis_bloque`, factores en familias máx. 4 y cuadrícula Russell/GEW máx. 3).
  - Coactividades globales con override manual opcional `_m`, hueco vespertino `sin_dato_tarde_m` (`16:00–21:30`), apariencia (`16–20.5 px`, 5 fuentes), inspector CSV/JSON/Raw, respaldo JSON y migración transparente `v2.x → v3.0`.

## 3. Reglas de Datos (`L1`) e Invariante Blindado

- **Regla estricta de huecos (3 precisiones):**
  1. Dato ausente o no registrado = `null` en JSON y celda vacía en Sheets; nunca `0` falso (`0` = ausencia verificada). Un día sin bloques (`bloques_tiempo.length === 0`) proyecta `null` en columnas `_m` de Capa 1/2/`sin_dato_tarde_m`.
  2. `nota_breve` es acumulativa separada por `' | '` (`appendAccumulativeNote`), sin sobrescribir ni duplicar.
  3. Ante corrección humana directa posterior, prevalece el dato humano dejando rastro en `nota_breve`.
- **Precisión numérica:** sliders continuos en `float` con máx. 2 decimales (`roundFloat2` preserva `null` y evita `-0`).
- **Invariante emocional blindado:** ningún slider ni etiqueta emocional (`valencia_m10_10`, `energia_0_10`, `cansancio_0_10`, plantillas, Russell/GEW) altera métricas de tiempo, hábitos, `micro_victorias_n` ni la futura economía de `L5`.

## 4. Modelo de 4 Capas Ortogonales (`L2` / `Sección 7.0`)

- **Capa 1 — `eje_1_intencion` (excluyente, suma 100% del tiempo libre):** `foco` | `gestion` | `cuidado` | `ocio` | `descanso` | `deriva`.
- **Capa 2 — `eje_2_compania` (ortogonal, no aditiva):** `solo` (defecto) | `familia` | `amigos` | `conocidos`.
- **Capa 3 — Objeto y micro-cierres (opcional):** `objeto_ref_tipo` (`tarea`|`habito`|`null`), `objeto_ref_id`, `vinculos`, `objeto_tags` (filtrados dinámicamente por `eje_1 × eje_2`), `objeto_texto`, `micro_cierres_ids`.
- **Capa 4 — `coactividad_dispersion` (opcional):** `{ tipo, pct_0_100 }` en `trabajo_movil` | `comunicacion` | `audio_fondo` | `video` | `feed_scroll` | `dispersion`. Curva no lineal biyectiva con 45% del recorrido dedicado a `5–25%` y `100%` separado. Proyección: `round(duracion_bloque_m * pct_0_100 / 100)`.

## 5. Contrato `apps-script/Code.gs` v3.0 (43 Columnas)

- **`Fichas_Diarias`** (upsert único por `fecha_iso`; paridad exacta validada con `tests/verify-core.mjs`):
  - Base (7): `fecha_iso`, `schema_version`, `jornada_tipo`, `sueno_m`, `descanso_0_10`, `hora_acostarse`, `hora_despertar`.
  - Capa 1 + hueco (7): `foco_m`, `gestion_m`, `cuidado_m`, `ocio_m`, `descanso_m`, `deriva_m`, `sin_dato_tarde_m`.
  - Capa 2 (4): `comp_solo_m`, `comp_familia_m`, `comp_amigos_m`, `comp_conocidos_m`.
  - Capa 4 (6): `coact_trabajo_movil_m`, `coact_comunicacion_m`, `coact_audio_fondo_m`, `coact_video_m`, `coact_feed_scroll_m`, `coact_dispersion_m`.
  - Hábitos y tareas (6): `ducha_momento`, `ducha_fria_pct`, `comer_sin_movil`, `habitos_cumplidos_n`, `micro_victorias_n`, `tareas_vinculadas`.
  - Clima y plantillas (10): `valencia_m10_10`, `energia_0_10`, `cansancio_0_10`, `lab_balance_m10_10`, `lab_desgaste_0_10`, `recepcion_hogar_m10_10`, `cierre_dia_m10_10`, `cierre_ahora_m10_10`, `emociones_tags`, `registros_emocionales_n`.
  - Respaldo (3): `nota_breve`, `raw_state_json`, `updated_at_iso`.
- **Otras pestañas:** `Eventos_Atomicos`, `Config_Habitos`, `Config_Plantillas`; y en `PENDIENTES_SHEET_ID` (opcional): `Pendientes` (`A:I` + `J:P`), `Hechas` y `Log_Pendientes`.
- **Endpoints:** `doGet` (`ping`, `getDay`, `getPendientes`, `getBootstrap`) y `doPost` con `API_TOKEN` + `LockService` (`upsertDay`, `saveHabitsCfg`, `saveTemplatesCfg`, `mutatePendientes`).

## 6. Reglas Modulares y Seguridad

- Stack nativo HTML5 + CSS3 + ES Modules sin bundler, tope duro `~300` L por archivo `.js`/`.css`/`.gs`, **cero acceso al DOM** fuera de `js/main.js` y `js/views/*`.
- Cero secretos en GitHub (`API_TOKEN` y URL `/exec` solo en Script Properties y `localStorage`); cero código fuente en Drive; `REPO_MAP.md` actualizado en cada ticket.
- Verificación automática del núcleo: `node tests/verify-core.mjs`.
