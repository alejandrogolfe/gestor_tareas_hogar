// Historial: quién hizo qué, con filtro por persona y resumen de las últimas 4 semanas.
import * as store from '../store.js';
import { el, memberName, fmtDate, refreshView } from '../ui.js';
import { isoWeek, addWeeks, doneCounts } from '../logic.js';

let who = ''; // '' = todos

const VERB = {
  creada: 'creó', cogida: 'se quedó', hecha: 'hizo', descartada: 'descartó',
  devuelta: 'devolvió a pendientes', editada: 'editó', borrada: 'borró',
};
const MAX = 200;

export default function history(root) {
  const s = store.getState();
  const counts = doneCounts(s.history, addWeeks(isoWeek(), -3));
  const logins = Object.keys(s.members);

  const filter = el('select', {
    id: 'hist-who', 'aria-label': 'Filtrar por persona',
    onchange: (e) => { who = e.target.value; refreshView(); },
  },
  el('option', { value: '' }, 'Todas las personas'),
  logins.map((l) => el('option', { value: l }, memberName(s, l))));
  filter.value = who;

  const items = s.history.filter((h) => !who || h.user === who).slice(-MAX).reverse();

  root.append(
    el('section', { class: 'card stack' },
      el('h2', {}, 'Hechas en las últimas 4 semanas'),
      el('div', { class: 'summary' }, logins.map((l) => el('div', {},
        el('strong', {}, String(counts[l] || 0)),
        el('span', {}, memberName(s, l)),
      ))),
    ),
    filter,
    items.length
      ? el('ul', { class: 'plain hist' }, items.map((h) => el('li', {},
        el('span', {},
          el('strong', {}, memberName(s, h.user)), ` ${VERB[h.action] || h.action} `,
          el('em', {}, h.title)),
        el('small', { class: 'muted' }, fmtDate(h.ts)),
      )))
      : el('p', { class: 'empty' }, 'Todavía no hay nada.'),
  );
}
