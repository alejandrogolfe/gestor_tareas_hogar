// Estadísticas: tareas hechas y tiempo dedicado por persona, en el periodo elegido.
import * as store from '../store.js';
import { el, memberName, fmtMinutes, refreshView } from '../ui.js';
import { isoWeek, addWeeks, stats } from '../logic.js';

const PERIODS = [
  { id: 'semana', label: 'Semana', weeks: 1 },
  { id: 'mes', label: '4 sem.', weeks: 4 },
  { id: 'trimestre', label: '3 meses', weeks: 13 },
  { id: 'todo', label: 'Todo', weeks: null },
];
let period = 'mes';

export default function statsView(root) {
  const s = store.getState();
  const p = PERIODS.find((x) => x.id === period);
  const since = p.weeks ? addWeeks(isoWeek(), 1 - p.weeks) : null;
  const data = stats(s.history, s.tasks, since);
  const rows = Object.keys(s.members).map((login) => ({
    login, name: memberName(s, login), ...(data[login] || { done: 0, minutes: 0 }),
  }));
  const total = rows.reduce((a, r) => ({ done: a.done + r.done, minutes: a.minutes + r.minutes }), { done: 0, minutes: 0 });

  const seg = el('div', { class: 'seg' }, PERIODS.map((x) => el('button', {
    class: 'seg-btn', 'aria-pressed': String(x.id === period),
    onclick: () => { period = x.id; refreshView(); },
  }, x.label)));

  root.append(
    seg,
    el('div', { class: 'stat-tiles' },
      el('div', { class: 'stat-tile' }, el('span', {}, 'Tareas hechas'), el('strong', {}, String(total.done))),
      el('div', { class: 'stat-tile' }, el('span', {}, 'Tiempo dedicado'), el('strong', {}, fmtMinutes(total.minutes))),
    ),
    ...(total.done
      ? [
        barChart('Tiempo dedicado', rows, (r) => r.minutes, fmtMinutes, total.minutes),
        barChart('Tareas hechas', rows, (r) => r.done, String, total.done),
      ]
      : [el('p', { class: 'empty' }, 'Todavía no hay tareas hechas en este periodo.')]),
    el('p', { class: 'muted small' },
      'El tiempo sale de la duración aproximada de cada tarea. Las tareas sin duración cuentan como hechas, pero no suman tiempo.'),
  );
}

/** Barras horizontales, una por persona, con el valor y su porcentaje del total. */
function barChart(title, rows, value, format, total) {
  const max = Math.max(...rows.map(value), 1);
  const sorted = [...rows].sort((a, b) => value(b) - value(a));
  return el('section', { class: 'card stack' },
    el('h2', {}, title),
    el('ul', { class: 'plain bars' }, sorted.map((r) => {
      const v = value(r);
      const pct = total ? Math.round((v / total) * 100) : 0;
      const fill = el('div', { class: 'bar-fill' });
      fill.style.width = `${(v / max) * 100}%`; // CSSOM: permitido por la CSP (un atributo style no)
      return el('li', { title: `${r.name}: ${format(v)} (${pct} %)` },
        el('div', { class: 'bar-label' },
          el('span', {}, r.name),
          el('span', {}, el('strong', {}, format(v)), el('small', { class: 'muted' }, ` · ${pct} %`))),
        el('div', { class: 'bar-track' }, fill),
      );
    })),
  );
}
