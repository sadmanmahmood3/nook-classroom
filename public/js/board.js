// Everything that can be written on: the teacher's board, the class wall, the notice board.
// A surface is a list of marks (pen strokes and typed text). We send marks, never pictures.
const SW = 1600, SH = 600;
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c };
function surface(id, back, inks) {
  const s = { id, inks, marks: [], white: false, lock: false, cv: canvas(SW, SH), base: canvas(SW, SH), baked: 0 };
  const g = s.cv.getContext('2d'), b = s.base.getContext('2d'); s.tex = texOf(s.cv); s.tex.anisotropy = 8;
  const one = (g, m) => {
    const K = inks(s);
    if (m.t == 'text') { g.fillStyle = K[m.c] || K[0]; g.font = `500 ${m.s}px ${FONT}`; g.fillText(m.v, m.x, m.y); if (m.n) { g.globalAlpha = .6; g.font = `500 22px ${FONT}`; g.fillText(m.n, m.x, m.y + 28); g.globalAlpha = 1 } return }
    const p = m.p; if (!p.length) return; g.strokeStyle = m.c < 0 ? back(s) : K[m.c] || K[0]; g.lineWidth = m.w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (let i = 1; i < p.length - 1; i++) g.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + p[i + 1][0]) / 2, (p[i][1] + p[i + 1][1]) / 2); // smooths a shaky mouse
    const z = p[p.length - 1]; g.lineTo(z[0] + .1, z[1]); g.stroke();
  };
  // finished marks are kept as a ready picture, so a long class does not slow the board down
  s.draw = fresh => {
    if (fresh || s.baked > s.marks.length) { s.baked = 0; b.fillStyle = back(s); b.fillRect(0, 0, SW, SH); s.decor?.(b, s) }
    while (s.baked < s.marks.length - 12) one(b, s.marks[s.baked++]);
    g.drawImage(s.base, 0, 0); for (let i = s.baked; i < s.marks.length; i++) one(g, s.marks[i]); s.tex.needsUpdate = true;
  };
  s.points = (o, who) => { let i = s.marks.findIndex(m => m.id == o.id && m.t == 'pen'), m = s.marks[i]; if (!m) { m = { t: 'pen', id: o.id, c: o.c, w: o.w, p: [], o: who }; s.marks.push(m); i = s.marks.length - 1 } if (m.o != who) return; m.p.push(...o.p); s.draw(i < s.baked) };
  s.remove = id => { const i = s.marks.findIndex(m => m.id == id); if (i >= 0) { s.marks.splice(i, 1); s.draw(true) } };
  s.set = o => { s.marks = o.marks || []; s.white = !!o.white; s.lock = !!o.lock; s.draw(true) };
  return s;
}
const board = surface('b', s => s.white ? '#f8faf9' : '#1f4d3d', s => s.white ? ['#1c2b33', '#1665c1', '#d0342c', '#1d8a4a'] : ['#f7f4e8', '#9ed8ff', '#ffd257', '#ffa3a3']);
board.decor = (g, s) => { if (!s.white) { g.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 9; i++) g.fillRect(i * 190 - 40, 0, 90, SH) } };
const wall = surface('w', () => '#fff8e6', () => ['#26313a', '#d0342c', '#1665c1', '#1d8a4a', '#e07b00', '#8d3fb0']);
wall.decor = g => { g.fillStyle = '#ecdfbd'; for (let y = 40; y < SH; y += 40) for (let x = 40; x < SW; x += 40) g.fillRect(x, y, 3, 3); g.fillStyle = '#d9c48f'; g.font = `700 30px ${FONT}`; g.textAlign = 'right'; g.fillText('Class wall', SW - 24, 40); g.textAlign = 'left' };
const SURF = { b: board, w: wall };
const slab = panel(board.tex, 8, 3, BX, BY, ZF + .05, 0, '#8a5429'); box(8, .06, .18, '#8a5429', BX, .98, ZF + .15, S, false);
const wallMesh = panel(wall.tex, 8, 3, HW - .05, 2.65, 2.9, -Math.PI / 2, '#d98a3d');

// ---- notice board: the teacher's message, kept on the server so students see it before he arrives
let notice = null; const noteCv = canvas(640, 400), noteTex = texOf(noteCv);
const noteMesh = panel(noteTex, 3.2, 2, 5.4, 2.55, ZF + .05, 0, '#8a5429');
function setNotice(v, news) {
  const had = notice?.at; notice = v && v.text ? { text: String(v.text).slice(0, 160), at: +v.at || Date.now() } : null; drawNotice(); showNotice();
  if (news && notice && notice.at != had) toast('Notice from the teacher: ' + notice.text, 9000);
}
function drawNotice() {
  const g = noteCv.getContext('2d'); g.fillStyle = '#d3a062'; g.fillRect(0, 0, 640, 400); g.fillStyle = 'rgba(110,66,28,.16)'; for (let i = 0; i < 260; i++) g.fillRect((i * 97) % 640, (i * 61) % 400, 4, 4);
  g.fillStyle = '#6b3d17'; g.font = `700 34px ${FONT}`; g.fillText('Notice board', 26, 46);
  if (notice) {
    g.save(); g.translate(320, 226); g.rotate(-.014); g.fillStyle = 'rgba(70,40,10,.3)'; g.fillRect(-276, -146, 560, 304); g.fillStyle = '#fffbe9'; g.fillRect(-282, -154, 560, 304); g.fillStyle = '#d63a2f'; g.beginPath(); g.arc(0, -138, 12, 0, TAU); g.fill();
    g.fillStyle = '#12292e'; let s = 58, L; do { g.font = `700 ${s}px ${FONT}`; L = wrapText(g, notice.text, 510); s -= 4 } while (L.length * s * 1.12 > 210 && s > 20); s += 4; L.forEach((t, i) => g.fillText(t, -258, -84 + i * s * 1.1, 520));
    g.font = `500 24px ${FONT}`; g.fillStyle = '#6a6250'; g.fillText('Posted ' + ago(notice.at), -258, 132); g.restore();
  } else { g.font = `500 32px ${FONT}`; g.fillText('No notices right now', 176, 220) }
  noteTex.needsUpdate = true;
}
setInterval(drawNotice, 60000);

// ---- the writing window, shared by the board and the class wall
let pad = null, tool = 'pen', ink = 0, live = null, penAt = 0, textAt = null, cleared = null;
const holder = $('wrap');
const newId = () => Math.random().toString(36).slice(2, 11);
function tools() {
  const w = pad == wall, boss = me == teacher && me, t = $('tools'), b = (txt, on, f, x = {}) => h('button', { type: 'button', 'aria-pressed': String(!!on), onclick: f, ...x }, txt), again = f => () => { f(); $('txt').hidden = true; tools() };
  t.replaceChildren(
    ...pad.inks(pad).map((c, i) => b('', tool != 'rub' && ink == i, again(() => { ink = i; if (tool == 'rub') tool = 'pen' }), { style: 'background:' + c, 'aria-label': 'Colour ' + (i + 1) })),
    b('Draw', tool == 'pen', again(() => tool = 'pen')), b('Type', tool == 'text', again(() => tool = 'text')),
    ...(!w || boss ? [b('Erase', tool == 'rub', again(() => tool = 'rub'))] : []), b('Undo', false, again(undo)),
    ...(boss ? [b('Clear', false, again(clearAll))] : []),
    ...(!w ? [b(board.white ? 'Green board' : 'Whiteboard', false, again(() => { board.white = !board.white; board.draw(true); send({ k: 'white', v: board.white }); keep(board) }))] : []),
    ...(w && boss ? [b(wall.lock ? 'Let students write' : 'Stop students writing', wall.lock, again(() => { wall.lock = !wall.lock; send({ k: 'lock', v: wall.lock }); keep(wall) }))] : []),
    b('Done', false, closeEdit, { id: 'done' }));
}
function undo() {
  if (pad == board && !pad.marks.length && cleared) { pad.marks = cleared; cleared = null; pad.draw(true); sendSurface(pad); return keep(pad) }
  for (let i = pad.marks.length; i--;) { const m = pad.marks[i]; if (m.o == me.id || (pad == board && me == teacher)) { pad.remove(m.id); send({ k: 'del', s: pad.id, id: m.id }); return keep(pad) } }
}
function clearAll() { if (!pad.marks.length) return; cleared = pad.marks; pad.marks = []; pad.draw(true); send({ k: 'clear', s: pad.id }); keep(pad) }
// remember: the board in the teacher's browser, the wall on the server
function keep(s) { if (me != teacher || !me) return; if (s == board) write(K + ':board:' + code, { marks: board.marks, white: board.white }); else saveLater('wall', () => ({ marks: trim(wall.marks), lock: wall.lock }), 4000) }
const trim = m => { m = m.slice(-1200); while (JSON.stringify(m).length > 600000) m = m.slice(Math.ceil(m.length / 4)); return m };
const at = e => { const r = pad.cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * SW), Math.round((e.clientY - r.top) / r.height * SH)] };
for (const s of [board, wall]) {
  const c = s.cv;
  c.onpointerdown = e => {
    if (!pad || pad != s || !me) return; if (s == wall && wall.lock && me != teacher) return toast('The teacher has paused writing on the wall.');
    const p = at(e); if (tool == 'text') { e.preventDefault(); putText(); textAt = p; const t = $('txt'); t.hidden = false; t.value = ''; t.style.left = Math.min(p[0] / SW * 100, 70) + '%'; t.style.top = Math.min(p[1] / SH * 100, 80) + '%'; setTimeout(() => t.focus()); return }
    c.setPointerCapture(e.pointerId); live = { t: 'pen', id: newId(), c: tool == 'rub' ? -1 : ink, w: tool == 'rub' ? 60 : 7, p: [p], o: me.id }; s.marks.push(live); s.draw();
  };
  c.onpointermove = e => { if (!live || pad != s) return; for (const q of (e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e])) { const a = at(q), z = live.p[live.p.length - 1]; if (Math.hypot(a[0] - z[0], a[1] - z[1]) > 3) live.p.push(a) } s.draw(); if (performance.now() - penAt > 70) sendPen() };
  c.onpointerup = c.onpointercancel = () => { if (live) { sendPen(); live = null; keep(s) } };
}
let sentPts = { id: '', n: 0 };
function sendPen() { penAt = performance.now(); const m = live; if (sentPts.id != m.id) sentPts = { id: m.id, n: 0 }; for (; sentPts.n < m.p.length; sentPts.n += 400) send({ k: 'pen', s: pad.id, id: m.id, c: m.c, w: m.w, p: m.p.slice(sentPts.n, sentPts.n + 400) }); sentPts.n = m.p.length }
function putText() { const t = $('txt'), v = t.value.trim(); if (!t.hidden && v && pad) { const m = { t: 'text', id: newId(), x: textAt[0], y: textAt[1] + 20, s: pad == wall ? 46 : 58, c: ink, v: v.slice(0, 80), o: me.id }; if (pad == wall) m.n = me.name; pad.marks.push(m); pad.draw(); send({ k: 'mark', s: pad.id, m }); keep(pad) } t.hidden = true }
$('txt').onkeydown = e => { if (e.key == 'Enter') putText(); if (e.key == 'Escape') { e.stopPropagation(); $('txt').hidden = true } };
function openEdit(s) { stage(false); keys.clear(); pad = s; ink = 0; if (tool == 'rub') tool = 'pen'; tools(); holder.prepend(s.cv); $('edit').hidden = false }
function closeEdit() { if (!pad) return; putText(); pad = null; live = null; $('edit').hidden = true }

// ---- the big view: board or slides filling the screen. Students switch between this and the room.
let scr = null, scrV = null, scrT = null, tab = 'board';
function stage(on, which) {
  if (on && pad) closeEdit(); $('stage').hidden = !on; if (which) tab = which; if (!on) { press('look', false, 'Board'); return }
  if (tab == 'slides' && !scr) tab = 'board'; $('screen').replaceChildren(tab == 'slides' ? scrV : board.cv); $('tabs').hidden = !scr;
  for (const b of $('tabs').children) b.setAttribute('aria-pressed', b.dataset.t == tab); press('look', true, 'Room'); keys.clear(); scrV?.play().catch(() => {});
}
$('tabs').onclick = e => { if (e.target.dataset.t) stage(true, e.target.dataset.t) };
$('look').onclick = () => stage($('stage').hidden, scr ? 'slides' : 'board');
function screenOn(track) { // the teacher's shared screen: on the projector in the room, and in the big view
  if (track == scr) return;
  if (scr) { scr.detach(scrV); scrV.remove(); pic.material.map = null; scrT?.dispose(); scr = scrV = scrT = null; proj.visible = false; if (!$('stage').hidden) stage(true, 'board') }
  scr = track; if (me && me == teacher) press('share', !!track, track ? 'Stop' : 'Share'); if (!track) return;
  const v = scrV = track.attach(); v.muted = v.playsInline = true;
  const fit = () => { if (scrV != v || !v.videoWidth) return; const a = v.videoWidth / v.videoHeight, w = Math.min(5.4, 3 * a); pic.scale.set(w, w / a, 1); scrT?.dispose(); scrT = new T.VideoTexture(v); scrT.colorSpace = T.SRGBColorSpace; pic.material.map = scrT; pic.material.needsUpdate = true; proj.visible = true };
  v.onresize = v.onloadeddata = fit; fit(); if (!$('stage').hidden) stage(true, 'slides');
  toast(me == teacher ? 'Your screen is on the projector behind you.' : 'The teacher is sharing a screen. Press Board to see it full size.', 6000);
}
board.draw(true); wall.draw(true);
