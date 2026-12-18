// Planes de tareas que se cargan solos una vez (operación `seed` de logic.js).
// Para añadir otro plan: crea una entrada nueva con otra `key` (nunca cambies una ya cargada).
import { isoWeek, weekMonday } from './logic.js';

export const PLANS = [
  {
    key: 'limpieza-2026-12',
    startWeek: '2026-W52', // empieza la semana del 21 de diciembre de 2026
    tasks: [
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
      // Cada 2 semanas
      { title: 'Limpiar espejo entrada', everyDays: 14, minutes: 5 },
      { title: 'Limpiar espejo vestidor', everyDays: 14, minutes: 5 },
      // Una vez al mes
      { title: 'Hacer el chapado de la cocina', everyDays: 30, minutes: 30 },
      { title: 'Limpiar ventanales habitación', everyDays: 30, minutes: 40 },
      { title: 'Limpiar ventanal balcón', everyDays: 30, minutes: 30 },
      { title: 'Limpiar balcón', everyDays: 30, minutes: 20 },
      { title: 'Chapado del baño', everyDays: 30, minutes: 30 },
    ],
  },
];

/**
 * Argumentos de la operación `seed` para un plan. Si ya ha pasado su semana de inicio, empieza en la
 * actual. Las tareas entran en esa semana y la cuenta de cada una empieza ese lunes.
 */
export function seedArgs(plan, uid, now = isoWeek()) {
  const week = plan.startWeek > now ? plan.startWeek : now;
  return {
    key: plan.key, week, nextDue: weekMonday(week),
    tasks: plan.tasks.map((t) => ({ ...t, id: uid() })),
  };
}
