import React from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import './style.css';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
    state = { failed: false };
    static getDerivedStateFromError() { return { failed: true }; }
    render() {
        if (!this.state.failed) return this.props.children;
        return <main className="card" lang="ar" dir="rtl">
            <header>
                <h1>نور اليقين</h1>
                <p className="fact">حصل خطأ غير متوقع</p>
                <p>تقدمك محفوظ على هذا الجهاز. اضغط الزر تحت لإعادة فتح اللعبة.</p>
            </header>
            <button type="button" className="qz-btn qz-primary" onClick={() => { this.setState({ failed: false }); try { window.location.reload(); } catch (e) { /* ignore */ } }}>إعادة المحاولة</button>
        </main>;
    }
}

createRoot(document.getElementById('root')!).render(<ErrorBoundary><App /></ErrorBoundary>);
