---
trigger: always_on
description: Constitución técnica obligatoria de Tracking System v3.0 (modularidad, límite de líneas, modelo L1/L2/7.0, corte 05:00, Pendientes A:I, seguridad y REPO_MAP.md)
---

# Reglas de Ingeniería — Tracking System v3.0

Estas reglas son obligatorias en cualquier cambio sobre este repositorio:

## 1. Stack, Límites Modulares y Ramas
- **Stack nativo sin bundler:** HTML5, CSS3 y JavaScript ES Modules nativos (`<script type="module">`), compatibles directamente con GitHub Pages. No introducir Node build steps, bundlers ni dependencias externas.
- **Tope duro anti-monolito:** ningún archivo `.js`, `.css` o `.gs` puede superar `~300` líneas. Si un módulo crece hacia ese límite, divídelo en submódulos cohesivos antes de añadir nueva lógica.
- **Separación estricta de capas:**
  - `index.html`: únicamente cascarón semántico, navegación y carga de `./js/main.js`.
  - `css/tokens.css`, `css/layout.css`, `css/components.css`: tokens, maquetación y componentes separados.
  - `js/utils/*`, `js/catalogs/*`, `js/schema.js`, `js/projections.js`, `js/migrate.js`, `js/store-io.js`, `js/store.js`, `js/sync.js`: **prohibido tocar el DOM** (`document`). Usar `globalThis.localStorage`/`fetch`/`navigator` de forma defensiva para compatibilidad con `node tests/verify-core.mjs`.
  - `js/views/`: un archivo independiente por vista (`buenos-dias.js`, `timeline.js`, `emocional.js`, `ficha.js`, `ajustes.js`).
  - `apps-script/Code.gs`: backend aislado con paridad exacta `1:1` de `FICHAS_DIARIAS_HEADERS` frente a `js/projections.js`.
- **Modelo de ramas:** `legacy-v2` conserva `Pulso v2.3` intacto; `main` aloja la app `v3.0` estable para uso diario en móvil; la evolución posterior (`L3`–`L6`) se abre en rama nueva (`next`/`feat/*`) sin bloquear ni romper `main`.

## 2. Convenciones de Datos y Reglas de Negocio (`L1`, `L2` y `7.0`)
- **Día lógico:** corte a las **`05:00`** locales (`300..1740` m lógicos). `sueno_m` automático = `despertar(hoy) − acostarse(ayer)` (`60..960` m).
- **Sufijos de unidad obligatorios:** `_m` (minutos), `_d` (días), `_pct` (`0–100`), `_c` (monedas reservadas `L5`). Reservar `min`/`max` solo para extremos de rango (`hora_min`, `hora_max`).
- **Precisión y Poka-Yoke `null` vs `0.00`:** sliders continuos en `float` con máx. 2 decimales (nacen en `null`/`—`, botones explícitos `0.00` y `×`). Dato ausente = `null` en JSON y celda vacía en Google Sheets; nunca escribir `0` falso. Día sin bloques proyecta `null` en columnas `_m` de Capa 1/2/`sin_dato_tarde_m`.
- **Nota acumulativa y prevalencia:** `nota_breve` concatena con `' | '` sin sobrescribir ni duplicar; ante corrección humana directa prevalece el dato humano.
- **Modelo de 4 capas ortogonales:**
  - Capa 1 (`eje_1_intencion`, excluyente): `foco` | `gestion` | `cuidado` | `ocio` | `descanso` | `deriva`.
  - Capa 2 (`eje_2_compania`, ortogonal no aditiva): `solo` (defecto) | `familia` | `amigos` | `conocidos`.
  - Capa 3 (opcional): `objeto_ref_tipo`, `objeto_ref_id`, `vinculos`, `objeto_tags` (filtrados por `eje_1 × eje_2`), `objeto_texto`, `micro_cierres_ids`.
  - Capa 4 (`coactividad_dispersion`): `{ tipo, pct_0_100 }` en `trabajo_movil` | `comunicacion` | `audio_fondo` | `video` | `feed_scroll` | `dispersion`. Curva no lineal (`5–25%` ampliado, `100%` separado). Proyección: `round(duracion_bloque_m * pct_0_100 / 100)`.
- **Tope Poka-Yoke en vivo:** un `tope_m` vencido en `descanso`/`ocio` divide el exceso automáticamente en un bloque `deriva`.
- **Invariante blindado:** todo registro emocional (`valencia_m10_10`, `energia_0_10`, `cansancio_0_10`, plantillas, Russell/GEW) es puramente descriptivo; nunca altera métricas de disciplina, `micro_victorias_n` ni la economía de `L5`.
- **Frontera intacta Nivel 1:** no alterar las 16 columnas de `Pendientes Compartidos` (`A:I` calientes para Muse + `J:P` extendidas).

## 3. Alcance, Seguridad y Puente con Drive
- **Control de vigencia:** implementar en `main` únicamente `[VIGENTE]` (`L1`, `L2`, `7.0` y rescate compatible de `v2.3`). Prohibido mezclar `[PENDIENTE]` (`L3`–`L6`) en `main`.
- **Seguridad:** cero tokens, URLs `/exec` privadas, IDs de Sheets personales o datos privados en GitHub.
- **Cero código en Drive y `REPO_MAP.md` obligatorio:** nunca copiar código fuente a Google Docs; regenerar `REPO_MAP.md` (árbol, `wc -l` exacto y símbolos exportados) y pasar `node tests/verify-core.mjs` al cerrar cada entrega/ticket.
