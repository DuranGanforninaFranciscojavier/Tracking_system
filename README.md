# Tracking System v3.0

PWA modular *mobile-first* de captura diaria de baja fricción, construida con HTML5, CSS3 y ES Modules nativos (sin *bundlers*) y preparada para sincronizar de forma bidireccional con Google Sheets vía Google Apps Script.

> **Seguridad:** este repositorio no contiene datos personales, IDs de hojas privadas ni credenciales. La URL `/exec` de `Code.gs` y el `API_TOKEN` viven exclusivamente en **Propiedades del Script** y en el `localStorage` del navegador.

## Qué cambió respecto a `Pulso v2` (`legacy-v2`)

La versión monolítica anterior (`Pulso v2`, `app.js` de 4.890 líneas y `styles.css` de 2.004 líneas) queda respaldada intacta en la rama **`legacy-v2`**. En `main` arranca la **Ruta B (`v3.0`)**:

- **Arquitectura modular estricta:** ES Modules nativos con tope duro de `~300` líneas por archivo (`< 120` en el esqueleto `TS-01`) y separación entre `schema`, `store`, `sync`, `utils` y `views`.
- **Modelo de 4 capas ortogonales (`L2`):** los bloques separan intención excluyente (`foco`, `gestion`, `cuidado`, `ocio`, `descanso`, `deriva`), compañía no aditiva (`solo`, `familia`, `amigos`, `conocidos`), objeto/micro-cierres y coactividad con curva no lineal (`5–25%` ampliado). Desaparece «Social» como categoría excluyente.
- **Clima emocional blindado:** `valencia_m10_10`, `energia_0_10` y `cansancio_0_10` son estrictamente descriptivos y nunca afectan métricas ni economía futura.
- **Reglas de datos (`L1`):** sufijos obligatorios (`_m`, `_d`, `_pct`, `_c`), floats de máx. 2 decimales y regla estricta de huecos (`null` / celda vacía ≠ `0` verificado).
- **Frontera limpia Nivel 1 / Nivel 2:** `Pendientes Compartidos` (`A:I`) y la supervisión viven en Nivel 1 (`Meta-Gemini`); `Tracking System` opera sobre `Tracking System - Base de Datos` (`Fichas_Diarias`).

Documentación rectora del repositorio:
- [`ARCHITECTURE.md`](./ARCHITECTURE.md): constitución técnica y resumen completo de `L1` y `L2`.
- [`REPO_MAP.md`](./REPO_MAP.md): mapa vivo de archivos, líneas exactas y contratos exportados.
- [`.agent/rules/tracking-system.md`](./.agent/rules/tracking-system.md): reglas obligatorias para desarrollo asistido.

## Estructura Actual (`TS-01` — Esqueleto Navegable)

```text
.
├── index.html                        # Cascarón oscuro + barra inferior de 5 pestañas
├── manifest.json / sw.js / icon.svg  # Capa PWA (caché modular v3)
├── css/
│   ├── tokens.css                    # Variables de tema oscuro y colores de Capa 1
│   ├── layout.css                    # Estructura móvil y navegación fija inferior
│   └── components.css                # Tarjetas, badges y pestañas
├── js/
│   ├── main.js                       # Router hash mínimo + registro de Service Worker
│   ├── schema.js                     # Contratos L1/L2 (sin DOM) — lógica en TS-02
│   ├── store.js                      # Estado/offline-first (sin DOM) — lógica en TS-02
│   ├── sync.js                       # Cliente Code.gs (sin DOM) — lógica en TS-03
│   ├── utils/curves.js               # Curva no lineal y proyección — lógica en TS-02
│   └── views/                        # 1 módulo por vista (TS-04 a TS-08)
│       ├── buenos-dias.js
│       ├── timeline.js
│       ├── emocional.js
│       ├── ficha.js
│       └── ajustes.js
└── apps-script/Code.gs               # Backend v2.3 conservado (se adapta en TS-02/TS-03)
```

## Ejecución Local

No requiere instalación ni compilación. Desde la raíz del repositorio:

```bash
python3 -m http.server 8080
```

Abre `http://localhost:8080/` para navegar entre las 5 vistas (`#buenos-dias`, `#timeline`, `#emocional`, `#ficha`, `#ajustes`).

## Despliegue

1. **GitHub Pages (Frontend):** en `Settings` → `Pages`, selecciona rama `main` y carpeta `/ (root)`.
2. **Google Apps Script (Backend, pendiente de adaptación v3.0 en `TS-02`/`TS-03`):**
   - Abre `Tracking System - Base de Datos` → `Extensiones` → `Apps Script`.
   - Pega `apps-script/Code.gs` y define `API_TOKEN` en **Propiedades del script**.
   - Publica como aplicación web (`Ejecutar como: Yo`, `Acceso: Cualquier persona`).
   - Guarda la URL `/exec` y el token únicamente en la vista `Ajustes` del dispositivo (`localStorage`).

## Estado del Roadmap

- **`TS-01` (Completado):** respaldo `legacy-v2`, docs núcleo, reglas del repo, esqueleto modular y `REPO_MAP.md`.
- **`TS-02`–`TS-03` (Siguiente):** implementación de `L1` (`schema`, `store`, `sync`, `Code.gs` v3.0) y sync ida/vuelta.
- **`TS-04`–`TS-08`:** implementación de las 5 vistas de `L2`.
- **Hito 3:** 7 días de uso real estable desde móvil antes de abrir `L3`–`L6`.
