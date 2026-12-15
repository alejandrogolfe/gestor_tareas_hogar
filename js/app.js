// Arranque, router por hash y barra de navegación.
import * as store from './store.js';
import { el } from './ui.js';
import setup from './views/setup.js';
import more from './views/more.js';

const soon = (root) => root.append(el('p', { class: 'empty' }, 'Disponible en la próxima versión.'));

const ROUTES = {
  tareas: { title: 'Tareas', view: soon },
  compra: { title: 'Compra', view: soon },
  recetas: { title: 'Recetas', view: soon },
  notas: { title: 'Notas', view: soon },
  mas: { title: 'Más', view: more },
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
  const { title: t, view } = route ? ROUTES[route] : { title: 'Configurar', view: setup };
  title.textContent = t;
  for (const a of nav.querySelectorAll('a')) {
    if (a.dataset.route === route) a.setAttribute('aria-current', 'page');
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

statusBtn.addEventListener('click', () => store.refresh());
addEventListener('hashchange', () => { render(); scrollTo(0, 0); });
store.onChange((kind) => (kind === 'state' ? render() : renderStatus()));

render();
renderStatus();
if (store.isConfigured()) store.start(); // si no, lo arranca la pantalla Configurar
