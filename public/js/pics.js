// Pictures for quiz questions and options: from a file, pasted, or drawn here.
// Each picture is made small and saved on the server by itself; the quiz only remembers its id.
const picUrl = {}, picWait = {}, PICOK = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;
const getPic = id => picUrl[id] ? Promise.resolve(picUrl[id]) : picWait[id] ||= api({ do: 'pic', id }).then(d => { if (!PICOK.test(d.pic)) throw Error('bad picture'); return picUrl[id] = d.pic }).finally(() => delete picWait[id]);
function picEl(id, alt = 'Picture', zoom = true) {
  const i = h('img', { alt, class: 'pic' }), load = () => getPic(id).then(u => { i.src = u; i.alt = alt; i.onclick = zoom ? big : null }).catch(() => { i.alt = 'Picture did not load. Click to try again.'; i.onclick = e => { e.preventDefault(); e.stopPropagation(); load() } });
  const big = () => { $('zoom').replaceChildren(h('img', { src: i.src, alt })); $('zoom').hidden = false; $('zoom').focus() };
  if (picUrl[id]) { i.src = picUrl[id]; if (zoom) i.onclick = big } else load(); if (zoom) i.title = 'Click to make it bigger'; return i;
}
$('zoom').onclick = () => $('zoom').hidden = true; $('zoom').onkeydown = e => { e.stopPropagation(); if (/Escape|Enter| /.test(e.key)) $('zoom').hidden = true };

// shrink to at most 1000 pixels wide and a small file, on white so see-through pictures stay readable
async function shrink(src) {
  let b; try { b = await createImageBitmap(src) } catch (e) { throw Error('This picture type cannot be opened. Use a PNG or JPG, or paste a screenshot.') }
  for (let max = 1000; ; max *= .75) {
    const k = Math.min(1, max / Math.max(b.width, b.height)), c = canvas(Math.max(1, Math.round(b.width * k)), Math.max(1, Math.round(b.height * k))), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(b, 0, 0, c.width, c.height);
    for (const q of [.88, .7]) { let u = c.toDataURL('image/webp', q); if (!u.startsWith('data:image/webp')) u = c.toDataURL('image/jpeg', q); if (u.length < 380000) return u } if (max < 200) throw Error('That picture is too big.');
  }
}
async function savePic(src) { const pic = await shrink(src), id = newId() + newId(); await api({ do: 'savepic', id: id.slice(0, 16), pic }); picUrl[id.slice(0, 16)] = pic; return id.slice(0, 16) }
const picsIn = qs => qs.flatMap(q => [q.p, ...(q.op || [])]).filter(Boolean);
function dropPics(ids) { const used = new Set([...lib.quizzes, ...lib.results].flatMap(z => picsIn(z.qs)).concat(run ? picsIn(run.qs) : [])); for (const id of ids) if (id && !used.has(id)) api({ do: 'savepic', id, pic: null }).catch(() => {}) }

// ---- the drawing pad: pen, straight lines, shapes, text and a graph background
function viewDraw(title, from, done, back) {
  const W = 900, H = 540, c = canvas(W, H), g = c.getContext('2d'); let list = [], tool = 'pen', col = '#1c2b33', grid = '', base = null, cur = null; $('qt').textContent = title;
  const COL = ['#1c2b33', '#1665c1', '#d0342c', '#1d8a4a'];
  const one = m => {
    g.strokeStyle = g.fillStyle = m.c; g.lineWidth = m.t == 'rub' ? 34 : 4; if (m.t == 'rub') g.strokeStyle = '#fff'; g.lineCap = g.lineJoin = 'round'; const [a, b] = [m.p[0], m.p[m.p.length - 1]]; g.beginPath();
    if (m.t == 'text') { g.font = `500 32px ${FONT}`; g.fillText(m.v, a[0], a[1]); return }
    if (m.t == 'box') g.rect(a[0], a[1], b[0] - a[0], b[1] - a[1]); else if (m.t == 'circle') g.ellipse((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2, Math.abs(b[1] - a[1]) / 2, 0, 0, TAU);
    else if (m.t == 'line' || m.t == 'arrow') { g.moveTo(...a); g.lineTo(...b); if (m.t == 'arrow') { const r = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const s of [-.45, .45]) { g.moveTo(...b); g.lineTo(b[0] - 20 * Math.cos(r + s), b[1] - 20 * Math.sin(r + s)) } } }
    else { g.moveTo(...a); for (let i = 1; i < m.p.length - 1; i++) g.quadraticCurveTo(...m.p[i], (m.p[i][0] + m.p[i + 1][0]) / 2, (m.p[i][1] + m.p[i + 1][1]) / 2); g.lineTo(b[0] + .1, b[1]) } g.stroke();
  };
  // the graph and the starting picture sit under the drawing, so the eraser needs its own layer
  const top = canvas(W, H), tg = top.getContext('2d');
  const draw = () => {
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, W, H); for (const m of cur ? [...list, cur] : list) { g.globalCompositeOperation = m.t == 'rub' ? 'destination-out' : 'source-over'; one(m) } g.globalCompositeOperation = 'source-over';
    tg.clearRect(0, 0, W, H); tg.drawImage(c, 0, 0); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
    if (base) { const k = Math.min(W / base.width, H / base.height), w = base.width * k, hh = base.height * k; g.drawImage(base, (W - w) / 2, (H - hh) / 2, w, hh) }
    if (grid) { const ox = grid == 'four' ? 450 : 60, oy = grid == 'four' ? 270 : 480; g.lineWidth = 1; g.strokeStyle = '#d5dde0'; g.beginPath(); for (let x = ox % 30; x < W; x += 30) { g.moveTo(x, 0); g.lineTo(x, H) } for (let y = oy % 30; y < H; y += 30) { g.moveTo(0, y); g.lineTo(W, y) } g.stroke(); g.strokeStyle = g.fillStyle = '#4a5a60'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, oy); g.lineTo(W, oy); g.moveTo(ox, 0); g.lineTo(ox, H); g.stroke(); g.font = `500 18px ${FONT}`;
      for (let n = -14; n <= 28; n++) if (n) { const x = ox + n * 30, y = oy - n * 30; if (n % 2 == 0) { if (x > 14 && x < W - 26) g.fillText(n, x - 6, oy + 20); if (y > 14 && y < H - 6) g.fillText(n, ox - 26, y + 6) } } g.font = `700 22px ${FONT}`; g.fillText('x', W - 18, oy - 10); g.fillText('y', ox + 10, 20) }
    g.drawImage(top, 0, 0);
  };
  if (from) getPic(from).then(u => fetch(u)).then(r => r.blob()).then(createImageBitmap).then(b => { base = b; draw() }).catch(() => toast('The old picture could not be opened.'));
  const word = h('input', { id: 'dt', maxLength: 60, placeholder: 'Type here, press Enter, then click where it goes', hidden: true, 'aria-label': 'Text to place' }), bar = h('div', { class: 'row' }), xy = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) / r.width * W, (e.clientY - r.top) / r.height * H] };
  const tools = () => bar.replaceChildren(...COL.map((x, i) => btn('', () => { col = x; tools() }, 'dot', { style: 'background:' + x, 'aria-label': 'Colour ' + (i + 1), 'aria-pressed': String(col == x) })), ...[['pen', 'Pen'], ['line', 'Line'], ['arrow', 'Arrow'], ['box', 'Box'], ['circle', 'Circle'], ['text', 'Text'], ['rub', 'Erase']].map(([k, n]) => btn(n, () => { tool = k; word.hidden = k != 'text'; if (k == 'text') word.focus(); tools() }, '', { 'aria-pressed': String(tool == k) })),
    ...[['four', 'Graph'], ['one', 'Graph from 0']].map(([k, n]) => btn(n, () => { grid = grid == k ? '' : k; tools(); draw() }, '', { 'aria-pressed': String(grid == k) })), btn('Undo', () => { list.pop(); draw() }), btn('Clear', () => { list = []; draw() }));
  word.onkeydown = e => { if (e.key == 'Enter') { e.preventDefault(); word.blur(); toast('Now click where the text should go.') } };
  c.onpointerdown = e => { e.preventDefault(); if (tool == 'text') { const v = word.value.trim(); if (!v) { word.focus(); return toast('Type the text first.') } list.push({ t: 'text', c: col, p: [xy(e)], v }); word.value = ''; return draw() } c.setPointerCapture(e.pointerId); cur = { t: tool, c: col, p: [xy(e)] }; draw() };
  c.onpointermove = e => { if (!cur) return; const p = xy(e); if (cur.t == 'pen' || cur.t == 'rub') cur.p.push(p); else cur.p[1] = p; draw() }; c.onpointerup = c.onpointercancel = () => { if (cur) { if (cur.p.length > 1 || cur.t == 'pen') list.push(cur); cur = null; draw() } };
  const use = btn('Use this drawing', async () => { if (!list.length && !grid && !base) return toast('Draw something first.'); use.disabled = true; try { done(await savePic(c)) } catch (e) { toast(e.message, 7000); use.disabled = false } }, 'gold');
  tools(); draw(); c.className = 'drawpad'; c.setAttribute('aria-label', 'Drawing area'); qb.replaceChildren(bar, word, c, h('div', { class: 'row' }, use, btn('Cancel', back))); qb.scrollTop = 0;
}
