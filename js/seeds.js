// Planes de tareas que se cargan solos una vez (operación `seed` de logic.js). Después son tareas
// normales: se editan, se borran o se hacen como cualquier otra, y el plan no las vuelve a crear.
// Para añadir otro plan: crea una entrada nueva con otra `key` (nunca cambies la key de uno ya cargado).
// `weeksLater`: cuántas semanas después del inicio empieza esa tarea, para no juntarlas todas.
import { isoWeek, weekMonday, addWeeks } from './logic.js';

const CLEANING = [
  // Cada 4 días
  { title: 'Limpiar la campana', everyDays: 4, minutes: 5 },
  { title: 'Mesitas de noche', everyDays: 4, minutes: 5 },
  // Una vez a la semana
  { title: 'Limpiar muebles cocina', everyDays: 7, minutes: 5 },
  { title: 'Limpiar inodoro', everyDays: 7, minutes: 15 },
  { title: 'Plato ducha', everyDays: 7, minutes: 15 },
  { title: 'Mampara', everyDays: 7, minutes: 10 },
  { title: 'Aspirar recovecos baño', everyDays: 7, minutes: 10 },
  { title: 'Fregar (toda la casa)', everyDays: 7, minutes: 30 },
  { title: 'Quitar polvo salón y limpiamuebles', everyDays: 7, minutes: 10 },
  { title: 'Aspirar zapatos', everyDays: 7, minutes: 5 },
  { title: 'Limpiar microondas', everyDays: 7, minutes: 15 },
  // Cada 2 semanas: una cada semana
  { title: 'Limpiar espejo entrada', everyDays: 14, minutes: 5 },
  { title: 'Limpiar espejo vestidor', everyDays: 14, minutes: 5, weeksLater: 1 },
  // Una vez al mes: repartidas en 4 semanas (las dos del balcón juntas)
  { title: 'Hacer el chapado de la cocina', everyDays: 30, minutes: 30 },
  { title: 'Limpiar ventanales habitación', everyDays: 30, minutes: 40, weeksLater: 1 },
  { title: 'Limpiar ventanal balcón', everyDays: 30, minutes: 30, weeksLater: 2 },
  { title: 'Limpiar balcón', everyDays: 30, minutes: 20, weeksLater: 2 },
  { title: 'Chapado del baño', everyDays: 30, minutes: 30, weeksLater: 3 },
];

export const PLANS = [
  { key: 'limpieza-2026-12', startWeek: '2026-W52', tasks: CLEANING }, // semana del 21 de diciembre
];

// Arreglos de una vez para planes que ya se cargaron todos en la misma semana (antes de que hubiera
// `weeksLater`): mueven las tareas que siguen sin tocar a su semana repartida.
export const SHIFTS = [
  { key: 'limpieza-2026-12-reparto', plan: PLANS[0] },
];

/** Semana y fecha de inicio de una tarea del plan, empezando en `start`. */
function schedule(t, start, now) {
  const week = addWeeks(start, t.weeksLater || 0);
  // La primera semana entra directamente; las siguientes esperan en "Pendiente" y entran con el cambio de semana.
  return { week: week <= now ? now : null, nextDue: weekMonday(week) };
}

/** Argumentos de la operación `seed`. Si ya pasó la semana de inicio del plan, empieza en la actual. */
export function seedArgs(plan, uid, now = isoWeek()) {
  const start = plan.startWeek > now ? plan.startWeek : now;
  return {
    key: plan.key, week: start, nextDue: weekMonday(start),
    tasks: plan.tasks.map(({ weeksLater, ...t }) => {
      const sc = schedule({ weeksLater }, start, start);
      return { ...t, id: uid(), week: sc.week, nextDue: sc.nextDue };
    }),
  };
}

/** Argumentos de la operación `seedShift`: solo las tareas que no empiezan en la primera semana. */
export function shiftArgs(shift, now = isoWeek()) {
  const { startWeek, tasks } = shift.plan;
  return {
    key: shift.key, from: weekMonday(startWeek),
    tasks: tasks.filter((t) => t.weeksLater).map((t) => ({ title: t.title, ...schedule(t, startWeek, now) })),
  };
}
