import React, { useState, useCallback } from 'react';
export const FileCard = ({ children, lang, dir }: any) => <main className="card" lang={lang} dir={dir}>{children}</main>;
export const Header = ({ title, fact, intro }: any) => <header><h1>{title}</h1><p className="fact">{fact}</p><p>{intro}</p></header>;
export const Group = ({ label, children }: any) => <section><h2>{label}</h2>{children}</section>;
export const Closing = ({ children }: any) => <footer>{children}</footer>;

const KEY = 'iq.';
export function lsGet(k: string): string | null { try { return localStorage.getItem(KEY + k); } catch { return null; } }
export function lsSet(k: string, v: string): boolean { try { localStorage.setItem(KEY + k, v); return true; } catch { return false; } }
export function lsDel(k: string): void { try { localStorage.removeItem(KEY + k); } catch { /* ignore */ } }
export function safeParse(raw: string | null): any { if (raw === null) return null; try { return JSON.parse(raw); } catch { return undefined; } }

// Reads a stored JSON value, validates it, and keeps a copy of a corrupt value before it is overwritten.
export function useStored<T>(key: string, init: T, check: (v: any) => boolean) {
    const [v, setV] = useState<T>(() => {
        const raw = lsGet(key);
        const parsed = safeParse(raw);
        if (parsed === null) return init;
        if (check(parsed)) return parsed as T;
        try { if (raw !== null) lsSet(key + '.bak', raw); } catch { /* ignore */ }
        return init;
    });
    const [msg, setMsg] = useState('');
    const set = useCallback((n: T) => {
        setV(n);
        if (!lsSet(key, JSON.stringify(n))) setMsg('تعذر حفظ التقدم على هذا المتصفح. وفّر مساحة أو افتح التطبيق من المتصفح.');
    }, [key]);
    return [v, set, { ready: true, message: msg }] as const;
}

export function CopyButton({ text, label }: any) {
    const [s, setS] = useState('');
    const go = () => {
        const fb = () => { try { const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); const ok = document.execCommand('copy'); document.body.removeChild(t); setS(ok ? 'تم النسخ' : 'تعذر النسخ، حدد الكود وانسخه يدويًا'); } catch { setS('تعذر النسخ، حدد الكود وانسخه يدويًا'); } };
        try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(() => setS('تم النسخ'), fb); else fb(); } catch { fb(); }
    };
    return <button type="button" className="qz-btn" onClick={go}>{s || label || 'نسخ'}</button>;
}
