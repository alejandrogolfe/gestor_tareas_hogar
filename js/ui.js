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

export const memberName = (state, login) => state.members[login] || login || '—';

export function fmtDate(ts) {
  return new Date(ts).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
}
