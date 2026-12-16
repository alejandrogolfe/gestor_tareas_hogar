// Historial de compras: cada "Registrar compra", con fecha, quién y qué se compró.
import * as store from '../store.js';
import { el, memberName, fmtDate } from '../ui.js';

export default function purchases(root) {
  const s = store.getState();
  const list = [...s.purchases].sort((a, b) => b.ts.localeCompare(a.ts));

  root.append(
    el('a', { class: 'btn link', href: '#/compra' }, '‹ Volver a la compra'),
    list.length
      ? el('ul', { class: 'plain hist' }, list.map((p) => el('li', {},
        el('span', {},
          el('strong', {}, fmtDate(p.ts)),
          ` · ${memberName(s, p.user)} · ${p.items.length} producto${p.items.length === 1 ? '' : 's'}`),
        el('span', { class: 'muted' }, p.items.join(', ')),
      )))
      : el('p', { class: 'empty' }, 'Todavía no hay compras registradas. Cuando terminéis de comprar, pulsa "Registrar compra".'),
  );
}
