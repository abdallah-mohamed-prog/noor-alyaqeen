// Build-time checks for the question bank. Fails loudly so a broken data file never ships.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = join(root, 'assets', 'data');
const index = JSON.parse(readFileSync(join(dataDir, 'index.json'), 'utf8'));
const ids = JSON.parse(readFileSync(join(dataDir, 'ids.json'), 'utf8'));
const norm = (s) => String(s).replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u200C-\u200F]/g, '').replace(/\s+/g, ' ').trim();
const BANNED_Q = ['حسب هذا المصدر', 'بحسب هذا المصدر', 'ذكره المصدر', 'من الكتاب', 'حسب الكتاب', 'في ختام الدرس', 'الآية الأخرى', 'النسخة الأخرى'];
const BANNED_OPT = ['صحيحة تمامًا', 'غير صحيحة تمامًا'];
let problems = 0;
const bad = (msg) => { problems++; if (problems <= 60) console.log('  ✗', msg); };

for (const [door, count] of Object.entries(index)) {
    const rows = JSON.parse(readFileSync(join(dataDir, door + '.json'), 'utf8'));
    if (!Array.isArray(rows)) { bad(`${door}: not an array`); continue; }
    if (rows.length !== count) bad(`${door}: ${rows.length} rows, index.json says ${count}`);
    if (!Array.isArray(ids[door]) || ids[door].length !== rows.length) bad(`${door}: ids.json length ${ids[door] && ids[door].length} != ${rows.length}`);
    const seenQ = new Map();
    rows.forEach((r, i) => {
        const tag = `${door}#${i + 1}`;
        if (!Array.isArray(r) || r.length < 5) return bad(`${tag}: row is not a 5-element array`);
        const [q, a, w, note, src] = r;
        if (typeof q !== 'string' || !q.trim()) bad(`${tag}: empty question`);
        if (typeof a !== 'string' || !a.trim()) bad(`${tag}: empty answer`);
        if (!Array.isArray(w) || w.length !== 3) bad(`${tag}: needs exactly 3 distractors`);
        else {
            if (w.some((x) => typeof x !== 'string' || !x.trim())) bad(`${tag}: empty distractor`);
            if (new Set(w.map(norm)).size !== 3) bad(`${tag}: duplicate distractors`);
            if (w.map(norm).includes(norm(a))) bad(`${tag}: distractor repeats the answer`);
        }
        if (typeof note !== 'string' || !note.trim()) bad(`${tag}: empty note`);
        if (typeof src !== 'string' || !src.trim()) bad(`${tag}: empty source`);
        for (const b of BANNED_Q) if (String(q).includes(b)) bad(`${tag}: question contains "${b}"`);
        for (const b of BANNED_OPT) if ([a, ...(w || [])].some((x) => String(x).includes(b))) bad(`${tag}: option contains "${b}"`);
        const withOnly = [a, ...(w || [])].filter((x) => /(^|\s)فقط(\s|$)/.test(String(x)));
        if (withOnly.length === 1 && withOnly[0] === a) bad(`${tag}: only the correct option says "فقط"`);
        const k = norm(q);
        if (seenQ.has(k)) bad(`${tag}: duplicate question text of ${seenQ.get(k)}`);
        else seenQ.set(k, tag);
    });
}
console.log(problems === 0 ? `OK: ${Object.values(index).reduce((a, b) => a + b, 0)} questions checked` : `${problems} problem(s) found`);
process.exit(problems === 0 ? 0 : 1);
