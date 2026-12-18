// Tareas: "Semana" (con selector de semana) y "Pendiente" (tareas sin semana; internamente, week = null).
import * as store from '../store.js';
import { el, toast, memberName, shortDate, refreshView, openSheet, fmtMinutes } from '../ui.js';
import { isoWeek, addWeeks, weekMonday, weekSunday, today, sortTasks, uid, nextDueAfter, cleanMinutes } from '../logic.js';

let tab = 'semana'; // 'semana' | 'backlog'
let viewWeek = null; // semana que se está mirando (null = la actual)

const URG_LABEL = { alta: 'Alta', media: 'Media', baja: 'Baja' };
const EVERY_LABEL = { 1: 'diaria', 7: 'semanal', 14: 'quincenal', 30: 'mensual' };
const everyLabel = (n) => EVERY_LABEL[n] || `cada ${n} días`;
const weekNum = (key) => +key.split('-W')[1];
const weekRange = (key) => `${shortDate(weekMonday(key))} – ${shortDate(weekSunday(key))}`;

function weekName(key) {
  const current = isoWeek();
  if (key === current) return 'Esta semana';
  if (key === addWeeks(current, 1)) return 'Semana que viene';
  if (key === addWeeks(current, -1)) return 'Semana pasada';
  return `Semana ${weekNum(key)}`;
}

export default function tasks(root) {
  const s = store.getState();
  const week = viewWeek || isoWeek();
  const backlog = s.tasks.filter((t) => t.status === 'pendiente' && !t.week);

  const segBtn = (id, label) => el('button', {
    class: 'seg-btn', 'aria-pressed': String(tab === id),
    onclick: () => { tab = id; refreshView(); },
  }, label);

  root.append(
    el('div', { class: 'seg' }, segBtn('semana', 'Semana'), segBtn('backlog', `Pendiente (${backlog.length})`)),
    tab === 'semana' ? weekView(s, week) : backlogView(s, backlog),
    el('button', {
      class: 'fab', 'aria-label': 'Nueva tarea',
      onclick: () => taskForm(null, tab === 'semana' ? week : null),
    }, '+'),
  );
}

function weekView(s, week) {
  const current = isoWeek();
  const pending = sortTasks(s.tasks.filter((t) => t.status === 'pendiente' && t.week === week));
  const closed = s.history.filter((h) => h.week === week && (h.action === 'hecha' || h.action === 'descartada')).reverse();
  const go = (n) => { viewWeek = addWeeks(week, n); refreshView(); };
  const pendingMin = pending.reduce((sum, t) => sum + (t.minutes || 0), 0);

  return el('div', { class: 'stack' },
    el('div', { class: 'weeknav' },
      el('button', { class: 'btn icon', 'aria-label': 'Semana anterior', onclick: () => go(-1) }, '‹'),
      el('button', { class: 'weeklabel', onclick: () => { viewWeek = null; refreshView(); } },
        el('strong', {}, weekName(week)), el('small', {}, weekRange(week))),
      el('button', {
        class: 'btn icon', 'aria-label': 'Semana siguiente',
        disabled: week >= addWeeks(current, 1), onclick: () => go(1),
      }, '›'),
    ),
    pending.length > 0 && el('p', { class: 'week-total muted small' },
      `${pending.length} pendiente${pending.length === 1 ? '' : 's'}`,
      pendingMin > 0 && ` · ≈ ${fmtMinutes(pendingMin)}`),
    pending.length
      ? pending.map((t) => taskCard(s, t, false))
      : el('p', { class: 'empty' }, week < current ? 'No quedó nada pendiente.' : 'No hay tareas para esta semana. 🎉'),
    closed.length > 0 && el('section', { class: 'card stack closed' },
      el('h2', {}, `Hechas (${closed.filter((h) => h.action === 'hecha').length})`),
      el('ul', { class: 'plain' }, closed.map((h) => el('li', {},
        el('span', {}, h.action === 'hecha' ? '✓ ' : '✗ ', h.title),
        el('small', { class: 'muted' }, ` · ${memberName(s, h.user)}${h.action === 'descartada' ? ' (descartada)' : ''}`),
      ))),
    ),
  );
}

function backlogView(s, backlog) {
  if (!backlog.length) return el('p', { class: 'empty' }, 'No hay tareas pendientes sin semana.');
  return el('div', { class: 'stack' }, sortTasks(backlog).map((t) => taskCard(s, t, true)));
}

function taskCard(s, t, inBacklog) {
  const me = store.getUser();
  const args = { id: t.id, title: t.title };
  const action = (label, fn, cls = 'btn') => el('button', { class: cls, onclick: fn }, label);

  function close(type, msg) {
    store.dispatch(type, { ...args, today: today() });
    toast(doneMessage(t, msg, today()));
  }

  let main;
  if (inBacklog) main = action('A esta semana', () => store.dispatch('taskMove', { ...args, week: isoWeek() }));
  else if (t.assignee === me) main = action('Soltar', () => store.dispatch('taskRelease', args));
  else if (!t.assignee) main = action('Me la quedo', () => store.dispatch('taskTake', args));

  return el('article', { class: `task u-${t.urgency}` },
    el('button', { class: 'task-body', onclick: () => taskForm(t) },
      el('span', { class: 'task-title' }, t.title),
      el('span', { class: 'task-meta' },
        el('span', { class: `tag u-${t.urgency}` }, URG_LABEL[t.urgency]),
        t.minutes && el('span', {}, `⏱ ${fmtMinutes(t.minutes)}`),
        t.type === 'periodica' && el('span', {}, `🔁 ${everyLabel(t.everyDays)}`),
        inBacklog && t.type === 'periodica' && el('span', {}, `toca el ${shortDate(t.nextDue)}`),
        t.assignee && el('span', { class: 'who' }, `👤 ${memberName(s, t.assignee)}`),
        t.notes && el('span', {}, '📝'),
      ),
    ),
    el('div', { class: 'task-actions' },
      el('button', { class: 'btn icon danger', 'aria-label': `Borrar ${t.title}`, onclick: () => removeTask(t) }, '🗑'),
      main,
      action('✓ Hecha', () => close('taskDone', 'Hecha'), 'btn primary'),
    ),
  );
}

/** "Hecha: X" y, si es periódica, cuándo vuelve a tocar. */
function doneMessage(t, msg, doneOn) {
  return t.type === 'periodica'
    ? `${msg}: ${t.title}. Próxima vez: ${shortDate(nextDueAfter(t, doneOn))}`
    : `${msg}: ${t.title}`;
}

/** Borra una tarea tras confirmarlo. Devuelve true si se borró. */
function removeTask(t) {
  if (!confirm(`¿Borrar "${t.title}"? Si ya la hicisteis, mejor márcala como hecha.`)) return false;
  store.dispatch('taskDelete', { id: t.id, title: t.title });
  toast(`Borrada: ${t.title}`);
  return true;
}

/** Alta (t = null) o edición de una tarea, en una hoja modal. */
function taskForm(t, defaultWeek = null) {
  const current = isoWeek();
  const title = el('input', { required: true, maxLength: 80, value: t?.title || '', placeholder: 'Ej.: Fregar el baño' });
  const type = el('select', {},
    el('option', { value: 'puntual' }, 'Puntual (una vez)'),
    el('option', { value: 'periodica' }, 'Periódica (se repite)'));
  type.value = t?.type || 'puntual';

  const every = el('input', { type: 'number', min: 1, max: 365, inputMode: 'numeric', value: t?.everyDays || 7 });
  const chip = (n) => el('button', { type: 'button', class: 'chip', onclick: () => { every.value = n; } }, EVERY_LABEL[n]);
  const everyRow = el('div', { class: 'stack', hidden: type.value !== 'periodica' },
    el('label', {}, 'Cada cuántos días'),
    el('div', { class: 'row' }, every, chip(7), chip(14), chip(30)));
  type.addEventListener('change', () => { everyRow.hidden = type.value !== 'periodica'; });

  let urgency = t?.urgency || 'media';
  const urgBtns = Object.keys(URG_LABEL).map((u) => el('button', {
    type: 'button', class: `seg-btn u-${u}`, 'aria-pressed': String(u === urgency),
    onclick: () => { urgency = u; urgBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(Object.keys(URG_LABEL)[i] === u))); },
  }, URG_LABEL[u]));

  // Destino: pendiente (sin semana), esta semana y las 4 siguientes (y la semana actual de la tarea si es otra).
  const weeks = [0, 1, 2, 3, 4].map((n) => addWeeks(current, n));
  const initialWeek = t ? t.week : defaultWeek;
  if (initialWeek && !weeks.includes(initialWeek)) weeks.unshift(initialWeek);
  const dest = el('select', {},
    el('option', { value: '' }, 'Pendiente (sin semana)'),
    weeks.map((w) => el('option', { value: w }, `${weekName(w)} (${weekRange(w)})`)));
  dest.value = initialWeek || '';

  // Duración aproximada (opcional): sirve para las estadísticas de tiempo dedicado.
  const minutes = el('input', {
    type: 'number', min: 1, max: 1440, inputMode: 'numeric', value: t?.minutes || '', placeholder: 'Opcional',
  });
  const minChip = (n) => el('button', { type: 'button', class: 'chip', onclick: () => { minutes.value = n; } }, fmtMinutes(n));
  const minutesRow = el('div', { class: 'stack' },
    el('label', {}, 'Duración aproximada (minutos)'),
    el('div', { class: 'row' }, minutes, minChip(5), minChip(15), minChip(30), minChip(60)));

  const notes = el('textarea', { class: 'short', rows: 2, maxLength: 500, value: t?.notes || '', placeholder: 'Notas (opcional)' });

  function submit(e) {
    e.preventDefault();
    const args = {
      title: title.value.trim(), type: type.value, everyDays: Math.max(1, +every.value || 7),
      urgency, week: dest.value || null, notes: notes.value.trim(), today: today(),
      minutes: cleanMinutes(minutes.value),
    };
    if (!args.title) return;
    if (t) store.dispatch('taskEdit', { ...args, id: t.id });
    else store.dispatch('taskCreate', { ...args, id: uid() });
    sheet.close();
  }

  function discard() {
    store.dispatch('taskDiscard', { id: t.id, title: t.title, today: today() });
    toast(doneMessage(t, 'Descartada', today()));
    sheet.close();
  }

  // Periódicas: apuntar que se hizo (hoy o un día anterior) aunque aún no tocara; el contador vuelve a empezar.
  const doneOn = el('input', { type: 'date', value: today(), max: today() });
  function registerDone() {
    const day = doneOn.value && doneOn.value <= today() ? doneOn.value : today();
    store.dispatch('taskDone', { id: t.id, title: t.title, today: today(), doneOn: day });
    toast(doneMessage(t, 'Hecha', day));
    sheet.close();
  }

  const sheet = openSheet(el('form', { class: 'stack', onsubmit: submit },
    el('h2', {}, t ? 'Editar tarea' : 'Nueva tarea'),
    title,
    el('div', { class: 'seg' }, urgBtns),
    type, everyRow,
    minutesRow,
    el('label', {}, 'Cuándo'), dest,
    notes,
    t && el('p', { class: 'muted small' }, `Creada por ${memberName(store.getState(), t.createdBy)}`),
    el('div', { class: 'row end' },
      el('button', { type: 'button', class: 'btn', onclick: () => sheet.close() }, 'Cancelar'),
      el('button', { type: 'submit', class: 'btn primary' }, t ? 'Guardar' : 'Añadir'),
    ),
    t?.type === 'periodica' && el('section', { class: 'card stack' },
      el('h3', {}, '¿Ya la has hecho?'),
      el('p', { class: 'muted small' }, `Toca el ${shortDate(t.nextDue)}. Si la has hecho antes, apúntalo y el contador empieza de nuevo desde ese día.`),
      el('div', { class: 'row' }, doneOn,
        el('button', { type: 'button', class: 'btn primary', onclick: registerDone }, '✓ Hecha ese día')),
    ),
    t && el('div', { class: 'row end' },
      el('button', { type: 'button', class: 'btn', onclick: discard }, 'Descartar'),
      el('button', { type: 'button', class: 'btn danger', onclick: () => removeTask(t) && sheet.close() }, 'Borrar'),
    ),
  ));
  if (!t) title.focus();
}
