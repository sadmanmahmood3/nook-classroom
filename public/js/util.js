// Small helpers used by every other file.
const $ = i => document.getElementById(i), T = window.THREE, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = a => a[Math.random() * a.length | 0];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(pointer:coarse)').matches;

// things remembered in this browser only
const K = 'nook-class';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d } catch (e) { return d } };
const write = (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, JSON.stringify(v)) } catch (e) {} };
const store = read(K, {}), save = () => write(K, store);
if (!store.sid) { store.sid = Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join(''); save() }

// the class code from the link, and the teacher's key for it if this browser has one
let code = (new URLSearchParams(location.search).get('c') || '').toLowerCase();
const hostKey = () => code ? read(K + ':key:' + code, '') : '';

// make an element: h('button', {onclick: f}, 'Text'). Text is always plain text, never HTML.
function h(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props || {}) { const v = props[k]; if (k == 'class') e.className = v; else if (k in e && k != 'list') e[k] = v; else e.setAttribute(k, v) }
  e.append(...kids.flat().filter(x => x != null && x !== false)); return e;
}
let toastT;
const toast = (m, ms = 4500) => { $('toast').textContent = m; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms) };
const press = (id, on, txt) => { $(id).setAttribute('aria-pressed', !!on); if (txt) $(id).querySelector('span').textContent = txt };

// ask our own server for something
async function api(body) {
  const r = await fetch('/api/class', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, key: hostKey(), ...body }) });
  const d = await r.json().catch(() => ({ error: 'The server did not answer properly. Try again.' }));
  if (!r.ok || d.error) throw Error(d.error || 'Something went wrong. Try again.');
  return d;
}
// save one part of the class on the server, waiting for a quiet moment so typing does not send a request per letter
const saving = {};
function saveLater(part, get, ms = 1200) {
  clearTimeout(saving[part]);
  saving[part] = setTimeout(() => api({ do: 'save', part, value: get() }).catch(e => toast('Not saved: ' + e.message, 6000)), ms);
}
function download(name, blob) { const a = h('a', { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) }
const ago = t => { const m = Math.floor((Date.now() - t) / 60000); return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.floor(m / 60) + ' h ago' : new Date(t).toLocaleDateString() };
const FONT = '"Baloo Da 2",system-ui,sans-serif';
// break text into lines that fit a width on a canvas
function wrapText(g, text, width) {
  const out = []; for (const para of String(text).split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > width && line) { out.push(line); line = w } else line = t } out.push(line) } return out;
}
