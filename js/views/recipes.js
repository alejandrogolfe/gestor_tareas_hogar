// Recetas: lista, ficha, alta/edición, "Añadir a la compra" y "¿Qué cenamos?".
import * as store from '../store.js';
import { el, toast, openSheet, fillPicks } from '../ui.js';
import { suggest, normalize, splitMissing, recommend, daysBetween, today, uid } from '../logic.js';

export default function recipes(root) {
  const s = store.getState();
  const list = [...s.recipes].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  const dinners = s.recipes.some((r) => r.isDinner);

  root.append(
    el('button', { class: 'btn primary big', disabled: !dinners, onclick: dinnerSheet }, '🍽️ ¿Qué cenamos?'),
    dinners ? '' : el('p', { class: 'muted small center' }, 'Marca alguna receta como "Es cena" para que te proponga cenas.'),
    list.length
      ? el('ul', { class: 'plain' }, list.map((r) => el('li', {},
        el('button', { class: 'recipe-row', onclick: () => recipeSheet(r) },
          el('strong', {}, r.name),
          el('small', { class: 'muted' }, meta(r))))))
      : el('p', { class: 'empty' }, 'Todavía no hay recetas. Añade la primera con +.'),
    el('button', { class: 'fab', 'aria-label': 'Nueva receta', onclick: () => recipeForm(null) }, '+'),
  );
}

function lastCookedText(r) {
  if (!r.lastCooked) return 'Nunca cocinada';
  const d = daysBetween(r.lastCooked, today());
  return d <= 0 ? 'Cocinada hoy' : d === 1 ? 'Cocinada ayer' : `Hace ${d} días`;
}

const meta = (r) => [r.isDinner && 'Cena', `${r.ingredients.length} ingredientes`, lastCookedText(r)]
  .filter(Boolean).join(' · ');

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Añade a la compra los ingredientes que no estén ya pendientes y avisa de cuántos. */
function addToShopping(r) {
  const { missing, already } = splitMissing(store.getState(), r.ingredients);
  if (missing.length) store.dispatch('shopAdd', { items: missing.map((name) => ({ id: uid(), name })), today: today() });
  toast(`${plural(missing.length, 'añadido')}, ${already.length} ya estaba${already.length === 1 ? '' : 'n'}`);
}

function cooked(r, sheet) {
  store.dispatch('recipeCooked', { id: r.id, name: r.name, today: today() });
  toast(`Apuntado: ${r.name}`);
  sheet.close();
}

/** Ficha de una receta. */
function recipeSheet(r) {
  function remove() {
    if (!confirm(`¿Borrar la receta "${r.name}"?`)) return;
    store.dispatch('recipeDelete', { id: r.id, name: r.name });
    sheet.close();
  }

  const sheet = openSheet(el('div', { class: 'stack' },
    el('h2', {}, r.name),
    el('p', { class: 'muted small' }, meta(r)),
    r.ingredients.length > 0 && el('ul', { class: 'ingredients' }, r.ingredients.map((i) => el('li', {}, i))),
    r.steps && el('p', { class: 'steps' }, r.steps),
    el('button', { class: 'btn primary', onclick: () => addToShopping(r) }, '🛒 Añadir a la compra'),
    el('button', { class: 'btn', onclick: () => cooked(r, sheet) }, 'La hemos cocinado hoy'),
    el('div', { class: 'row end' },
      el('button', { class: 'btn danger', onclick: remove }, 'Borrar'),
      el('button', { class: 'btn', onclick: () => { sheet.close(); recipeForm(r); } }, 'Editar'),
    ),
  ));
}

/** Alta (r = null) o edición. Ingredientes uno por línea, con autocompletado de la línea actual. */
function recipeForm(r) {
  const name = el('input', { required: true, maxLength: 80, value: r?.name || '', placeholder: 'Ej.: Tortilla de patatas' });
  const isDinner = el('input', { type: 'checkbox', checked: r ? r.isDinner : true });
  const ingr = el('textarea', {
    rows: 6, value: r?.ingredients.join('\n') || '', autocapitalize: 'sentences',
    placeholder: 'Un ingrediente por línea:\nHuevos\nPatatas',
  });
  const picks = el('ul', { class: 'suggest' });
  const steps = el('textarea', { rows: 6, maxLength: 5000, value: r?.steps || '', placeholder: 'Pasos (opcional)' });

  function currentLine() {
    const v = ingr.value;
    const pos = ingr.selectionStart;
    const start = v.lastIndexOf('\n', pos - 1) + 1;
    const end = v.includes('\n', pos) ? v.indexOf('\n', pos) : v.length;
    return { start, end, text: v.slice(start, end) };
  }

  function pick(text) {
    const { start, end } = currentLine();
    const v = ingr.value;
    ingr.value = v.slice(0, start) + text + '\n' + v.slice(end).replace(/^\n/, '');
    ingr.setSelectionRange(start + text.length + 1, start + text.length + 1);
    fill();
  }

  function fill() {
    const used = new Set(ingr.value.split('\n').map(normalize)); // no sugerir lo que ya está en la receta
    fillPicks(picks, suggest(store.getState().catalog, currentLine().text, used, 4).map((x) => x.name), pick);
  }
  ingr.addEventListener('input', fill);
  ingr.addEventListener('click', fill);

  function submit(e) {
    e.preventDefault();
    const n = name.value.trim();
    if (!n) return;
    const lines = ingr.value.split('\n').map((x) => x.trim()).filter(Boolean);
    const ingredients = [...new Map(lines.map((x) => [normalize(x), x])).values()]; // sin repetidos
    store.dispatch('recipeSave', { id: r?.id || uid(), name: n, ingredients, steps: steps.value.trim(), isDinner: isDinner.checked });
    sheet.close();
  }

  const sheet = openSheet(el('form', { class: 'stack', onsubmit: submit },
    el('h2', {}, r ? 'Editar receta' : 'Nueva receta'),
    name,
    el('label', { class: 'check' }, isDinner, 'Es cena'),
    el('label', {}, 'Ingredientes'), ingr, picks,
    el('label', {}, 'Pasos'), steps,
    el('div', { class: 'row end' },
      el('button', { type: 'button', class: 'btn', onclick: () => sheet.close() }, 'Cancelar'),
      el('button', { type: 'submit', class: 'btn primary' }, r ? 'Guardar' : 'Añadir'),
    ),
  ));
  if (!r) name.focus();
}

/** Propone 3 cenas. "Otra" cambia una por la siguiente mejor que aún no haya salido. */
function dinnerSheet() {
  const shown = [];
  const propose = (n) => recommend(store.getState().recipes, today(), { n, exclude: shown });

  function card(r) {
    shown.push(r.id);
    const c = el('article', { class: 'card stack' },
      el('h3', {}, r.name),
      el('p', { class: 'muted small' }, lastCookedText(r)),
      r.ingredients.length > 0 && el('p', { class: 'small' }, r.ingredients.join(', ')),
      el('div', { class: 'row wrap' },
        el('button', { class: 'btn primary', onclick: () => cooked(r, sheet) }, 'Cenamos esto'),
        el('button', { class: 'btn', onclick: () => addToShopping(r) }, '🛒 A la compra'),
        el('button', { class: 'btn', onclick: () => other(c) }, 'Otra'),
      ),
    );
    return c;
  }

  function other(c) {
    const [next] = propose(1);
    if (!next) return toast('No hay más recetas de cena');
    c.replaceWith(card(next));
  }

  const sheet = openSheet(el('div', { class: 'stack' },
    el('h2', {}, '¿Qué cenamos?'),
    propose(3).map(card),
    el('button', { class: 'btn', onclick: () => sheet.close() }, 'Cerrar'),
  ));
}
