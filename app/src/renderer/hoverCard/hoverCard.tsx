import { useEffect, useRef, useState, useCallback } from 'react';
import { createRoot } from 'react-dom/client';
import { renderInline } from '../shared/richText';

type Phase = 'idle' | 'thinking' | 'streaming' | 'done' | 'error';

/** Parse the v8 grouped format for card display: summary + top 2 watch-out/important bullets. */
function parseCardContent(text: string): { summary: string; risk: string; bullets: Array<{ pill: string; text: string }> } {
  const lines = text.split('\n');
  let summary = '';
  let risk = '';
  const bullets: Array<{ pill: string; text: string }> = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (!summary) { summary = trimmed; continue; }
    if (trimmed.startsWith('Risk:') && !risk) { risk = trimmed.replace(/^Risk:\s*/, ''); continue; }
    if (trimmed.startsWith('## ')) continue;
    const m = trimmed.match(/^-\s+L(\d+(?:-\d+)?)\s+(.+)/);
    if (m && bullets.length < 2) {
      bullets.push({ pill: `L${m[1]}`, text: m[2] });
    }
  }
  return { summary, risk, bullets };
}

function App() {
  const [phase, setPhase] = useState<Phase>('idle');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);

  // Report height to main
  useEffect(() => {
    if (phase === 'idle') return;
    const el = rootRef.current;
    if (!el) return;
    const height = el.scrollHeight + 2;
    window.unvibe.hoverCardFitHeight(height);
  });

  // Theme: follow system
  useEffect(() => {
    const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    document.documentElement.dataset.theme = prefersDark ? 'dark' : 'light';
    const handler = (e: MediaQueryListEvent) => {
      document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    };
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', handler);
    return () => window.matchMedia('(prefers-color-scheme: dark)').removeEventListener('change', handler);
  }, []);

  // Escape key
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') window.unvibe.hoverCardDismiss(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  // IPC: review events from main process (same channel as widget)
  useEffect(() => {
    const handler = (ev: unknown) => {
      const e = ev as { type?: string; text?: string; message?: string };
      if (e.type === 'token' && e.text) {
        setText(prev => prev + e.text);
        setPhase('streaming');
      } else if (e.type === 'done') {
        setPhase('done');
      } else if (e.type === 'error') {
        setError(e.message ?? 'Could not explain this.');
        setPhase('error');
      } else if (e.type === 'status') {
        if (phase === 'idle') setPhase('thinking');
      }
    };
    window.unvibe.onReviewEvent(handler);
    // No cleanup available for onReviewEvent (it doesn't return unsubscribe in all windows)
  }, [phase]);

  // Handle save text request from main
  useEffect(() => {
    const unsub = window.unvibe.onHoverCardRequestText(() => {
      window.unvibe.hoverCardSave(text);
    });
    return unsub;
  }, [text]);

  // Tell main we're ready
  useEffect(() => {
    window.unvibe.hoverCardReady();
  }, []);

  if (phase === 'idle') return null;

  const { summary, risk, bullets } = parseCardContent(text);
  const streaming = phase === 'streaming' || phase === 'thinking';
  const caret = streaming ? <span className="hc-caret" /> : null;

  return (
    <div
      className="hcard"
      ref={rootRef}
      onPointerEnter={() => window.unvibe.hoverCardPointerEnter()}
      onPointerLeave={() => window.unvibe.hoverCardPointerLeave()}
    >
      <div className="hc-head">
        <span className="hc-meta">Unvibe</span>
        {risk && <span className="hc-risk">{risk}</span>}
      </div>

      {summary ? (
        <p className="hc-summary">{summary}{!bullets.length && caret}</p>
      ) : (
        <div className="hc-skel"><i style={{ width: '70%' }} /></div>
      )}

      {bullets.length > 0 && (
        <div className="hc-rows">
          {bullets.map((b, i) => (
            <div key={i} className="hc-row">
              <span className="line-pill">{b.pill}</span>
              <span>{renderInline(b.text)}{i === bullets.length - 1 && caret}</span>
            </div>
          ))}
        </div>
      )}
      {streaming && !summary && (
        <div className="hc-skel"><i style={{ width: '50%' }} /></div>
      )}

      {(phase === 'done' || bullets.length > 0) && (
        <div className="hc-actions">
          <button className="hc-btn primary" onClick={() => window.unvibe.hoverCardOpen()}>Open</button>
          <button className="hc-btn" onClick={() => window.unvibe.hoverCardSave(text)}>Save</button>
        </div>
      )}

      {phase === 'error' && (
        <p className="hc-meta">{error || 'Could not explain this.'}</p>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
