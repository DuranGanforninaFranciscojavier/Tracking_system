/**
 * js/ui/view-help.js — Tarjetas breves de ayuda contextual (visibles solo con ⓘ)
 */
import { el } from './dom.js';

const HELP_BY_VIEW = Object.freeze({
  live: Object.freeze({
    title: 'Ayuda · Live',
    items: Object.freeze([
      'Hitos: pulsa para marcar ahora; vuelve a pulsar el hito abierto para ocultar su panel. En no laborables se oculta Llegada.',
      'Tramo: inicia una sesión y añade compañía, detalle o paralelo. En Descanso/Ocio, un tope vencido deriva el exceso automáticamente.',
      'Tareas y hábitos: los nombres se resumen en 3 palabras; el vínculo interno se mantiene sincronizado.'
    ])
  }),
  timeline: Object.freeze({
    title: 'Ayuda · Timeline',
    items: Object.freeze([
      'Eje dinámico entre Despertar y Acostarse; se amplía si un bloque supera la hora estimada (corte lógico 05:00).',
      'Actividad y Compañía van en 1 fila. Usa ✂️ dentro del bloque desplegado para dividir y Guardar/Actualizar para persistir cambios.',
      'Detalle (etiquetas, Tarea, Hechas de paso y nota), Paralelo (curva 5–25%) y ⚖️ Síntesis se pliegan en 1 línea con resumen.'
    ])
  }),
  emocional: Object.freeze({
    title: 'Ayuda · Emocional',
    items: Object.freeze([
      'Los registros emocionales son puramente descriptivos y nunca afectan disciplina, micro-victorias ni ⭐.',
      'Usa el selector Tipo para cambiar entre Nota libre, registros propuestos (1/día) y plantillas libres.',
      'Emociones sigue la cuadrícula Russell / GEW (alta o baja energía, positiva o negativa).'
    ])
  }),
  ficha: Object.freeze({
    title: 'Ayuda · Ficha',
    items: Object.freeze([
      'Resumen de solo lectura de hitos, bloques, registros emocionales y sueño del día.',
      'Los huecos sin datos permanecen vacíos (null en exportación, nunca 0 falso).',
      'La nota breve se concatena con " | " sin sobrescribir apuntes previos.'
    ])
  }),
  ajustes: Object.freeze({
    title: 'Ayuda · Ajustes',
    items: Object.freeze([
      'Drive guarda la URL /exec y el token solo en localStorage (nunca en GitHub). Reconstruir BD desde Raw migra Backup_Raw y reescribe telemetría sin tocar Planificación Personal.',
      'Hábitos y Plantillas evolucionan sin borrar histórico. El Inspector técnico muestra CSV (41 cols), Eventos y JSON.',
      'Estilo aplica fuentes reales con caché offline y tamaño de fuente 16.5–19.5 px.'
    ])
  })
});

/**
 * Construye la tarjeta contextual de ayuda para la vista indicada (oculta sin .is-info-mode).
 * @param {string} viewId
 * @returns {HTMLElement|null}
 */
export function buildViewHelpCard(viewId) {
  const cfg = HELP_BY_VIEW[viewId];
  if (!cfg) return null;
  return el('aside', { className: 'info-help-card', role: 'note', 'aria-label': cfg.title }, [
    el('div', { className: 'info-help-title', textContent: `ⓘ ${cfg.title}` }),
    el('ul', { className: 'info-help-list' }, cfg.items.map((txt) => el('li', { textContent: txt })))
  ]);
}
