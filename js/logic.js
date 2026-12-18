// Lógica pura: sin DOM ni red. Se prueba con `node --test tests/`.

// ---------- Fechas (cadenas 'YYYY-MM-DD', aritmética en UTC para evitar líos de horario) ----------
const DAY = 864e5;
const toMs = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
const fmt = (ms) => new Date(ms).toISOString().slice(0, 10);

/** Fecha local de hoy como 'YYYY-MM-DD'. */
export const today = (d = new Date()) => fmt(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
export const addDays = (s, n) => fmt(toMs(s) + n * DAY);
export const daysBetween = (a, b) => Math.round((toMs(b) - toMs(a)) / DAY);

/** Semana ISO (lunes a domingo) de una fecha: '2026-W51'. */
export function isoWeek(s = today()) {
  const d = new Date(toMs(s));
  d.setUTCDate(d.getUTCDate() + 4 - (d.getUTCDay() || 7)); // jueves de esa semana
  const y = d.getUTCFullYear();
  const w = Math.ceil(((d - Date.UTC(y, 0, 1)) / DAY + 1) / 7);
  return `${y}-W${String(w).padStart(2, '0')}`;
}

/** Lunes de una semana ISO como 'YYYY-MM-DD'. */
export function weekMonday(key) {
  const [y, w] = key.split('-W').map(Number);
  const jan4 = Date.UTC(y, 0, 4); // el 4 de enero siempre está en la semana 1
  const dow = new Date(jan4).getUTCDay() || 7;
  return fmt(jan4 - (dow - 1) * DAY + (w - 1) * 7 * DAY);
}

export const addWeeks = (key, n) => isoWeek(addDays(weekMonday(key), 7 * n));
export const weekSunday = (key) => addDays(weekMonday(key), 6);

// ---------- Texto ----------
/** Minúsculas, sin acentos ni espacios sobrantes: para comparar nombres. */
export const normalize = (t) =>
  t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim().replace(/\s+/g, ' ');

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Estado ----------
export const VERSION = 1;

export function emptyState() {
  return {
    version: VERSION, members: {}, tasks: [], history: [], shopping: [],
    catalog: {}, recipes: [], notes: [], lastRollover: null,
    seeds: [], // claves de los planes de tareas ya cargados (ver js/seeds.js)
    purchases: [], // compras registradas: [{id, ts, user, items: ['Leche', ...]}]
    opIds: [], // ids de las últimas operaciones aplicadas, para no aplicar dos veces la misma
  };
}

/** Completa campos que falten y aplica migraciones de versiones antiguas. */
export function migrate(data) {
  const s = { ...emptyState(), ...data };
  // Ejemplo para el futuro: if (s.version < 2) { ...; s.version = 2; }
  return s;
}

// ---------- Tareas ----------
export const URGENCY = { alta: 0, media: 1, baja: 2 };

export const sortTasks = (tasks) =>
  [...tasks].sort((a, b) => URGENCY[a.urgency] - URGENCY[b.urgency] || a.title.localeCompare(b.title, 'es'));

export const needsRollover = (s, week) => !s.lastRollover || s.lastRollover < week;

/**
 * Estadísticas por persona desde la semana `since` (incluida; null = todo): tareas hechas y minutos.
 * Los minutos salen de la entrada del historial; si es antigua y no los tiene, de la tarea.
 */
export function stats(history, tasks, since = null) {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const out = {};
  for (const h of history) {
    if (h.action !== 'hecha' || (since && h.week < since)) continue;
    const o = (out[h.user] ??= { done: 0, minutes: 0 });
    o.done += 1;
    o.minutes += h.minutes ?? byId.get(h.taskId)?.minutes ?? 0;
  }
  return out;
}

/** Duración en minutos: entero positivo (máx. 24 h) o null si no se indica. */
export const cleanMinutes = (m) => (m !== '' && m != null && +m > 0 ? Math.min(Math.round(+m), 1440) : null);

/** Tareas hechas por persona desde la semana `since` (incluida). */
export function doneCounts(history, since) {
  const counts = {};
  for (const h of history) {
    if (h.action === 'hecha' && h.week >= since) counts[h.user] = (counts[h.user] || 0) + 1;
  }
  return counts;
}

function findTask(s, id) {
  const t = s.tasks.find((x) => x.id === id);
  if (!t) throw new Error('Tarea no encontrada');
  return t;
}

function log(s, op, action, t, week = t.week) {
  const h = { ts: op.ts, user: op.user, action, taskId: t.id, title: t.title, week };
  if (action === 'hecha' && t.minutes) h.minutes = t.minutes; // para las estadísticas
  s.history.push(h);
}

/**
 * Hecha o descartada. Las periódicas se reprograman desde el día en que se hicieron (a.doneOn, por
 * defecto hoy), aunque fuera antes de tiempo: así el contador vuelve a empezar. Las puntuales se cierran.
 */
function closeTask(s, a, op, action) {
  const t = findTask(s, a.id);
  if (t.status !== 'pendiente') return;
  const doneOn = a.doneOn || a.today;
  const week = isoWeek(a.today);
  log(s, op, action, t, isoWeek(doneOn)); // cuenta en la semana en que se hizo
  t.assignee = null;
  if (t.type === 'periodica') {
    t.nextDue = nextDueAfter(t, doneOn);
    t.week = t.nextDue <= weekSunday(week) ? week : null; // si vuelve a tocar esta semana, se queda
  } else {
    t.status = action;
    t.closedAt = op.ts;
  }
}

/** Próxima vez que toca una periódica si se hace el día `doneOn`. */
export const nextDueAfter = (t, doneOn) => addDays(doneOn, t.everyDays);

/** Borra historial y tareas cerradas de hace más de un año (siguen en el historial de Git). */
function prune(s, today) {
  const cutoff = addDays(today, -365);
  s.history = s.history.filter((h) => h.ts.slice(0, 10) >= cutoff);
  s.purchases = s.purchases.filter((p) => p.ts.slice(0, 10) >= cutoff);
  s.tasks = s.tasks.filter((t) => t.status === 'pendiente' || (t.closedAt || '').slice(0, 10) >= cutoff);
}

// ---------- Compra ----------
/** Producto pendiente con ese nombre (sin mirar mayúsculas ni acentos), si lo hay. */
export const findPending = (s, name) =>
  s.shopping.find((i) => i.status === 'falta' && normalize(i.name) === normalize(name));

/** Nombres normalizados de lo que falta en la compra. */
export const pendingKeys = (s) => new Set(s.shopping.filter((i) => i.status === 'falta').map((i) => normalize(i.name)));

/**
 * Sugerencias del catálogo para lo que se está escribiendo: primero las que empiezan por el texto,
 * luego por más usadas y más recientes. `exclude`: nombres normalizados que no hay que sugerir.
 */
export function suggest(catalog, text, exclude = new Set(), limit = 6) {
  const q = normalize(text);
  if (!q) return [];
  return Object.entries(catalog)
    .filter(([key]) => key.includes(q) && !exclude.has(key))
    .sort(([ka, a], [kb, b]) =>
      kb.startsWith(q) - ka.startsWith(q) || b.uses - a.uses || (b.last || '').localeCompare(a.last || ''))
    .slice(0, limit)
    .map(([key, c]) => ({ key, name: c.name || key }));
}

/** Separa una lista de nombres en los que faltan por añadir a la compra y los que ya estaban. */
export function splitMissing(s, names) {
  const pending = pendingKeys(s);
  const seen = new Set();
  const missing = [], already = [];
  for (const name of names) {
    const key = normalize(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    (pending.has(key) ? already : missing).push(name.trim());
  }
  return { missing, already };
}

// ---------- Recetas ----------
const NEVER_COOKED_DAYS = 60; // una receta nunca cocinada cuenta como si llevara 60 días sin hacerse
const RANDOM_DAYS = 10;       // hasta 10 días extra al azar, para que no salga siempre lo mismo

/**
 * Propone `n` recetas de cena: más puntos cuantos más días lleven sin cocinarse, más un poco de azar.
 * `exclude`: ids que no hay que proponer (las que ya se están mostrando).
 */
export function recommend(recipes, today, { n = 3, exclude = [], rand = Math.random } = {}) {
  return recipes
    .filter((r) => r.isDinner && !exclude.includes(r.id))
    .map((r) => ({ r, score: (r.lastCooked ? daysBetween(r.lastCooked, today) : NEVER_COOKED_DAYS) + rand() * RANDOM_DAYS }))
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.r);
}

// ---------- Notas ----------
/** Notas que contienen todas las palabras buscadas (sin mirar mayúsculas ni acentos), más recientes primero. */
export function searchNotes(notes, text) {
  const words = normalize(text).split(' ').filter(Boolean);
  return notes
    .filter((n) => { const t = normalize(n.text); return words.every((w) => t.includes(w)); })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

// ---------- Operaciones ----------
// Cada cambio es un objeto {id, type, args, user, ts}. Se guarda en la cola (localStorage) y se
// reaplica sobre el remoto si hay conflicto, así que `apply` debe depender solo de sus datos.
export const OPS = {
  join: {
    apply(s, a) { s.members[a.login] ??= a.name; },
    msg: (a) => `se une ${a.name}`,
  },
  rename: {
    apply(s, a, op) { s.members[op.user] = a.name; },
    msg: (a) => `nombre '${a.name}'`,
  },
  taskCreate: {
    apply(s, a, op) {
      const periodic = a.type === 'periodica';
      const t = {
        id: a.id, title: a.title, type: a.type, everyDays: periodic ? a.everyDays : null,
        urgency: a.urgency, week: a.week, assignee: null, status: 'pendiente', minutes: cleanMinutes(a.minutes),
        nextDue: periodic ? a.nextDue || a.today : null, notes: a.notes || '', createdBy: op.user, createdAt: op.ts,
      };
      s.tasks.push(t);
      log(s, op, 'creada', t);
    },
    msg: (a) => `nueva '${a.title}'`,
  },
  taskEdit: {
    apply(s, a, op) {
      const t = findTask(s, a.id);
      Object.assign(t, { title: a.title, type: a.type, urgency: a.urgency, week: a.week, notes: a.notes || '', minutes: cleanMinutes(a.minutes) });
      t.everyDays = a.type === 'periodica' ? a.everyDays : null;
      t.nextDue = a.type === 'periodica' ? t.nextDue || a.today : null;
      log(s, op, 'editada', t);
    },
    msg: (a) => `editada '${a.title}'`,
  },
  taskTake: {
    apply(s, a, op) { const t = findTask(s, a.id); t.assignee = op.user; log(s, op, 'cogida', t); },
    msg: (a) => `se queda '${a.title}'`,
  },
  taskRelease: {
    apply(s, a) { findTask(s, a.id).assignee = null; },
    msg: (a) => `suelta '${a.title}'`,
  },
  taskMove: {
    apply(s, a) { findTask(s, a.id).week = a.week; },
    msg: (a) => `mueve '${a.title}' a ${a.week || 'pendientes'}`,
  },
  taskDone: {
    apply(s, a, op) { closeTask(s, a, op, 'hecha'); },
    msg: (a) => `hecho '${a.title}'`,
  },
  taskDiscard: {
    apply(s, a, op) { closeTask(s, a, op, 'descartada'); },
    msg: (a) => `descartado '${a.title}'`,
  },
  taskDelete: {
    apply(s, a, op) {
      const t = findTask(s, a.id);
      s.tasks = s.tasks.filter((x) => x !== t);
      log(s, op, 'borrada', t);
    },
    msg: (a) => `borrado '${a.title}'`,
  },
  // items: [{id, name}]. Lo que ya está pendiente se ignora; lo comprado vuelve a pendiente.
  shopAdd: {
    apply(s, a, op) {
      for (const { id, name } of a.items) {
        const key = normalize(name);
        if (!key) continue;
        const c = s.catalog[key];
        s.catalog[key] = { name: c?.name || name.trim(), uses: (c?.uses || 0) + 1, last: a.today };
        if (findPending(s, name)) continue;
        s.shopping = s.shopping.filter((i) => normalize(i.name) !== key); // quita el comprado, si estaba
        s.shopping.push({ id, name: name.trim(), qty: '', status: 'falta', addedBy: op.user, boughtBy: null, boughtAt: null });
      }
    },
    msg: (a) => `compra + ${a.items.map((i) => i.name).join(', ')}`,
  },
  // Marca un producto como comprado (bought = true) o lo devuelve a pendiente.
  shopSet: {
    apply(s, a, op) {
      const i = s.shopping.find((x) => x.id === a.id);
      if (!i) return;
      Object.assign(i, a.bought
        ? { status: 'comprado', boughtBy: op.user, boughtAt: op.ts }
        : { status: 'falta', boughtBy: null, boughtAt: null });
    },
    msg: (a) => `${a.bought ? 'comprado' : 'falta'} '${a.name}'`,
  },
  shopClear: {
    apply(s) { s.shopping = s.shopping.filter((i) => i.status === 'falta'); },
    msg: () => 'vacía comprados',
  },
  // Guarda lo comprado como una compra en el historial y lo quita de la lista.
  shopRegister: {
    apply(s, a, op) {
      const bought = s.shopping.filter((i) => i.status === 'comprado');
      if (!bought.length) return; // otra persona ya la registró
      s.purchases.push({ id: a.id, ts: op.ts, user: op.user, items: bought.map((i) => i.name) });
      s.shopping = s.shopping.filter((i) => i.status === 'falta');
    },
    msg: (a) => `registra compra (${a.count} productos)`,
  },
  // Quita un producto de la lista sin comprarlo.
  shopRemove: {
    apply(s, a) { s.shopping = s.shopping.filter((i) => i.id !== a.id); },
    msg: (a) => `quita '${a.name}'`,
  },
  catalogRemove: {
    apply(s, a) { delete s.catalog[a.key]; },
    msg: (a) => `olvida '${a.key}'`,
  },
  // Alta o edición (si ya existe una con ese id).
  recipeSave: {
    apply(s, a) {
      const fields = { name: a.name, ingredients: a.ingredients, steps: a.steps || '', isDinner: Boolean(a.isDinner) };
      const r = s.recipes.find((x) => x.id === a.id);
      if (r) Object.assign(r, fields);
      else s.recipes.push({ id: a.id, ...fields, lastCooked: null });
    },
    msg: (a) => `receta '${a.name}'`,
  },
  recipeDelete: {
    apply(s, a) { s.recipes = s.recipes.filter((r) => r.id !== a.id); },
    msg: (a) => `borra receta '${a.name}'`,
  },
  recipeCooked: {
    apply(s, a) { const r = s.recipes.find((x) => x.id === a.id); if (r) r.lastCooked = a.today; },
    msg: (a) => `cena '${a.name}'`,
  },
  // Alta o edición. El autor es quien la creó; updatedAt cambia en cada edición.
  noteSave: {
    apply(s, a, op) {
      const n = s.notes.find((x) => x.id === a.id);
      if (n) Object.assign(n, { text: a.text, updatedAt: op.ts });
      else s.notes.push({ id: a.id, text: a.text, author: op.user, updatedAt: op.ts });
    },
    msg: (a) => `nota '${a.text.split('\n')[0].slice(0, 30)}'`,
  },
  noteDelete: {
    apply(s, a) { s.notes = s.notes.filter((n) => n.id !== a.id); },
    msg: () => 'borra una nota',
  },
  // Carga un plan de tareas periódicas una sola vez (a.key). Se salta las que ya existen con ese título.
  // Después son tareas normales: se editan, se borran o se hacen como cualquier otra, y no se vuelven a crear.
  // Cada tarea puede traer su propia semana y fecha (x.week, x.nextDue) para repartirlas en el tiempo.
  seed: {
    apply(s, a, op) {
      if (s.seeds.includes(a.key)) return;
      s.seeds.push(a.key);
      const existing = new Set(s.tasks.filter((t) => t.status === 'pendiente').map((t) => normalize(t.title)));
      for (const x of a.tasks) {
        if (existing.has(normalize(x.title))) continue;
        OPS.taskCreate.apply(s, {
          id: x.id, title: x.title, type: 'periodica', everyDays: x.everyDays, urgency: x.urgency || 'media',
          week: 'week' in x ? x.week : a.week, nextDue: x.nextDue || a.nextDue,
          minutes: x.minutes, notes: x.notes, today: x.nextDue || a.nextDue,
        }, op);
      }
    },
    msg: (a) => `plan de tareas '${a.key}'`,
  },
  // Reparte en el tiempo las tareas de un plan que se cargó todo en la misma semana (una sola vez, a.key).
  // Solo toca las que siguen tal cual se cargaron: pendientes, con la fecha inicial (a.from) y sin hacer nunca.
  seedShift: {
    apply(s, a) {
      if (s.seeds.includes(a.key)) return;
      s.seeds.push(a.key);
      const doneIds = new Set(s.history.filter((h) => h.action === 'hecha').map((h) => h.taskId));
      for (const x of a.tasks) {
        const t = s.tasks.find((t) => t.status === 'pendiente' && t.type === 'periodica'
          && normalize(t.title) === normalize(x.title) && t.nextDue === a.from && !doneIds.has(t.id));
        if (t) Object.assign(t, { week: x.week, nextDue: x.nextDue });
      }
    },
    msg: (a) => `reparte el plan '${a.key}'`,
  },
  // Cambio de semana. Idempotente: si ya se hizo para esta semana, no hace nada.
  rollover: {
    apply(s, a, op) {
      if (!needsRollover(s, a.week)) return;
      const sunday = weekSunday(a.week);
      for (const t of s.tasks) {
        if (t.status !== 'pendiente') continue;
        if (t.week && t.week < a.week) { // a) pendientes de semanas pasadas → backlog
          log(s, { ...op, user: null }, 'devuelta', t);
          t.week = null;
          t.assignee = null;
        }
        if (t.type === 'periodica' && !t.week && t.nextDue <= sunday) t.week = a.week; // b)
      }
      s.lastRollover = a.week;
      prune(s, a.today);
    },
    msg: (a) => `cambio a la semana ${a.week}`,
  },
};

export function applyOp(s, op) {
  const def = OPS[op.type];
  if (!def) throw new Error(`Operación desconocida: ${op.type}`);
  if (op.id && s.opIds.includes(op.id)) return s; // ya aplicada (p. ej. un guardado que sí llegó)
  def.apply(s, op.args, op);
  if (op.id) s.opIds = [...s.opIds.slice(-199), op.id];
  return s;
}

export function commitMessage(ops) {
  const parts = [...new Set(ops.map((o) => OPS[o.type]?.msg(o.args) ?? o.type))];
  const m = `${ops[0]?.user}: ${parts.join('; ')}`;
  return m.length > 200 ? m.slice(0, 199) + '…' : m;
}
