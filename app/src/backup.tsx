import React, { useState } from 'react';

// Progress model: per door a sparse map of questionId -> '1' (right) or '2' (wrong).
export type PMap = Record<string, '1' | '2'>;
export type DoorIds = { id: string; ids: string[] };

const MAX_CODE_LEN = 20000;
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const chk = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 65521; return h.toString(16).padStart(4, '0'); };
const chk2 = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };

// 2 bits per question, four questions per byte, then base64. Keeps the code near 1700 characters for the whole bank.
function pack(states: number[]): string {
    const bytes: number[] = [];
    for (let i = 0; i < states.length; i += 4) bytes.push(((states[i] || 0) << 6) | ((states[i + 1] || 0) << 4) | ((states[i + 2] || 0) << 2) | (states[i + 3] || 0));
    let s = '';
    for (let i = 0; i < bytes.length; i += 3) {
        const b0 = bytes[i], b1 = i + 1 < bytes.length ? bytes[i + 1] : -1, b2 = i + 2 < bytes.length ? bytes[i + 2] : -1;
        s += B64[b0 >> 2];
        s += B64[((b0 & 3) << 4) | (b1 < 0 ? 0 : b1 >> 4)];
        if (b1 < 0) break;
        s += B64[((b1 & 15) << 2) | (b2 < 0 ? 0 : b2 >> 6)];
        if (b2 < 0) break;
        s += B64[b2 & 63];
    }
    return s;
}
function unpack(s: string, n: number): number[] {
    const bytes: number[] = [];
    for (let i = 0; i < s.length; i += 4) {
        const c0 = B64.indexOf(s[i]), c1 = B64.indexOf(s[i + 1]), c2 = B64.indexOf(s[i + 2]), c3 = B64.indexOf(s[i + 3]);
        if (c0 < 0) break;
        bytes.push((c0 << 2) | ((c1 < 0 ? 0 : c1) >> 4));
        if (c1 >= 0 && c2 >= 0) bytes.push(((c1 & 15) << 4) | (c2 >> 2));
        if (c2 >= 0 && c3 >= 0) bytes.push(((c2 & 3) << 6) | c3);
    }
    const out: number[] = [];
    for (let i = 0; i < bytes.length && out.length < n; i++) out.push((bytes[i] >> 6) & 3, (bytes[i] >> 4) & 3, (bytes[i] >> 2) & 3, bytes[i] & 3);
    return out.slice(0, n);
}

export function makeCode(doors: DoorIds[], P: Record<string, PMap>, version: string): string {
    const parts: string[] = [];
    doors.forEach((d) => {
        const m = P[d.id] || {};
        const states = d.ids.map((qid) => { const v = m[qid]; return v === '1' ? 1 : v === '2' ? 2 : 0; });
        // A door with nothing answered adds ~200 characters and carries no progress: leave it out.
        if (states.every((s) => s === 0)) return;
        parts.push(d.id + ':' + pack(states));
    });
    if (parts.length === 0) return '';
    const body = parts.join(';');
    return 'NQ3.' + version + '.' + body + '.' + chk2(version + body);
}

const isPMap = (v: any) => !!v && typeof v === 'object' && !Array.isArray(v);

export function parseCode(raw: string, doors: DoorIds[]): { maps: Record<string, PMap>; version: string } | string {
    const t = raw.replace(/\s+/g, '');
    if (t.length > MAX_CODE_LEN) return 'الكود أطول من اللازم. تأكد أنك نسخته كاملًا من غير أي زيادة.';
    const byId: Record<string, string[]> = {};
    doors.forEach((d) => { byId[d.id] = d.ids; });

    // Current format: NQ3.<version>.<door:base64;...>.<checksum>
    const m3 = /^NQ3\.([0-9A-Za-z._-]{1,16})\.([a-z]+:[A-Za-z0-9+/]*(?:;[a-z]+:[A-Za-z0-9+/]*)*)\.([0-9a-f]{8})$/.exec(t);
    if (m3) {
        if (chk2(m3[1] + m3[2]) !== m3[3]) return 'الكود ناقص أو متغير. انسخه مرة أخرى كاملًا.';
        const maps: Record<string, PMap> = {};
        m3[2].split(';').forEach((part) => {
            const k = part.indexOf(':');
            if (k < 0) return;
            const door = part.slice(0, k), ids = byId[door];
            if (!ids) return;
            const states = unpack(part.slice(k + 1), ids.length);
            const m: PMap = {};
            for (let i = 0; i < ids.length; i++) { const s = states[i]; if (s === 1) m[ids[i]] = '1'; else if (s === 2) m[ids[i]] = '2'; }
            if (Object.keys(m).length) maps[door] = m;
        });
        if (Object.keys(maps).length === 0) return 'الكود مش فيه تقدم محفوظ.';
        return { maps, version: m3[1] };
    }

    // Older formats: NQ1/NQ2 carry one character per question in the old file order.
    const m2 = /^NQ([12])\.([a-z]+:[abc0-9]*(?:;[a-z]+:[abc0-9]*)*)\.([0-9a-f]{4,8})$/.exec(t);
    if (m2) {
        const good = m2[1] === '1' ? chk(m2[2]) === m2[3] : chk2(m2[2]) === m2[3];
        if (!good) return 'الكود ناقص أو متغير. انسخه مرة أخرى كاملًا.';
        const maps: Record<string, PMap> = {};
        m2[2].split(';').forEach((part) => {
            const k = part.indexOf(':');
            if (k < 0) return;
            const door = part.slice(0, k), ids = byId[door];
            if (!ids) return;
            const p = part.slice(k + 1).replace(/([abc])(\d{1,7})/g, (_x: string, ch: string, n: string) => { const c = '012'[('abc'.indexOf(ch))] || '0'; return c.repeat(Math.min(+n, 5000)); });
            const m: PMap = {};
            for (let i = 0; i < p.length && i < ids.length; i++) { if (p[i] === '1') m[ids[i]] = '1'; else if (p[i] === '2') m[ids[i]] = '2'; }
            if (Object.keys(m).length) maps[door] = m;
        });
        if (Object.keys(maps).length === 0) return 'الكود مش فيه تقدم محفوظ.';
        return { maps, version: 'NQ' + m2[1] };
    }

    return 'الكود غير صحيح. انسخه كاملًا من أوله (يبدأ بـ NQ3) إلى آخره.';
}

export function Backup({ doors, names, P, apply, Copy, version }: { doors: DoorIds[]; names: Record<string, string>; P: Record<string, PMap>; apply: (m: Record<string, PMap>) => void; Copy: React.ComponentType<any>; version: string }) {
    const [code, setCode] = useState('');
    const [paste, setPaste] = useState('');
    const [msg, setMsg] = useState('');
    const [ask, setAsk] = useState<{ maps: Record<string, PMap>; version: string } | null>(null);
    const done = (m: PMap) => Object.keys(m).length;
    const build = () => { const c = makeCode(doors, P, version); setCode(c); setMsg(c ? '' : 'مفيش تقدم محفوظ تنسخه لسه. جاوب على أسئلة الأول.'); };
    const check = () => {
        const r = parseCode(paste, doors);
        if (typeof r === 'string') { setMsg(r); setAsk(null); return; }
        setMsg(''); setAsk(r);
    };
    const confirm = () => {
        if (!ask) return;
        apply(ask.maps);
        const total = Object.values(ask.maps).reduce((a, m) => a + done(m), 0);
        setMsg(`تمت الاستعادة: ${total} سؤالًا مُجابًا في ${Object.keys(ask.maps).length} أبواب.`);
        setAsk(null); setPaste(''); setCode('');
    };
    return <>
        <button type="button" className="qz-btn qz-primary" onClick={build}>إنشاء كود النسخة الاحتياطية</button>
        {code && <div className="qz-bk">
            <p className="qz-msg">انسخ هذا الكود واحفظه (في ملاحظات أو رسالة لنفسك). بعد إعادة تثبيت التطبيق الصقه هنا في خانة الاستعادة.</p>
            <textarea className="qz-ta" readOnly value={code} rows={4} dir="ltr" onFocus={(e) => e.currentTarget.select()} />
            <Copy text={code} label="نسخ الكود" />
        </div>}
        <p className="qz-msg">لاستعادة تقدمك: الصق الكود هنا.</p>
        <textarea className="qz-ta" value={paste} rows={4} dir="ltr" placeholder="NQ3...." onChange={(e) => { setPaste(e.target.value); setAsk(null); setMsg(''); }} />
        {!ask ? <button type="button" className="qz-btn" disabled={!paste.trim()} onClick={check}>استعادة التقدم من الكود</button>
            : <div className="qz-bk">
                <p className="qz-msg">الكود سليم{ask.version !== version ? ` (من نسخة ${ask.version}، ونسختك ${version})` : ''} ويحتوي على: {doors.filter((d) => ask.maps[d.id]).map((d) => `${names[d.id]} (${done(ask.maps[d.id])})`).join('، ')}. سيحل محل تقدمك الحالي في هذه الأبواب. متأكد؟</p>
                <button type="button" className="qz-btn qz-primary" onClick={confirm}>نعم، استعد التقدم</button>
                <button type="button" className="qz-btn" onClick={() => setAsk(null)}>إلغاء</button>
            </div>}
        {msg && <p className="qz-msg"><strong>{msg}</strong></p>}
    </>;
}
