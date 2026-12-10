// Assigns a permanent id to every question and writes assets/data/ids.json.
// The ids never change: progress and backup codes refer to them, so question text can be fixed later
// without shifting anyone's right/wrong answers. New questions get new ids appended at the end.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dataDir = join(root, 'assets', 'data');
const PREFIX = { quran: 'q', seerah: 's', prophets: 'p', worship: 'w', caliphs: 'c', hadith: 'h', mustknow: 'm' };
const index = JSON.parse(readFileSync(join(dataDir, 'index.json'), 'utf8'));
const outPath = join(dataDir, 'ids.json');
const old = existsSync(outPath) ? JSON.parse(readFileSync(outPath, 'utf8')) : {};
const ids = {};

for (const [door, count] of Object.entries(index)) {
    const rows = JSON.parse(readFileSync(join(dataDir, door + '.json'), 'utf8'));
    if (!Array.isArray(rows) || rows.length !== count) throw new Error(`${door}: ${rows.length} rows but index says ${count}`);
    const prev = Array.isArray(old[door]) ? old[door] : [];
    const list = rows.map((_, i) => prev[i] || PREFIX[door] + i.toString(36).padStart(3, '0'));
    if (new Set(list).size !== list.length) throw new Error(`${door}: duplicate ids`);
    ids[door] = list;
}
writeFileSync(outPath, JSON.stringify(ids));
console.log('wrote', outPath, 'questions:', Object.values(ids).reduce((a, l) => a + l.length, 0));
