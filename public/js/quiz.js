// Quizzes. The teacher's browser runs the quiz and does the marking. Students' answers go only to the teacher,
// and the right answer is sent only after a question closes, so nobody can find it early.
let lib = { quizzes: [], results: [] }, run = null, ask = null; // run: teacher's live quiz. ask: what a student sees
const ABC = 'ABCDEF', qb = $('qb');
const quizLoad = s => { lib.quizzes = s.quizzes || []; lib.results = s.results || [] };
const saveQuizzes = () => saveLater('quizzes', () => lib.quizzes), ready = q => (q.q.trim() || q.p) && q.o.every((o, k) => o.trim() || q.op?.[k]) && q.o.length > 1 && q.a >= 0;
const btn = (t, f, c = '', x = {}) => h('button', { type: 'button', class: c, onclick: f, ...x }, t);
function quizOpen() { closeBoxes(); $('quizbox').hidden = false; run ? viewRun() : viewList() }
$('quiz').onclick = () => $('quizbox').hidden ? quizOpen() : closeBoxes();

function viewList() {
  $('qt').textContent = 'Quizzes';
  const list = lib.quizzes.map(z => { const bad = z.qs.filter(q => !ready(q)).length; return h('li', {}, h('span', {}, h('b', {}, z.title || 'Untitled quiz'), h('small', {}, z.qs.length + ' questions' + (bad ? `, ${bad} unfinished` : ''))), btn('Edit', () => viewEdit(z)), btn('Start', () => viewStart(z), 'gold', { disabled: !me || !z.qs.length || !!bad })) });
  const past = lib.results.map(r => h('li', {}, h('span', {}, h('b', {}, r.title || 'Untitled quiz'), h('small', {}, new Date(r.at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) + ', ' + r.rows.filter(x => x.ans.some(a => a != null)).length + ' took part')), btn('Report', () => viewReport(r))));
  qb.replaceChildren(h('div', { class: 'row' }, btn('New quiz', () => { const z = { id: newId(), title: '', qs: [blank()] }; lib.quizzes.unshift(z); viewEdit(z) }, 'gold'), btn('From a PDF or Word file', pickFile)),
    lib.quizzes.length ? h('ul', { class: 'list' }, list) : h('p', {}, 'No quizzes yet. Write one here, or bring questions in from a PDF or Word file.'),
    !me && lib.quizzes.length ? h('p', { class: 'dim' }, 'Go into the class to start a quiz.') : null, past.length ? h('h3', {}, 'Past results') : null, past.length ? h('ul', { class: 'list' }, past) : null);
}
const blank = () => ({ q: '', o: ['', '', '', ''], a: -1 });
function pickFile(z) {
  const f = h('input', { type: 'file', accept: '.pdf,.docx,.doc,.txt' });
  f.onchange = async () => { const file = f.files[0]; if (!file) return; toast('Reading ' + file.name + '…', 30000); try { await bringIn(await fileText(file), z?.qs ? z : null, file.name.replace(/\.\w+$/, '')) } catch (e) { toast(e.message, 9000) } }; f.click();
}
async function bringIn(text, z, title) {
  const qs = parseQuiz(text), lost = await attachPics(qs); if (!qs.length) { toast('No questions found. Number the questions 1, 2, 3 and letter the options a, b, c, d.', 9000); return viewPaste(z, text, title) }
  if (!z) { z = { id: newId(), title: (title || '').slice(0, 80), qs: [] }; lib.quizzes.unshift(z) } z.qs = z.qs.filter(q => q.q.trim() || q.p || q.op?.some(Boolean) || q.o.some(o => o.trim())).concat(qs); saveQuizzes(); viewEdit(z);
  const no = qs.filter(q => q.a < 0).length; toast(`Added ${qs.length} questions.` + (no ? ` ${no} have no right answer marked. Tick them below.` : ' Check them before you start.') + (lost ? ` ${lost} pictures could not be read; add those by hand.` : ''), 9000);
}
function viewPaste(z, text = '', title) {
  const t = h('textarea', { id: 'paste', rows: 14, value: text, placeholder: '1. What is the time complexity of binary search?\na) O(n)\nb) O(log n)\nc) O(n log n)\nd) O(1)\nAnswer: b' });
  qb.replaceChildren(h('p', {}, 'Paste your questions like the example. "Answer: b" is optional.'), t, h('div', { class: 'row' }, btn('Add these questions', () => bringIn(t.value, z, title), 'gold'), btn('Back', () => z ? viewEdit(z) : viewList())));
}
const showOpts = new Set(); let field = null; // field: the box being typed in, so a symbol goes to the right place
const SIGNS = '² ³ ⁿ √ π θ α β Δ ∞ ± × ÷ ≤ ≥ ≠ ≈ ∫ Σ ∂ → ∈ ∪ ∩ ½ °'.split(' ');
const signs = () => h('div', { class: 'signs', role: 'group', 'aria-label': 'Maths symbols' }, SIGNS.map(s => btn(s, () => { if (!field?.isConnected) return toast('Click in a question or option first.'); field.focus(); field.setRangeText(s, field.selectionStart, field.selectionEnd, 'end'); field.dispatchEvent(new Event('input')) }, '', { onmousedown: e => e.preventDefault() })));
function viewEdit(z) {
  $('qt').textContent = 'Edit quiz';
  const title = h('input', { id: 'qtitle', value: z.title, maxLength: 80, placeholder: 'Quiz name, such as Chapter 3', oninput: e => { z.title = e.target.value; saveQuizzes() } });
  const cards = z.qs.map((q, i) => { const opts = showOpts.has(q), c = h('fieldset', { class: 'q' + (ready(q) ? '' : ' todo') });
    q.op ??= []; const pic = async (src, k) => { toast('Saving the picture…', 20000); try { const id = await savePic(src); setPic(id, k); toast('Picture added.') } catch (e) { toast(e.message, 7000) } };
    const setPic = (id, k) => { const old = k == null ? q.p : q.op[k]; if (k == null) q.p = id; else q.op[k] = id; redo(); if (old) dropPics([old]) };
    const file = k => { const f = h('input', { type: 'file', accept: 'image/*' }); f.onchange = () => f.files[0] && pic(f.files[0], k); f.click() }, sketch = k => { const y = qb.scrollTop, back = () => { viewEdit(z); qb.scrollTop = y }; viewDraw(k == null ? 'Draw for question ' + (i + 1) : 'Draw for option ' + ABC[k], k == null ? q.p : q.op[k], id => { back(); setPic(id, k); qb.scrollTop = y }, back) };
    const picRow = k => { const id = k == null ? q.p : q.op[k]; return h('div', { class: 'picrow' }, id ? picEl(id) : null, btn(id ? 'Change picture' : 'Add picture', () => file(k)), btn(id ? 'Draw on it' : 'Draw', () => sketch(k)), id ? btn('Remove picture', () => setPic(null, k)) : null) };
    c.addEventListener('paste', e => { const it = [...(e.clipboardData?.items || [])].find(x => x.type.startsWith('image/')); if (!it) return; e.preventDefault(); const k = e.target.dataset?.k; pic(it.getAsFile(), k == null ? undefined : +k) });
    const mark = () => { c.className = 'q' + (ready(q) ? '' : ' todo'); saveQuizzes() };
    c.append(h('legend', {}, 'Question ' + (i + 1)), h('textarea', { rows: 2, value: q.q, maxLength: 500, 'aria-label': 'Question ' + (i + 1), placeholder: 'Type the question', onfocus: e => field = e.target, oninput: e => { q.q = e.target.value; mark() } }), picRow(),
      ...q.o.flatMap((o, k) => [h('div', { class: 'opt' }, h('label', { title: 'Right answer' }, h('input', { type: 'radio', name: 'a' + z.id + i, checked: q.a == k, onchange: () => { q.a = k; mark() } }), ABC[k]), h('input', { value: o, maxLength: 200, 'aria-label': 'Option ' + ABC[k], placeholder: 'Option ' + ABC[k], 'data-k': k, onfocus: e => field = e.target, oninput: e => { q.o[k] = e.target.value; mark() } }), q.o.length > 2 ? btn('×', () => { const gone = q.op[k]; q.o.splice(k, 1); q.op.splice(k, 1); if (gone) setTimeout(() => dropPics([gone])); q.a = q.a == k ? -1 : q.a > k ? q.a - 1 : q.a; redo() }, 'x', { 'aria-label': 'Remove option ' + ABC[k] }) : null), opts || q.op[k] ? picRow(k) : null]),
      h('div', { class: 'row' }, q.o.length < 6 ? btn('Add option', () => { q.o.push(''); redo() }) : null, opts ? null : btn('Pictures for options', () => { showOpts.add(q); redo() }), btn('Delete question', () => { const gone = picsIn([q]); z.qs.splice(i, 1); redo(); dropPics(gone) }))); return c });
  const redo = () => { saveQuizzes(); const y = qb.scrollTop; viewEdit(z); qb.scrollTop = y };
  let sureDel = false; const del = btn('Delete quiz', () => { if (!sureDel) { sureDel = true; del.textContent = 'Really delete?'; return } lib.quizzes = lib.quizzes.filter(x => x != z); saveQuizzes(); dropPics(picsIn(z.qs)); viewList() });
  qb.replaceChildren(h('label', { for: 'qtitle' }, 'Name'), title, h('p', { class: 'dim' }, 'Click the circle beside the right answer. To add a screenshot, click in the question and press Ctrl+V. Changes save by themselves.'), signs(), ...cards,
    h('div', { class: 'row' }, btn('Add question', () => { z.qs.push(blank()); redo(); qb.scrollTop = 1e6 }, 'gold'), btn('From a file', () => pickFile(z)), btn('Paste text', () => viewPaste(z))), h('div', { class: 'row' }, btn('Done', viewList, 'gold'), del));
}
function viewStart(z) {
  $('qt').textContent = z.title || 'Untitled quiz'; let per = store.per ?? 30;
  const times = h('div', { class: 'row' }), draw = () => times.replaceChildren(...[[15, '15 s'], [30, '30 s'], [60, '1 min'], [120, '2 min'], [0, 'No limit']].map(([n, t]) => btn(t, () => { per = store.per = n; save(); draw() }, '', { 'aria-pressed': String(per == n) }))); draw();
  qb.replaceChildren(h('p', {}, z.qs.length + ' questions. Everyone answers the same question at the same time, and you decide when to go on.'), h('h3', {}, 'Time for each question'), times, h('div', { class: 'row' }, btn('Start quiz', () => { run = { id: newId(), title: z.title, qs: JSON.parse(JSON.stringify(z.qs)), per, i: 0, at: Date.now(), ans: {}, names: {} }; people.forEach(quizPerson); quizAsk() }, 'gold'), btn('Back', viewList)));
}

// ---- running it (teacher)
const keepRun = () => write(K + ':run:' + code, run);
const quizPerson = p => { if (run && run.phase != 'end' && p.lk && p.id != 'teacher' && !(p.id in run.ans)) { run.ans[p.id] = []; run.names[p.id] = p.name } }; // everyone present is on the mark sheet, even if they answer nothing
const picked = i => Object.values(run.ans).map(a => a[i]).filter(x => x != null), tally = i => run.qs[i].o.map((_, k) => picked(i).filter(x => x == k).length);
const msgAsk = () => ({ k: 'quiz', s: 'ask', run: run.id, i: run.i, n: run.qs.length, title: run.title, q: run.qs[run.i].q, p: run.qs[run.i].p, o: run.qs[run.i].o, op: run.qs[run.i].op, left: run.ends ? Math.max(0, run.ends - Date.now()) : null });
const msgShow = () => ({ k: 'quiz', s: 'show', run: run.id, i: run.i, n: run.qs.length, title: run.title, q: run.qs[run.i].q, p: run.qs[run.i].p, o: run.qs[run.i].o, op: run.qs[run.i].op, a: run.qs[run.i].a, count: tally(run.i) });
const sendQ = (m, to) => sendBig('q', m, to); // Bangla questions can be longer than one message
function quizAsk() { run.phase = 'ask'; run.ends = run.per ? Date.now() + run.per * 1000 + 500 : 0; sendQ(msgAsk()); keepRun(); $('quizbox').hidden = false; viewRun() }
function quizShow() { if (run?.phase != 'ask') return; run.phase = 'show'; run.ends = 0; sendQ(msgShow()); keepRun(); viewRun() }
const score = a => run.qs.reduce((s, q, i) => s + (a[i] === q.a), 0);
function rows(r) { const list = Object.keys(r.ans).map(id => ({ id, name: r.names[id], ans: r.qs.map((_, i) => r.ans[id][i] ?? null), score: r.qs.reduce((s, q, i) => s + (r.ans[id][i] === q.a), 0) })).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)); list.forEach(x => x.rank = list.findIndex(y => y.score == x.score) + 1); return list }
function quizEnd() {
  const list = rows(run), top = list.filter(x => x.ans.some(a => a != null)).slice(0, 5).map(x => [x.name, x.score, x.rank]);
  for (const x of list) if (byId.has(x.id)) sendQ({ k: 'quiz', s: 'end', run: run.id, title: run.title, n: run.qs.length, top, you: x.ans.some(a => a != null) ? [x.score, x.rank, list.length] : null }, x.id);
  const r = { id: run.id, title: run.title, at: run.at, qs: run.qs, rows: list.map(({ id, ...x }) => x) }; lib.results.unshift(r); lib.results = lib.results.slice(0, 60); saveLater('results', () => lib.results, 100); run = null; keepRun(); viewReport(r);
}
function quizAnswer(p, o) { // a student's choice arrives
  if (me != teacher || !run || run.phase != 'ask' || o.run != run.id || o.i !== run.i || !Number.isInteger(o.c) || o.c < 0 || o.c >= run.qs[run.i].o.length || (run.ends && Date.now() > run.ends + 1500)) return;
  quizPerson(p); run.ans[p.id][run.i] = o.c; send({ k: 'quiz', s: 'got', i: o.i, c: o.c }, true, p.id); keepRun(); if (!$('quizbox').hidden) viewRun();
}
const quizWelcome = id => { if (me != teacher) return; if (run) sendQ(run.phase == 'ask' ? msgAsk() : msgShow(), id) };
const quizResume = () => { const r = read(K + ':run:' + code, null); if (r?.qs) { run = r; if (run.phase == 'ask' && run.ends && Date.now() > run.ends) { run.phase = 'show'; run.ends = 0 } run.phase == 'ask' ? sendQ(msgAsk()) : sendQ(msgShow()); toast('Your quiz is still running. Open Quiz to go on.', 6000) } };
function viewRun() {
  const q = run.qs[run.i], open = run.phase == 'ask', c = tally(run.i), done = picked(run.i).length, all = Object.keys(run.ans).length, wait = Object.keys(run.ans).filter(id => run.ans[id][run.i] == null && byId.has(id)).map(id => run.names[id]), last = run.i == run.qs.length - 1;
  $('qt').textContent = `Question ${run.i + 1} of ${run.qs.length}`;
  qb.replaceChildren(h('p', { class: 'big' }, q.q), q.p ? picEl(q.p, 'Picture for this question') : '', h('p', { class: 'timer', id: 'rt' }, ''), h('div', { class: 'bars' }, q.o.map((o, k) => h('div', { class: !open && k == q.a ? 'ok' : '' }, h('i', { style: `width:${done ? c[k] / done * 100 : 0}%` }), h('span', {}, h('b', {}, ABC[k]), o, q.op?.[k] ? picEl(q.op[k], 'Option ' + ABC[k]) : null), h('em', {}, open ? '' : c[k])))),
    h('p', {}, h('b', {}, `${done} of ${all} answered`), open && wait.length && wait.length <= 12 ? '. Waiting for ' + wait.join(', ') : ''),
    h('div', { class: 'row' }, open ? btn('Show the answer', quizShow, 'gold') : last ? btn('Finish and show marks', quizEnd, 'gold') : btn('Next question', () => { run.i++; quizAsk() }, 'gold'), !last || open ? btn('End quiz now', () => { if (run.phase == 'ask') quizShow(); run.qs = run.qs.slice(0, run.i + 1); quizEnd() }) : null)); quizClock();
}
function quizClock() {
  if (run?.phase == 'ask' && run.ends) { const s = Math.max(0, Math.ceil((run.ends - 500 - Date.now()) / 1000)); if ($('rt')) $('rt').textContent = s + ' seconds left'; if (Date.now() > run.ends + 300) quizShow() }
  if (ask?.s == 'ask' && ask.ends) { const s = Math.max(0, Math.ceil((ask.ends - Date.now()) / 1000)); if ($('st')) $('st').textContent = s + ' s'; if (!s && !ask.shut) { ask.shut = true; viewAsk() } }
}
setInterval(quizClock, 250);

function viewReport(r) {
  $('qt').textContent = (r.title || 'Untitled quiz') + ': results'; const took = r.rows.filter(x => x.ans.some(a => a != null)), avg = took.length ? took.reduce((s, x) => s + x.score, 0) / took.length : 0, right = r.qs.map((q, i) => took.length ? Math.round(took.filter(x => x.ans[i] === q.a).length / took.length * 100) : 0);
  const best = took.filter(x => x.rank == 1).map(x => x.name), hard = right.indexOf(Math.min(...right));
  let sureDel = false; const del = btn('Delete', () => { if (!sureDel) { sureDel = true; del.textContent = 'Really delete?'; return } lib.results = lib.results.filter(x => x != r); saveLater('results', () => lib.results, 100); dropPics(picsIn(r.qs)); viewList() });
  qb.replaceChildren(h('div', { class: 'facts' }, h('p', {}, h('b', {}, took.length + ' of ' + r.rows.length), ' took part'), h('p', {}, h('b', {}, avg.toFixed(1) + ' of ' + r.qs.length), ' average mark'), took.length ? h('p', {}, h('b', {}, best.slice(0, 2).join(', ') + (best.length > 2 ? ` and ${best.length - 2} more` : '')), ` highest, ${took[0].score} of ${r.qs.length}`) : null, took.length && right[hard] < 100 ? h('p', {}, h('b', {}, 'Question ' + (hard + 1)), ` hardest, ${right[hard]}% right`) : null),
    h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Rank'), h('th', { class: 'name' }, 'Student'), h('th', {}, 'Mark'), h('th', {}, 'Answered'), r.qs.map((q, i) => h('th', { title: q.q }, 'Q' + (i + 1))))),
      h('tbody', {}, r.rows.map(x => h('tr', {}, h('td', {}, x.ans.some(a => a != null) ? x.rank : '–'), h('td', { class: 'name' }, x.name), h('td', {}, h('b', {}, x.score)), h('td', {}, x.ans.filter(a => a != null).length + ' of ' + r.qs.length), x.ans.map((a, i) => h('td', { class: a == null ? 'no' : a === r.qs[i].a ? 'yes' : 'bad' }, a == null ? '–' : ABC[a] + (a === r.qs[i].a ? ' ✓' : ' ✗')))))),
      h('tfoot', {}, h('tr', {}, h('td', {}), h('td', { class: 'name' }, 'Got it right'), h('td', {}), h('td', {}), right.map(p => h('td', {}, p + '%')))))),
    h('h3', {}, 'Questions'), h('ol', { class: 'qs' }, r.qs.map(q => h('li', {}, q.q, q.p ? picEl(q.p) : null, h('small', {}, 'Answer: ' + ABC[q.a] + ') ' + q.o[q.a]), q.op?.[q.a] ? picEl(q.op[q.a]) : null))), h('div', { class: 'row' }, btn('Download for Excel', () => csv(r), 'gold'), btn('Back', viewList), del));
}
function csv(r) { const c = v => { v = String(v ?? ''); if (/^[=+\-@\t]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"' }, L = [['Rank', 'Student', 'Mark', 'Out of', 'Answered', ...r.qs.map((_, i) => 'Q' + (i + 1))], ...r.rows.map(x => [x.rank, x.name, x.score, r.qs.length, x.ans.filter(a => a != null).length, ...x.ans.map(a => a == null ? '' : ABC[a])]), ['', 'Right answer', '', '', '', ...r.qs.map(q => ABC[q.a])]]; download((r.title || 'quiz').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 50) + '-results.csv', new Blob(['\ufeff' + L.map(x => x.map(c).join(',')).join('\r\n')], { type: 'text/csv' })) }

// ---- answering it (student)
function quizHear(o) {
  if (me == teacher || o.k != 'quiz') return;
  if (o.s == 'got') { if (ask?.i === o.i) { ask.sure = o.c; viewAsk() } return }
  const mine = ask && ask.run == o.run && ask.i === o.i ? ask.pick : read(K + ':pick:' + o.run + ':' + o.i, null);
  ask = { ...o, pick: mine, sure: mine, ends: o.s == 'ask' && o.left != null ? Date.now() + o.left : 0 }; if (o.s == 'end' || o.s == 'ask' && mine == null) keys.clear(); viewAsk();
}
const quizGone = all => { if (all) { ask = null; run = null; $('quizbox').hidden = true } if (ask && ask.s != 'end') ask = null; viewAsk() };
function viewAsk() {
  const b = $('ask'); b.hidden = !ask; if (!ask) return; const o = ask;
  if (o.s == 'end') return b.replaceChildren(h('header', {}, h('b', {}, o.title || 'Quiz finished'), btn('Close', () => { ask = null; viewAsk() })), h('p', { class: 'big' }, o.you ? `You got ${o.you[0]} of ${o.n}` : 'You didn’t answer any questions'), o.you ? h('p', {}, `Rank ${o.you[1]} of ${o.you[2]}`) : null, o.top.length ? h('ol', { class: 'top' }, o.top.map(t => h('li', { value: t[2] }, h('span', {}, t[0]), h('b', {}, t[1])))) : null);
  const open = o.s == 'ask' && !o.shut, total = o.count?.reduce((a, c) => a + c, 0);
  const picky = o.op?.some(Boolean); b.classList.toggle('picky', !!picky && !o.wide); b.classList.toggle('wide', !!picky && !!o.wide);
  b.replaceChildren(h('header', {}, h('b', {}, `Question ${o.i + 1} of ${o.n}`), picky ? btn(o.wide ? 'Smaller pictures' : 'Bigger pictures', () => { o.wide = !o.wide; viewAsk() }) : '', h('b', { id: 'st' }, '')), h('p', { class: 'big' }, o.q), o.p ? picEl(o.p, 'Picture for this question') : '',
    h('div', { class: 'pick' }, o.o.map((t, k) => h('button', { disabled: !open, 'aria-pressed': String(o.pick === k), class: o.s == 'show' ? k == o.a ? 'ok' : k === o.pick ? 'bad' : '' : '', onclick: () => { o.pick = k; o.sure = null; write(K + ':pick:' + o.run + ':' + o.i, k); send({ k: 'ans', run: o.run, i: o.i, c: k }, true, 'teacher'); viewAsk() } }, h('b', {}, ABC[k]), h('span', {}, t, o.op?.[k] ? picEl(o.op[k], 'Option ' + ABC[k], false) : null), o.s == 'show' && total ? h('em', {}, Math.round(o.count[k] / total * 100) + '%') : null))),
    h('p', { role: 'status' }, o.s == 'show' ? o.pick == null ? 'You didn’t answer this one.' : o.pick === o.a ? 'Correct!' : 'Not this time. The answer is ' + ABC[o.a] + '.' : !open ? 'Time is up. Wait for the teacher.' : o.pick == null ? 'Pick one answer.' : o.sure === o.pick ? 'Answer sent. You can still change it.' : 'Sending…')); quizClock();
}
// if an answer got lost on the way, send it again
setInterval(() => { if (ask?.s == 'ask' && !ask.shut && ask.pick != null && ask.sure !== ask.pick) send({ k: 'ans', run: ask.run, i: ask.i, c: ask.pick }, true, 'teacher') }, 2000);
