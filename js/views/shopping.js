// Compra: una lista con casillas. Arriba se añade (con sugerencias y productos frecuentes); al marcar un
// producto pasa al carro, y desde el carro se registra la compra.
import * as store from '../store.js';
import { el, toast, openSheet, fillPicks } from '../ui.js';
import { suggest, pendingKeys, findPending, normalize, today, uid } from '../logic.js';

let query = '';            // lo que se está escribiendo (sobrevive a los redibujados)
const leaving = new Set(); // ids que están haciendo la animación de marcado
const FREQUENT = 8;

export default function shopping(root) {
  const s = store.getState();
  const pending = s.shopping.filter((i) => i.status === 'falta');
  const bought = s.shopping.filter((i) => i.status === 'comprado')
    .sort((a, b) => (b.boughtAt || '').localeCompare(a.boughtAt || ''));

  const input = el('input', {
    id: 'shop-input', value: query, maxLength: 60, placeholder: 'Añadir un producto…',
    autocomplete: 'off', autocapitalize: 'sentences', enterKeyHint: 'done',
    oninput: () => { query = input.value; fillSuggestions(); },
  });
  const list = el('ul', { class: 'suggest' });
  const quick = el('div', { class: 'quick' });

  function fillSuggestions() {
    const st = store.getState();
    fillPicks(list, suggest(st.catalog, query, pendingKeys(st)).map((sg) => sg.name), add);
    quick.hidden = Boolean(query.trim());
  }

  function add(name) {
    name = name.trim();
    if (!name) return;
    input.value = query = '';
    if (findPending(store.getState(), name)) return toast(`"${name}" ya está en la lista`);
    store.dispatch('shopAdd', { items: [{ id: uid(), name }], today: today() });
  }

  // Productos frecuentes que no están en la lista: un toque y se añaden.
  const inList = new Set(s.shopping.map((i) => normalize(i.name)));
  const frequent = Object.entries(s.catalog)
    .filter(([key]) => !inList.has(key))
    .sort(([, a], [, b]) => b.uses - a.uses || (b.last || '').localeCompare(a.last || ''))
    .slice(0, FREQUENT);
  quick.append(...(frequent.length ? [
    el('span', { class: 'quick-label' }, 'Frecuentes'),
    el('div', { class: 'quick-chips' }, frequent.map(([key, c]) => el('button', {
      type: 'button', class: 'chip add', onclick: () => add(c.name || key),
    }, '+ ', c.name || key))),
  ] : []));
  fillSuggestions();

  root.append(
    el('div', { class: 'shop-summary' },
      el('div', {}, el('strong', {}, String(pending.length)), el('span', {}, 'por comprar')),
      el('div', {}, el('strong', {}, String(bought.length)), el('span', {}, 'en el carro')),
    ),
    el('form', { class: 'shop-add', onsubmit: (e) => { e.preventDefault(); add(input.value); } },
      el('label', { for: 'shop-input', class: 'sr-only' }, 'Producto'),
      el('div', { class: 'shop-field' },
        input,
        el('button', { class: 'shop-plus', type: 'submit', 'aria-label': 'Añadir' }, '+')),
      list,
      quick,
    ),
    el('section', { class: 'stack' },
      el('h2', { class: 'section-title' }, 'Por comprar'),
      pending.length
        ? el('ul', { class: 'plain shop-list' }, pending.map(pendingRow))
        : el('div', { class: 'shop-empty' },
          el('span', { 'aria-hidden': 'true' }, '🧺'),
          el('p', {}, 'No falta nada'),
          el('p', { class: 'muted small' }, 'Escribe arriba o toca un producto frecuente.')),
    ),
    bought.length > 0 && el('section', { class: 'stack' },
      el('h2', { class: 'section-title' }, 'En el carro'),
      el('ul', { class: 'plain shop-list' }, bought.map(boughtRow)),
      el('button', { class: 'btn primary big', onclick: () => register(bought.length) },
        `🧾 Registrar compra (${bought.length})`),
      el('p', { class: 'muted small center' }, 'Guarda lo del carro en el historial y lo quita de la lista.'),
    ),
    el('div', { class: 'shop-footer' },
      el('a', { href: '#/compras' }, '📜 Historial de compras'),
      el('button', { type: 'button', onclick: catalogSheet }, 'Editar frecuentes'),
    ),
  );
}

function register(count) {
  store.dispatch('shopRegister', { id: uid(), count });
  toast(`Compra registrada: ${count} producto${count === 1 ? '' : 's'}`);
}

/** Fila por comprar: al tocarla se marca, se desvanece y pasa al carro. */
function pendingRow(i) {
  const li = el('li', { class: `shop-row${leaving.has(i.id) ? ' checking' : ''}` },
    el('button', {
      class: 'shop-check', 'aria-label': `${i.name}: al carro`,
      onclick: () => {
        if (leaving.has(i.id)) return;
        leaving.add(i.id);
        li.classList.add('checking');
        setTimeout(() => {
          leaving.delete(i.id);
          store.dispatch('shopSet', { id: i.id, name: i.name, bought: true });
        }, 450);
      },
    }, el('span', { class: 'box', 'aria-hidden': 'true' }), el('span', { class: 'name' }, i.name)),
    el('button', {
      class: 'shop-x', 'aria-label': `Quitar ${i.name} de la lista`,
      onclick: () => store.dispatch('shopRemove', { id: i.id, name: i.name }),
    }, '✕'),
  );
  return li;
}

/** Fila del carro: tocarla la devuelve a "Por comprar". */
function boughtRow(i) {
  return el('li', { class: 'shop-row done' },
    el('button', {
      class: 'shop-check', 'aria-label': `${i.name}: devolver a por comprar`,
      onclick: () => store.dispatch('shopSet', { id: i.id, name: i.name, bought: false }),
    }, el('span', { class: 'box', 'aria-hidden': 'true' }), el('span', { class: 'name' }, i.name)),
  );
}

/** Lista del catálogo (sugerencias y frecuentes), con botón para olvidar cada producto. */
function catalogSheet() {
  const entries = Object.entries(store.getState().catalog)
    .sort(([, a], [, b]) => (a.name || '').localeCompare(b.name || '', 'es'));
  const sheet = openSheet(el('div', { class: 'stack' },
    el('h2', {}, 'Productos guardados'),
    el('p', { class: 'muted small' }, 'Salen como sugerencias al escribir y en "Frecuentes". Borra los que no quieras ver.'),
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
      : el('p', { class: 'empty' }, 'Todavía no hay productos guardados.'),
    el('button', { class: 'btn', onclick: () => sheet.close() }, 'Cerrar'),
  ));
}
