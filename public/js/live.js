// The live connection (LiveKit): who is here, voices, seats, hands, expressions, chat, and every message between people.
const LK = window.LivekitClient, E = LK?.RoomEvent, Src = LK?.Track.Source;
let room = null, leaving = false, me = null, teacher = null, now = 0;
let actx, ana, anaT = null; const buf = new Float32Array(512), byId = new Map();
const role = () => me && me == teacher ? 'teacher' : 'student';
const enc = new TextEncoder(), dec = new TextDecoder();
const send = (o, reliable = true, to) => { if (room?.state == 'connected') room.localParticipant.publishData(enc.encode(JSON.stringify(o)), { reliable, destinationIdentities: to ? [to] : undefined }).catch(() => {}) };
const tell = a => room?.localParticipant.setAttributes(a).catch(() => {}); // short facts about me that late joiners also see
// something too big for one message is cut into pieces and put back together on the other side
function sendBig(t, v, to) { const s = JSON.stringify(v), n = Math.ceil(s.length / 4000); for (let i = 0; i < n; i++) send({ k: 'big', t, i, n, d: s.slice(i * 4000, i * 4000 + 4000) }, true, to) }
const sendSurface = (s, to) => sendBig(s.id, { marks: s.marks, white: s.white, lock: s.lock }, to);

// ---- people coming, going, talking
function sync(lk) {
  const p = byId.get(lk.identity); if (!p) return; const on = s => { const u = lk.getTrackPublication(s); return u && !u.isMuted && u.track ? u.track : null }, a = on(Src.Microphone);
  if (p.muted != !a && !$('peoplebox').hidden) setTimeout(peopleList); p.muted = !a; p.tile.classList.toggle('mute', p.muted);
  if (p != me) { if (a != p.sound) { p.sound?.detach(p.aud); p.aud?.remove(); p.sound = a; p.aud = a ? a.attach() : null; p.ana?.disconnect(); p.ana = null; if (a) { document.body.append(p.aud); p.ana = listen(a.mediaStreamTrack) } } }
  else { const m = a?.mediaStreamTrack || null; if (m != anaT) { anaT = m; ana = null; me.level = 0; if (m) ana = listen(m) } press('mic', !!m, m ? 'Mic on' : 'Mic off') }
  if (p == teacher) screenOn(on(Src.ScreenShare)); recSources();
}
// measures how loud a voice is right now, so each mouth moves with the real sound
const listen = t => { const n = audio().createAnalyser(); n.fftSize = 512; actx.createMediaStreamSource(new MediaStream([t])).connect(n); return n };
const loudness = n => { n.getFloatTimeDomainData(buf); let s = 0; for (const v of buf) s += v * v; return Math.min(1, Math.max(0, Math.sqrt(s / 512) - .012) * 9) };
const audio = () => { actx = actx || new (window.AudioContext || webkitAudioContext)(); actx.resume(); return actx };
function facts(lk) { // hand, expression, recording badge
  const p = byId.get(lk.identity); if (!p) return; const a = lk.attributes || {};
  p.mood = MOODS[a.mood] ? a.mood : 'normal'; p.up = a.hand == '1'; p.badge.hidden = !p.up; p.tile.style.order = p == teacher ? 0 : p == me ? 1 : p.up ? 2 : 3;
  if (p == me) press('hand', p.up, p.up ? 'Lower' : 'Hand'); if (p == teacher) $('rec').hidden = a.rec != '1'; raiseList();
}
const seatOf = lk => { const n = parseInt(lk.attributes?.seat, 10); return n >= 0 && n < seats.length ? n : -1 };
const BEST = seats.map((s, i) => i).sort((a, b) => rowOf(a) - rowOf(b) || Math.abs(seats[a][0] - BX) - Math.abs(seats[b][0] - BX)); // front and centre first
function takeSeat() { const used = new Set([...room.remoteParticipants.values()].map(seatOf)), i = BEST.find(i => !used.has(i)) ?? 0; sitAt(me, i); tell({ seat: String(i) }); if (view == 'seat') setView('seat') }
function checkSeat(lk) { // if two people picked the same seat, whoever came later moves
  const p = byId.get(lk.identity); if (!p || p == teacher || p == me) return; const i = seatOf(lk); if (i < 0) return; if (p.seat != i) sitAt(p, i);
  if (me && me != teacher && me.seat == i) { const a = +(room.localParticipant.joinedAt || 0), b = +(lk.joinedAt || 0); if (a > b || (a == b && room.localParticipant.identity > lk.identity)) takeSeat() }
}
function add(lk) {
  const old = byId.get(lk.identity); if (old) { if (old.lk == lk) return; remove(old.lk) }
  const t = lk.identity == 'teacher', self = lk == room.localParticipant;
  const p = person({ me: self, host: t, name: (lk.name || 'Guest').slice(0, 18), lookText: lk.attributes?.look, sit: !t }); p.id = lk.identity; p.lk = lk; byId.set(p.id, p); if (self) me = p;
  if (t) { teacher = p; p.ready = true; p.g.position.set(.6, .18, -4.7); p.goal = { x: .6, z: -4.7, r: 0 } }
  $('strip').append(p.tile); $('wait').hidden = !!teacher; sync(lk); checkSeat(lk); facts(lk); count();
  if (!self) { quizPerson(p); if (!t && me == teacher) welcome(p.id); }
}
let wallReady = false; // for the first moments the teacher collects what students wrote before he came
function welcome(id) { sendSurface(board, id); if (wallReady) sendSurface(wall, id); sendPos(true, id); quizWelcome(id) } // what a newcomer needs to see
function remove(lk) {
  const p = byId.get(lk.identity); if (!p || p.lk != lk) return; byId.delete(lk.identity); p.sound?.detach(p.aud); p.aud?.remove(); says.forEach(s => { if (s.p == p) s.end = 0 });
  if (p == teacher) { teacher = null; screenOn(null); $('rec').hidden = true; if (p != me) { quizGone(); $('wait').hidden = false } } if (p == me) me = null; drop(p); if (me) raiseList(); count();
}
function count() { const n = people.filter(p => p.lk && p != teacher).length; $('n').textContent = n + (n == 1 ? ' student' : ' students'); if (!$('peoplebox').hidden) peopleList() }

// ---- messages from other people. Anything that is not from the right person is ignored.
const parts = {}; let gotBoard = false;
function hear(bytes, lk) {
  let o; try { o = JSON.parse(dec.decode(bytes)) } catch (e) { return }
  if (o?.k == 'hi' && !lk && typeof o.id == 'string') return stranger(o.id);
  if (lk && !byId.has(lk.identity)) heal();
  const p = lk && byId.get(lk.identity); if (!p || !o || p == me) return; const boss = p == teacher, s = SURF[o.s];
  switch (o.k) { // from anyone
    case 'chat': if (typeof o.v == 'string') post(p, o.v.slice(0, 140)); return;
    case 'look': if (Number.isFinite(o.r)) p.look = o.r; return;
    case 'hi': if (me == teacher) welcome(p.id); else if ((boss || !teacher) && wall.marks.length && [...byId.keys()].filter(i => i != p.id).sort()[0] == me.id) sendSurface(wall, p.id); return;
    case 'ans': return quizAnswer(p, o);
    case 'pen': if (s && may(p, s) && typeof o.id == 'string' && Array.isArray(o.p)) { s.points({ id: o.id, c: clamp(o.c | 0, s == wall && !boss ? 0 : -1, 5), w: clamp(+o.w || 7, 2, 60), p: o.p.slice(0, 500).filter(q => Number.isFinite(q?.[0]) && Number.isFinite(q?.[1])).map(q => [q[0], q[1]]) }, p.id); if (s == board) gotBoard = true; else cap() } return;
    case 'mark': if (s && may(p, s) && typeof o.m?.v == 'string') { const m = o.m; s.marks.push({ t: 'text', id: String(m.id).slice(0, 12), x: +m.x || 0, y: +m.y || 0, s: clamp(+m.s || 46, 20, 80), c: clamp(m.c | 0, 0, 5), v: m.v.slice(0, 80), o: p.id, n: s == wall ? p.name : undefined }); s.draw(); cap() } return;
    case 'del': { const m = s?.marks.find(m => m.id == o.id); if (m && (boss || (s == wall && m.o == p.id))) { s.remove(o.id); if (s == wall) keep(wall) } return }
    case 'big': { const key = p.id + o.t; if (o.i == 0) parts[key] = []; const a = parts[key]; if (!a) return; a[o.i] = o.d; if (o.i == o.n - 1 && a.length == o.n) { delete parts[key]; try { const v = JSON.parse(a.join('')); if (o.t == 'b' && boss) { board.set(v); gotBoard = true } if (o.t == 'w' && (boss || !teacher)) wall.set(v); if (o.t == 'w' && me == teacher && !wallReady && Array.isArray(v.marks)) { const have = new Set(wall.marks.map(m => m.id)); wall.marks.push(...v.marks.filter(m => m && !have.has(m.id)).slice(0, 1200)); wall.draw(true) } if (o.t == 'q' && boss) quizHear(v) } catch (e) {} } return }
  }
  if (!boss) return; // everything below may only come from the teacher
  switch (o.k) {
    case 'pos': if ([o.x, o.z, o.r].every(Number.isFinite)) p.goal = o; return;
    case 'call': { const w = byId.get(o.id); if (!w) return; if (w == me) { raise(false); toast(me.muted ? 'The teacher asked you to speak. Turn on your mic.' : 'The teacher asked you to speak.', 7000) } else say(teacher, 'Yes, ' + w.name + '?', 3500); return }
    case 'white': board.white = !!o.v; board.draw(true); return;
    case 'clear': if (s) { s.marks = []; s.draw(true) } return;
    case 'lock': wall.lock = !!o.v; if (pad == wall && wall.lock) { closeEdit(); toast('The teacher has paused writing on the wall.') } return;
    case 'notice': setNotice(o.v, true); return;
    case 'quiz': quizHear(o); return;
  }
}
const may = (p, s) => p == teacher || (s == wall && !wall.lock);
const cap = () => { if (wall.marks.length > 1500) { wall.marks.splice(0, 300); wall.draw(true) } keep(wall) };

/* Safety net. The "someone joined" signals can get lost on a real network, so once a second
   compare who is drawn in the room with who is really connected, and repair any difference. */
let healAt = 0, seatAt = 0;
function heal() {
  if (!room || !me || room.state != 'connected') return; const real = room.remoteParticipants, t = performance.now();
  for (const p of [...byId.values()]) if (p != me && real.get(p.id) != p.lk) remove(p.lk);
  for (const lk of real.values()) {
    if (!byId.has(lk.identity)) add(lk); const p = byId.get(lk.identity); sync(lk); checkSeat(lk); const a = lk.attributes || {}; if (p.up != (a.hand == '1') || p.mood != (a.mood || 'normal')) facts(lk);
    p.since ??= t; if (p != teacher && !p.ready && t - p.since > 1500) { const used = new Set(people.map(x => x.seat)), i = BEST.find(i => !used.has(i)); if (i != null) sitAt(p, i) }
  }
  if (me != teacher && room.localParticipant.attributes?.seat != String(me.seat) && t - seatAt > 3000) { seatAt = t; tell({ seat: String(me.seat) }) }
}
setInterval(heal, 1000); document.addEventListener('visibilitychange', heal);
/* someone we have never heard of is talking to us: ask the server for a fresh list */
function stranger(id) { setTimeout(() => unknown(id), 2000) } // a newcomer's name often arrives a moment after their first message
function unknown(id) { if (!room || room.state != 'connected' || room.remoteParticipants.has(id) || performance.now() - healAt < 15000) return; healAt = performance.now(); console.warn('refreshing the attendance list'); room.simulateScenario('signal-reconnect').catch(() => {}) }

// ---- the teacher's position and where each student is looking
let sent = { x: 9, z: 9, r: 9 }, moving = false, posAt = 0, lookSent = 0, lookMoving = false;
function sendPos(force, to) { const q = me.g.position, o = { k: 'pos', x: +q.x.toFixed(2), z: +q.z.toFixed(2), r: +me.g.rotation.y.toFixed(2) }, ch = o.x != sent.x || o.z != sent.z || o.r != sent.r; if (ch || force) { send(o, !!force, to); if (!to) { sent = o; moving = ch } } else if (moving) { moving = false; send(o, true) } }
function sendLook() { const r = +me.look.toFixed(2); if (Math.abs(r - lookSent) > .04) { lookSent = r; lookMoving = true; send({ k: 'look', r }, false) } else if (lookMoving) { lookMoving = false; send({ k: 'look', r: lookSent }) } }

// ---- mic, screen
const why = (e, what) => e?.name == 'NotFoundError' ? `No ${what} found on this device.` : e?.name == 'NotReadableError' ? `Another app is using your ${what}. Close it and try again.` : e?.name == 'NotAllowedError' ? `Your ${what} is blocked. Click the icon at the left of the address bar, allow it, and try again.` : `Your ${what} could not start. Try again.`;
$('mic').onclick = async () => { $('mic').disabled = true; try { await room.localParticipant.setMicrophoneEnabled(!!me.muted, { echoCancellation: true, noiseSuppression: true, autoGainControl: true }) } catch (e) { toast(why(e, 'microphone'), 7000) } $('mic').disabled = false; if (room && me) sync(room.localParticipant) };
$('share').onclick = async () => {
  if (scr) return room.localParticipant.setScreenShareEnabled(false).catch(() => {});
  if (!navigator.mediaDevices?.getDisplayMedia) return toast('This browser cannot share a screen. Use Chrome or Edge on a computer.', 7000);
  $('share').disabled = true; try { await room.localParticipant.setScreenShareEnabled(true, { audio: false, contentHint: 'detail', resolution: { width: 1600, height: 900, frameRate: 8 } }) } catch (e) { toast(e?.name == 'NotAllowedError' ? 'Nothing is shared. Press Share and pick a screen, window or tab.' : 'Screen sharing could not start. Try again.', 6000) }
  $('share').disabled = false; if (room && me) sync(room.localParticipant);
};

// ---- hands and expressions
function raise(on) { me.up = on; me.badge.hidden = !on; press('hand', on, on ? 'Lower' : 'Hand'); tell({ hand: on ? '1' : '' }) }
$('hand').onclick = () => raise(!me.up);
function raiseList() { const q = people.filter(x => x.up && x != me && x.lk); $('hands').hidden = !(me && me == teacher && q.length); $('hl').replaceChildren(...q.map(x => { const b = h('button', {}, x.name, h('small', {}, 'Let them speak')); b.onclick = () => { b.disabled = true; send({ k: 'call', id: x.id }); say(me, 'Yes, ' + x.name + '?', 3500) }; return b })) }
function setMood(m) { me.mood = m; tell({ mood: m == 'normal' ? '' : m }); moodMenu(false) }
function moodMenu(on) {
  $('moods').hidden = !on; press('mood', on); if (!on) return;
  $('moods').replaceChildren(...Object.entries(MOODS).map(([k, n], i) => { const c = canvas(116, 96); paintFace(c, me.style, k, 0, 0, 0); return h('button', { 'aria-pressed': String(me.mood == k), title: 'Key ' + (i + 1), onclick: () => setMood(k) }, c, n) }));
}
$('mood').onclick = () => moodMenu($('moods').hidden);

// ---- speech bubbles and chat
const says = [];
function say(p, text, ms = 3800) { says.filter(s => s.p == p).forEach(s => s.end = 0); const el = h('div', { class: 'say' }, text); $('says').append(el); says.push({ p, el, end: now + ms }) }
let unread = 0;
function post(p, v) { const L = $('log'); L.append(h('div', { class: p == me ? 'mine' : '' }, p != me && h('b', {}, p == teacher ? p.name + ' (teacher)' : p.name), v)); L.scrollTop = 1e6; say(p, v, 5000); if ($('talk').hidden && p != me) { $('un').textContent = ++unread; $('un').hidden = false } }
function chatOpen(on) { $('talk').hidden = !on; document.body.classList.toggle('chatting', on); press('chat', on); if (on) { unread = 0; $('un').hidden = true; $('log').scrollTop = 1e6; keys.clear(); if (!touch) $('msg').focus() } }
$('chat').onclick = () => chatOpen($('talk').hidden); $('shut').onclick = () => { chatOpen(false); $('chat').focus() };
$('msg').onkeydown = e => { if (e.key == 'Escape') { e.stopPropagation(); chatOpen(false); e.target.blur() } };
$('send').onsubmit = e => { e.preventDefault(); const v = $('msg').value.trim(); if (!v || !me) return; $('msg').value = ''; post(me, v); send({ k: 'chat', v }) };

// ---- people list: mute or remove someone (teacher)
const micOf = p => p.lk?.getTrackPublication?.(Src.Microphone);
const mute = async ps => { const list = ps.filter(p => !p.muted && micOf(p)).map(p => ({ id: p.id, sid: micOf(p).trackSid })); if (!list.length) return toast('Nobody else has their mic on.'); try { await api({ do: 'mute', list }); toast(list.length == 1 ? 'Muted. They can turn it back on.' : 'Everyone is muted. They can turn it back on.') } catch (e) { toast(e.message) } };
let sure = null;
function peopleList() {
  const ps = people.filter(p => p.lk && p != me).sort((a, b) => a.name.localeCompare(b.name));
  $('pl').replaceChildren(...(ps.length ? ps.map(p => h('li', {}, h('span', {}, p.name), h('button', { disabled: p.muted, onclick: () => mute([p]) }, p.muted ? 'Muted' : 'Mute'),
    h('button', { class: sure == p.id ? 'red' : '', onclick: async () => { if (sure != p.id) { sure = p.id; setTimeout(() => { if (sure == p.id) { sure = null; peopleList() } }, 4000); return peopleList() } sure = null; try { await api({ do: 'remove', id: p.id }); toast(p.name + ' was removed and cannot come back for 10 minutes.', 6000) } catch (e) { toast(e.message) } } }, sure == p.id ? 'Sure?' : 'Remove'))) : [h('li', {}, 'No students yet.')]));
}
$('muteall').onclick = () => mute(people.filter(p => p != me && p.lk));

// ---- going in and coming out
async function enter(d) {
  audio(); leaving = false; gotBoard = false; board.set(d.teacher ? read(K + ':board:' + code, {}) : {}); wall.set(d.saved.wall || {}); setNotice(d.saved.notice); if (d.teacher) quizLoad(d.saved);
  room = new LK.Room({ adaptiveStream: false, dynacast: true, publishDefaults: { dtx: true, screenShareEncoding: { maxBitrate: 1000000, maxFramerate: 8 }, screenShareSimulcastLayers: [] } });
  const r = room, up = (_, lk) => sync(lk), upR = (_, __, lk) => sync(lk);
  r.on(E.ParticipantConnected, add).on(E.ParticipantDisconnected, remove)
    .on(E.TrackSubscribed, upR).on(E.TrackUnsubscribed, upR).on(E.TrackMuted, up).on(E.TrackUnmuted, up).on(E.LocalTrackPublished, up).on(E.LocalTrackUnpublished, up)
    .on(E.ParticipantAttributesChanged, (_, lk) => { checkSeat(lk); facts(lk) })
    .on(E.DataReceived, hear).on(E.AudioPlaybackStatusChanged, () => $('sound').hidden = r.canPlaybackAudio)
    .on(E.Reconnecting, () => toast('Your internet dropped. Reconnecting…', 60000)).on(E.Reconnected, () => { toast('You’re back in class.'); if (me == teacher) { sendSurface(board); if (wallReady) sendSurface(wall); quizWelcome() } else send({ k: 'hi' }) })
    .on(E.Disconnected, why => { if (leaving || room != r) return; tidy(); fail(why == LK.DisconnectReason.DUPLICATE_IDENTITY ? 'You opened this class in another tab or window.' : why == LK.DisconnectReason.PARTICIPANT_REMOVED ? 'The teacher removed you from the class.' : 'You were disconnected from the class. Press the button to go back in.') });
  await r.connect(d.url, d.token);
  preview(false); $('strip').replaceChildren(); add(r.localParticipant); [...r.remoteParticipants.values()].forEach(add);
  const t = me == teacher; $('join').hidden = true; $('ui').hidden = false; for (const e of document.querySelectorAll('[data-for]')) e.hidden = e.dataset.for != role();
  $('pad').hidden = !t; $('wait').hidden = !!teacher; showNotice(); setView(t ? 'eyes' : 'seat'); if (!t) takeSeat(); else { quizResume(); wallReady = false; for (const ms of [300, 1300]) setTimeout(() => { if (room == r) send({ k: 'hi', id: 'teacher' }) }, ms); setTimeout(() => { if (room == r && me == teacher) { wallReady = true; sendSurface(wall); keep(wall) } }, 3000) }
  if (!t) { const ask = n => { if (room == r && !gotBoard && n) { send({ k: 'hi', id: r.localParticipant.identity }); setTimeout(ask, 2500, n - 1) } }; ask(8) }
  r.startAudio().catch(() => {}); $('sound').hidden = r.canPlaybackAudio;
  toast(t ? touch ? 'Use the round pad to walk. Drag to look around. Press Write to use the board.' : 'W A S D to walk. Drag the mouse or use the left and right arrows to turn. Press Write to use the board.' : 'Drag to look around, even behind you. Press Board to see the board full size.', 7000);
}
function tidy() {
  const r = room; recStop(); room = null; closeEdit(); stage(false); quizGone(true); [...byId.values()].forEach(p => remove(p.lk)); screenOn(null); chatOpen(false); moodMenu(false); $('log').querySelectorAll('div').forEach(d => d.remove()); anaT = ana = null;
  closeBoxes(); for (const i of ['toast', 'hands', 'ui', 'sound', 'rec']) $(i).hidden = true; $('join').hidden = false; board.set({}); wall.set({}); lobby(); setView('join'); r?.removeAllListeners();
}
$('leave').onclick = async () => { leaving = true; const r = room; tidy(); fail(''); await r?.disconnect() };
$('sound').onclick = () => room?.startAudio();
