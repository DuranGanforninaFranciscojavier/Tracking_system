/**
 * js/views/live.js — Vista 1: Live (hitos fijos, consola 4 ejes, pendientes y hábitos)
 */
import { el } from '../ui/dom.js';
import { renderCheckinsCard } from '../ui/checkins-panel.js';
import { renderLiveConsole, startLinkedLiveSession } from '../ui/live-console.js';
import { renderTasksAndHabits } from '../ui/tasks-habits-panel.js';

export const viewMeta = Object.freeze({
  id: 'live',
  title: 'Live',
  subtitle: 'Hoy'
});

/**
 * Renderiza la vista Live separando Hitos, Consola Live, Pendientes y Hábitos.
 * @param {HTMLElement} container
 */
export function renderView(container) {
  const checkinsHost = el('div');
  const consoleHost = el('div');
  const tasksHost = el('div');
  const habitsHost = el('div');
  container.append(checkinsHost, consoleHost, tasksHost, habitsHost);

  const thCtrl = renderTasksAndHabits(tasksHost, habitsHost, {
    onStartTaskSession: (task) => {
      startLinkedLiveSession(task);
      consoleCtrl.refresh();
    }
  });

  renderCheckinsCard(checkinsHost, {
    onDayMutated: () => {
      thCtrl.refreshHabits();
      thCtrl.refreshTasks();
    }
  });

  const consoleCtrl = renderLiveConsole(consoleHost, {
    onBlocksCreated: () => thCtrl.refreshTasks(),
    onSessionChange: () => thCtrl.refreshTasks()
  });
}
