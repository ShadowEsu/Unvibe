import { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { ShortAnswer } from '../shared/shortAnswer';

type Phase = 'idle' | 'thinking' | 'streaming' | 'done' | 'error';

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
          <ShortAnswer text={text} streaming={phase === 'streaming'} />
        </div>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
