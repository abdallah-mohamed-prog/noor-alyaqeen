import React, { useState } from 'react';

const A = 'abc';
const MAX_CODE_LEN = 20000;
const MAX_RUN = 5000;
const rle = (s: string) => { s = s.replace(/0+$/, ''); let o = ''; for (let i = 0; i < s.length;) { let j = i; while (j < s.length && s[j] === s[i]) j++; o += A[+s[i]] + (j - i); i = j; } return o; };
const unrle = (s: string) => { let o = ''; const re = /([abc])(\d{1,7})/g; let m: RegExpExecArray | null; while ((m = re.exec(s))) { const n = Math.min(+m[2], MAX_RUN); if (n > 0) o += String(A.indexOf(m[1])).repeat(n); if (o.length >= MAX_CODE_LEN) break; } return o; };
const chk = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 65521; return h.toString(16).padStart(4, '0'); };
const chk2 = (s: string) => { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
const trim = (p: string, n?: number) => (n && n > 0 ? p.slice(0, n) : p);

export function makeCode(ids: string[], P: Record<string, string>, lens?: Record<string, number>): string {
    const body = ids.map((id) => id + ':' + rle(trim(P[id] || '', lens && lens[id]))).join(';');
    return 'NQ2.' + body + '.' + chk2(body);
}
export function parseCode(raw: string, ids: string[], lens?: Record<string, number>): Record<string, string> | string {
    const t = raw.replace(/\s+/g, '');
    if (t.length > MAX_CODE_LEN) return 'الكود أطول من اللازم. تأكد أنك نسخته كاملًا من غير أي زيادة.';
    const m = /^NQ([12])\.([a-z]+:[abc0-9]*(?:;[a-z]+:[abc0-9]*)*)\.([0-9a-f]{4,8})$/.exec(t);
    if (!m) return 'الكود غير صحيح. انسخه كاملًا من أوله (يبدأ بـ NQ1 أو NQ2) إلى آخره.';
    const good = m[1] === '1' ? chk(m[2]) === m[3] : chk2(m[2]) === m[3];
    if (!good) return 'الكود ناقص أو متغير. انسخه مرة أخرى كاملًا.';
    const out: Record<string, string> = {};
    m[2].split(';').forEach((part) => {
        const k = part.indexOf(':');
        if (k < 0) return;
        const id = part.slice(0, k);
        if (ids.indexOf(id) < 0) return;
        const p = trim(unrle(part.slice(k + 1)), lens && lens[id]);
        if (p) out[id] = p;
    });
    if (Object.keys(out).length === 0) return 'الكود مش فيه تقدم محفوظ.';
    return out;
}

export function Backup({ ids, names, P, S, Copy, lens }: { ids: string[]; names: Record<string, string>; P: Record<string, string>; S: Record<string, (v: string) => void>; Copy: React.ComponentType<any>; lens?: Record<string, number> | null }) {
    const [code, setCode] = useState('');
    const [paste, setPaste] = useState('');
    const [msg, setMsg] = useState('');
    const [ask, setAsk] = useState<Record<string, string> | null>(null);
    const done = (p: string) => { let n = 0; for (const ch of p) if (ch !== '0') n++; return n; };
    const apply = () => { if (!ask) return; ids.forEach((id) => { if (id in ask) S[id](ask[id]); }); const total = Object.values(ask).reduce((a, p) => a + done(p), 0); setMsg(`تمت الاستعادة: ${total} سؤالًا مُجابًا في ${Object.keys(ask).length} أبواب.`); setAsk(null); setPaste(''); };
    const check = () => { const r = parseCode(paste, ids, lens || undefined); if (typeof r === 'string') { setMsg(r); setAsk(null); } else { setMsg(''); setAsk(r); } };
    return <>
        <button type="button" className="qz-btn qz-primary" onClick={() => setCode(makeCode(ids, P, lens || undefined))}>إنشاء كود النسخة الاحتياطية</button>
        {code && <div className="qz-bk">
            <p className="qz-msg">انسخ هذا الكود واحفظه (في ملاحظات أو رسالة لنفسك). بعد إعادة تثبيت التطبيق الصقه هنا في خانة الاستعادة.</p>
            <textarea className="qz-ta" readOnly value={code} rows={4} dir="ltr" onFocus={(e) => e.currentTarget.select()} />
            <Copy text={code} label="نسخ الكود" />
        </div>}
        <p className="qz-msg">لاستعادة تقدمك: الصق الكود هنا.</p>
        <textarea className="qz-ta" value={paste} rows={4} dir="ltr" placeholder="NQ2...." onChange={(e) => { setPaste(e.target.value); setAsk(null); setMsg(''); }} />
        {!ask ? <button type="button" className="qz-btn" disabled={!paste.trim()} onClick={check}>استعادة التقدم من الكود</button>
            : <div className="qz-bk"><p className="qz-msg">الكود سليم ويحتوي على: {ids.filter((id) => id in ask).map((id) => `${names[id]} (${done(ask[id])})`).join('، ')}. سيحل محل تقدمك الحالي في هذه الأبواب. متأكد؟</p>
                <button type="button" className="qz-btn qz-primary" onClick={apply}>نعم، استعد التقدم</button>
                <button type="button" className="qz-btn" onClick={() => setAsk(null)}>إلغاء</button></div>}
        {msg && <p className="qz-msg"><strong>{msg}</strong></p>}
    </>;
}
