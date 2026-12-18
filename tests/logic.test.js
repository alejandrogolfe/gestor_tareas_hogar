import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isoWeek, weekMonday, addWeeks, addDays, daysBetween, normalize,
  emptyState, migrate, applyOp, commitMessage, sortTasks, doneCounts, suggest, pendingKeys, splitMissing, recommend, searchNotes, stats, cleanMinutes,
} from '../js/logic.js';
import { PLANS, SHIFTS, seedArgs, shiftArgs } from '../js/seeds.js';

test('isoWeek: semanas ISO, incluidos cambios de año', () => {
  assert.equal(isoWeek('2026-12-15'), '2026-W51');
  assert.equal(isoWeek('2026-12-14'), '2026-W51'); // lunes
  assert.equal(isoWeek('2026-12-20'), '2026-W51'); // domingo
  assert.equal(isoWeek('2027-01-01'), '2026-W53'); // 2026 tiene 53 semanas
  assert.equal(isoWeek('2027-01-04'), '2027-W01');
  assert.equal(isoWeek('2024-12-30'), '2025-W01');
  assert.equal(isoWeek('2021-01-03'), '2020-W53');
});

test('weekMonday y addWeeks', () => {
  assert.equal(weekMonday('2026-W51'), '2026-12-14');
  assert.equal(weekMonday('2026-W01'), '2025-12-29');
  assert.equal(addWeeks('2026-W52', 1), '2026-W53');
  assert.equal(addWeeks('2026-W53', 1), '2027-W01');
  assert.equal(addWeeks('2027-W01', -1), '2026-W53');
});

test('addDays y daysBetween cruzan meses y cambio de hora', () => {
  assert.equal(addDays('2026-03-28', 2), '2026-03-30');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(daysBetween('2026-03-01', '2026-04-01'), 31);
});

test('normalize ignora mayúsculas, acentos y espacios', () => {
  assert.equal(normalize('  Plátano   MADURO '), 'platano maduro');
  assert.equal(normalize('Leche'), normalize('léche'));
});

test('migrate completa campos que falten y conserva los existentes', () => {
  const s = migrate({ version: 1, members: { ana: 'Ana' } });
  assert.deepEqual(s.members, { ana: 'Ana' });
  assert.deepEqual(s.tasks, []);
  assert.equal(s.lastRollover, null);
});

test('join es idempotente y commitMessage es legible', () => {
  const s = emptyState();
  const op = { type: 'join', args: { login: 'ana', name: 'Ana' }, user: 'ana', ts: '' };
  applyOp(s, op);
  applyOp(s, { ...op, args: { login: 'ana', name: 'Otro' } });
  assert.deepEqual(s.members, { ana: 'Ana' });
  assert.equal(commitMessage([op]), 'ana: se une Ana');
});

// ---------- Tareas ----------
let n = 0;
const op = (type, args, user = 'ana', ts = '2026-12-15T10:00:00.000Z') => ({ id: `op${++n}`, type, args, user, ts });

function withTask(fields = {}) {
  const s = emptyState();
  applyOp(s, op('taskCreate', {
    id: 't1', title: 'Fregar baño', type: 'puntual', urgency: 'media', week: '2026-W51', today: '2026-12-15', ...fields,
  }));
  return s;
}

test('puntual hecha queda cerrada y en el historial', () => {
  const s = withTask();
  applyOp(s, op('taskDone', { id: 't1', title: 'Fregar baño', today: '2026-12-15' }));
  assert.equal(s.tasks[0].status, 'hecha');
  assert.deepEqual(s.history.map((h) => h.action), ['creada', 'hecha']);
  assert.equal(s.history[1].week, '2026-W51');
});

test('periódica hecha: nextDue = hoy + everyDays y vuelve al backlog', () => {
  const s = withTask({ type: 'periodica', everyDays: 7 });
  applyOp(s, op('taskDone', { id: 't1', title: 'x', today: '2026-12-15' }));
  const t = s.tasks[0];
  assert.equal(t.status, 'pendiente');
  assert.equal(t.nextDue, '2026-12-22');
  assert.equal(t.week, null);
});

test('periódica que vuelve a tocar esta misma semana se queda en la semana', () => {
  const s = withTask({ type: 'periodica', everyDays: 2 });
  applyOp(s, op('taskDiscard', { id: 't1', title: 'x', today: '2026-12-15' }));
  assert.equal(s.tasks[0].nextDue, '2026-12-17');
  assert.equal(s.tasks[0].week, '2026-W51');
  assert.equal(s.history.at(-1).action, 'descartada');
});

test('una operación ya aplicada no se aplica dos veces', () => {
  const s = withTask({ type: 'periodica', everyDays: 7 });
  const done = op('taskDone', { id: 't1', title: 'x', today: '2026-12-15' });
  applyOp(s, done);
  applyOp(s, done);
  assert.equal(s.tasks[0].nextDue, '2026-12-22');
  assert.equal(s.history.filter((h) => h.action === 'hecha').length, 1);
});

test('rollover: pendientes pasadas al backlog y periódicas que tocan a la semana', () => {
  const s = withTask(); // puntual en W51
  applyOp(s, op('taskCreate', { id: 't2', title: 'Plantas', type: 'periodica', everyDays: 7, urgency: 'baja', week: null, today: '2026-12-15' }));
  s.tasks[1].nextDue = '2026-12-23'; // miércoles de la W52
  applyOp(s, op('taskCreate', { id: 't3', title: 'Horno', type: 'periodica', everyDays: 30, urgency: 'baja', week: null, today: '2026-12-15' }));
  s.tasks[2].nextDue = '2027-01-10'; // aún no toca
  s.tasks[0].assignee = 'ana';
  s.lastRollover = '2026-W51';

  applyOp(s, op('rollover', { week: '2026-W52', today: '2026-12-21' }));
  assert.equal(s.tasks[0].week, null);
  assert.equal(s.tasks[0].assignee, null);
  assert.equal(s.tasks[1].week, '2026-W52');
  assert.equal(s.tasks[2].week, null);
  assert.equal(s.lastRollover, '2026-W52');
  assert.equal(s.history.at(-1).action, 'devuelta');
});

test('rollover es idempotente', () => {
  const s = withTask();
  s.lastRollover = '2026-W51';
  applyOp(s, op('rollover', { week: '2026-W52', today: '2026-12-21' }));
  const snapshot = JSON.stringify({ ...s, opIds: [] });
  applyOp(s, op('rollover', { week: '2026-W52', today: '2026-12-21' })); // otro móvil, otra op
  applyOp(s, op('rollover', { week: '2026-W51', today: '2026-12-21' })); // semana antigua
  assert.equal(JSON.stringify({ ...s, opIds: [] }), snapshot);
});

test('rollover borra historial de hace más de un año', () => {
  const s = withTask();
  s.history.unshift({ ts: '2025-01-01T00:00:00.000Z', user: 'ana', action: 'hecha', taskId: 'z', title: 'viejo', week: '2025-W01' });
  applyOp(s, op('rollover', { week: '2026-W52', today: '2026-12-21' }));
  assert.ok(!s.history.some((h) => h.title === 'viejo'));
});

test('sortTasks por urgencia y doneCounts por persona', () => {
  const ts = [{ title: 'b', urgency: 'baja' }, { title: 'a', urgency: 'alta' }, { title: 'c', urgency: 'media' }];
  assert.deepEqual(sortTasks(ts).map((t) => t.title), ['a', 'c', 'b']);
  const h = [
    { action: 'hecha', user: 'ana', week: '2026-W50' },
    { action: 'hecha', user: 'ana', week: '2026-W40' },
    { action: 'descartada', user: 'luis', week: '2026-W51' },
    { action: 'hecha', user: 'luis', week: '2026-W51' },
  ];
  assert.deepEqual(doneCounts(h, '2026-W48'), { ana: 1, luis: 1 });
});

// ---------- Compra ----------
const add = (s, ...names) => applyOp(s, op('shopAdd', {
  items: names.map((name) => ({ id: `i${++n}`, name })), today: '2026-12-15',
}));

test('compra: sin duplicados aunque cambien mayúsculas o acentos', () => {
  const s = emptyState();
  add(s, 'Plátanos', 'leche');
  add(s, 'platanos ', 'LECHE');
  assert.deepEqual(s.shopping.map((i) => i.name), ['Plátanos', 'leche']);
  assert.deepEqual(Object.keys(s.catalog), ['platanos', 'leche']);
  assert.equal(s.catalog.platanos.uses, 2);
  assert.equal(s.catalog.platanos.name, 'Plátanos'); // conserva cómo se escribió la primera vez
});

test('compra: comprar, volver a añadir lo comprado y vaciar comprados', () => {
  const s = emptyState();
  add(s, 'Pan', 'Leche');
  const pan = s.shopping[0];
  applyOp(s, op('shopSet', { id: pan.id, name: 'Pan', bought: true }, 'bea'));
  assert.equal(pan.status, 'comprado');
  assert.equal(pan.boughtBy, 'bea');
  add(s, 'pan'); // vuelve a faltar: no se duplica
  assert.equal(s.shopping.filter((i) => normalize(i.name) === 'pan').length, 1);
  assert.equal(s.shopping.find((i) => normalize(i.name) === 'pan').status, 'falta');
  applyOp(s, op('shopSet', { id: s.shopping[0].id, name: 'Leche', bought: true }));
  applyOp(s, op('shopClear', {}));
  assert.deepEqual(s.shopping.map((i) => i.name), ['pan']);
});

test('suggest: empieza-por primero, luego más usados; oculta los pendientes', () => {
  const s = emptyState();
  s.catalog = {
    'leche': { name: 'Leche', uses: 2, last: '2026-12-01' },
    'leche de avena': { name: 'Leche de avena', uses: 9, last: '2026-12-10' },
    'mantequilla de leche': { name: 'Mantequilla de leche', uses: 20, last: '2026-12-10' },
    'pan': { name: 'Pan', uses: 50, last: '2026-12-10' },
  };
  assert.deepEqual(suggest(s.catalog, 'LÉCHE', pendingKeys(s)).map((x) => x.name), ['Leche de avena', 'Leche', 'Mantequilla de leche']);
  add(s, 'leche de avena');
  assert.deepEqual(suggest(s.catalog, 'lec', pendingKeys(s)).map((x) => x.name), ['Leche', 'Mantequilla de leche']);
  assert.deepEqual(suggest(s.catalog, '  '), []);
  applyOp(s, op('catalogRemove', { key: 'leche' }));
  assert.deepEqual(suggest(s.catalog, 'lec', pendingKeys(s)).map((x) => x.name), ['Mantequilla de leche']);
});

test('splitMissing: separa lo que falta de lo que ya estaba, sin repetir', () => {
  const s = emptyState();
  add(s, 'Huevos', 'Aceite');
  const { missing, already } = splitMissing(s, ['huevos', 'Patatas', 'Cebolla', 'patatas ', '', 'ACEITE']);
  assert.deepEqual(missing, ['Patatas', 'Cebolla']);
  assert.deepEqual(already, ['huevos', 'ACEITE']);
});

// ---------- Recetas ----------
test('recetas: alta, edición, cocinada y borrado', () => {
  const s = emptyState();
  applyOp(s, op('recipeSave', { id: 'r1', name: 'Tortilla', ingredients: ['Huevos'], steps: '', isDinner: true }));
  applyOp(s, op('recipeCooked', { id: 'r1', name: 'Tortilla', today: '2026-12-10' }));
  applyOp(s, op('recipeSave', { id: 'r1', name: 'Tortilla de patatas', ingredients: ['Huevos', 'Patatas'], steps: 'Batir', isDinner: true }));
  assert.equal(s.recipes.length, 1);
  assert.equal(s.recipes[0].name, 'Tortilla de patatas');
  assert.equal(s.recipes[0].lastCooked, '2026-12-10'); // editar no borra cuándo se cocinó
  applyOp(s, op('recipeDelete', { id: 'r1', name: 'Tortilla de patatas' }));
  assert.deepEqual(s.recipes, []);
});

test('recommend: solo cenas, prioriza lo que más tiempo lleva sin hacerse y respeta exclude', () => {
  const r = (id, lastCooked, isDinner = true) => ({ id, name: id, ingredients: [], isDinner, lastCooked });
  const recipes = [
    r('ayer', '2026-12-14'), r('hace20', '2026-11-25'), r('nunca', null),
    r('hace5', '2026-12-10'), r('postre', null, false),
  ];
  const noRandom = { rand: () => 0 };
  const ids = (list) => list.map((x) => x.id);
  assert.deepEqual(ids(recommend(recipes, '2026-12-15', noRandom)), ['nunca', 'hace20', 'hace5']);
  assert.deepEqual(ids(recommend(recipes, '2026-12-15', { ...noRandom, n: 1, exclude: ['nunca', 'hace20'] })), ['hace5']);
  assert.deepEqual(ids(recommend(recipes, '2026-12-15', { ...noRandom, exclude: ['nunca', 'hace20', 'hace5', 'ayer'] })), []);
  // El azar puede adelantar una receta reciente, pero nunca más de 10 días
  let i = 0;
  const rand = () => [0, 0, 0, 0.99][i++]; // máximo azar a 'hace5' (5 + 9,9 días)
  assert.deepEqual(ids(recommend(recipes, '2026-12-15', { rand })), ['nunca', 'hace20', 'hace5']);
});

// ---------- Notas ----------
test('notas: alta conserva autor, edición actualiza fecha, y borrado', () => {
  const s = emptyState();
  applyOp(s, op('noteSave', { id: 'n1', text: 'Wifi: casa1234' }, 'ana', '2026-12-01T10:00:00.000Z'));
  applyOp(s, op('noteSave', { id: 'n1', text: 'Wifi: casa5678' }, 'bea', '2026-12-05T10:00:00.000Z'));
  assert.deepEqual(s.notes, [{ id: 'n1', text: 'Wifi: casa5678', author: 'ana', updatedAt: '2026-12-05T10:00:00.000Z' }]);
  applyOp(s, op('noteDelete', { id: 'n1' }));
  assert.deepEqual(s.notes, []);
});

test('searchNotes: todas las palabras, sin mirar mayúsculas ni acentos, recientes primero', () => {
  const notes = [
    { id: 'a', text: 'Teléfono del fontanero: 600 000 000', updatedAt: '2026-12-01' },
    { id: 'b', text: 'Revisión de la CALDERA en marzo', updatedAt: '2026-12-10' },
    { id: 'c', text: 'Fontanero dijo: cambiar la caldera', updatedAt: '2026-12-05' },
  ];
  const ids = (q) => searchNotes(notes, q).map((n) => n.id);
  assert.deepEqual(ids(''), ['b', 'c', 'a']);
  assert.deepEqual(ids('caldera'), ['b', 'c']);
  assert.deepEqual(ids('  FONTANERO   caldera '), ['c']);
  assert.deepEqual(ids('telefono'), ['a']);
  assert.deepEqual(ids('piscina'), []);
});

test('registrar compra: guarda lo comprado, deja lo pendiente y no repite', () => {
  const s = emptyState();
  add(s, 'Pan', 'Leche', 'Huevos');
  applyOp(s, op('shopSet', { id: s.shopping[0].id, name: 'Pan', bought: true }));
  applyOp(s, op('shopSet', { id: s.shopping[1].id, name: 'Leche', bought: true }));
  applyOp(s, op('shopRegister', { id: 'p1', count: 2 }, 'bea', '2026-12-16T18:00:00.000Z'));
  assert.deepEqual(s.purchases, [{ id: 'p1', ts: '2026-12-16T18:00:00.000Z', user: 'bea', items: ['Pan', 'Leche'] }]);
  assert.deepEqual(s.shopping.map((i) => i.name), ['Huevos']);
  applyOp(s, op('shopRegister', { id: 'p2', count: 2 })); // otra persona a la vez: ya no hay comprados
  assert.equal(s.purchases.length, 1);
  assert.equal(commitMessage([op('shopRegister', { id: 'p3', count: 2 }, 'ana')]), 'ana: registra compra (2 productos)');
});

test('migrate añade purchases a datos antiguos', () => {
  assert.deepEqual(migrate({ version: 1, shopping: [] }).purchases, []);
});

test('periódica hecha antes de tiempo, en un día anterior: el contador empieza desde ese día', () => {
  // Cristales cada 30 días; tocaba el 15-ene, pero se hicieron el lunes 14-dic (lo apunto el 16-dic)
  const s = withTask({ type: 'periodica', everyDays: 30, week: null, today: '2026-12-16' });
  s.tasks[0].nextDue = '2027-01-15';
  applyOp(s, op('taskDone', { id: 't1', title: 'Cristales', today: '2026-12-16', doneOn: '2026-12-14' }));
  const t = s.tasks[0];
  assert.equal(t.nextDue, '2027-01-13');
  assert.equal(t.week, null);
  assert.equal(t.status, 'pendiente');
  assert.equal(s.history.at(-1).week, '2026-W51'); // cuenta en la semana en que se hizo
});

test('hecha cuenta en la semana en que se hace, no en la que estaba planificada', () => {
  const s = withTask({ week: '2026-W52' }); // planificada para la semana que viene
  applyOp(s, op('taskDone', { id: 't1', title: 'Fregar baño', today: '2026-12-15' }));
  assert.equal(s.history.at(-1).week, '2026-W51');
});

// ---------- Duración, estadísticas y planes ----------
test('duración: se guarda al crear y editar, y vacía es null', () => {
  const s = withTask({ minutes: '15' });
  assert.equal(s.tasks[0].minutes, 15);
  applyOp(s, op('taskEdit', { id: 't1', title: 'Fregar baño', type: 'puntual', urgency: 'media', week: '2026-W51', minutes: '', today: '2026-12-15' }));
  assert.equal(s.tasks[0].minutes, null);
  assert.equal(cleanMinutes('-3'), null);
  assert.equal(cleanMinutes('abc'), null);
});

test('stats: tareas y minutos por persona, con la duración del momento en que se hizo', () => {
  const s = withTask({ type: 'periodica', everyDays: 7, minutes: 20 });
  applyOp(s, op('taskDone', { id: 't1', title: 'x', today: '2026-12-15' }, 'ana'));
  s.tasks[0].minutes = 30; // cambiar la duración después no altera lo ya hecho
  applyOp(s, op('taskDone', { id: 't1', title: 'x', today: '2026-12-22' }, 'luis'));
  s.history.push({ action: 'hecha', user: 'ana', taskId: 't1', week: '2026-W40' }); // antigua, sin minutos
  assert.deepEqual(stats(s.history, s.tasks), { ana: { done: 2, minutes: 50 }, luis: { done: 1, minutes: 30 } });
  assert.deepEqual(stats(s.history, s.tasks, '2026-W51'), { ana: { done: 1, minutes: 20 }, luis: { done: 1, minutes: 30 } });
});

test('seed: carga el plan una sola vez, en su semana, y la periodicidad sigue si se adelanta', () => {
  const s = emptyState();
  applyOp(s, op('taskCreate', { id: 'x', title: 'Mampara', type: 'puntual', urgency: 'media', week: null, today: '2026-12-15' }));
  let i = 0;
  const args = seedArgs(PLANS[0], () => `s${++i}`, '2026-W51');
  assert.equal(args.week, '2026-W52');
  assert.equal(args.nextDue, '2026-12-21');
  applyOp(s, op('seed', args));
  applyOp(s, op('seed', seedArgs(PLANS[0], () => `z${++i}`, '2026-W51'))); // otro móvil
  const seeded = s.tasks.filter((t) => t.id !== 'x');
  assert.equal(seeded.length, PLANS[0].tasks.length - 1); // 'Mampara' ya existía
  const campana = seeded.find((t) => t.title === 'Limpiar la campana');
  assert.deepEqual([campana.type, campana.everyDays, campana.minutes, campana.week, campana.nextDue],
    ['periodica', 4, 5, '2026-W52', '2026-12-21']);
  // Se adelanta: hecha el viernes 18 → la próxima, 4 días después (martes 22), entra con el cambio de semana
  applyOp(s, op('taskDone', { id: campana.id, title: campana.title, today: '2026-12-18' }));
  assert.equal(campana.nextDue, '2026-12-22');
  assert.equal(campana.week, null);
  s.lastRollover = '2026-W51';
  applyOp(s, op('rollover', { week: '2026-W52', today: '2026-12-21' }));
  assert.equal(campana.week, '2026-W52');
  // Si ya pasó la semana de inicio, empieza en la actual
  assert.equal(seedArgs(PLANS[0], () => 'q', '2027-W02').week, '2027-W02');
});

test('shopRemove quita un producto sin comprarlo', () => {
  const s = emptyState();
  add(s, 'Pan', 'Leche');
  applyOp(s, op('shopRemove', { id: s.shopping[0].id, name: 'Pan' }));
  assert.deepEqual(s.shopping.map((i) => i.name), ['Leche']);
});

test('seed: mensuales y quincenales repartidas en semanas distintas', () => {
  const s = emptyState();
  let i = 0;
  applyOp(s, op('seed', seedArgs(PLANS[0], () => `s${++i}`, '2026-W51')));
  const by = (title) => s.tasks.find((t) => t.title === title);
  assert.deepEqual([by('Limpiar espejo entrada').week, by('Limpiar espejo entrada').nextDue], ['2026-W52', '2026-12-21']);
  assert.deepEqual([by('Limpiar espejo vestidor').week, by('Limpiar espejo vestidor').nextDue], [null, '2026-12-28']);
  assert.equal(by('Limpiar ventanal balcón').nextDue, '2027-01-04');
  assert.equal(by('Chapado del baño').nextDue, '2027-01-11');
  // Minutos de la primera semana: ya no se juntan todas
  const first = s.tasks.filter((t) => t.week === '2026-W52').reduce((m, t) => m + t.minutes, 0);
  assert.equal(first, 160);
  // Cambio a la W53: entran las que tocan esa semana
  s.lastRollover = '2026-W52';
  applyOp(s, op('rollover', { week: '2026-W53', today: '2026-12-28' }));
  assert.equal(by('Limpiar ventanales habitación').week, '2026-W53');
  assert.equal(by('Chapado del baño').week, null);
  // Son tareas normales: editarlas o borrarlas no hace que el plan vuelva a crearlas
  applyOp(s, op('taskDelete', { id: by('Mampara').id, title: 'Mampara' }));
  applyOp(s, op('seed', seedArgs(PLANS[0], () => `z${++i}`, '2026-W53')));
  assert.equal(by('Mampara'), undefined);
});

test('seedShift: reparte un plan que ya se cargó todo junto, sin tocar lo que se ha hecho o cambiado', () => {
  const s = emptyState();
  let i = 0;
  const all = seedArgs(PLANS[0], () => `s${++i}`, '2026-W51');
  all.tasks = all.tasks.map((t) => ({ ...t, week: '2026-W52', nextDue: '2026-12-21' })); // como se cargó antes
  applyOp(s, op('seed', all));
  const by = (title) => s.tasks.find((t) => t.title === title);
  applyOp(s, op('taskDone', { id: by('Limpiar balcón').id, title: 'Limpiar balcón', today: '2026-12-18' })); // ya hecha
  by('Chapado del baño').nextDue = '2026-12-23'; // cambiada a mano
  applyOp(s, op('seedShift', shiftArgs(SHIFTS[0], '2026-W51')));
  assert.deepEqual([by('Limpiar ventanales habitación').week, by('Limpiar ventanales habitación').nextDue], [null, '2026-12-28']);
  assert.deepEqual([by('Limpiar espejo vestidor').week, by('Limpiar espejo vestidor').nextDue], [null, '2026-12-28']);
  assert.equal(by('Limpiar ventanal balcón').nextDue, '2027-01-04');
  assert.equal(by('Limpiar balcón').nextDue, '2027-01-17'); // hecha el 18-dic: sigue su cuenta
  assert.equal(by('Chapado del baño').nextDue, '2026-12-23');
  assert.equal(by('Hacer el chapado de la cocina').week, '2026-W52'); // la primera no se mueve
  // Una sola vez
  by('Limpiar ventanal balcón').nextDue = '2026-12-21';
  applyOp(s, op('seedShift', shiftArgs(SHIFTS[0], '2026-W51')));
  assert.equal(by('Limpiar ventanal balcón').nextDue, '2026-12-21');
});
