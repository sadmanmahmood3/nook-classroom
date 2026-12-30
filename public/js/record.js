// Records the lesson on the teacher's own computer: the board or shared screen, plus everyone's voice.
// Nothing is uploaded, so it costs no storage. Everyone sees a red Recording badge while it runs.
let rec = null;
const recordable = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
function recSources() { // connect every voice that is on right now; called whenever a mic changes
  if (!rec) return; const want = new Map();
  for (const p of people) { const t = p == me ? anaT : p.sound?.mediaStreamTrack; if (t) want.set(t, 1) }
  for (const [t, n] of rec.voices) if (!want.has(t)) { n.disconnect(); rec.voices.delete(t) }
  for (const t of want.keys()) if (!rec.voices.has(t)) { const n = actx.createMediaStreamSource(new MediaStream([t])); n.connect(rec.out); rec.voices.set(t, n) }
}
function recFrame() {
  const g = rec.g, W = 1280, H = 720; g.fillStyle = '#12292e'; g.fillRect(0, 0, W, H);
  const src = scr && scrV?.videoWidth ? scrV : board.cv, w = src.videoWidth || src.width, hh = src.videoHeight || src.height, k = Math.min(W / w, 664 / hh); g.drawImage(src, (W - w * k) / 2, 8 + (656 - hh * k) / 2, w * k, hh * k);
  const talk = people.filter(p => p.lk && now < (p.lit || 0)).map(p => p.name).slice(0, 3).join(', '), s = Math.floor((Date.now() - rec.t0) / 1000);
  g.font = `500 26px ${FONT}`; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(talk ? 'Speaking: ' + talk : 'Nook classroom', 24, 704, 900); g.textAlign = 'right'; g.fillText(clockText(s), W - 24, 704); g.textAlign = 'left';
  $('rectime').textContent = clockText(s);
}
const clockText = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map((x, i) => i ? String(x).padStart(2, '0') : x).join(':');
function recStart() {
  if (!recordable()) return toast('This browser cannot record. Use Chrome or Edge on a computer.', 6000);
  const type = ['video/mp4;codecs=avc1.42E01F,mp4a.40.2', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t)), cv = canvas(1280, 720), out = audio().createMediaStreamDestination();
  const quiet = actx.createConstantSource(), zero = actx.createGain(); zero.gain.value = 0; quiet.connect(zero).connect(out); quiet.start(); // keeps the sound track running through silence
  const stream = cv.captureStream(10); stream.addTrack(out.stream.getAudioTracks()[0]);
  rec = { g: cv.getContext('2d'), out, quiet, voices: new Map(), chunks: [], t0: Date.now(), type }; const r = rec;
  try { r.m = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 500000, audioBitsPerSecond: 64000 }) } catch (e) { rec = null; return toast('Recording could not start on this device.') }
  r.m.ondataavailable = e => { if (e.data.size) r.chunks.push(e.data) };
  r.m.onstop = () => { r.quiet.stop(); r.voices.forEach(n => n.disconnect()); const d = new Date(r.t0), p = n => String(n).padStart(2, '0'); if (r.chunks.length) { download(`class-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.${type.includes('mp4') ? 'mp4' : 'webm'}`, new Blob(r.chunks, { type: type.split(';')[0] })); toast('Recording saved to your Downloads folder.', 7000) } };
  recSources(); recFrame(); r.m.start(5000);
  // browsers slow down timers in a tab you are not looking at; a worker keeps going while the teacher shows another window
  r.w = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),100)'], { type: 'text/javascript' }))); r.w.onmessage = () => { if (rec == r) { try { recFrame() } catch (e) {} } };
  tell({ rec: '1' }); recButton(); toast('Recording the board and all voices. Everyone can see that you are recording.', 6000);
}
function recStop() { if (!rec) return; const r = rec; rec = null; r.w.terminate(); if (r.m.state != 'inactive') r.m.stop(); tell({ rec: '' }); recButton(); $('rectime').textContent = '' }
const recButton = () => $('recgo').textContent = rec ? 'Stop recording' : 'Record class';
$('recgo').onclick = () => { closeBoxes(); rec ? recStop() : recStart() };
addEventListener('beforeunload', e => { if (rec) { e.preventDefault(); e.returnValue = '' } });
