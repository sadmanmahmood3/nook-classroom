// Puts it together: the camera, the keyboard and mouse, the join screen, and the loop that redraws the room.
// ---- views
const VIEWS = { teacher: [['eyes', 'My eyes'], ['follow', 'Follow me'], ['face', 'My face'], ['class', 'Class view']], student: [['seat', 'My seat'], ['face', 'My face'], ['front', 'Class view']] };
let viewT = 0, view = 'join', yaw = 0, pitch = .05, dist = 4.2, zoom = 1, home = 0;
const steer = () => view == 'eyes' || view == 'follow', EYE = [.1, .5, .7, .86, .98];
const cur = new T.Vector3(0, 2, 2), aim = new T.Vector3(0, 1.5, -4), v3 = new T.Vector3(); let snap = true;
function setView(v) {
  view = v; viewT = now; yaw = 0; pitch = .1; dist = 10; zoom = 1; const stu = me && me.sit;
  if (v == 'join') { pitch = .04; dist = 4.4 }
  if (v == 'eyes' || v == 'follow') { yaw = me.yaw + Math.PI; pitch = v == 'eyes' ? .1 : .16; dist = 2.3 }
  if (v == 'face') { yaw = stu ? Math.PI : 0; pitch = stu ? .12 : .03; dist = stu ? 2 : 2.5 }
  if (v == 'front') { yaw = Math.PI; pitch = .24; dist = 7 }
  if (v == 'seat' && me.g) { const q = me.g.position, d = q.z - ZF; home = yaw = Math.atan2(q.x - BX, d); pitch = Math.atan2(1.44 + EYE[rowOf(me.seat || 0)] - BY, Math.hypot(d, q.x - BX)) }
  const n = me && VIEWS[role()].find(x => x[0] == v); if (n) $('view').querySelector('span').textContent = n[1];
}
$('view').onclick = () => { stage(false); const L = VIEWS[role()], i = L.findIndex(x => x[0] == view); setView(L[(i + 1) % L.length][0]) };
function camera(dt) {
  const t = new T.Vector3(), pos = v3; let near = false, first = view == 'seat' || view == 'eyes';
  if (view == 'join') t.set(innerWidth > 820 ? -.75 : .6, 1.42, -4.9); else if (view == 'class') t.set(me.g.position.x * .35 - .6, 1.7, -5.6); else if (view == 'front') t.set(0, .9, 2.4);
  else { me.g.getWorldPosition(t); t.y += 1.44; if (view == 'face') t.y -= .1 }
  const cp = Math.cos(pitch), d = [Math.sin(yaw) * cp, Math.sin(pitch), Math.cos(yaw) * cp];
  if (view == 'follow') { // over the shoulder; slides closer when a wall is behind
    t.x = clamp(t.x + Math.cos(yaw) * .62, -HW + .3, HW - .3); t.z = clamp(t.z - Math.sin(yaw) * .62, ZF + .3, ZB - .5); t.y += .12;
    let q = dist; for (const [o, e, a, b] of [[t.x, d[0], -HW + .25, HW - .25], [t.z, d[2], ZF + .3, ZB - .5]]) if (Math.abs(e) > .001) q = Math.min(q, ((e > 0 ? b : a) - o) / e);
    q = Math.max(.05, q); near = q < .75; pos.set(t.x + d[0] * q, t.y + d[1] * q, t.z + d[2] * q); t.set(pos.x - d[0] * 5, pos.y - d[1] * 5, pos.z - d[2] * 5)
  } else if (first) { pos.set(t.x, t.y + (view == 'seat' ? EYE[rowOf(me.seat || 0)] : .12), t.z); t.set(pos.x - d[0] * 5, pos.y - d[1] * 5, pos.z - d[2] * 5) }
  else pos.set(t.x + d[0] * dist, t.y + d[1] * dist, t.z + d[2] * dist);
  pos.x = clamp(pos.x, -HW + .3, HW - .3); pos.y = clamp(pos.y, .5, HT - .3); pos.z = clamp(pos.z, ZF + .3, ZB - .5);
  const k = snap || calm || ((steer() || view == 'seat') && now - viewT > 700) ? 1 : 1 - Math.exp(-dt * 7); snap = false; cur.lerp(pos, k); aim.lerp(t, k); C.position.copy(cur); C.lookAt(aim);
  const calmTags = view == 'seat' && Math.abs(yaw - home) < .7;
  for (const p of people) { if (p.pv) continue; p.g.visible = p == me ? !first && !near : !!p.ready && (view != 'follow' || Math.hypot(p.g.position.x - cur.x, p.g.position.z - cur.z) > 1.5); p.tag.visible = !calmTags || p == teacher || p.up || now < (p.lit || 0) } // names step aside while you look at the board
  const wide = (view == 'eyes' ? 62 : view == 'seat' ? 58 - rowOf(me.seat || 0) * 4 : view == 'follow' ? 58 : view == 'join' ? 34 : 46) * zoom, f = 2 * Math.atan(Math.tan(wide * Math.PI / 360) * Math.max(1, (view == 'join' ? 1 : 1.45) / C.aspect)) * 180 / Math.PI; C.fov = Math.min(82, f); C.updateProjectionMatrix();
}
// ---- mouse and touch: drag to look, wheel to zoom, click a board to use it
let drag = null; const gl = $('gl'); const limit = () => { if (view == 'seat') yaw = clamp(yaw, home - 2.7, home + 2.7) };
gl.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, m: 0 }; gl.setPointerCapture(e.pointerId); document.activeElement?.blur(); if (me) { closeBoxes(); moodMenu(false) } };
gl.onpointermove = e => { if (!drag || view == 'join') return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; drag.m += Math.abs(dx) + Math.abs(dy); drag.x = e.clientX; drag.y = e.clientY; yaw -= dx * .005; pitch = clamp(pitch + dy * .004, -.6, 1.1); limit() };
gl.onpointerup = e => {
  if (drag && drag.m < 6 && me) { const r = new T.Raycaster(); r.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), C); const hit = m => r.intersectObject(m).length;
    if (proj.visible && hit(pic)) stage(true, 'slides'); else if (hit(slab)) me == teacher ? openEdit(board) : stage(true, 'board'); else if (hit(wallMesh)) openEdit(wall); else if (hit(noteMesh)) me == teacher ? noticeOpen() : toast(notice ? notice.text : 'No notices right now.', 6000) }
  drag = null };
gl.onpointercancel = () => drag = null;
gl.addEventListener('wheel', e => { e.preventDefault(); const s = 1 + Math.sign(e.deltaY) * .08; if (view == 'seat' || view == 'eyes') zoom = clamp(zoom * s, .35, 1.1); else if (view != 'join') dist = clamp(dist * s, 1.3, 13) }, { passive: false });
// ---- keyboard
const keys = new Set(), stick = { x: 0, y: 0 };
addEventListener('keydown', e => {
  if (/INPUT|TEXTAREA/.test(e.target.tagName) || !me || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key.toLowerCase();
  if (e.key == 'Escape') return pad ? closeEdit() : !$('stage').hidden ? stage(false) : (closeBoxes(), moodMenu(false));
  if (pad || !$('stage').hidden && k != 'b') { if (k != 'm' && k != 'h') return }
  if (/^arrow|^[wasd]$/.test(k)) { keys.add(k); e.preventDefault(); return }
  if (e.repeat) return; if (/^[1-8]$/.test(k)) return setMood(Object.keys(MOODS)[k - 1]);
  const b = { h: 'hand', m: 'mic', v: 'view', b: me == teacher ? 'write' : 'look', t: 'chat', p: 'share', e: 'mood', q: 'quiz' }[k]; if (b && !$(b).hidden) { e.preventDefault(); $(b).click() } });
addEventListener('keyup', e => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
const padEl = $('pad'), knob = padEl.firstElementChild, padAt = e => { const r = padEl.getBoundingClientRect(); let x = (e.clientX - r.left - 56) / 40, y = (e.clientY - r.top - 56) / 40; const l = Math.max(1, Math.hypot(x, y)); stick.x = x / l; stick.y = y / l; knob.style.transform = `translate(${stick.x * 34}px,${stick.y * 34}px)` };
padEl.onpointerdown = e => { padEl.setPointerCapture(e.pointerId); padAt(e) }; padEl.onpointermove = e => { if (padEl.hasPointerCapture(e.pointerId)) padAt(e) }; padEl.onpointerup = padEl.onpointercancel = () => { stick.x = stick.y = 0; knob.style.transform = '' };

// ---- small windows: more, people, notice, invite, quiz
const BOXES = ['more', 'peoplebox', 'noticebox', 'link', 'quizbox'];
function closeBoxes() { for (const b of BOXES) $(b).hidden = true; press('moreb', false) }
const openBox = b => { closeBoxes(); $(b).hidden = false };
$('moreb').onclick = () => { const on = $('more').hidden; closeBoxes(); $('more').hidden = !on; press('moreb', on) };
for (const b of document.querySelectorAll('[data-close]')) b.onclick = closeBoxes;
$('m-people').onclick = () => { openBox('peoplebox'); peopleList() }; $('m-wall').onclick = $('wallb').onclick = () => { closeBoxes(); pad == wall ? closeEdit() : openEdit(wall) }; $('write').onclick = () => { closeBoxes(); pad == board ? closeEdit() : openEdit(board) };
function invite() { $('url').value = location.origin + location.pathname + '?c=' + code; openBox('link'); $('toast').hidden = true; $('url').select() } $('m-invite').onclick = invite;
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('url').value); toast('Link copied. Send it to your students.'); closeBoxes() } catch (e) { $('url').select(); toast('Press Ctrl+C to copy the link.') } };
// the notice: works from the join screen too, so the teacher can write it before class
function noticeOpen() { openBox('noticebox'); $('nt').value = notice?.text || ''; if (!touch) $('nt').focus() } $('m-notice').onclick = $('prenotice').onclick = noticeOpen; $('prequiz').onclick = () => quizOpen();
$('presets').append(...['I’ll be there in 5 minutes.', 'I’ll be there in 10 minutes.', 'I’ll be there in 15 minutes.', 'Short break. Back in 10 minutes.'].map(t => h('button', { type: 'button', onclick: () => $('nt').value = t }, t)));
async function postNotice(text) { const v = text ? { text, at: Date.now() } : null; $('npost').disabled = true; try { await api({ do: 'save', part: 'notice', value: v }); setNotice(v); send({ k: 'notice', v }); toast(v ? 'Notice posted. Students see it even before you arrive.' : 'Notice removed.'); closeBoxes() } catch (e) { toast(e.message) } $('npost').disabled = false }
$('npost').onclick = () => postNotice($('nt').value.trim().slice(0, 160)); $('nclear').onclick = () => postNotice('');
function showNotice() { const t = notice ? `“${notice.text}” (${ago(notice.at)})` : ''; $('lobbynote').hidden = !notice || !code; $('lobbynote').textContent = 'Notice: ' + t; $('waitnote').textContent = t }

// ---- the join screen and the character maker
if (!store.look) { store.look = `short.${1 + (Math.random() * 3 | 0)}.0.${Math.random() * 8 | 0}.none`; save() } // so a new class is not forty copies of one person
let look = parseLook(store.look), pv = null;
function preview(on = true) { if (pv) { drop(pv); pv = null } if (!on) return; pv = person({ name: $('name').value.trim() || 'You', lookText: lookText(look), pv: true }); pv.g.position.set(.6, .18, -4.9); pv.g.visible = true; pv.mood = 'happy'; paintFace($('mini'), look, 'happy', 0, 0, 0) }
function maker() {
  const pick = (id, all, key, dots) => $(id).replaceChildren(...Object.entries(all).map(([k, v]) => { const val = dots ? +k : k; return h('button', { type: 'button', class: dots ? 'dot' : '', style: dots ? 'background:' + v : '', 'aria-label': dots ? id.slice(2) + ' colour ' + (+k + 1) : v, 'aria-pressed': String(look[key] === val), onclick: () => { look[key] = val; store.look = lookText(look); save(); maker(); preview() } }, dots ? '' : v) }));
  pick('l-skin', SKIN, 'skin', 1); pick('l-style', STYLES, 'style'); pick('l-hair', HAIR, 'hair', 1); pick('l-shirt', SHIRT, 'shirt', 1); pick('l-extra', EXTRAS, 'extra');
}
$('name').value = store.name || ''; $('name').oninput = e => { store.name = e.target.value; save(); pv.name = store.name.trim() || 'You'; pv.label() };
function lobby() {
  const host = hostKey(); $('pwbox').hidden = !!code; $('pre').hidden = !host; $('go').textContent = !code ? 'Start class' : host ? 'Enter as teacher' : 'Join class';
  $('lead').textContent = !code ? 'Start a class and share the link with your students.' : host ? 'This is your class. You go in as the teacher.' : 'You’re joining as a student.';
  $('tip').textContent = code ? 'There’s no camera here. Your mic starts off, and your character talks when you do.' : 'Students don’t need a password. They just open the class link.'; showNotice(); if (!pv && !me) preview();
}
const fail = m => { $('err').textContent = m; $('err').hidden = !m };
$('join').onsubmit = async e => {
  e.preventDefault(); fail(''); const name = $('name').value.trim(); if (!name) { $('name').focus(); return fail('Please type your name.') }
  if (!LK) return fail('The voice library did not load. Check your internet and refresh the page.');
  $('go').disabled = true; $('go').textContent = 'Connecting…'; closeBoxes();
  try {
    const d = await api(code ? { do: 'join', name, look: lookText(look), sid: store.sid } : { do: 'start', password: $('pw').value, name, look: lookText(look) });
    const fresh = !code; code = d.code; if (d.key) write(K + ':key:' + code, d.key); if (fresh) { history.replaceState(null, '', '?c=' + code); $('pw').value = '' }
    await enter(d); if (fresh) invite();
  } catch (x) { console.warn(x); if (room) { leaving = true; await room.disconnect().catch(() => {}); tidy() } fail(x instanceof TypeError ? 'Could not reach the server. Check your internet.' : x.name == 'ConnectionError' ? 'Could not get into the class. It may be full (40 students), or your internet may be blocking the connection.' : x.message || 'Could not connect. Try again.') }
  $('go').disabled = false; lobby();
};

// ---- every frame
let last = 0, slow = 0, frames = 0;
function tick(dt) {
  now += dt * 1000; const D = new Date(); hr.rotation.z = -(D.getHours() % 12 + D.getMinutes() / 60) / 12 * TAU; mn.rotation.z = -D.getMinutes() / 60 * TAU; if (!calm) fans.forEach(f => f.rotation.y += dt * 5);
  const turn = keys.has('arrowright') - keys.has('arrowleft');
  if (me && me == teacher) {
    if (!pad) { const own = steer(); if (own) yaw -= turn * dt * 2; const x = keys.has('d') - keys.has('a') + (own ? 0 : turn) + stick.x, z = (keys.has('s') || keys.has('arrowdown')) - (keys.has('w') || keys.has('arrowup')) + stick.y, s = Math.sin(yaw), c = Math.cos(yaw); step(me, x * c + z * s, z * c - x * s, dt, own ? yaw + Math.PI : null) }
    if (now > posAt) { posAt = now + 100; sendPos() }
  } else if (me) {
    if (view == 'seat') { yaw -= (turn + keys.has('d') - keys.has('a')) * dt * 1.8; pitch = clamp(pitch + ((keys.has('arrowup') || keys.has('w')) - (keys.has('arrowdown') || keys.has('s'))) * -dt, -.6, 1.1); limit(); me.look = yaw } else me.look = 0;
    if (now > posAt) { posAt = now + 160; sendLook() }
  }
  if (teacher && teacher != me) { const q = teacher.g.position, o = teacher.goal, dx = o.x - q.x, dz = o.z - q.z, k = 1 - Math.exp(-dt * 9); q.x += dx * k; q.z += dz * k; q.y += ((q.z < STEP + .05 ? .18 : 0) - q.y) * Math.min(1, dt * 14); teacher.g.rotation.y += angle(o.r - teacher.g.rotation.y) * k; teacher.moving = Math.hypot(dx, dz) > .04; if (teacher.moving) teacher.walk += dt * 9 }
  for (const p of people) {
    const n = p == me ? ana : p.ana; if (n && !p.muted) { const l = loudness(n); p.level += (l - p.level) * (l > p.level ? .7 : .3) } else p.level = 0;
    animate(p, dt, now); if (p.pv) p.g.rotation.y = calm ? .25 : Math.sin(now / 1500) * .5;
  }
  camera(dt); C.updateMatrixWorld();
  for (let i = says.length; i--;) { const s = says[i]; if (now > s.end) { s.el.remove(); says.splice(i, 1); continue } s.el.hidden = s.p == me && !me.g.visible || !!pad || !$('stage').hidden; s.p.g.getWorldPosition(v3); v3.y += 2.2; v3.project(C); const w = s.el.offsetWidth, off = v3.z > 1; let x = (v3.x + 1) / 2 * innerWidth - w / 2, y = (1 - v3.y) / 2 * innerHeight - s.el.offsetHeight; if (off) { x = 12; y = 104 } if (!$('hands').hidden && y < 240) x = Math.min(x, innerWidth - w - 240); s.el.style.transform = `translate(${clamp(x, 8, innerWidth - w - 8)}px,${clamp(y, 100, innerHeight - 170)}px)` }
}
const hiddenRoom = () => pad || !$('stage').hidden; // no need to draw the room while the board fills the screen
// 30 frames a second is plenty here and kinder to a laptop without a graphics card
function loop(t) {
  requestAnimationFrame(loop); const d = t - last; if (d < (drag || me?.moving || keys.size ? 15 : 30)) return; last = t; tick(Math.min(.1, d / 1000)); if (!hiddenRoom()) R.render(S, C);
  if (++frames > 40 && ratio > .7 && !hiddenRoom()) { slow = slow * .95 + (d > 55 && d < 400 ? 1 : 0) * .05; if (slow > .7) { ratio = Math.max(.7, ratio - .25); slow = 0; frames = 0; size() } }
}
drawNotice(); maker(); preview(); lobby(); setView('join'); R.shadowMap.needsUpdate = true;
if (code) api({ do: 'info' }).then(d => { if (me) return; setNotice(d.saved.notice); if (d.teacher) quizLoad(d.saved) }).catch(e => fail(e.message));
document.fonts?.load('700 34px "Baloo Da 2"').then(() => document.fonts.load('500 60px "Baloo Da 2"')).then(() => { people.forEach(p => p.label()); board.draw(true); wall.draw(true); drawNotice() }).catch(() => {});
if (!window.__still) requestAnimationFrame(loop); else window.__f = (n, dt = .05) => { while (n--) tick(dt); R.render(S, C) };
