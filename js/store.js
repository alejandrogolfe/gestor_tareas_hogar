// Estado en memoria + localStorage, y sincronización con data.json en el repo privado.
//   base  = último estado confirmado en GitHub
//   queue = operaciones locales aún no guardadas
//   state = base + queue (lo que ve la app)
import { applyOp, commitMessage, emptyState, migrate, uid } from './logic.js';

const API = 'https://api.github.com';
const KEY = 'casa';
const DEBOUNCE = 1500;

const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
let cfg = saved.cfg || null; // { repo: 'owner/nombre', token, login }
let base = migrate(saved.base || emptyState());
let sha = saved.sha || null;
let queue = saved.queue || [];
let state = replay();
let status = queue.length ? 'pending' : 'saved'; // saved | pending | offline | error
let busy = false;
let timer = null;
const listeners = new Set();

class HttpError extends Error {
  constructor(status) { super(`HTTP ${status}`); this.status = status; }
}

// ---------- API pública ----------
export const getState = () => state;
export const getUser = () => cfg?.login;
export const getRepo = () => cfg?.repo;
export const getStatus = () => status;
export const hasPending = () => queue.length > 0;
export const isConfigured = () => Boolean(cfg?.login);
export const exportData = () => state;

/** fn(kind) se llama con 'state' o 'status'. */
export function onChange(fn) { listeners.add(fn); }

export function dispatch(type, args = {}) {
  const op = { id: uid(), type, args, user: cfg.login, ts: new Date().toISOString() };
  queue.push(op);
  applySafe(state, op);
  persist();
  emit('state');
  setStatus('pending');
  schedule();
}

/** Valida el token y el repo, descarga los datos y guarda la configuración. */
export async function configure(repo, token) {
  cfg = { repo: repo.trim().replace(/^https?:\/\/github\.com\//, '').replace(/\/+$/, ''), token: token.trim() };
  try {
    const u = await gh('/user');
    if (!u.ok) throw new Error('El token no es válido o ha caducado.');
    const user = await u.json();
    const r = await gh(`/repos/${cfg.repo}`);
    if (!r.ok) throw new Error('No encuentro el repo de datos, o el token no tiene acceso a él.');
    cfg.login = user.login;
    base = emptyState(); sha = null; queue = [];
    await pull();
    if (!state.members[cfg.login]) dispatch('join', { login: cfg.login, name: user.name || user.login });
    persist();
  } catch (e) {
    cfg = null;
    localStorage.removeItem(KEY);
    throw e instanceof TypeError ? new Error('Sin conexión. Inténtalo de nuevo.') : e;
  }
}

export function logout() {
  localStorage.removeItem(KEY);
  location.hash = '';
  location.reload();
}

/** Relee el remoto (si no hay nada en curso) y envía lo pendiente. */
export async function refresh() {
  if (!cfg || busy) return;
  busy = true;
  try {
    await pull();
    if (!queue.length) setStatus('saved');
  } catch (e) { fail(e); }
  busy = false;
  if (queue.length) flush();
}

/** Arranca la sincronización periódica (solo la primera vez que se llama). */
let started = false;
export function start() {
  if (started) return refresh();
  started = true;
  addEventListener('online', refresh);
  addEventListener('offline', () => setStatus('offline'));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') refresh();
  });
  setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, 60_000);
  return refresh();
}

// ---------- Interno ----------
function emit(kind) { listeners.forEach((fn) => fn(kind)); }
function setStatus(s) { if (s !== status) { status = s; emit('status'); } }
function persist() { localStorage.setItem(KEY, JSON.stringify({ cfg, base, sha, queue })); }

function applySafe(s, op) {
  try { applyOp(s, op); } catch (e) { console.warn('Operación ignorada', op, e); }
  return s;
}

function replay() { return queue.reduce(applySafe, structuredClone(base)); }

function fail(e) {
  console.warn(e);
  setStatus(e instanceof TypeError || !navigator.onLine ? 'offline' : 'error');
}

function schedule() {
  clearTimeout(timer);
  timer = setTimeout(flush, DEBOUNCE);
}

function gh(path, init = {}) {
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${cfg.token}` };
  if (init.body) headers['Content-Type'] = 'application/json';
  return fetch(API + path, { ...init, headers, cache: 'no-store' });
}

const filePath = () => `/repos/${cfg.repo}/contents/data.json`;

async function pull() {
  const res = await gh(filePath());
  if (res.status === 404) {
    base = emptyState(); // aún no existe: se creará con el primer guardado
    sha = null;
  } else if (!res.ok) {
    throw new HttpError(res.status);
  } else {
    const j = await res.json();
    let content = j.content;
    if (j.encoding === 'none') { // archivo > 1 MB: se lee como blob
      const b = await gh(`/repos/${cfg.repo}/git/blobs/${j.sha}`);
      if (!b.ok) throw new HttpError(b.status);
      content = (await b.json()).content;
    }
    base = migrate(JSON.parse(decode(content)));
    sha = j.sha;
  }
  state = replay();
  persist();
  emit('state');
}

async function flush() {
  if (!queue.length) return;
  if (busy) return schedule();
  if (!navigator.onLine) return setStatus('offline');
  busy = true;
  setStatus('pending');
  try {
    for (let attempt = 0; attempt < 4; attempt++) {
      const sent = queue.slice();
      const next = sent.reduce(applySafe, structuredClone(base));
      const body = { message: commitMessage(sent), content: encode(next) };
      if (sha) body.sha = sha;
      const res = await gh(filePath(), { method: 'PUT', body: JSON.stringify(body) });
      if (res.ok) {
        sha = (await res.json()).content.sha;
        base = next;
        queue = queue.slice(sent.length); // las que llegaron mientras tanto siguen en cola
        state = replay();
        persist();
        break;
      }
      // 409/422: alguien guardó antes. Releer y reaplicar nuestra cola encima.
      if (res.status === 409 || res.status === 422) await pull();
      else throw new HttpError(res.status);
    }
    setStatus(queue.length ? 'pending' : 'saved');
  } catch (e) { fail(e); }
  busy = false;
  if (queue.length && status === 'pending') schedule();
}

// Base64 compatible con UTF-8 (acentos, ñ, emojis).
function encode(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj, null, 1));
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
}
