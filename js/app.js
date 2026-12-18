// Arranque, router por hash y barra de navegación.
import * as store from './store.js';
import { isoWeek, today, needsRollover, uid } from './logic.js';
import { PLANS, SHIFTS, seedArgs, shiftArgs } from './seeds.js';
import setup from './views/setup.js';
import tasks from './views/tasks.js';
import history from './views/history.js';
import shopping from './views/shopping.js';
import recipes from './views/recipes.js';
import notes from './views/notes.js';
import purchases from './views/purchases.js';
import more from './views/more.js';
import statsView from './views/stats.js';

const ROUTES = {
  tareas: { title: 'Tareas', view: tasks },
  compra: { title: 'Compra', view: shopping },
  recetas: { title: 'Recetas', view: recipes },
  notas: { title: 'Notas', view: notes },
  mas: { title: 'Más', view: more },
  historial: { title: 'Historial', view: history, nav: 'mas' },
  estadisticas: { title: 'Estadísticas', view: statsView, nav: 'mas' },
  compras: { title: 'Historial de compras', view: purchases, nav: 'compra' },
};

const STATUS = {
  saved: 'Guardado',
  pending: 'Guardando…',
  offline: 'Sin conexión',
  error: 'Error al guardar',
};

const main = document.getElementById('view');
const title = document.getElementById('title');
const nav = document.getElementById('nav');
const statusBtn = document.getElementById('status');

export const currentRoute = () => location.hash.slice(2).split('/')[0] || 'tareas';

function render() {
  const ok = store.isConfigured();
  nav.hidden = !ok;
  statusBtn.hidden = !ok;
  const route = ok ? (ROUTES[currentRoute()] ? currentRoute() : 'tareas') : null;
  const { title: t, view, nav: navKey = route } = route ? ROUTES[route] : { title: 'Configurar', view: setup };
  title.textContent = t;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.route === navKey) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  }
  const focus = saveFocus();
  main.replaceChildren();
  view(main);
  restoreFocus(focus);
}

// Al redibujar, conservar el campo que se estaba escribiendo (p. ej. si llega una recarga remota).
function saveFocus() {
  const a = document.activeElement;
  if (!a?.id || !main.contains(a) || !('value' in a)) return null;
  return { id: a.id, value: a.value, start: a.selectionStart, end: a.selectionEnd };
}

function restoreFocus(f) {
  const n = f && document.getElementById(f.id);
  if (!n) return;
  n.value = f.value;
  n.focus();
  try { n.setSelectionRange(f.start, f.end); } catch { /* no todos los inputs lo admiten */ }
}

function renderStatus() {
  const s = store.getStatus();
  statusBtn.textContent = STATUS[s];
  statusBtn.dataset.status = s;
}

// Cambio de semana y planes de tareas pendientes de cargar: tras la primera carga del remoto y cada
// vez que cambian los datos.
let synced = false;
function maybeRollover() {
  if (!synced) return;
  const week = isoWeek();
  if (needsRollover(store.getState(), week)) store.dispatch('rollover', { week, today: today() });
  for (const plan of PLANS) {
    if (!store.getState().seeds.includes(plan.key)) store.dispatch('seed', seedArgs(plan, uid));
  }
  for (const shift of SHIFTS) {
    if (!store.getState().seeds.includes(shift.key)) store.dispatch('seedShift', shiftArgs(shift));
  }
}

async function boot() {
  await store.start();
  synced = true;
  maybeRollover();
}

statusBtn.addEventListener('click', () => store.refresh());
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
document.addEventListener('casa:render', render);
document.addEventListener('casa:configured', boot);
store.onChange((kind) => {
  if (kind === 'status') return renderStatus();
  maybeRollover();
  render();
});

render();
renderStatus();
if (store.isConfigured()) boot(); // si no, arranca tras la pantalla Configurar

// PWA: permite "Añadir a pantalla de inicio" y abrir la app sin conexión.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch((e) => console.warn('SW', e));
