// Runs on Cloudflare's server, never in the browser.
// It checks who is asking, then hands out a temporary entry pass (a LiveKit "token").
// Needs four private settings: LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, TEACHER_PASSWORD

const enc = new TextEncoder();
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0, 1: easy to misread
const SEATS = 40;

const b64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const reply = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
});

async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
const letters = (bytes, n) => Array.from(bytes.slice(0, n), (b) => LETTERS[b % LETTERS.length]).join('');

// Compares two strings without leaking, through timing, how much of the guess was right
async function same(secret, a, b) {
  const [x, y] = await Promise.all([sign(secret, 'cmp:' + a), sign(secret, 'cmp:' + b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}

// The last 6 letters of a class code are a signature, so nobody can invent a class and use up the free minutes
const codeEnd = async (secret, start) => letters(await sign(secret, 'class:' + start), 6);
const teacherKey = async (secret, code) => b64(await sign(secret, 'teacher:' + code));

// The character's look, for example "bun.2.4.1.glasses". Anything unexpected becomes the default.
const cleanLook = (v) => (/^[a-z]{1,8}\.\d\.\d\.\d\.[a-z]{1,8}$/.test(v) ? v : 'short.1.0.0.none');

async function token(env, claims) {
  const now = Math.floor(Date.now() / 1000);
  const body = b64(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))) + '.'
    + b64(enc.encode(JSON.stringify({ iss: env.LIVEKIT_API_KEY, nbf: now - 10, exp: now + 6 * 3600, ...claims })));
  return body + '.' + b64(await sign(env.LIVEKIT_API_SECRET, body));
}
const pass = (env, code, identity, name, look) => token(env, {
  sub: identity, name, attributes: { look },
  video: {
    room: code, roomJoin: true, canSubscribe: true, canPublish: true, canPublishData: true, canUpdateOwnMetadata: true,
    canPublishSources: identity === 'teacher' ? ['microphone', 'screen_share'] : ['microphone'],
  },
  roomConfig: { maxParticipants: SEATS + 1, emptyTimeout: 60, departureTimeout: 30 },
});

// Asks LiveKit to do something to a room, such as removing a person
async function control(env, code, action, body) {
  const r = await fetch(env.LIVEKIT_URL.replace(/^ws/, 'http') + '/twirp/livekit.RoomService/' + action, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + (await token(env, { sub: 'server', video: { room: code, roomAdmin: true } })) },
    body: JSON.stringify({ room: code, ...body }),
  });
  return r.ok;
}

const MAX = 900000; // characters one saved item may take
const SAVE = ['notice', 'wall', 'quizzes', 'results'];
const unpack = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, JSON.parse(v)]));

export async function onRequestPost({ request, env }) {
  for (const k of ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'TEACHER_PASSWORD'])
    if (!env[k]) return reply({ error: `The site is missing its ${k} setting in Cloudflare.` }, 500);

  let q;
  try {
    const text = await request.text();
    if (text.length > MAX + 5000) return reply({ error: 'That is too big to save.' }, 413);
    q = JSON.parse(text);
  } catch { return reply({ error: 'Bad request.' }, 400); }
  if (!q || typeof q !== 'object') return reply({ error: 'Bad request.' }, 400);

  const secret = env.LIVEKIT_API_SECRET;
  const name = String(q.name || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  const look = cleanLook(String(q.look || ''));

  if (q.do === 'start') {
    if (!name) return reply({ error: 'Please type your name.' }, 400);
    if (!(await same(secret, String(q.password || ''), env.TEACHER_PASSWORD))) return reply({ error: 'That teacher password is not right.' }, 403);
    const r = letters(crypto.getRandomValues(new Uint8Array(8)), 8);
    const start = r.slice(0, 4) + '-' + r.slice(4);
    const code = start + '-' + (await codeEnd(secret, start));
    return reply({ code, key: await teacherKey(secret, code), url: env.LIVEKIT_URL, token: await pass(env, code, 'teacher', name, look), teacher: true, saved: {} });
  }

  // everything below is about one existing class, so the class code must be real
  const code = String(q.code || '').toLowerCase();
  const m = /^([a-z2-9]{4}-[a-z2-9]{4})-([a-z2-9]{6})$/.exec(code);
  if (!m || !(await same(secret, m[2], await codeEnd(secret, m[1])))) return reply({ error: 'This class link is not valid. Ask your teacher for a new one.' }, 404);
  const teacher = !!q.key && (await same(secret, String(q.key), await teacherKey(secret, code)));
  const store = env.ROOMS.get(env.ROOMS.idFromName(code));

  if (q.do === 'info') return reply({ teacher, saved: unpack(await store.read(teacher ? ['notice', 'quizzes', 'results'] : ['notice'])) });

  if (q.do === 'join') {
    if (!name) return reply({ error: 'Please type your name.' }, 400);
    let identity = 'teacher';
    if (!teacher) {
      // the same browser always gets the same identity, so a refresh does not create a second person
      identity = 's_' + letters(await sign(secret, 'student:' + code + ':' + String(q.sid || crypto.randomUUID()).slice(0, 60)), 12);
      const { removed } = unpack(await store.read(['removed']));
      if (removed?.[identity] > Date.now()) return reply({ error: 'The teacher removed you from this class. Try again in a few minutes.' }, 403);
    }
    const saved = unpack(await store.read(teacher ? SAVE : ['notice', 'wall']));
    return reply({ code, url: env.LIVEKIT_URL, token: await pass(env, code, identity, name, look), teacher, saved });
  }

  // one quiz picture; its id is random, so students only learn it when the question is shown
  const picId = /^[a-z0-9]{8,16}$/.test(q.id) ? 'pic:' + q.id : null;
  if (q.do === 'pic') {
    const pic = picId && unpack(await store.read([picId]))[picId];
    return pic ? reply({ pic }) : reply({ error: 'Picture not found.' }, 404);
  }

  if (!teacher) return reply({ error: 'Only the teacher can do that.' }, 403);

  if (q.do === 'savepic') {
    if (!picId || (q.pic !== null && !(typeof q.pic === 'string' && q.pic.length < 400000 && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(q.pic)))) return reply({ error: 'That picture cannot be saved.' }, 400);
    await store.write(picId, q.pic === null ? null : JSON.stringify(q.pic));
    return reply({ ok: true });
  }

  if (q.do === 'save') {
    if (!SAVE.includes(q.part)) return reply({ error: 'Bad request.' }, 400);
    const value = q.value == null ? null : JSON.stringify(q.value);
    if (value && value.length > MAX) return reply({ error: 'That is too big to save.' }, 413);
    await store.write(q.part, value);
    return reply({ ok: true });
  }
  if (q.do === 'remove') {
    const who = String(q.id || '');
    if (!/^s_[a-z2-9]{12}$/.test(who)) return reply({ error: 'Bad request.' }, 400);
    const { removed = {} } = unpack(await store.read(['removed']));
    for (const k in removed) if (removed[k] < Date.now()) delete removed[k];
    removed[who] = Date.now() + 10 * 60e3;
    await store.write('removed', JSON.stringify(removed));
    return (await control(env, code, 'RemoveParticipant', { identity: who })) ? reply({ ok: true }) : reply({ error: 'Could not remove them. They may have left already.' }, 502);
  }
  if (q.do === 'mute') {
    const list = (Array.isArray(q.list) ? q.list : []).slice(0, SEATS);
    const done = await Promise.all(list.map((x) => control(env, code, 'MutePublishedTrack', { identity: String(x.id), track_sid: String(x.sid), muted: true })));
    return reply({ ok: done.every(Boolean) });
  }
  return reply({ error: 'Bad request.' }, 400);
}
