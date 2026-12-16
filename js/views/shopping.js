// Compra: añadir con autocompletado, tarjetas rojas de lo que falta y lista de comprados.
import * as store from '../store.js';
import { el, toast, openSheet } from '../ui.js';
import { suggest, findPending, today, uid } from '../logic.js';

let query = '';           // lo que se está escribiendo (sobrevive a los redibujados)
const leaving = new Set(); // ids que están haciendo la animación a verde

export default function shopping(root) {
  const s = store.getState();
  const pending = s.shopping.filter((i) => i.status === 'falta');
  const bought = s.shopping.filter((i) => i.status === 'comprado')
    .sort((a, b) => (b.boughtAt || '').localeCompare(a.boughtAt || ''));

  const input = el('input', {
    id: 'shop-input', value: query, maxLength: 60, placeholder: 'Añadir producto…',
    autocomplete: 'off', autocapitalize: 'sentences', enterKeyHint: 'done',
    oninput: () => { query = input.value; fillSuggestions(); },
  });
  const list = el('ul', { class: 'suggest' });

  function fillSuggestions() {
    list.replaceChildren(...suggest(store.getState(), query).map((sg) => el('li', {},
      el('button', {
        type: 'button',
        onpointerdown: (e) => e.preventDefault(), // no quitar el foco al input: el teclado sigue abierto
        onclick: () => add(sg.name),
      }, sg.name))));
  }
  fillSuggestions();

  function add(name) {
    name = name.trim();
    if (!name) return;
    input.value = query = '';
    if (findPending(store.getState(), name)) return toast(`"${name}" ya está en la lista`);
    store.dispatch('shopAdd', { items: [{ id: uid(), name }], today: today() });
  }

  root.append(
    el('form', { class: 'shop-add', onsubmit: (e) => { e.preventDefault(); add(input.value); } },
      el('label', { for: 'shop-input', class: 'sr-only' }, 'Producto'),
      el('div', { class: 'row' }, input, el('button', { class: 'btn primary', type: 'submit' }, 'Añadir')),
      list,
    ),
    pending.length
      ? el('div', { class: 'shop-grid' }, pending.map(card))
      : el('p', { class: 'empty' }, 'No falta nada. 🎉'),
    bought.length > 0 && el('section', { class: 'stack bought' },
      el('div', { class: 'row between' },
        el('h2', {}, `Comprados (${bought.length})`),
        el('button', { class: 'btn', onclick: () => store.dispatch('shopClear') }, 'Vaciar'),
      ),
      el('ul', { class: 'plain' }, bought.map((i) => el('li', {},
        el('button', {
          class: 'bought-item', 'aria-label': `${i.name}: devolver a pendientes`,
          onclick: () => store.dispatch('shopSet', { id: i.id, name: i.name, bought: false }),
        }, `✓ ${i.name}`)))),
    ),
    el('button', { class: 'btn link-plain', onclick: catalogSheet }, 'Editar sugerencias'),
  );
}

/** Tarjeta roja: al pulsarla se pone verde y, tras la animación, pasa a comprados. */
function card(i) {
  const b = el('button', {
    class: `shop-card${leaving.has(i.id) ? ' got' : ''}`,
    onclick: () => {
      if (leaving.has(i.id)) return;
      leaving.add(i.id);
      b.classList.add('got');
      setTimeout(() => {
        leaving.delete(i.id);
        store.dispatch('shopSet', { id: i.id, name: i.name, bought: true });
      }, 400);
    },
  }, i.name);
  return b;
}

/** Lista del catálogo de autocompletado, con botón para olvidar cada producto. */
function catalogSheet() {
  const entries = Object.entries(store.getState().catalog)
    .sort(([, a], [, b]) => (a.name || '').localeCompare(b.name || '', 'es'));
  const sheet = openSheet(el('div', { class: 'stack' },
    el('h2', {}, 'Sugerencias guardadas'),
    el('p', { class: 'muted small' }, 'Borra las que no quieras que aparezcan al escribir.'),
    entries.length
      ? el('ul', { class: 'plain catalog' }, entries.map(([key, c]) => {
        const li = el('li', { class: 'row between' },
          el('span', {}, c.name || key),
          el('button', {
            class: 'btn icon', 'aria-label': `Olvidar ${c.name || key}`,
            onclick: () => { store.dispatch('catalogRemove', { key }); li.remove(); },
          }, '✕'));
        return li;
      }))
      : el('p', { class: 'empty' }, 'Todavía no hay sugerencias.'),
    el('button', { class: 'btn', onclick: () => sheet.close() }, 'Cerrar'),
  ));
}
