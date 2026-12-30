// Turns a PDF, Word or text file into quiz questions. It runs in the teacher's browser; the file is not uploaded.
const LIBS = { pdf: 'https://cdn.jsdelivr.net/npm/pdfjs-dist@3.11.174/build/pdf.min.js', docx: 'https://cdn.jsdelivr.net/npm/mammoth@1.8.0/mammoth.browser.min.js' };
const loadLib = src => new Promise((ok, no) => { if (document.querySelector(`script[src="${src}"]`)?.dataset.ok) return ok(); const s = h('script', { src }); s.onload = () => { s.dataset.ok = 1; ok() }; s.onerror = () => { s.remove(); no(Error('Could not load the file reader. Check your internet.')) }; document.head.append(s) });

async function fileText(file) {
  const ext = file.name.split('.').pop().toLowerCase();
  if (file.size > 20e6) throw Error('That file is over 20 MB. Try a smaller one.');
  if (ext == 'txt') return file.text();
  if (ext == 'doc') throw Error('This is an old Word file. In Word, use Save As and choose .docx, then try again.');
  if (ext == 'docx') { await loadLib(LIBS.docx); docPics.length = 0; const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() }); return wordLines(value) }
  if (ext == 'pdf') {
    await loadLib(LIBS.pdf); pdfjsLib.GlobalWorkerOptions.workerSrc = LIBS.pdf.replace('pdf.min', 'pdf.worker.min');
    const doc = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise, out = [];
    for (let n = 1; n <= Math.min(doc.numPages, 40); n++) { // put words that share a height back on one line
      const rows = []; for (const it of (await (await doc.getPage(n)).getTextContent()).items) { if (!it.str.trim()) continue; const y = it.transform[5], x = it.transform[4]; let r = rows.find(r => Math.abs(r.y - y) < 3.5); if (!r) rows.push(r = { y, t: [] }); r.t.push([x, it.str, it.width]) }
      rows.sort((a, b) => b.y - a.y).forEach(r => { r.t.sort((a, b) => a[0] - b[0]); let s = '', end = null; for (const [x, t, w] of r.t) { s += (end != null && x - end > 1.5 && !/\s$/.test(s) ? ' ' : '') + t; end = x + w } out.push(s) });
    }
    if (!out.join('').trim()) throw Error('This PDF has no readable text. It is probably a scan or a photo.');
    return out.join('\n');
  }
  throw Error('Use a PDF, a Word file (.docx) or a text file.');
}
// pictures inside a Word file: each leaves a marker like [[pic3]] in the text, and is saved with the question or option it lands in
const docPics = [];
async function attachPics(qs) {
  let lost = 0; const take = async t => { const m = /\[\[pic(\d+)\]\]/.exec(t); if (!m) return [t, null]; let id = null; try { id = await savePic(await (await fetch(docPics[+m[1]])).blob()) } catch (e) { lost++ } return [t.replace(/\s*\[\[pic\d+\]\]\s*/g, ' ').trim(), id] };
  for (const q of qs) { [q.q, q.p] = await take(q.q); q.op = []; for (let k = 0; k < q.o.length; k++) [q.o[k], q.op[k]] = await take(q.o[k]) } return lost;
}
// Word's automatic numbering is not part of the text, so rebuild it: outer items are questions, inner items are options
function wordLines(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html'), out = []; let q = 0;
  doc.querySelectorAll('img').forEach(i => i.replaceWith(` [[pic${docPics.push(i.getAttribute('src')) - 1}]] `)); // keep each picture's place in the text
  const own = li => { const c = li.cloneNode(true); c.querySelectorAll('ol,ul').forEach(x => x.remove()); return c.textContent.trim() }, bold = e => { const b = [...e.querySelectorAll('strong')].map(x => x.textContent).join('').trim(); return b && b == e.textContent.trim() };
  const letter = i => String.fromCharCode(97 + i);
  for (const e of doc.body.children) {
    if (e.tagName == 'TABLE') { for (const r of e.rows) out.push([...r.cells].map(c => c.textContent.trim()).join(' ')); continue }
    if (e.tagName != 'OL' && e.tagName != 'UL') { e.innerHTML.split(/<br\s*\/?>/i).forEach(t => { const d = h('div'); d.innerHTML = ''; d.textContent = new DOMParser().parseFromString(t, 'text/html').body.textContent; out.push((bold(e) && /^\s*[(\[]?[a-h][).\]:]/i.test(d.textContent) ? '*' : '') + d.textContent) }); continue }
    const items = [...e.children], nested = items.some(li => li.querySelector('ol,ul')), prev = (out[out.length - 1] || '').trim();
    const asOptions = !nested && items.length <= 8 && prev && !/^\*?[(\[]?[a-h][).\]]/i.test(prev) && !/^ans/i.test(prev) && (items.length > 1);
    if (asOptions) { if (!QLINE.test(prev)) out[out.length - 1] = ++q + '. ' + prev; items.forEach((li, i) => out.push((bold(li) ? '*' : '') + letter(i) + ') ' + own(li))) }
    else items.forEach(li => { out.push(++q + '. ' + own(li)); li.querySelectorAll('li').forEach((o, i) => out.push((bold(o) ? '*' : '') + letter(i) + ') ' + own(o))) });
  }
  return out.join('\n');
}
const BN = { 'ক': 0, 'খ': 1, 'গ': 2, 'ঘ': 3, 'ঙ': 4, 'চ': 5 }, letterNo = c => BN[c] ?? c.toLowerCase().charCodeAt(0) - 97;
const QLINE = /^\s*(?:q(?:uestion)?\s*\.?\s*|প্রশ্ন\s*)?[0-9০-৯]{1,3}\s*[.):\-।]\s*(.+)$/i;
const OLINE = /^\s*(\*|✓|✔)?\s*[(\[]?([a-hA-Hকখগঘঙচ])\s*[).\]:।]\s*(.+)$/;
const ALINE = /^\s*(?:correct\s*)?(?:ans(?:wer)?|সঠিক\s*উত্তর|উত্তর)\s*(?:is)?\s*[:.\-=–]*\s*[(\[]?([a-hA-Hকখগঘঙচ])(?![a-zA-Z\u0980-\u09ff])/i;
function parseQuiz(text) {
  const qs = [], key = []; let q = null;
  const lines = text.replace(/\r/g, '').split('\n').flatMap(l => /^\s*\*?[(\[]?[a-gA-Gকখগঘঙ]\s*[).\]:]\s/.test(l) ? l.split(/\s+(?=\*?[(\[]?[b-hB-Hখগঘঙচ][).\]]\s)/) : l.split(/\s{2,}(?=[(\[]?[aA][).\]]\s)/));
  for (let l of lines) {
    l = l.trim(); if (!l) continue; let m;
    const pairs = [...l.matchAll(/([0-9]{1,3})\s*[.):\-–]\s*[(\[]?([a-hA-H])[)\]]?(?=[\s,;]|$)/g)]; // an answer key such as "1. b  2. c"
    if (qs.length && pairs.length && !l.replace(/([0-9]{1,3})\s*[.):\-–]\s*[(\[]?([a-hA-H])[)\]]?(?=[\s,;]|$)/g, '').replace(/ans\w*|key|[\s,;:]/gi, '')) { pairs.forEach(p => key.push([+p[1], letterNo(p[2])])); continue }
    if (q && (m = ALINE.exec(l))) { q.a = letterNo(m[1]); continue }
    if (q && (m = OLINE.exec(l)) && letterNo(m[2]) == q.o.length) { let t = m[3], ok = !!m[1]; if (/\s*[(\[](correct|right|answer|সঠিক)[)\]]\s*$|\s*[✓✔*]\s*$/i.test(t)) { ok = true; t = t.replace(/\s*[(\[](correct|right|answer|সঠিক)[)\]]\s*$|\s*[✓✔*]\s*$/i, '') } if (ok) q.a = q.o.length; q.o.push(t.trim()); continue }
    if (m = QLINE.exec(l)) { qs.push(q = { q: m[1].trim(), o: [], a: -1, no: +(l.match(/[0-9]{1,3}/) || [qs.length + 1])[0] }); continue }
    if (/^\s*answers?\s*(key)?\s*:?\s*$/i.test(l)) { q = null; continue }
    if (q) { if (q.o.length) q.o[q.o.length - 1] += ' ' + l; else q.q += ' ' + l }
  }
  for (const [n, a] of key) { const x = qs.find(q => q.no == n); if (x) x.a = a }
  return qs.filter(q => q.o.length >= 2).map(q => ({ q: q.q.slice(0, 500), o: q.o.slice(0, 6).map(o => o.slice(0, 200)), a: q.a >= 0 && q.a < Math.min(6, q.o.length) ? q.a : -1 }));
}
