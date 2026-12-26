# REPO_MAP — Tracking System v3.0

Actualizado: 2026-12-26 · Ticket: `TS-01` (Hito 0, Ruta B) · Respaldo v2: rama `legacy-v2` (`51026bd`)

> Regenerar obligatoriamente al cerrar cada ticket. Solo árbol, conteo exacto de líneas (`wc -l`) y contratos exportados (sin código fuente).

## Árbol de Archivos y Líneas (`wc -l`)

```text
.
├── .agent/
│   └── rules/
│       └── tracking-system.md   (41 L)  — Regla always_on de arquitectura y datos
├── apps-script/
│   └── Code.gs                  (618 L) — Backend v2.3 conservado (adaptar en TS-02/TS-03)
├── css/
│   ├── components.css           (107 L) — Tarjetas, badges, listas de contrato y tabs
│   ├── layout.css               (89 L)  — Cascarón móvil, cabecera y nav inferior fija
│   └── tokens.css               (41 L)  — Tokens de tema oscuro y colores de Capa 1
├── js/
│   ├── main.js                  (85 L)  — Router hash de 5 vistas y registro SW
│   ├── schema.js                (73 L)  — Constantes cerradas L1/L2 y stubs (sin DOM)
│   ├── store.js                 (58 L)  — Stub estado reactivo y cola offline (sin DOM)
│   ├── sync.js                  (55 L)  — Stub cliente bidireccional Code.gs (sin DOM)
│   ├── utils/
│   │   └── curves.js            (52 L)  — Stub curva no lineal y proyección (sin DOM)
│   └── views/
│       ├── ajustes.js           (51 L)  — Stub vista Ajustes (TS-08)
│       ├── buenos-dias.js       (52 L)  — Stub vista Buenos días (TS-04)
│       ├── emocional.js         (52 L)  — Stub vista Emocional blindada (TS-06)
│       ├── ficha.js             (52 L)  — Stub vista Ficha del día (TS-07)
│       └── timeline.js          (53 L)  — Stub vista Timeline 4 capas (TS-05)
├── .gitattributes               (2 L)   — Atributos Git
├── .gitignore                   (3 L)   — Exclusiones Git
├── ARCHITECTURE.md              (78 L)  — Constitución técnica y síntesis L1/L2
├── icon.svg                     (9 L)   — Icono SVG PWA
├── index.html                   (56 L)  — Cascarón HTML5 ES Modules
├── manifest.json                (19 L)  — Manifiesto PWA (tema #121212)
├── README.md                    (71 L)  — Guía v3.0, cambios desde v2 y despliegue
├── REPO_MAP.md                  (57 L)  — Este mapa del repositorio
└── sw.js                        (54 L)  — Service Worker caché tracking-system-v3-ts01
```

## Contratos y Símbolos Exportados

- **`js/main.js`:** `navigateTo(viewId)`, `initApp()`.
- **`js/schema.js` (sin DOM):** `SCHEMA_VERSION`, `VIEW_IDS`, `JORNADA_TIPOS`, `EJE_1_INTENCION`, `EJE_2_COMPANIA`, `COACTIVIDAD_TIPOS`, `createEmptyDayRecord(fechaIso)`, `validateDayRecord(record)`.
- **`js/store.js` (sin DOM):** `getState()`, `getDayRecord(fechaIso)`, `saveDayPatch(fechaIso, patch)`, `getSyncQueue()`, `subscribe(listener)`.
- **`js/sync.js` (sin DOM):** `getSyncConfig()`, `setSyncConfig(config)`, `pushDayRecord(record)`, `pullDayRecord(fechaIso)`, `flushSyncQueue()`.
- **`js/utils/curves.js` (sin DOM):** `sliderPosToPct(pos01)`, `pctToSliderPos(pct0100)`, `projectCoactivityMinutes(duracionBloqueM, pct0100)`, `roundFloat2(value)`.
- **`js/views/{buenos-dias,timeline,emocional,ficha,ajustes}.js`:** cada módulo exporta `viewMeta` (`{ id, title, subtitle, ticket }`) y `renderView(container)`.

## Verificación de Límites (`TS-01`)

- Archivos nuevos/modificados en `main`: **todos ≤ 107 líneas** (cumple límite `TS-01` `< 120 L` y regla general `~300 L`).
- Único archivo `> 120 L`: `apps-script/Code.gs` (`618 L`, heredado sin cambios para `TS-02`/`TS-03`).
- Monolitos retirados (`app.js`, `styles.css`, `index.html` v2): conservados en rama `legacy-v2`.
