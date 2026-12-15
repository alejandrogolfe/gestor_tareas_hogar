// Pantalla "Configurar": primera visita o tras cerrar sesión.
import * as store from '../store.js';
import { el } from '../ui.js';

export default function setup(root) {
  const repo = el('input', { id: 'setup-repo', required: true, placeholder: 'mi-org/casa-datos', autocomplete: 'off', autocapitalize: 'off', spellcheck: false });
  const token = el('input', { id: 'setup-token', type: 'password', required: true, placeholder: 'github_pat_…', autocomplete: 'off' });
  const error = el('p', { class: 'error', role: 'alert' });
  const button = el('button', { class: 'btn primary', type: 'submit' }, 'Entrar');

  async function submit(e) {
    e.preventDefault();
    error.textContent = '';
    button.disabled = true;
    button.textContent = 'Comprobando…';
    try {
      await store.configure(repo.value, token.value);
      document.dispatchEvent(new Event('casa:configured'));
      location.hash = '#/tareas';
    } catch (err) {
      error.textContent = err.message;
      button.disabled = false;
      button.textContent = 'Entrar';
    }
  }

  root.append(
    el('form', { class: 'card stack', onsubmit: submit },
      el('p', {}, 'Para empezar, pega el repositorio de datos y tu token personal de GitHub. ',
        'Las instrucciones están en el README del proyecto.'),
      el('label', { for: 'setup-repo' }, 'Repositorio de datos (propietario/nombre)'), repo,
      el('label', { for: 'setup-token' }, 'Token fine-grained'), token,
      error, button,
      el('p', { class: 'muted small' }, 'El token se guarda solo en este móvil.'),
    ),
  );
}
