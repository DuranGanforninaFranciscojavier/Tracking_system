# Pulso · Registro Personal (PWA v2)

Interfaz móvil-primero desacoplada para captura diaria de baja fricción, hábitos evolutivos y seguimiento bidireccional de tareas sobre Google Sheets.

> **Seguridad:** este repositorio público **no contiene datos personales, IDs de hojas privadas ni credenciales**. La URL del Web App y el `API_TOKEN` se guardan exclusivamente en el `localStorage` del navegador y en las **Propiedades del Script** de Google Apps Script.

## Estructura del repositorio
- `index.html`: estructura híbrida **Arquitectura C** (`En vivo` · `+ Nota` · `Ficha` en 5 acordeones + modales `bottom-sheet`).
- `styles.css`: tema oscuro (`#121212`) adaptado al pulgar con navegación inferior fija y línea de tiempo visual.
- `app.js`:
  - Día lógico con corte a las **05:00** y migración automática retrocompatible desde v1 (`localStorage`).
  - **Modelo de datos por composición (`BloqueTiempo`)**: 4 modos de sesión por intención (`Foco ★`, `Gestión`, `Social`, `Descanso`) + 5ª categoría interna `Cuidado` (autogenerada por hábitos con minutos), 5 coactividades en paralelo (`Trabajo móvil`, `Comunicación`, `Audio`, `Video`, `Feed/Scroll`), pureza (`Limpio` / `Con deriva` / `Deriva total`), intención semántica y vínculos a tareas o hábitos.
  - **Regla Poka-Yoke de descanso excedido**: tope opcional configurable antes de vencer; si vence sin modificación previa, el exceso se proyecta automáticamente como `deriva` en `Eventos_Atomicos` y `Fichas_Diarias` sin perder el bloque único visual.
  - **Hábitos evolutivos** (`Activos` / `Banco de sugerencias` / `Pausados`): tipos **Acción**, **Restricción** (`✓` / `✗` / `N/A` / `null`) y **Con metadatos** (minutos, %, intensidad, opciones discretas).
  - **Sliders float** continuos (`step 0.01`, distinción estricta `null` vs `0.00`), selector de sueño 24h con zoom contextual y **Expresión Libre** con cuadrantes emocionales Russell/GEW.
  - **Pendientes bidireccionales offline-first**: cola local para alta en inbox, cierre, reprogramación (`veces_postergada`) y arranque de sesión vinculada.
- `manifest.json`, `sw.js`, `icon.svg`: capa PWA instalable (`network-first` con fallback offline en caché `pulso-registro-v3`).
- `apps-script/Code.gs`: conector Vía A en Google Apps Script (solo API JSON, compatible con v1 añadiendo columnas nuevas a la derecha sin desplazar datos).

## Hojas autogeneradas por `apps-script/Code.gs`
1. `Fichas_Diarias`: upsert idempotente por `dia_logico` + columnas consolidadas v2 + `raw_state_json`.
2. `Eventos_Atomicos`: tabla larga analítica (reemplazo limpio por `dia_logico`), separando automáticamente `descanso_limpio` y `deriva` cuando vence el tope.
3. `Config_Habitos`: catálogo vivo de hábitos (`activo`, `sugerencia`, `pausado`).
4. `Pendientes` (16 columnas) y `Log_Pendientes` (append-only): viven en el Google Sheet indicado en `PENDIENTES_SHEET_ID` o, si se omite esa propiedad, en el mismo Sheet del conector.

## Despliegue rápido
### 1. GitHub Pages (Interfaz PWA)
1. En el repositorio GitHub: `Settings` → `Pages` → `Source: Deploy from a branch` → `main` / `/ (root)` → `Save`.
2. Abre la URL HTTPS generada en el móvil y selecciona **Añadir a pantalla de inicio**.

### 2. Google Apps Script (Conector Vía A)
1. Crea un Google Sheet vacío en tu carpeta privada de Drive (o reutiliza el de v1).
2. Abre `Extensiones` → `Apps Script`, pega el contenido de `apps-script/Code.gs` y guarda.
3. En `Configuración del proyecto` → `Propiedades del script`, define:
   - `API_TOKEN` *(obligatorio)*: un token largo aleatorio.
   - `PENDIENTES_SHEET_ID` *(opcional)*: ID de un Google Sheet externo para `Pendientes` y `Log_Pendientes`.
4. `Implementar` → `Nueva implementación` → `Aplicación web` (`Ejecutar como: Yo`, `Acceso: Cualquier persona`).
5. Copia la URL `/exec` y pégala junto a tu `API_TOKEN` en la app (`⚙` → `Drive`), pulsa **Guardar ajustes** y **Probar conexión**.
