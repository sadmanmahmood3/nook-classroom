// The 3D classroom: walls, desks, boards, light. Nothing in here moves except the clock and fans.
// x = left/right, y = up, z = towards the back. The board wall is at z = -7.
const HW = 8.5, ZF = -7, ZB = 10.4, HT = 4.6;
const R = new T.WebGLRenderer({ canvas: $('gl'), antialias: true, powerPreference: 'high-performance' });
const S = new T.Scene(); S.background = new T.Color('#f3e6c6');
const C = new T.PerspectiveCamera(45, 1, .05, 60);
let ratio = Math.min(devicePixelRatio || 1, 1.5);
const size = () => { R.setPixelRatio(ratio); R.setSize(innerWidth, innerHeight, false); C.aspect = innerWidth / innerHeight };
addEventListener('resize', size); size();
R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
S.add(new T.HemisphereLight('#fff7e4', '#b98d5c', 2.1));
const sun = new T.DirectionalLight('#ffe9bd', 2.1); sun.position.set(-11, 11, 5); sun.target.position.set(0, 0, 1.5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 12, bottom: -12, far: 36 }); sun.shadow.bias = -.002; S.add(sun, sun.target);

const mats = {}, M = c => mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c }));
const box = (w, h, d, c, x, y, z, p = S, cast = true) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d), typeof c == 'string' ? M(c) : c); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; p.add(m); return m };
const texOf = c => { const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t };
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); return texOf(c) };

// floor, ceiling, two-colour walls
const wood = paint(512, 512, g => { for (let y = 0; y < 8; y++) for (let x = -1; x < 3; x++) { g.fillStyle = ['#c98f55', '#c1864c', '#d09a61', '#c68b50'][(x * 3 + y * 5 + 8) % 4]; g.fillRect(x * 256 + (y % 2) * 128, y * 64, 255, 63) } });
wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(5, 5);
const mid = (ZF + ZB) / 2, len = ZB - ZF;
const floor = new T.Mesh(new T.PlaneGeometry(HW * 2, len), new T.MeshLambertMaterial({ map: wood })); floor.rotation.x = -Math.PI / 2; floor.position.z = mid; floor.receiveShadow = true; S.add(floor);
const ceil = new T.Mesh(new T.PlaneGeometry(HW * 2, len), new T.MeshBasicMaterial({ color: '#fbf3df' })); ceil.rotation.x = Math.PI / 2; ceil.position.set(0, HT, mid); S.add(ceil);
for (const [w, x, z, ry] of [[HW * 2, 0, ZF, 0], [HW * 2, 0, ZB, Math.PI], [len, -HW, mid, Math.PI / 2], [len, HW, mid, -Math.PI / 2]]) {
  const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry; S.add(g);
  for (const [h, y, c, d] of [[HT - 1, HT / 2 + .5, '#f6e7bf', 0], [1, .5, '#2b7f88', .01], [.07, 1.02, '#fff6df', .03], [.14, .07, '#1c5a62', .03]]) { const m = new T.Mesh(new T.PlaneGeometry(w, h), M(c)); m.position.set(0, y, d); g.add(m) }
}
// windows on the left wall and the light they throw
const sky = new T.MeshBasicMaterial({ map: paint(256, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#7cc7ee'); q.addColorStop(1, '#e2f5f4'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; for (const [x, y, r] of [[60, 70, 20], [85, 62, 28], [115, 72, 20], [190, 110, 16], [210, 104, 22]]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
  g.fillStyle = '#4f9a52'; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(i * 34, 246, 34, 0, TAU); g.fill() } g.fillStyle = '#38813f'; for (let i = 0; i < 7; i++) { g.beginPath(); g.arc(i * 46 + 12, 262, 34, 0, TAU); g.fill() } }) });
const patch = new T.MeshBasicMaterial({ color: '#ffe9a8', transparent: true, opacity: .22, depthWrite: false });
for (const z of [-4.4, -.4, 3.6, 7.6]) {
  const w = new T.Mesh(new T.PlaneGeometry(2.4, 1.9), sky); w.rotation.y = Math.PI / 2; w.position.set(-HW + .04, 2.55, z); S.add(w);
  for (const k of [-1.2, 0, 1.2]) box(.08, 2, .08, '#8a5429', -HW + .07, 2.55, z + k, S, false);
  for (const y of [1.57, 2.55, 3.53]) box(.08, .08, 2.48, '#8a5429', -HW + .07, y, z, S, false);
  box(.24, .06, 2.7, '#fff6df', -HW + .12, 1.52, z, S, false);
  const sh = new T.Shape([[-7.7, 0], [-4.6, -.7], [-4.6, 1.5], [-7.7, 2.2]].map(p => new T.Vector2(p[0], -(p[1] + z - 1))));
  const p = new T.Mesh(new T.ShapeGeometry(sh), patch); p.rotation.x = -Math.PI / 2; p.position.y = .012; S.add(p);
}
// door, teacher's platform and table
box(.08, 2.5, 1.2, '#8a5429', HW - .05, 1.25, -5.4, S, false); box(.1, 2.3, 1, '#b06f38', HW - .07, 1.18, -5.4, S, false); box(.12, .08, .14, '#ffcf5a', HW - .12, 1.15, -5, S, false);
const STEP = -4.2;
box(HW * 2, .18, STEP - ZF, '#a9693a', 0, .09, (STEP + ZF) / 2); box(HW * 2, .03, .06, '#ffcf5a', 0, .18, STEP, S, false);
const TX = 5.4, TZ = -5.2;
box(1.9, .08, .8, '#8a5429', TX, 1, TZ); box(1.8, .75, .05, '#a9693a', TX, .6, TZ + .34); for (const x of [-.85, .85]) box(.08, .8, .7, '#8a5429', TX + x, .58, TZ);
box(.42, .07, .3, '#d63a2f', TX - .3, 1.08, TZ); box(.38, .06, .27, '#fff', TX - .28, 1.14, TZ); box(.4, .06, .28, '#1d6a73', TX - .3, 1.2, TZ);

// a framed panel on a wall that shows a canvas; used by the board, the notice board and the class wall
function panel(tex, w, h, x, y, z, ry, frame) {
  const g = new T.Group(); g.position.set(x, y, z); g.rotation.y = ry; S.add(g);
  box(w + .24, h + .24, .06, frame, 0, 0, 0, g, false);
  const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex })); m.position.z = .04; g.add(m); return m;
}
const BX = -1.7, BY = 2.6;
// projector screen: pulled down over the board only while the teacher shares
const proj = new T.Group(); proj.position.set(BX, 2.65, ZF + .24); proj.visible = false; S.add(proj);
box(5.8, .14, .16, '#6b7476', 0, 1.66, 0, proj, false); box(5.6, 3.16, .02, '#12292e', 0, 0, 0, proj, false); box(5.65, .05, .05, '#6b7476', 0, -1.6, .01, proj, false);
const pic = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ffffff' })); pic.position.z = .02; proj.add(pic);

// clock with the real time, fans
const clock = new T.Group(); clock.position.set(5.4, 4.12, ZF + .06); S.add(clock);
{ const d = new T.Mesh(new T.CircleGeometry(.34, 32), M('#8a5429')); clock.add(d); const f = new T.Mesh(new T.CircleGeometry(.29, 32), M('#ffffff')); f.position.z = .01; clock.add(f) }
const arm = (l, w) => { const g = new T.Group(); g.position.z = .02; const m = new T.Mesh(new T.PlaneGeometry(w, l), M('#12292e')); m.position.y = l / 2; g.add(m); clock.add(g); return g }; const hr = arm(.15, .04), mn = arm(.24, .025);
const fans = [[-4, 0], [4, 0], [-4, 6], [4, 6]].map(([x, z]) => { box(.05, .5, .05, '#6b7476', x, HT - .25, z, S, false); const g = new T.Group(); g.position.set(x, HT - .5, z); S.add(g); for (let i = 0; i < 3; i++) { const b = new T.Group(); b.rotation.y = i * TAU / 3; g.add(b); box(.95, .02, .17, '#f0ede2', .55, 0, 0, b, false) } box(.24, .1, .24, '#6b7476', 0, 0, 0, g, false); return g });

// forty seats: five rows of four benches, two people on each
const BENCH = [-5.7, -1.9, 1.9, 5.7], ROWS = [0, 2.05, 4.1, 6.15, 8.2];
const seats = []; for (const z of ROWS) for (const b of BENCH) for (const k of [-.65, .65]) seats.push([b + k, z]);
const rowOf = i => i >> 3;
const benches = ROWS.flatMap(z => BENCH.map(x => [x, z]));
const copies = (at, w, h, d, c, x, y, z, colors) => { // one shape drawn many times in a single step
  const m = new T.InstancedMesh(new T.BoxGeometry(w, h, d), M(c), at.length), q = new T.Matrix4(); at.forEach((s, i) => { m.setMatrixAt(i, q.makeTranslation(s[0] + x, y + (s[2] || 0), s[1] + z)); if (colors) m.setColorAt(i, new T.Color(colors[i])) });
  m.castShadow = m.receiveShadow = true; m.frustumCulled = false; S.add(m) };
copies(benches, 2.7, .06, .6, '#c98443', 0, .8, -.62); copies(benches, 2.6, .42, .04, '#a9693a', 0, .56, -.88);
for (const x of [-1.25, 0, 1.25]) copies(benches, .06, .78, .5, '#8a5429', x, .39, -.62);
copies(seats, .62, .05, .5, '#c98443', 0, .46, .05); copies(seats, .62, .4, .05, '#c98443', 0, .86, .3);
for (const x of [-.26, .26]) { copies(seats, .05, 1.04, .05, '#8a5429', x, .52, .3); copies(seats, .05, .46, .05, '#8a5429', x, .23, -.16) }
copies(seats, .3, .03, .22, '#ffffff', .12, .845, -.62);

// bookshelves along the back wall, for people who look behind them
for (const x of [-4.6, 4.6]) { box(5.4, 2.7, .05, '#6f4220', x, 1.35, ZB - .05, S, false); for (const y of [.06, .72, 1.38, 2.04, 2.7]) box(5.4, .06, .34, '#8a5429', x, y, ZB - .2); for (const k of [-2.7, 0, 2.7]) box(.07, 2.7, .34, '#8a5429', x + k, 1.35, ZB - .2) }
{ const at = [], col = []; let n = 7; const next = () => (n = (n * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (const x of [-4.6, 4.6]) for (const y of [.09, .75, 1.41, 2.07]) for (let k = -2.58; k < 2.6; k += .13) { if (Math.abs(k) < .1 || next() < .16) continue; at.push([x + k, ZB - .2, 0]); col.push(rnd.call(null, ['#d63a2f', '#1d6a73', '#ffbe2e', '#4f9a52', '#7a5bb0', '#f3efe4', '#2d6fb7', '#e8604c'].slice((next() * 8) | 0).concat('#2f8f83'))); at[at.length - 1][2] = y }
  copies(at, .1, .46, .24, '#ffffff', 0, .25, 0, col) }

// may the teacher stand here? not in a wall, the table or a bench
const free = (x, z) => Math.abs(x) < HW - .45 && z > ZF + .5 && z < ZB - .75 && !(Math.abs(x - TX) < 1.25 && Math.abs(z - TZ) < .7) && !benches.some(b => Math.abs(x - b[0]) < 1.55 && z > b[1] - 1.1 && z < b[1] + .52);
