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
  };
}

/** Completa campos que falten y aplica migraciones de versiones antiguas. */
export function migrate(data) {
  const s = { ...emptyState(), ...data };
  // Ejemplo para el futuro: if (s.version < 2) { ...; s.version = 2; }
  return s;
}

// ---------- Operaciones ----------
// Cada cambio es un objeto {type, args, user, ts}. Se guarda en la cola (localStorage) y se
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
};

export function applyOp(s, op) {
  const def = OPS[op.type];
  if (!def) throw new Error(`Operación desconocida: ${op.type}`);
  def.apply(s, op.args, op);
  return s;
}

export function commitMessage(ops) {
  const parts = [...new Set(ops.map((o) => OPS[o.type]?.msg(o.args) ?? o.type))];
  const m = `${ops[0]?.user}: ${parts.join('; ')}`;
  return m.length > 200 ? m.slice(0, 199) + '…' : m;
}
