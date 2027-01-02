/**
 * Tracking System v4.0 (TS-23) · Capa 1: Backup_Raw inmutable en Google Drive
 * Propiedad del Script:
 *   - BACKUP_RAW_FOLDER_ID: ID de la carpeta raíz Backup_Raw en Drive.
 *
 * Estructura:
 *   - Backup_Raw/YYYY/MM/YYYY-MM-DD.json
 *   - Backup_Raw/config/habitos.json
 *   - Backup_Raw/config/plantillas.json
 *   - Backup_Raw/config/calendario_laboral.json
 *   - Backup_Raw/config/compromisos_recurrentes.json
 *   - Backup_Raw/config/coactividades_permitidas.json
 *   - Backup_Raw/config/schema_actual.json
 */

function getBackupRawRoot_(required) {
  const folderId = PropertiesService.getScriptProperties().getProperty('BACKUP_RAW_FOLDER_ID');
  if (!folderId || !folderId.trim()) {
    if (required) throw new Error('BACKUP_RAW_FOLDER_ID no configurado en Propiedades del Script');
    return null;
  }
  return DriveApp.getFolderById(folderId.trim());
}

function getOrCreateSubfolder_(parent, name) {
  const it = parent.getFoldersByName(String(name));
  if (it.hasNext()) return it.next();
  return parent.createFolder(String(name));
}

function upsertJsonFile_(folder, filename, obj) {
  const content = JSON.stringify(obj, null, 2);
  const it = folder.getFilesByName(String(filename));
  if (it.hasNext()) {
    const file = it.next();
    file.setContent(content);
    return file;
  }
  return folder.createFile(String(filename), content, 'application/json');
}

function writeRawDay_(fechaIso, rawState) {
  const root = getBackupRawRoot_(false);
  if (!root) return { saved: false, skipped: true, file_id: '' };
  const dateStr = String(fechaIso || '').trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!m) throw new Error('fecha_iso inválida para Backup_Raw: ' + dateStr);
  const yearFolder = getOrCreateSubfolder_(root, m[1]);
  const monthFolder = getOrCreateSubfolder_(yearFolder, m[2]);
  const file = upsertJsonFile_(monthFolder, dateStr + '.json', rawState || {});
  const fileId = file && typeof file.getId === 'function' ? String(file.getId()) : '';
  return { saved: true, path: m[1] + '/' + m[2] + '/' + dateStr + '.json', file_id: fileId };
}

function readRawDay_(fechaIso) {
  const root = getBackupRawRoot_(false);
  if (!root) return { found: false, raw_state: null, file_id: '' };
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(fechaIso || '').trim());
  if (!m) return { found: false, raw_state: null, file_id: '' };
  const yIt = root.getFoldersByName(m[1]);
  if (!yIt.hasNext()) return { found: false, raw_state: null, file_id: '' };
  const mIt = yIt.next().getFoldersByName(m[2]);
  if (!mIt.hasNext()) return { found: false, raw_state: null, file_id: '' };
  const fIt = mIt.next().getFilesByName(m[0] + '.json');
  if (!fIt.hasNext()) return { found: false, raw_state: null, file_id: '' };
  const file = fIt.next();
  try {
    const parsed = JSON.parse(file.getBlob().getDataAsString('UTF-8'));
    const fid = typeof file.getId === 'function' ? String(file.getId()) : '';
    return { found: true, raw_state: parsed && typeof parsed === 'object' ? parsed : null, file_id: fid };
  } catch (err) {
    return { found: false, raw_state: null, file_id: '' };
  }
}

function writeRawConfig_(filename, obj) {
  const root = getBackupRawRoot_(false);
  if (!root) return { saved: false, skipped: true };
  const cfgFolder = getOrCreateSubfolder_(root, 'config');
  upsertJsonFile_(cfgFolder, String(filename), obj);
  return { saved: true, path: 'config/' + String(filename) };
}

function readRawConfig_(filename, fallback) {
  const root = getBackupRawRoot_(false);
  if (!root) return fallback === undefined ? null : fallback;
  const cIt = root.getFoldersByName('config');
  if (!cIt.hasNext()) return fallback === undefined ? null : fallback;
  const fIt = cIt.next().getFilesByName(String(filename));
  if (!fIt.hasNext()) return fallback === undefined ? null : fallback;
  try {
    const parsed = JSON.parse(fIt.next().getBlob().getDataAsString('UTF-8'));
    return parsed !== undefined ? parsed : (fallback === undefined ? null : fallback);
  } catch (err) {
    return fallback === undefined ? null : fallback;
  }
}

function readAllRawDays_() {
  const root = getBackupRawRoot_(true);
  const rawDays = [];
  const errors = [];
  const years = root.getFolders();
  while (years.hasNext()) {
    const yearFolder = years.next();
    const yName = yearFolder.getName();
    if (!/^\d{4}$/.test(yName)) continue;
    const months = yearFolder.getFolders();
    while (months.hasNext()) {
      const monthFolder = months.next();
      const mName = monthFolder.getName();
      if (!/^\d{2}$/.test(mName)) continue;
      const files = monthFolder.getFiles();
      while (files.hasNext()) {
        const file = files.next();
        const fName = file.getName();
        if (!/\.json$/i.test(fName)) continue;
        try {
          const text = file.getBlob().getDataAsString('UTF-8');
          const parsed = JSON.parse(text);
          if (parsed && typeof parsed === 'object') {
            const fm = /^(\d{4}-\d{2}-\d{2})\.json$/i.exec(fName);
            if (!parsed.fecha_iso && !parsed.dia_logico && fm) parsed.fecha_iso = fm[1];
            rawDays.push(parsed);
          }
        } catch (err) {
          errors.push(yName + '/' + mName + '/' + fName + ': ' + String(err.message || err));
        }
      }
    }
  }
  rawDays.sort((a, b) => String(a.fecha_iso || a.dia_logico || '').localeCompare(String(b.fecha_iso || b.dia_logico || '')));
  return { raw_days: rawDays, errors: errors };
}
