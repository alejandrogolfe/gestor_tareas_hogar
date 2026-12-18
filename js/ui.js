// Utilidades de interfaz. Nunca innerHTML: todo con createElement/textContent.

/** el('button', {class: 'btn', onclick: fn}, 'Texto', otroNodo) */
export function el(tag, props = {}, ...children) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
    else if (k === 'class') n.className = v;
    else if (k in n) n[k] = v;
    else n.setAttribute(k, v);
  }
  n.append(...children.flat().filter((c) => c != null && c !== false));
  return n;
}

let toastTimer;
export function toast(text) {
  let t = document.getElementById('toast');
  if (!t) t = document.body.appendChild(el('div', { id: 'toast', class: 'toast', role: 'status' }));
  t.textContent = text;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2500);
}

/** Pide a app.js que vuelva a dibujar la pantalla (p. ej. al cambiar de pestaña interna). */
export const refreshView = () => document.dispatchEvent(new Event('casa:render'));

export const memberName = (state, login) => (login ? state.members[login] || login : 'Automático');

/** '2026-12-14' → '14 dic' */
export function shortDate(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
}

/** Ventana modal tipo hoja. Devuelve el <dialog>; se borra sola al cerrarse. */
export function openSheet(...children) {
  const d = el('dialog', { class: 'sheet' }, ...children);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target === d) d.close(); }); // tocar fuera cierra
  document.body.append(d);
  d.showModal();
  return d;
}

export function fmtDate(ts) {
  return new Date(ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Rellena una lista de sugerencias (ul.suggest). Tocar una no quita el foco al campo: el teclado sigue abierto. */
export function fillPicks(ul, names, onPick) {
  ul.replaceChildren(...names.map((name) => el('li', {},
    el('button', { type: 'button', onpointerdown: (e) => e.preventDefault(), onclick: () => onPick(name) }, name))));
}

/** 75 → '1 h 15 min'; 0 o null → '0 min' */
export function fmtMinutes(m) {
  m = Math.round(m || 0);
  const h = Math.floor(m / 60), r = m % 60;
  if (!h) return `${r} min`;
  return r ? `${h} h ${r} min` : `${h} h`;
}
