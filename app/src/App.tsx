import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Closing, FileCard, Group, Header, CopyButton, lsGet, lsSet } from './shim';
import { Backup, PMap } from './backup';
import { DOORS } from './doors';

export const VERSION = '1.11.2';
type Item = { q: string; a: string; w: string[]; note: string; src: string };
type Rec = { m: number; d: number };
type Store = { p: Record<string, PMap>; sh: Record<string, Rec> };

const LISTS: Record<string, Item[]> = {};
const pending: Record<string, Promise<void>> = {};
const LOADED: string[] = [];
const MAX_CACHED_DOORS = 3;
const touch = (id: string) => { const at = LOADED.indexOf(id); if (at >= 0) LOADED.splice(at, 1); LOADED.push(id); while (LOADED.length > MAX_CACHED_DOORS) { const old = LOADED.shift() as string; if (old !== id) { delete LISTS[old]; delete pending[old]; } } };
const isItem = (r: any) => Array.isArray(r) && typeof r[0] === 'string' && r[0] !== '' && typeof r[1] === 'string' && r[1] !== '' && Array.isArray(r[2]) && r[2].length > 0 && r[2].every((x: any) => typeof x === 'string' && x !== '') && r[2].indexOf(r[1]) < 0;
const loadDoor = (id: string, expected?: number): Promise<void> => {
    if (LISTS[id]) { touch(id); return Promise.resolve(); }
    if (!pending[id]) pending[id] = fetch('data/' + id + '.json')
        .then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then((rows: any) => {
            if (!Array.isArray(rows) || rows.length === 0) throw new Error('bad data');
            // The question count must match the id list the progress store uses, or a mixed-version update
            // would pair ids with the wrong questions (or run off the end of the list).
            if (expected && rows.length !== expected) throw new Error('count ' + rows.length + ' != ' + expected);
            const clean = rows.filter(isItem);
            if (clean.length !== rows.length) throw new Error('bad rows');
            LISTS[id] = clean.map((r: any) => ({ q: String(r[0]), a: String(r[1]), w: r[2].map(String), note: String(r[3] ?? ''), src: String(r[4] ?? '') }));
            touch(id);
            delete pending[id];
        })
        .catch((e) => { delete pending[id]; throw e; });
    return pending[id];
};

const shuffle = <T,>(a: T[]): T[] => { const r = a.slice(); for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
const pct = (a: number, n: number) => (n > 0 ? Math.max(0, Math.min(100, Math.round((a / n) * 100))) : 0);
const countMap = (m: PMap, ids: string[]) => { let c = 0, w = 0; for (let i = 0; i < ids.length; i++) { const v = m[ids[i]]; if (v === '1') c++; else if (v === '2') w++; } return { c, w, left: ids.length - c - w }; };
const stateOf = (m: PMap, id: string) => (m[id] === '1' ? '1' : m[id] === '2' ? '2' : '0');

// Quranic (Uthmani) marks: text that carries them is shown in the embedded Amiri Quran font.
const AYAH = /[\u0670\u0671\u0653\u0654\u0655\u06D6-\u06ED]/;
const rich = (s: string): React.ReactNode => (s && AYAH.test(s) ? <span className="qz-ayah">{s}</span> : s);

const MILESTONES = [10, 25, 50, 100, 250, 500, 1000];
const TIER = (m: number) => m >= 1000 ? { n: 'زمرد', c: '#2e9e5b' } : m >= 250 ? { n: 'ذهبي', c: '#d4a017' } : m >= 50 ? { n: 'فضي', c: '#8d99a6' } : { n: 'برونزي', c: '#b0713a' };
type Shield = { key: string; label: string; sub: string; color: string; num: string };
function shieldsFor(id: string, name: string, m: PMap, ids: string[], rec: Rec): { all: Shield[]; earned: Set<string> } {
    const n = ids.length, { c, left } = countMap(m, ids), all: Shield[] = [], earned = new Set<string>();
    if (n === 0) return { all, earned }; // an empty door can earn nothing, so it adds no shields to the totals
    MILESTONES.filter((x) => x <= n).forEach((x) => { const t = TIER(x); const s = { key: `${id}-${x}`, label: `${x} إجابة صحيحة`, sub: `${name} - ${t.n}`, color: t.c, num: String(x) }; all.push(s); if (c >= x || rec.m >= x) earned.add(s.key); });
    const done = { key: `${id}-done`, label: 'إتمام الباب', sub: name, color: '#73a89a', num: '★' }; all.push(done);
    if ((n > 0 && left === 0) || rec.d) earned.add(done.key);
    return { all, earned };
}
function nextRec(rec: Rec, c: number, left: number, n: number): Rec {
    let m = rec.m;
    MILESTONES.forEach((x) => { if (c >= x && x > m) m = x; });
    return { m, d: rec.d || (n > 0 && left === 0) ? 1 : 0 };
}
function ShieldIcon({ s, on }: { s: Shield; on: boolean }) {
    return <div className={'qz-shield' + (on ? '' : ' qz-off')}>
        <svg viewBox="0 0 64 76" width="52" height="62" aria-hidden="true"><path d="M32 3 L59 13 V37 C59 54 47 66 32 73 C17 66 5 54 5 37 V13 Z" fill={on ? s.color : '#e5e3e4'} stroke={on ? '#251f21' : '#c0bebf'} strokeWidth="2" /><text x="32" y="46" textAnchor="middle" fontSize={s.num.length > 3 ? 17 : 22} fontWeight="700" fill={on ? '#fff' : '#a8a5a6'}>{s.num}</text></svg>
        <b>{s.label}</b><small>{s.sub}</small>
    </div>;
}

type Mode = 'next' | 'rand' | 'exam' | 'wrong';
const ICON: Record<string, string> = { quran: '📖', seerah: '🕌', prophets: '🌙', worship: '🧎', caliphs: '👑', hadith: '📜', mustknow: '📚' };
const PRAISE = (s: number, n: number) => n === 0 ? '' : s / n >= 0.9 ? 'ما شاء الله، ممتاز!' : s / n >= 0.7 ? 'جيد جدًا، استمر.' : s / n >= 0.5 ? 'جيد، وراجع أخطاءك بالأسفل.' : 'لا بأس، المراجعة تثبّت المعلومة.';
const MODE_LABEL: Record<Mode, string> = { next: 'متابعة', rand: 'تدريب عشوائي', exam: 'اختبار', wrong: 'مراجعة أخطائي' };

function Play({ id, name, mode, ids, prog, rec, setProg, onExit, onAgain }: { id: string; name: string; mode: Mode; ids: string[]; prog: PMap; rec: Rec; setProg: (v: PMap) => void; onExit: () => void; onAgain: () => void }) {
    const list = LISTS[id], n = ids.length;
    const [startEarned] = useState<Set<string>>(() => shieldsFor(id, name, prog, ids, rec).earned);
    const [picks] = useState<number[]>(() => {
        const all = ids.map((_, i) => i);
        if (mode === 'next') return shuffle(all.filter((i) => stateOf(prog, ids[i]) === '0')).slice(0, 10);
        if (mode === 'wrong') return shuffle(all.filter((i) => stateOf(prog, ids[i]) === '2')).slice(0, 10);
        return shuffle(all).slice(0, mode === 'exam' ? 30 : 10);
    });
    const [k, setK] = useState(0);
    const [score, setScore] = useState(0);
    const [pick, setPick] = useState<string | null>(null);
    const [wrongIds, setWrongIds] = useState<number[]>([]);
    const progRef = useRef(prog);
    useEffect(() => { progRef.current = prog; }, [prog]);
    const cur = picks[k] !== undefined ? list[picks[k]] : undefined;
    const opts = useMemo(() => (cur ? shuffle([cur.a, ...cur.w]) : []), [cur]);
    const answer = (o: string) => {
        if (!cur || pick !== null) return;
        const ok = o === cur.a, idx = picks[k], qid = ids[idx];
        setPick(o);
        if (ok) setScore((s) => s + 1);
        else setWrongIds((w) => (w.indexOf(idx) >= 0 ? w : [...w, idx]));
        const next: PMap = { ...progRef.current };
        next[qid] = ok ? '1' : '2';
        progRef.current = next;
        setProg(next);
    };
    const answered = pick !== null;
    const expRef = useRef<HTMLDivElement>(null);
    useEffect(() => { if (answered && expRef.current) expRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }, [answered]);
    if (picks.length === 0) {
        return <Group label={name} heading>
            <p className="qz-msg">{mode === 'wrong' ? 'مفيش أسئلة خاطئة متبقية في هذا الباب، راجعتها كلها. ما شاء الله.' : 'مفيش أسئلة متاحة في هذا الباب حاليًا.'}</p>
            <button type="button" className="qz-btn qz-primary" onClick={onExit}>رجوع إلى قائمة الباب</button>
        </Group>;
    }
    if (k >= picks.length) {
        const c = countMap(prog, ids);
        const d = shieldsFor(id, name, prog, ids, rec);
        const fresh = d.all.filter((s) => d.earned.has(s.key) && !startEarned.has(s.key));
        return <Group label={name} heading>
            <div className="qz-score">{score} من {picks.length}</div>
            <p className="qz-msg"><strong>{PRAISE(score, picks.length)}</strong></p>
            <p className="qz-msg">تقدمك في الباب: {c.c + c.w} من {n} سؤال، الصحيح {c.c}</p>
            {fresh.length > 0 && <div className="qz-new"><strong>🏅 حصلت على {fresh.length > 1 ? 'دروع جديدة' : 'درع جديد'}</strong><div className="qz-shields">{fresh.map((s) => <ShieldIcon key={s.key} s={s} on />)}</div><p className="qz-msg">أضيفت إلى ملفك الشخصي.</p></div>}
            {wrongIds.length > 0 && <><h3 className="qz-h">راجع أخطاءك</h3>{wrongIds.map((i) => <div className="qz-rev" key={i}><p className="qz-q2">{rich(list[i].q)}</p><strong>الصواب: {rich(list[i].a)}</strong><div>{rich(list[i].note)}</div><div className="qz-src">المصدر: {list[i].src}</div></div>)}</>}
            <button type="button" className="qz-btn qz-primary" onClick={onAgain}>{mode === 'next' && c.left > 0 ? 'تابع 10 أسئلة أخرى' : 'جولة جديدة'}</button>
            <button type="button" className="qz-btn" onClick={onExit}>قائمة الباب</button>
        </Group>;
    }
    return <Group label={`${MODE_LABEL[mode]} - ${name}`} heading>
        <button type="button" className="qz-btn qz-exit" onClick={onExit}>✕ خروج (تقدمك محفوظ)</button>
        <div className="qz-top"><span>السؤال {k + 1} من {picks.length}</span><span>الصحيح: {score}</span></div>
        <div className="qz-bar"><i style={{ width: `${(k / picks.length) * 100}%` }} /></div>
        <p className="qz-q">{rich(cur!.q)}</p>
        <div className="qz-opts">
            {opts.map((o, oi) => { const cls = !answered ? '' : o === cur!.a ? ' qz-ok' : o === pick ? ' qz-bad' : ''; return <button key={`${k}-${oi}-${o}`} type="button" disabled={answered} className={'qz-btn qz-opt' + cls} onClick={() => answer(o)}>{rich(o)}</button>; })}
        </div>
        {answered && <div className={'qz-exp ' + (pick === cur!.a ? 'qz-exp-ok' : 'qz-exp-bad')} ref={expRef}><strong>{pick === cur!.a ? 'إجابة صحيحة. ' : `إجابة خاطئة. الصواب: ${cur!.a}. `}</strong>{rich(cur!.note)}<div className="qz-src">المصدر: {cur!.src}</div></div>}
        {answered && <button type="button" className="qz-btn qz-primary qz-next" onClick={() => { setK(k + 1); setPick(null); window.scrollTo({ top: 0 }); }}>{k + 1 === picks.length ? 'عرض النتيجة' : 'السؤال التالي'}</button>}
        <button type="button" className="qz-btn qz-out" onClick={onExit}>✕ خروج إلى قائمة الباب</button>
    </Group>;
}

export function App() {
    const [meta, setMeta] = useState<{ counts: Record<string, number>; ids: Record<string, string[]> } | null>(null);
    const [store, setStore] = useState<Store | null>(null);
    const [fatal, setFatal] = useState('');
    const [msg, setMsg] = useState('');
    const [door, setDoor] = useState<string | null>(null);
    const [play, setPlay] = useState<{ mode: Mode; round: number } | null>(null);
    const [confirmReset, setConfirmReset] = useState(false);
    const [showAll, setShowAll] = useState(false);
    const [bye, setBye] = useState(false);
    const [busy, setBusy] = useState(false);
    const [err, setErr] = useState('');
    const reqRef = useRef(0);
    const depthRef = useRef(0);
    const doorRef = useRef<string | null>(null);
    const playRef = useRef<{ mode: Mode; round: number } | null>(null);
    doorRef.current = door;
    playRef.current = play;

    useEffect(() => {
        let dead = false;
        const get = (u: string) => fetch(u).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
        Promise.all([get('data/index.json'), get('data/ids.json').catch(() => null)]).then(([j, k]: any[]) => {
            if (dead) return;
            const counts: Record<string, number> = {};
            DOORS.forEach((x) => { const v = Number(j && j[x.id]); counts[x.id] = Number.isFinite(v) && v > 0 ? Math.floor(v) : 0; });
            if (!DOORS.some((x) => counts[x.id] > 0)) throw new Error('empty');
            const ids: Record<string, string[]> = {};
            DOORS.forEach((x) => {
                const arr = k && Array.isArray(k[x.id]) ? k[x.id] : null;
                ids[x.id] = arr && arr.length === counts[x.id] && arr.every((s: any) => typeof s === 'string') ? arr : Array.from({ length: counts[x.id] }, (_, i) => x.id + '-' + i);
            });
            setMeta({ counts, ids });
        }).catch(() => { if (!dead) setFatal('تعذر تحميل فهرس الأسئلة. أعد فتح التطبيق، ولو المشكلة استمرت أعد تثبيته.'); });
        return () => { dead = true; };
    }, []);

    // Progress store: one sparse map of questionId -> '1'/'2' per door, plus append-only earned shields.
    useEffect(() => {
        if (!meta) return;
        const s: Store = { p: {}, sh: {} };
        DOORS.forEach((d) => {
            const ids = meta.ids[d.id];
            let m: PMap = {};
            const parsed = (() => { const raw = lsGet('p2.' + d.id); if (raw === null) return null; try { return JSON.parse(raw); } catch { return undefined; } })();
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                Object.keys(parsed).forEach((k) => { if (parsed[k] === '1' || parsed[k] === '2') m[k] = parsed[k]; });
            } else {
                if (parsed === undefined) lsSet('p2.' + d.id + '.bak', lsGet('p2.' + d.id) || '');
                const old = lsGet('p-' + d.id + '.v1');
                if (old !== null) {
                    let legacy: any = null;
                    try { legacy = JSON.parse(old); } catch { legacy = null; }
                    if (typeof legacy === 'string' && /^[012]*$/.test(legacy)) {
                        for (let i = 0; i < legacy.length && i < ids.length; i++) if (legacy[i] === '1' || legacy[i] === '2') m[ids[i]] = legacy[i];
                        lsSet('p2.' + d.id, JSON.stringify(m));
                    }
                }
            }
            s.p[d.id] = m;
            let rec: Rec = { m: 0, d: 0 };
            const rawSh = lsGet('sh.' + d.id);
            if (rawSh !== null) { try { const o = JSON.parse(rawSh); if (o && typeof o.m === 'number') rec = { m: o.m, d: o.d ? 1 : 0 }; } catch { /* ignore */ } }
            // Recompute the record from the saved answers every time the app opens, so a stale or missing
            // sh.<door> value can never take away a shield the saved progress has already earned.
            const loaded = countMap(m, ids);
            const recomputed = nextRec(rec, loaded.c, loaded.left, ids.length);
            if (recomputed.m !== rec.m || recomputed.d !== rec.d) { rec = recomputed; lsSet('sh.' + d.id, JSON.stringify(rec)); }
            s.sh[d.id] = rec;
        });
        setStore(s);
    }, [meta]);

    const saveDoor = (d: string, m: PMap) => {
        if (!lsSet('p2.' + d, JSON.stringify(m))) setMsg('تعذر حفظ التقدم على هذا المتصفح. وفّر مساحة أو افتح التطبيق من المتصفح.');
    };
    const setProg = (d: string, m: PMap) => {
        setStore((prev) => {
            if (!prev) return prev;
            const ids = meta!.ids[d];
            const { c, left } = countMap(m, ids);
            const rec = nextRec(prev.sh[d] || { m: 0, d: 0 }, c, left, ids.length);
            saveDoor(d, m);
            if (rec.m !== (prev.sh[d] || { m: 0 }).m || rec.d !== (prev.sh[d] || { d: 0 }).d) lsSet('sh.' + d, JSON.stringify(rec));
            return { p: { ...prev.p, [d]: m }, sh: { ...prev.sh, [d]: rec } };
        });
    };
    const resetDoor = (d: string) => {
        saveDoor(d, {});
        lsSet('sh.' + d, JSON.stringify({ m: 0, d: 0 }));
        setStore((prev) => (prev ? { p: { ...prev.p, [d]: {} }, sh: { ...prev.sh, [d]: { m: 0, d: 0 } } } : prev));
    };
    const applyRestore = (maps: Record<string, PMap>) => {
        setStore((prev) => {
            if (!prev) return prev;
            const p = { ...prev.p }, sh = { ...prev.sh };
            Object.keys(maps).forEach((d) => {
                const ids = meta!.ids[d];
                if (!ids) return;
                const clean: PMap = {};
                ids.forEach((qid) => { const v = maps[d][qid]; if (v === '1' || v === '2') clean[qid] = v; });
                p[d] = clean; saveDoor(d, clean);
                const { c, left } = countMap(clean, ids);
                sh[d] = nextRec(prev.sh[d] || { m: 0, d: 0 }, c, left, ids.length);
                lsSet('sh.' + d, JSON.stringify(sh[d]));
            });
            return { p, sh };
        });
    };

    // Back button / Android back: one history entry per level so it returns instead of closing the app.
    const pushLevel = () => { try { history.pushState({ n: depthRef.current + 1 }, ''); depthRef.current++; } catch { /* ignore */ } };
    const backLevel = () => { if (depthRef.current > 0) { try { history.back(); return; } catch { /* ignore */ } } setPlay(null); setDoor(null); };
    useEffect(() => {
        const onPop = () => {
            depthRef.current = Math.max(0, depthRef.current - 1);
            reqRef.current++;
            if (playRef.current) { setPlay(null); setErr(''); setBusy(false); return; }
            if (doorRef.current) { setDoor(null); setConfirmReset(false); setErr(''); setBusy(false); }
        };
        window.addEventListener('popstate', onPop);
        return () => window.removeEventListener('popstate', onPop);
    }, []);

    if (!meta || !store) return <FileCard lang="ar" dir="rtl"><Header title="نور اليقين" fact={fatal || 'جارٍ التحميل...'} intro="" /></FileCard>;

    const quit = () => { const w: any = window; try { if (w.Android && w.Android.exitApp) { w.Android.exitApp(); return; } } catch { /* ignore */ } try { w.close(); } catch { /* ignore */ } setBye(true); };
    const total = DOORS.reduce((a, d) => a + (meta.counts[d.id] || 0), 0);
    const allShields = DOORS.map((d) => shieldsFor(d.id, d.name.replace('باب ', ''), store.p[d.id] || {}, meta.ids[d.id], store.sh[d.id] || { m: 0, d: 0 }));
    const earnedCount = allShields.reduce((a, s) => a + s.earned.size, 0), shieldTotal = allShields.reduce((a, s) => a + s.all.length, 0);
    const d = door ? DOORS.find((x) => x.id === door)! : null;

    let body: React.ReactNode;
    if (d && play) {
        body = <Play key={play.round} id={d.id} name={d.name.replace('باب ', '')} mode={play.mode} ids={meta.ids[d.id]} prog={store.p[d.id] || {}} rec={store.sh[d.id] || { m: 0, d: 0 }} setProg={(m) => setProg(d.id, m)} onExit={() => backLevel()} onAgain={() => setPlay({ mode: play.mode, round: play.round + 1 })} />;
    } else if (d) {
        const ids = meta.ids[d.id], n = ids.length, c = countMap(store.p[d.id] || {}, ids), sh = allShields[DOORS.indexOf(d)];
        const go = (mode: Mode) => {
            const my = ++reqRef.current;
            setBusy(true); setErr('');
            loadDoor(d.id, n).then(() => {
                if (my !== reqRef.current) return;
                setBusy(false); pushLevel(); setPlay({ mode, round: Date.now() }); try { window.scrollTo(0, 0); } catch { /* ignore */ }
            }).catch(() => {
                if (my !== reqRef.current) return;
                setBusy(false); setErr('تعذر تحميل أسئلة هذا الباب. أعد فتح التطبيق، ولو المشكلة استمرت أعد تثبيته.');
            });
        };
        body = <Group label={d.name} heading>
            <button type="button" className="qz-btn qz-back" onClick={() => backLevel()}>← رجوع إلى كل الأبواب</button>
            <div className="qz-stats"><div><b>{c.c}</b>صحيح</div><div><b>{c.w}</b>خطأ</div><div><b>{c.left}</b>متبقي</div></div>
            <div className="qz-bar"><i style={{ width: `${pct(c.c + c.w, n)}%` }} /></div>
            <button type="button" className="qz-btn qz-primary" disabled={busy || c.left === 0} onClick={() => go('next')}>▶ تابع من حيث وقفت (10 أسئلة)</button>
            <button type="button" className="qz-btn qz-primary" disabled={busy} onClick={() => go('rand')}>🎲 تدريب عشوائي (10)</button>
            <button type="button" className="qz-btn qz-primary" disabled={busy} onClick={() => go('exam')}>📝 اختبار ({Math.min(30, n)} سؤال)</button>
            <button type="button" className="qz-btn qz-primary" disabled={busy || c.w === 0} onClick={() => go('wrong')}>🔁 أعد أسئلتي الخاطئة ({c.w})</button>
            <h3 className="qz-h">دروع هذا الباب ({sh.earned.size} من {sh.all.length})</h3>
            <div className="qz-shields">{sh.all.map((s) => <ShieldIcon key={s.key} s={s} on={sh.earned.has(s.key)} />)}</div>
            {!confirmReset ? <button type="button" className="qz-btn qz-danger" onClick={() => setConfirmReset(true)}>↺ إعادة الباب من الأول</button>
                : <><p className="qz-msg">سيُمسح تقدمك في هذا الباب (الدروع التي حصلت عليها ستُقفل حتى تعيد الإنجاز). متأكد؟</p>
                    <button type="button" className="qz-btn qz-primary" onClick={() => { resetDoor(d.id); setConfirmReset(false); }}>نعم، امسح وابدأ من جديد</button>
                    <button type="button" className="qz-btn" onClick={() => setConfirmReset(false)}>إلغاء</button></>}
            <button type="button" className="qz-btn qz-out" onClick={() => backLevel()}>← رجوع للأبواب</button>
        </Group>;
    } else {
        const earnedList: React.ReactNode[] = [];
        DOORS.forEach((x, i) => allShields[i].all.forEach((s) => { if (allShields[i].earned.has(s.key)) earnedList.push(<ShieldIcon key={s.key} s={s} on />); }));
        body = <>
            <Group label="اختر الباب" heading>
                <div className="qz-doors">
                    {DOORS.map((x) => { const ids = meta.ids[x.id], n = ids.length, c = countMap(store.p[x.id] || {}, ids); return <button key={x.id} type="button" className="qz-btn qz-door" onClick={() => { pushLevel(); setDoor(x.id); try { window.scrollTo(0, 0); } catch { /* ignore */ } }}><span className="qz-dn"><em>{ICON[x.id]}</em>{x.name}</span><small>{n} سؤال · أنجزت {c.c + c.w} · صحيح {c.c} · {pct(c.c + c.w, n)}%</small><div className="qz-bar"><i style={{ width: `${pct(c.c + c.w, n)}%` }} /></div></button>; })}
                </div>
            </Group>
            <Group label={`ملفي الشخصي: ${earnedCount} من ${shieldTotal} درعًا`} heading>
                {earnedCount === 0 ? <p className="qz-msg">أجب على أسئلة لتحصل على أول درع.</p> : <div className="qz-shields">{earnedList}</div>}
                <button type="button" className="qz-btn qz-link" onClick={() => setShowAll(!showAll)}>{showAll ? 'إخفاء كل الدروع' : 'عرض كل الدروع (المقفلة أيضًا)'}</button>
                {showAll && DOORS.map((x, i) => <div key={x.id}><h3 className="qz-h">{x.name}</h3><div className="qz-shields">{allShields[i].all.map((s) => <ShieldIcon key={s.key} s={s} on={allShields[i].earned.has(s.key)} />)}</div></div>)}
            </Group>
            <Group label="نسخة احتياطية لتقدمك" heading>
                <Backup doors={DOORS.map((x) => ({ id: x.id, ids: meta.ids[x.id] }))} names={DOORS.reduce((a, x) => { a[x.id] = x.name; return a; }, {} as Record<string, string>)} P={store.p} apply={applyRestore} Copy={CopyButton} version={VERSION} />
            </Group>
            <button type="button" className="qz-btn qz-out" onClick={quit}>⏻ خروج من اللعبة</button>
            {bye && <p className="qz-msg">تقدمك محفوظ. يمكنك إغلاق التطبيق الآن من زر الرجوع أو الصفحة الرئيسية في هاتفك.</p>}
        </>;
    }
    return <FileCard lang="ar" dir="rtl">
        <div className="qz-logo"><img alt="" width="84" height="84" src="logo.svg" /></div>
        <Header title="نور اليقين" fact={`${total} سؤالًا في ${DOORS.length} أبواب`} intro="اختر بابًا وابدأ. بعد كل إجابة يظهر الصواب مع مصدره، ويحفظ تقدمك ودروعك تلقائيًا على هذا الجهاز." />
        {msg && <p className="qz-src">{msg}</p>}
        {err && <p className="qz-src">{err}</p>}
        {busy && <p className="qz-msg">جارٍ تحميل الأسئلة...</p>}
        {body}
        <Closing>الأسئلة مبنية على نص المصحف (رواية حفص) وصحيح البخاري على sunnah.com وفتاوى ابن باز على binbaz.org.sa وفتاوى ابن عثيمين على old.binothaimeen.net وتصنيف السور على alquran.cloud وعلى مصادر مذكورة تحت كل سؤال، ولم تُراجع من عالم متخصص. ارجع لأهل العلم في أي مسألة شرعية.<br />إعداد: Abdallah Ghareeb</Closing>
    </FileCard>;
                }
