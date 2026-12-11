import { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { RichText } from '../shared/richText';

type Phase = 'idle' | 'consent' | 'thinking' | 'streaming' | 'done' | 'error';

function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const bodyRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const dismiss = useCallback(() => {
    window.unvibe.instantDismiss();
  }, []);

  // Report height to main so it can resize the window
  useEffect(() => {
    if (phase === 'idle') return;
    const el = rootRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      window.unvibe.instantFitHeight(Math.ceil(el.scrollHeight + 16));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  // Listen for first-run consent notice from main
  useEffect(() => {
    window.unvibe.onInstantConsentNeeded(() => {
      setPhase('consent');
    });
  }, []);

  // Auto-scroll body as content streams
  useEffect(() => {
    const el = bodyRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [text]);

  // Error auto-dismiss
  useEffect(() => {
    if (phase === 'error') {
      const timer = setTimeout(dismiss, 3000);
      return () => clearTimeout(timer);
    }
  }, [phase, dismiss]);

  // Escape key
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') dismiss();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [dismiss]);

  // Theme: apply on mount from the OS, then listen for main's updates
  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    window.unvibe.onInstantTheme((theme: 'light' | 'dark') => {
      document.documentElement.dataset.theme = theme;
    });
  }, []);

  // IPC: review events from main process
  useEffect(() => {
    const handler = (ev: unknown) => {
      const e = ev as { type: string; text?: string; message?: string };
      switch (e.type) {
        case 'init':
          setPhase('thinking');
          setText('');
          setError('');
          break;
        case 'status':
          setPhase(prev => prev === 'idle' || prev === 'thinking' ? 'thinking' : prev);
          break;
        case 'token':
          setPhase('streaming');
          setText(prev => prev + (e.text ?? ''));
          break;
        case 'done':
          setPhase('done');
          break;
        case 'error':
          setError(e.message ?? 'Something went wrong');
          setPhase('error');
          break;
      }
    };
    // onReviewEvent returns ipcRenderer (not a cleanup fn); use the symmetric remove pattern.
    window.unvibe.onReviewEvent(handler);
  }, []);

  // Tell main we're ready
  useEffect(() => {
    window.unvibe.instantReady();
  }, []);

  if (phase === 'idle') return null;

  if (phase === 'consent') {
    return (
      <div className="instant" ref={rootRef}>
        <div className="instant__head">
          <span className="instant__status">Instant explain</span>
          <button className="instant__close" onClick={dismiss} aria-label="Dismiss">&#x2715;</button>
        </div>
        <div className="instant__consent">
          <p>When you select code in an editor, Unvibe reads it on this computer. If it looks like code, it is sent to the AI for an explanation that appears here.</p>
          <p>Turn this off any time in Settings, under "Explain automatically".</p>
          <div className="instant__consent-actions">
            <button className="instant__btn instant__btn--primary" onClick={() => window.unvibe.instantConsent()}>Got it</button>
            <button className="instant__btn" onClick={dismiss}>Turn off</button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="instant" ref={rootRef}>
      <div className="instant__head">
        <span className="instant__status">
          {phase === 'thinking' && <><span className="instant__dot" />Reading…</>}
          {phase === 'streaming' && 'Explaining…'}
          {phase === 'done' && 'Explanation'}
          {phase === 'error' && error}
        </span>
        {(phase === 'done' || phase === 'streaming') && (
          <button className="instant__btn" onClick={() => window.unvibe.instantExpand()}>
            Open full
          </button>
        )}
        <button className="instant__close" onClick={dismiss} aria-label="Dismiss">
          ✕
        </button>
      </div>
      {(phase === 'streaming' || phase === 'done') && text && (
        <div className="instant__body" ref={bodyRef}>
          <RichText text={text} streaming={phase === 'streaming'} />
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
