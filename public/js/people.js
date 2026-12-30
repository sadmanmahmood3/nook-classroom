// Characters: how they are built, their faces, and how they move.
const SKIN = ['#f0c8a0', '#d9a273', '#c98d5e', '#a86b40', '#7d4a2b', '#5a3420'];
const HAIR = ['#1d1512', '#3a2418', '#6b3f1f', '#b5762f', '#8f8a84', '#a8456e', '#1d6a73', '#d63a2f'];
const SHIRT = ['#e8604c', '#2d6fb7', '#f0a32b', '#4f9a52', '#7a5bb0', '#1d6a73', '#c2558a', '#f3efe4'];
const STYLES = { short: 'Short', curly: 'Curly', long: 'Long', bun: 'Bun', veil: 'Hijab', cap: 'Cap', none: 'No hair' };
const EXTRAS = { none: 'Nothing', glasses: 'Glasses', shades: 'Sunglasses', beard: 'Beard', scarf: 'Scarf' };
const MOODS = { normal: 'Normal', happy: 'Happy', laugh: 'Laughing', sad: 'Sad', wow: 'Surprised', hmm: 'Confused', sleepy: 'Sleepy', angry: 'Angry' };
const parseLook = s => { const a = String(s || '').split('.'); return { style: STYLES[a[0]] ? a[0] : 'short', skin: SKIN[a[1]] ? +a[1] : 1, hair: HAIR[a[2]] ? +a[2] : 0, shirt: SHIRT[a[3]] ? +a[3] : 0, extra: EXTRAS[a[4]] ? a[4] : 'none' } };
const lookText = l => [l.style, l.skin, l.hair, l.shirt, l.extra].join('.');

const rr = (w, h, r) => { const s = new T.Shape(), x = -w / 2, y = -h / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h); s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s };
const block = (w, h, d, r) => { const g = new T.ExtrudeGeometry(rr(w - .06, h - .06, r), { depth: d - .06, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 5 }); g.translate(0, 0, -d / 2 + .03); return g };
const FW = .58, FH = .48;
const G = {
  head: block(.68, .6, .44, .16), hair: block(.76, .66, .34, .18), fringe: block(.72, .15, .47, .07), veil: block(.8, .8, .42, .24), long: block(.72, .5, .2, .12), capTop: block(.81, .26, .55, .1), brim: block(.6, .05, .26, .02),
  body: new T.CylinderGeometry(.2, .27, .58, 12), leg: new T.CylinderGeometry(.095, .085, .55, 8), arm: new T.CylinderGeometry(.07, .06, .46, 8), palm: new T.SphereGeometry(.08, 8, 6), shoe: new T.BoxGeometry(.17, .09, .28), curl: new T.SphereGeometry(.17, 8, 6), bun: new T.SphereGeometry(.19, 10, 8), scarf: new T.TorusGeometry(.17, .07, 6, 14), blob: new T.CircleGeometry(.38, 20),
  face: (() => { const g = new T.ShapeGeometry(rr(FW, FH, .12), 6), p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / FW + .5, p.getY(i) / FH + .5); return g })()
};
// glue several shapes into one, each keeping its colour: one draw per body part instead of ten, which matters with 40 people
const skinMat = new T.MeshLambertMaterial({ vertexColors: true });
function glue(parts) {
  const pos = [], nor = [], col = [], c = new T.Color(), m = new T.Matrix4();
  for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, sy = 1] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone(); m.makeRotationX(rx); m.scale(new T.Vector3(1, sy, 1)); m.setPosition(x, y, z); g.applyMatrix4(m); c.set(color);
    const P = g.attributes.position.array, N = g.attributes.normal.array; for (let i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(N[i]) } for (let i = 0; i < P.length / 3; i++) col.push(c.r, c.g, c.b); g.dispose();
  }
  const b = new T.BufferGeometry(); for (const [n, a] of [['position', pos], ['normal', nor], ['color', col]]) b.setAttribute(n, new T.Float32BufferAttribute(a, 3)); return b;
}
const blobM = new T.MeshBasicMaterial({ color: '#3a200c', transparent: true, opacity: .28, depthWrite: false });
const HANDICON = '<svg class="i" viewBox="0 0 24 24"><path d="M8 12V6a1.5 1.5 0 0 1 3 0v5-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-12 5l-3-5a1.5 1.5 0 0 1 2.500-1.500z"/></svg>';
const people = [];

function person(o) {
  const p = { name: '', level: 0, up: false, blink: 0, sit: false, walk: 0, mood: 'normal', faceKey: '', yaw: 0, look: 0, turn: 0, ...o };
  const L = p.style = parseLook(o.lookText), skin = SKIN[L.skin], hair = HAIR[L.hair], shirt = SHIRT[L.shirt];
  const g = p.g = new T.Group(), add = (geo, par, y = 0) => { const m = new T.Mesh(geo, skinMat); m.position.y = y; m.castShadow = p.sit; par.add(m); return m };
  p.made = [];
  const made = (parts, par, y) => { const geo = glue(parts); p.made.push(geo); return add(geo, par, y) };
  p.blob = new T.Mesh(G.blob, blobM); p.blob.rotation.x = -Math.PI / 2; p.blob.position.y = .02; g.add(p.blob);
  const leg = [[G.leg, '#2c3f57', 0, -.27, 0], [G.shoe, '#1b1b1f', 0, -.53, .05]];
  p.legs = [-.11, .11].map(x => { const m = made(leg, g, .58); m.position.x = x; return m });
  const t = p.torso = new T.Group(); g.add(t); // everything above the hips can twist
  made([[G.body, shirt, 0, .84, 0], ...(L.extra == 'scarf' ? [[G.scarf, hair, 0, 1.13, 0, Math.PI / 2], [G.arm, hair, .1, .93, .23, 0, .6]] : [])], t);
  p.arms = [-1, 1].map(s => { const m = made([[G.arm, shirt, 0, -.2, 0], [G.palm, skin, 0, -.46, 0]], t, 1.07); m.position.x = s * .25; return m });
  const hd = p.head = new T.Group(); hd.position.y = 1.44; t.add(hd);
  const H = [[G.head, skin]], F = [G.fringe, hair, 0, .31, 0], B = [G.hair, hair, 0, .03, -.1];
  if (L.style == 'veil') H.push([G.veil, hair, 0, -.02, -.05]);
  if (L.style == 'short') H.push(B, F);
  if (L.style == 'long') H.push(B, F, [G.long, hair, 0, -.36, -.17]);
  if (L.style == 'bun') H.push(B, F, [G.bun, hair, 0, .42, -.12]);
  if (L.style == 'cap') H.push([G.hair, '#1d1512', 0, .0, -.1], [G.capTop, hair, 0, .3, -.02], [G.brim, hair, 0, .21, .33]);
  if (L.style == 'curly') { H.push(B); for (const [x, y, z] of [[-.28, .27, .08], [-.1, .34, .1], [.1, .34, .1], [.28, .27, .08], [-.34, .12, -.1], [.34, .12, -.1], [-.2, .36, -.14], [.2, .36, -.14], [0, .38, -.16], [-.33, -.1, -.14], [.33, -.1, -.14]]) H.push([G.curl, hair, x, y, z]) }
  made(H, hd);
  p.cv = document.createElement('canvas'); p.cv.width = 174; p.cv.height = 144; p.tex = texOf(p.cv);
  p.faceM = new T.MeshBasicMaterial({ map: p.tex }); const face = new T.Mesh(G.face, p.faceM); face.position.set(0, -.03, .228); hd.add(face);
  const tag = paint(256, 64, () => {}); p.tag = new T.Sprite(new T.SpriteMaterial({ map: tag, transparent: true })); p.tag.scale.set(.92, .23, 1); p.tag.position.y = L.style == 'bun' ? 2.2 : 2; g.add(p.tag);
  p.label = () => { const x = tag.image.getContext('2d'); x.clearRect(0, 0, 256, 64); x.font = '700 34px ' + FONT; const w = Math.min(244, x.measureText(p.name).width + 34); x.fillStyle = p.me || p.host ? '#ffbe2e' : '#12292e'; x.beginPath(); x.roundRect(128 - w / 2, 6, w, 52, 18); x.fill(); x.fillStyle = p.me || p.host ? '#12292e' : '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(p.name, 128, 34, 226); tag.needsUpdate = true }; p.label();
  p.badge = h('b', { hidden: true }); p.badge.innerHTML = HANDICON;
  p.tile = h('div', { class: 'tile' }, p.cv, h('span', {}, p.me ? 'You' : p.name), p.badge);
  drawFace(p); g.visible = false; S.add(g); people.push(p); return p;
}
function drop(p) { S.remove(p.g); p.tile.remove(); p.made.forEach(g => g.dispose()); p.tex.dispose(); p.faceM.dispose(); p.tag.material.map.dispose(); p.tag.material.dispose(); people.splice(people.indexOf(p), 1); R.shadowMap.needsUpdate = true }

// ---- faces: drawn on a small canvas, redrawn only when the blink, mouth or expression changes
function drawFace(p) {
  const talk = Math.round(Math.min(1, p.level) * 5), shape = talk ? p.vowel | 0 : 0, key = [p.blink, talk, shape, p.mood].join(); if (key == p.faceKey) return; p.faceKey = key;
  paintFace(p.cv, p.style, p.mood, talk, shape, p.blink); p.tex.needsUpdate = true;
}
function paintFace(cv, L, mood, talk, shape, blink) {
  const g = cv.getContext('2d'), dark = '#1c1412'; g.setTransform(cv.width / 232, 0, 0, cv.height / 192, 0, 0);
  const line = (w, ...p) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length == 6) g.quadraticCurveTo(p[2], p[3], p[4], p[5]); else g.lineTo(p[2], p[3]); g.stroke() };
  const oval = (x, y, a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, TAU); g.fill() };
  g.fillStyle = mood == 'angry' ? mix(SKIN[L.skin], '#d63a2f', .22) : SKIN[L.skin]; g.fillRect(0, 0, 232, 192);
  if (L.extra == 'beard') { g.fillStyle = HAIR[Math.min(L.hair, 4)]; g.beginPath(); g.moveTo(0, 100); g.quadraticCurveTo(40, 108, 62, 118); g.quadraticCurveTo(116, 102, 170, 118); g.quadraticCurveTo(192, 108, 232, 100); g.lineTo(232, 192); g.lineTo(0, 192); g.fill(); oval(116, 145, 40, 21, SKIN[L.skin]) }
  const blush = mood == 'happy' || mood == 'laugh' ? .5 : .26; g.globalAlpha = blush; oval(42, 122, 19, 16, '#e6503c'); oval(190, 122, 19, 16, '#e6503c'); g.globalAlpha = 1;
  g.strokeStyle = dark; g.lineCap = 'round';
  // brows: [inner height, outer height] of each eye
  const [bi, bo] = { normal: [50, 54], happy: [44, 50], laugh: [42, 50], sad: [42, 60], wow: [30, 38], hmm: [52, 52], sleepy: [58, 60], angry: [66, 46] }[mood];
  line(7, 57, bo, 74, Math.min(bi, bo) - 6, 91, bi); if (mood == 'hmm') line(7, 141, 40, 158, 26, 175, 36); else line(7, 141, bi, 158, Math.min(bi, bo) - 6, 175, bo);
  for (const x of [74, 158]) {
    if (mood == 'laugh') line(7, x - 16, 96, x, 72, x + 16, 96);
    else if (blink) line(7, x - 14, 90, x + 14, 90);
    else if (mood == 'sleepy') { oval(x, 94, 13, 9, dark); g.fillStyle = mix(SKIN[L.skin], '#000000', .12); g.fillRect(x - 17, 74, 34, 17); line(5, x - 16, 91, x + 16, 91) }
    else { const big = mood == 'wow' ? 1.25 : 1; if (mood == 'wow') oval(x, 88, 22, 26, '#fff'); oval(x, 90, 13, 18 * big, dark); oval(x + 4, 83, 5 * big, 5 * big, '#fff') }
  }
  if (L.extra == 'glasses' || L.extra == 'shades') { g.lineWidth = 7; g.strokeStyle = '#26201d'; for (const x of [74, 158]) { g.beginPath(); g.roundRect(x - 31, 62, 62, 52, 20); if (L.extra == 'shades') { g.fillStyle = '#26201d'; g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x - 18, 70, 12, 26) } g.stroke() } line(7, 105, 82, 127, 82); line(7, 0, 76, 43, 80); line(7, 189, 80, 232, 76); g.strokeStyle = dark }
  if (talk) { // three mouth shapes, so speech looks like speech and not like a flapping lid
    const w = [24, 17, 28][shape], hgt = [5 + talk * 4, 7 + talk * 3.4, 4 + talk * 2.2][shape]; oval(116, 144, w, hgt, '#4a1512'); oval(116, 144 + hgt * .45, w * .6, hgt * .45, '#e8604c'); if (shape != 1) { g.fillStyle = '#fff'; g.fillRect(116 - w * .55, 144 - hgt * .86, w * 1.1, Math.min(5, hgt * .4)) } return }
  if (mood == 'laugh') { g.fillStyle = '#4a1512'; g.beginPath(); g.moveTo(84, 126); g.quadraticCurveTo(116, 134, 148, 126); g.quadraticCurveTo(144, 170, 116, 170); g.quadraticCurveTo(88, 170, 84, 126); g.fill(); oval(116, 160, 16, 8, '#e8604c'); oval(28, 104, 7, 11, '#7cc7ee'); oval(204, 104, 7, 11, '#7cc7ee') }
  else if (mood == 'happy') line(8, 82, 132, 116, 168, 150, 132);
  else if (mood == 'sad') { line(8, 90, 156, 116, 132, 142, 156); oval(60, 124, 7, 11, '#7cc7ee') }
  else if (mood == 'wow') oval(116, 146, 13, 17, '#4a1512');
  else if (mood == 'hmm') line(8, 94, 150, 118, 136, 142, 146);
  else if (mood == 'sleepy') { oval(116, 146, 10, 8, '#4a1512'); g.fillStyle = dark; g.font = '700 30px ' + FONT; g.fillText('z', 186, 44); g.font = '700 22px ' + FONT; g.fillText('z', 208, 26) }
  else if (mood == 'angry') line(8, 90, 154, 116, 138, 142, 154);
  else line(7, 94, 138, 116, 156, 138, 138);
}
function mix(a, b, k) { const f = (c, i) => parseInt(c.slice(i, i + 2), 16); return '#' + [1, 3, 5].map(i => Math.round(f(a, i) * (1 - k) + f(b, i) * k).toString(16).padStart(2, '0')).join('') }

// ---- movement
function sitAt(p, i) { const [x, z] = seats[i]; p.g.position.set(x, -.06, z); p.yaw = p.g.rotation.y = Math.PI; p.seat = i; p.ready = true; p.blob.visible = false; p.legs.forEach(l => { l.rotation.x = -1.5; l.scale.y = .8 }); R.shadowMap.needsUpdate = true }
function step(p, vx, vz, dt, face) { // walking: move a little, but only into free space
  const q = p.g.position, l = Math.hypot(vx, vz);
  if (l > .05) { const s = 2.9 * dt / Math.max(1, l); if (free(q.x + vx * s, q.z)) q.x += vx * s; if (free(q.x, q.z + vz * s)) q.z += vz * s; p.yaw = Math.atan2(vx, vz); p.idle = 0; p.walk += dt * 9; p.moving = true }
  else { p.moving = false; p.idle = (p.idle || 0) + dt; if (p.idle > .5) p.yaw = 0 }
  if (face != null) p.yaw = face;
  p.g.rotation.y += angle(p.yaw - p.g.rotation.y) * Math.min(1, dt * 9); q.y += ((q.z < STEP + .05 ? .18 : 0) - q.y) * Math.min(1, dt * 14);
}
const angle = a => { a = (a + Math.PI) % TAU; return (a < 0 ? a + TAU : a) - Math.PI };
// blinking, talking, arms, head: runs for everyone on every frame
function animate(p, dt, now) {
  p.nb ??= now + Math.random() * 4000; if (now > p.nb) { p.blink = p.blink ? 0 : 1; p.nb = now + (p.blink ? 130 : 2200 + Math.random() * 3000) }
  const talking = p.level > .12; if (talking) { p.lit = now + 350; if (now > (p.nv || 0)) { p.nv = now + 90 + Math.random() * 90; p.vowel = Math.random() * 3 | 0 } }
  p.tile.classList.toggle('talk', now < (p.lit || 0)); drawFace(p);
  const w = p.moving ? Math.sin(p.walk) * .65 : 0; if (!p.sit) { p.legs[0].rotation.x = w; p.legs[1].rotation.x = -w }
  const rest = p.sit ? -1 : 0, k = Math.min(1, dt * 10), A = p.arms, wave = talking && !p.sit ? Math.sin(now / 260) * .25 - .5 : 0;
  A[0].rotation.x += ((p.sit ? rest : -w + wave) - A[0].rotation.x) * k; A[1].rotation.x += ((p.up ? -Math.PI : p.sit ? rest : w) - A[1].rotation.x) * k; A[1].rotation.z += ((p.up ? .6 : .1) - A[1].rotation.z) * k; A[1].scale.y += ((p.up ? 1.45 : 1) - A[1].scale.y) * k; A[0].rotation.z = -.1;
  // looking around: the head turns first, the shoulders follow when it is not enough
  p.turn += (clamp(p.look, -2.5, 2.5) - p.turn) * Math.min(1, dt * 8); const head = clamp(p.turn, -1.1, 1.1); p.head.rotation.y = head; p.torso.rotation.y = (p.turn - head) * .75;
  if (!calm) { p.head.rotation.z = Math.sin(now / 900 + p.g.position.x) * .03 + (p.mood == 'hmm' ? .14 : 0); p.head.rotation.x = (talking ? Math.sin(now / 130) * .045 : 0) + (p.mood == 'sad' || p.mood == 'sleepy' ? .14 : 0) }
}
