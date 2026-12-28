// Runs on Cloudflare's server, never in the browser.
// It checks who is asking, then hands out a temporary entry pass (a LiveKit "token").
// Needs four private settings: LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET, TEACHER_PASSWORD

const enc = new TextEncoder();
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789'; // no i, l, o, 0, 1: easy to misread
const SEATS = 12;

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

async function pass(env, code, name, look, isTeacher) {
  const now = Math.floor(Date.now() / 1000);
  const identity = isTeacher ? 'teacher' : 's_' + letters(crypto.getRandomValues(new Uint8Array(12)), 12);
  const claims = {
    iss: env.LIVEKIT_API_KEY, sub: identity, name, nbf: now - 10, exp: now + 6 * 3600,
    attributes: { look },
    video: {
      room: code, roomJoin: true, canSubscribe: true, canPublish: true, canPublishData: true, canUpdateOwnMetadata: true,
      canPublishSources: isTeacher ? ['camera', 'microphone', 'screen_share'] : ['camera', 'microphone'],
    },
    roomConfig: { maxParticipants: SEATS + 1, emptyTimeout: 60, departureTimeout: 30 },
  };
  const body = b64(enc.encode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))) + '.' + b64(enc.encode(JSON.stringify(claims)));
  return body + '.' + b64(await sign(env.LIVEKIT_API_SECRET, body));
}

export async function onRequestPost({ request, env }) {
  for (const k of ['LIVEKIT_URL', 'LIVEKIT_API_KEY', 'LIVEKIT_API_SECRET', 'TEACHER_PASSWORD'])
    if (!env[k]) return reply({ error: `The site is missing its ${k} setting in Cloudflare.` }, 500);

  let q;
  try { q = await request.json(); } catch { return reply({ error: 'Bad request.' }, 400); }
  if (!q || typeof q !== 'object') return reply({ error: 'Bad request.' }, 400);
  const secret = env.LIVEKIT_API_SECRET;
  const name = String(q.name || '').replace(/\s+/g, ' ').trim().slice(0, 18);
  const look = ['short', 'long', 'veil'].includes(q.look) ? q.look : 'short';
  if (!name) return reply({ error: 'Please type your name.' }, 400);

  if (q.do === 'start') {
    if (!(await same(secret, String(q.password || ''), env.TEACHER_PASSWORD))) return reply({ error: 'That teacher password is not right.' }, 403);
    const r = letters(crypto.getRandomValues(new Uint8Array(8)), 8);
    const start = r.slice(0, 4) + '-' + r.slice(4);
    const code = start + '-' + (await codeEnd(secret, start));
    return reply({ code, key: await teacherKey(secret, code), url: env.LIVEKIT_URL, token: await pass(env, code, name, look, true), teacher: true });
  }

  const code = String(q.code || '').toLowerCase();
  const m = /^([a-z2-9]{4}-[a-z2-9]{4})-([a-z2-9]{6})$/.exec(code);
  if (!m || !(await same(secret, m[2], await codeEnd(secret, m[1])))) return reply({ error: 'This class link is not valid. Ask your teacher for a new one.' }, 404);
  const teacher = !!q.key && (await same(secret, String(q.key), await teacherKey(secret, code)));
  return reply({ code, url: env.LIVEKIT_URL, token: await pass(env, code, name, look, teacher), teacher });
}
