import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { renderInline } from '../shared/richText';
import { Buddy } from '../shared/buddy';

type Phase = 'idle' | 'thinking' | 'streaming' | 'done' | 'error';
type Bullet = { pill: string; text: string };

/**
 * The card's content (v8 select-hover-2): the summary, the risk level ("Medium risk") and 2 bullets, Watch out first
 * and then What it does. A plain "- " points answer (a server without the grouped flag) has no summary: its first 2
 * points show without pills.
 */
function parseCardContent(text: string): { summary: string; risk: string; bullets: Bullet[] } {
  let summary = '';
  let risk = '';
  let group = '';
  const watch: Bullet[] = [];
  const rest: Bullet[] = [];
  for (const line of text.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const heading = trimmed.match(/^#{1,6}\s+(.+)/);
    if (heading) { group = heading[1]!.toLowerCase(); continue; }
    const point = trimmed.match(/^[-*•]\s+(?:L(\d+(?:-\d+)?)\s+)?(.+)/);
    if (point) {
      (group.startsWith('watch') ? watch : rest).push({ pill: point[1] ? `L${point[1]}` : '', text: point[2]! });
      continue;
    }
    if (trimmed.startsWith('Risk:')) { if (!risk) risk = trimmed.replace(/^Risk:\s*/, '').split(',')[0]!.trim(); continue; }
    if (!summary && !watch.length && !rest.length) summary = trimmed;
  }
  return { summary, risk, bullets: [...watch, ...rest].slice(0, 2) };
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

  // IPC: review events from main process (same channel as widget). Registered once: a listener per phase change
  // would add every token again.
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
      } else if (e.type === 'blocked' || e.type === 'consent') {
        // Security S-2 L1: the secret check stopped this selection; nothing was sent.
        setError('This selection looks like it holds a secret, so nothing was sent.');
        setPhase('error');
      } else if (e.type === 'aiConsent') {
        setError('Unvibe needs your OK before it sends code. Press the shortcut to answer in the panel.');
        setPhase('error');
      } else if (e.type === 'status') {
        setPhase(prev => (prev === 'idle' ? 'thinking' : prev));
      }
    };
    window.unvibe.onReviewEvent(handler);
    // No cleanup available for onReviewEvent (it doesn't return unsubscribe in all windows)
  }, []);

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
        <Buddy mood={streaming ? 'thinking' : 'idle'} size={16} />
        <span className="hc-meta">Unvibe</span>
        {risk && <span className="hc-risk">{risk}</span>}
      </div>

      {summary ? <p className="hc-summary">{renderInline(summary)}{!bullets.length && caret}</p> : null}
      {!summary && !bullets.length ? <div className="hc-skel"><i style={{ width: '70%' }} /></div> : null}

      {bullets.length > 0 && (
        <div className="hc-rows">
          {bullets.map((b, i) => (
            <div key={i} className="hc-row">
              <span className="hc-row__text">{renderInline(b.text)}{i === bullets.length - 1 && caret}</span>
              {b.pill ? <span className="line-pill">{b.pill}</span> : null}
            </div>
          ))}
        </div>
      )}

      {phase === 'done' && (
        <div className="hc-actions">
          <button className="hc-btn primary" onClick={() => window.unvibe.hoverCardOpen()}>Open</button>
          <button className="hc-btn" onClick={() => window.unvibe.hoverCardSave()}>Save</button>
        </div>
      )}

      {phase === 'error' && (
        <p className="hc-meta">{error || 'Could not explain this.'}</p>
      )}
    </div>
  );
}

createRoot(document.getElementById('root')!).render(<App />);
