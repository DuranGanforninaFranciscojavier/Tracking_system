# Tracking System v3.2

PWA modular *mobile-first* de captura diaria de baja fricción (HTML5, CSS3 y ES Modules nativos, sin *bundlers*) con arquitectura de **3 capas** en Google Drive/Sheets (`Backup_Raw` inmutable + `Planificación Personal` maestro de 20 cols + telemetría reconstruible).

> **Seguridad:** este repositorio público no contiene datos personales, IDs de hojas privadas ni credenciales. La URL `/exec`, `API_TOKEN` y los IDs de Drive/Sheets viven únicamente en **Propiedades del Script** y `localStorage`.

## Qué hay en `main` (`v3.2` — `TS-13` completado)

La versión monolítica anterior (`Pulso v2.3`) queda intacta en la rama **`legacy-v2`** (`51026bd`). En **`main`** opera **`v3.2`** estable para uso diario en móvil; la evolución futura (`L3`–`L6`) continúa en rama aparte (`next`/`feat/*`):

- **5 vistas limpias + botón `ⓘ` global:** **Live** (hitos por jornada con panel inferior adaptativo, consola de tramo con filtro de tareas por modo y bandeja en bucle de presets con bandas `P5`/`P3–4`/`P1–2`), **Timeline** (eje dinámico `despertar→acostarse`, tarjetas compactas de 2 niveles con filtro por modo + toggle `Todas`), **Emocional** (formulario único arrancando en *Nota libre*), **Ficha** (resumen diario + tarjeta global *Tareas y Presets* con 6 vistas base, CRUD, *Inbox*, *Archivo* y árbol 3 niveles) y **Ajustes** (Drive + *Reconstruir BD desde Raw*, Hábitos, Plantillas, Estilo con 5 fuentes reales `16.5–19.5 px`, Backup e Inspector CSV 41 cols).
- **Arquitectura de 3 capas (`apps-script/`):**
  1. `BackupRaw.gs`: respaldo JSON inmutable en `Backup_Raw/YYYY/MM/YYYY-MM-DD.json` y `Backup_Raw/config/*.json`.
  2. `Planificacion.gs`: libro maestro `Planificación Personal` (`Pendientes` y `Hechas` en **20 cols `A:T`** con árbol `padre_id`, sin pestaña `Proyectos`, `hechas_por_padre` ligero, `Log_Pendientes`, `Config_Habitos` 14 cols y `Config_Plantillas` 6 cols con `icono`).
  3. `Code.gs`: telemetría desechable (`Fichas_Diarias` 42 cols + `Eventos_Atomicos` 8 cols) reconstruible desde la app (`getAllRawDays` + `rebuildTelemetry`). Los registros diarios (`upsertDay`) no sobrescriben la configuración de `Planificación Personal`.

Documentación del repositorio:
- [`ARCHITECTURE.md`](./ARCHITECTURE.md): constitución técnica `v3.2`, arquitectura 3 capas y contrato de 42 columnas.
- [`REPO_MAP.md`](./REPO_MAP.md): árbol completo, `wc -l` exacto y símbolos exportados.
- [`.agent/rules/tracking-system.md`](./.agent/rules/tracking-system.md): reglas obligatorias de ingeniería.

## Verificación y Ejecución Local

Validar el núcleo, las 3 capas de Apps Script (mocks) y los límites `≤ 300` líneas (Node 18+, sin dependencias):

```bash
node tests/verify-core.mjs
```

Servir la PWA localmente:

```bash
python3 -m http.server 8080
```

## Despliegue

1. **GitHub Pages:** `Settings` → `Pages` → rama `main`, carpeta `/ (root)`.
2. **Google Apps Script (un único proyecto en `Tracking System - Base de Datos`):**
   - Abre `Tracking System - Base de Datos` → `Extensiones` → `Apps Script`.
   - Crea/actualiza los 3 archivos del proyecto: `Code.gs`, `BackupRaw.gs` y `Planificacion.gs` (copiados de `apps-script/`).
   - En **Configuración del proyecto → Propiedades del script**, define:
     - `API_TOKEN`: clave secreta personal.
     - `PLANIFICACION_SHEET_ID`: ID de `Planificación Personal` *(compatible automáticamente si ya tienes `PENDIENTES_SHEET_ID`)*.
     - `BACKUP_RAW_FOLDER_ID`: ID de la carpeta `Backup_Raw` en Drive.
   - Publica una nueva versión de la aplicación web (`Ejecutar como: Yo`, `Acceso: Cualquier persona`) y autoriza permisos de Sheets + Drive.
   - Guarda la URL `/exec` y el token únicamente en **Ajustes → Drive** del dispositivo (`localStorage`). Usa **🔄 Reconstruir BD desde Raw** si necesitas regenerar `Fichas_Diarias` y `Eventos_Atomicos` desde los JSON crudos.
