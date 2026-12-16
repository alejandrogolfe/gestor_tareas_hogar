// Notas: texto libre con autor y fecha, y buscador.
import * as store from '../store.js';
import { el, openSheet, memberName, fmtDate } from '../ui.js';
import { searchNotes, uid } from '../logic.js';

let query = ''; // lo que se está buscando (sobrevive a los redibujados)

export default function notes(root) {
  const s = store.getState();
  const list = el('div', { class: 'stack' });

  // Al escribir solo se redibuja la lista, para no cerrar el teclado.
  function fill() {
    const found = searchNotes(s.notes, query);
    list.replaceChildren(...(found.length
      ? found.map((n) => el('button', { class: 'note', onclick: () => noteForm(n) },
        el('span', { class: 'note-text' }, n.text),
        el('small', { class: 'muted' }, `${memberName(s, n.author)} · ${fmtDate(n.updatedAt)}`)))
      : [el('p', { class: 'empty' }, s.notes.length ? 'Ninguna nota contiene eso.' : 'Todavía no hay notas. Añade la primera con +.')]));
  }
  fill();

  root.append(
    s.notes.length === 0 ? '' : el('div', { class: 'stack' },
      el('label', { for: 'notes-search', class: 'sr-only' }, 'Buscar en las notas'),
      el('input', {
        id: 'notes-search', type: 'search', value: query, placeholder: '🔍 Buscar en las notas',
        autocomplete: 'off', enterKeyHint: 'search',
        oninput: (e) => { query = e.target.value; fill(); },
      })),
    list,
    el('button', { class: 'fab', 'aria-label': 'Nueva nota', onclick: () => noteForm(null) }, '+'),
  );
}

/** Alta (n = null) o edición de una nota. */
function noteForm(n) {
  const text = el('textarea', { rows: 8, maxLength: 5000, value: n?.text || '', placeholder: 'Escribe la nota…' });

  function submit(e) {
    e.preventDefault();
    const t = text.value.trim();
    if (t && t !== n?.text) store.dispatch('noteSave', { id: n?.id || uid(), text: t });
    sheet.close();
  }

  function remove() {
    if (!confirm('¿Borrar esta nota?')) return;
    store.dispatch('noteDelete', { id: n.id });
    sheet.close();
  }

  const s = store.getState();
  const sheet = openSheet(el('form', { class: 'stack', onsubmit: submit },
    el('h2', {}, n ? 'Nota' : 'Nueva nota'),
    text,
    n && el('p', { class: 'muted small' }, `De ${memberName(s, n.author)} · actualizada ${fmtDate(n.updatedAt)}`),
    el('div', { class: 'row end' },
      n && el('button', { type: 'button', class: 'btn danger', onclick: remove }, 'Borrar'),
      el('button', { type: 'button', class: 'btn', onclick: () => sheet.close() }, 'Cancelar'),
      el('button', { type: 'submit', class: 'btn primary' }, 'Guardar'),
    ),
  ));
  if (!n) text.focus();
}
