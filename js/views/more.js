// "Más": historial, ajustes y cerrar sesión.
import * as store from '../store.js';
import { el, toast } from '../ui.js';
import { today } from '../logic.js';

export default function more(root) {
  const state = store.getState();
  const me = store.getUser();
  const name = el('input', { id: 'more-name', value: state.members[me] || me, maxLength: 40 });

  function saveName(e) {
    e.preventDefault();
    const v = name.value.trim();
    if (v && v !== state.members[me]) { store.dispatch('rename', { name: v }); toast('Nombre guardado'); }
  }

  function logout() {
    const msg = store.hasPending()
      ? 'Hay cambios sin guardar en GitHub y se perderán. ¿Cerrar sesión igualmente?'
      : '¿Cerrar sesión? Se borrará el token de este móvil.';
    if (confirm(msg)) store.logout();
  }

  function exportCopy() {
    const blob = new Blob([JSON.stringify(store.exportData(), null, 1)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `casa-${today()}.json` });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  root.append(
    el('section', { class: 'card stack' },
      el('h2', {}, 'Tu cuenta'),
      el('p', { class: 'muted' }, `@${me} · datos en ${store.getRepo()}`),
      el('form', { class: 'row', onsubmit: saveName },
        el('label', { for: 'more-name', class: 'sr-only' }, 'Nombre visible'),
        name,
        el('button', { class: 'btn', type: 'submit' }, 'Guardar'),
      ),
    ),
    el('a', { class: 'btn link', href: '#/estadisticas' }, '📊 Estadísticas'),
    el('a', { class: 'btn link', href: '#/historial' }, '📜 Historial'),
    el('section', { class: 'card stack' },
      el('h2', {}, 'Datos'),
      el('button', { class: 'btn', onclick: () => store.refresh() }, 'Recargar ahora'),
      el('button', { class: 'btn', onclick: exportCopy }, '💾 Exportar copia (JSON)'),
      el('p', { class: 'muted small' }, 'Descarga todos los datos en un archivo. Cada cambio también queda guardado en el historial del repo de datos.'),
    ),
    el('button', { class: 'btn danger', onclick: logout }, 'Cerrar sesión'),
  );
}
