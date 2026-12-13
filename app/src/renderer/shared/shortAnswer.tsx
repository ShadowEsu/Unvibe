import type { ReactNode } from 'react';
import { renderInline, renderRich, wrapWords, type WordCounter } from './richText';

const UNSURE = 'Not sure:';
const POINT = /^[ \t]*- /;
const V8_MARKER = '## What it does';
const LINE_REF = /^L(\d+(?:-\d+)?)\s+/;

/* ---- v8 grouped-bullet parser ---- */

interface GroupedAnswer {
  summary: string;
  risk: string;
  body: string;
}

function parseGroupedAnswer(text: string): GroupedAnswer | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let i = 0;
  while (i < lines.length && !lines[i]!.trim()) i += 1;
  if (i >= lines.length) return null;
  const summary = lines[i]!.trim();
  i += 1;
  let risk = '';
  // skip blanks, then check for Risk: line
  while (i < lines.length && !lines[i]!.trim()) i += 1;
  if (i < lines.length && lines[i]!.trim().startsWith('Risk:')) {
    risk = lines[i]!.trim().replace(/^Risk:\s*/, '');
    i += 1;
  }
  const body = lines.slice(i).join('\n').trim();
  return { summary, risk, body };
}

/* ---- LinePill ---- */

function LinePill({ label }: { label: string }) {
  return <span className="line-pill">{label}</span>;
}

/** Render a bullet line, extracting a line-pill if present. */
function groupedBulletNodes(text: string, words?: WordCounter): ReactNode[] {
  const m = text.match(LINE_REF);
  if (m) {
    const pill = <LinePill key="lp" label={`L${m[1]}`} />;
    const rest = text.slice(m[0].length);
    return [pill, ...renderInline(rest, words)];
  }
  return renderInline(text, words);
}

/** Render v8 grouped body: ## headings and - bullets with line pills. */
function renderGroupedBody(body: string, _streaming = false, words?: WordCounter): ReactNode[] {
  const lines = body.split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i += 1; continue; }
    const hm = line.match(/^\s*(#{1,6})\s+(.+?)\s*$/);
    if (hm) {
      const depth = Math.min(4, Math.max(2, hm[1]!.length)) as 2 | 3 | 4;
      const Tag = `h${depth}` as 'h2' | 'h3' | 'h4';
      nodes.push(<Tag key={`h${k++}`} className={`rich-heading rich-heading--${depth}`}>{renderInline(hm[2]!, words)}</Tag>);
      i += 1;
      continue;
    }
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i]!)) {
        items.push(lines[i]!.replace(/^\s*[-*•]\s+/, ''));
        i += 1;
      }
      nodes.push(
        <ul key={`l${k++}`} className="short-answer__points">
          {items.map((item, j) => <li key={j}>{groupedBulletNodes(item, words)}</li>)}
        </ul>,
      );
      continue;
    }
    // plain paragraph
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^\s*(#{1,6})\s/.test(lines[i]!) && !/^\s*[-*•]\s+/.test(lines[i]!)) {
      para.push(lines[i]!.trim());
      i += 1;
    }
    nodes.push(<p key={`p${k++}`}>{renderInline(para.join(' '), words)}</p>);
  }
  return nodes;
}

/**
 * Splits a short answer's honest "Not sure:" sentence off the 2 to 4 sentences before it, so it can
 * show in the quiet style. Only a "Not sure:" that starts a sentence or a line, before any heading, counts.
 * What follows it after a blank line (auto mode's "Suggested fixes" section, ledger 646) is `after`, shown
 * in the normal style.
 */
export function splitUnsure(text: string): { main: string; unsure: string; after: string } {
  const heading = /(^|\n)#{1,6}\s/.exec(text);
  // A new line counts too: after dot points (ledger 655) there is no full stop before it.
  const match = /(^|[.!?]\s+|\n[ \t]*)Not sure:/.exec(heading ? text.slice(0, heading.index) : text);
  if (!match) return { main: text, unsure: '', after: '' };
  const at = match.index + match[1].length;
  const tail = text.slice(at);
  const end = tail.search(/\n\s*\n/);
  return {
    main: text.slice(0, at).trimEnd(),
    unsure: (end < 0 ? tail : tail.slice(0, end)).trim(),
    after: end < 0 ? '' : tail.slice(end).trim(),
  };
}

/**
 * Dot points (ledger 655): a short answer that opens with "- " lines. `points` are those lines' text, in order; `rest`
 * is everything after the list ("Not sure:", Suggested fixes), with a "- Not sure:" bullet's marker taken off, for
 * `splitUnsure`. Blank lines between points don't end the list. Null when the text doesn't open with a "- " line (prose
 * from a local model, a refusal): the panel shows today's paragraph instead.
 * While streaming, nothing shown is taken back or moved: a half-written last point stays a point, and a last line
 * that may still turn out to be "Not sure:" (or the next "- ") waits until it can't.
 */
export function splitPoints(text: string, streaming = false): { points: string[]; rest: string } | null {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let i = lines.findIndex((line) => line.trim() !== '');
  if (i < 0) return null;
  const first = lines[i]!;
  // The first point's marker, still on its way.
  if (!POINT.test(first) && !(streaming && i === lines.length - 1 && first.trim() === '-')) return null;
  const points: string[] = [];
  for (; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (!line.trim()) {
      const next = lines.findIndex((later, j) => j > i && later.trim() !== '');
      if (next < 0 || !POINT.test(lines[next]!) || lines[next]!.replace(POINT, '').trim().startsWith(UNSURE)) break;
      i = next - 1;
      continue;
    }
    if (!POINT.test(line)) break;
    const body = line.replace(POINT, '').trim();
    if (body.startsWith(UNSURE)) break;
    if (streaming && i === lines.length - 1 && UNSURE.startsWith(body)) return { points, rest: '' };
    if (body) points.push(body);
  }
  const rest = lines.slice(i).join('\n').trim();
  if (streaming && !rest.includes('\n') && (UNSURE.startsWith(rest) || `- ${UNSURE}`.startsWith(rest))) return { points, rest: '' };
  return { points, rest: rest.replace(/^-[ \t]+(?=Not sure:)/, '') };
}

/**
 * One point's text: plain text nodes, with `code` as the inline code chip, the only markup. The selection comes from any
 * app, so nothing else (bold, links, citations, HTML) is read as markup. The key line (point 2) opening with code puts
 * the whole line in the chip's title. While its point is still arriving, a code span without its closing backtick is
 * closed (or, with nothing after it yet, waits), as renderRich does.
 */
function pointNodes(point: string, key: boolean, open: boolean, words?: WordCounter): ReactNode[] {
  let text = point;
  if (open && (text.match(/`/g) ?? []).length % 2 === 1) {
    const tick = text.lastIndexOf('`');
    text = text.slice(tick + 1).trim() ? `${text}\`` : text.slice(0, tick).trimEnd();
  }
  const out: ReactNode[] = [];
  text.split(/(`[^`\n]+`)/).forEach((part, i, parts) => {
    if (i % 2 === 0) {
      if (part) out.push(...(words ? wrapWords(part, words) : [part]));
      return;
    }
    const code = part.slice(1, -1);
    out.push(
      <code key={`c${i}`} className={words ? 'inline rich-w' : 'inline'} title={key && i === 1 && !parts[0] ? code : undefined}>
        {code}
      </code>,
    );
  });
  return out;
}

/**
 * The short default answer (product call, 2026-11-02): one plain paragraph, or (select anywhere and auto mode, ledger
 * 655) a list of 3 to 5 points; then the "Not sure:" line in the quiet style, then anything after it (Suggested fixes).
 * `words` fades words in as they arrive (renderRich), in whichever part is still arriving.
 */
export function ShortAnswer({ text, streaming = false, words = false }: { text: string; streaming?: boolean; words?: boolean }) {
  // v8 grouped-bullet format
  if (text.includes(V8_MARKER)) {
    const parsed = parseGroupedAnswer(text);
    if (parsed) {
      const counter = words ? { n: 0 } as WordCounter : undefined;
      const cursor = streaming ? <span className="cursor" /> : null;
      return (
        <div className="short-answer">
          <p className="t-summary">{words && counter ? wrapWords(parsed.summary, counter) : parsed.summary}</p>
          {parsed.risk ? <p className="t-risk">{parsed.risk}</p> : null}
          {renderGroupedBody(parsed.body, streaming, counter)}
          {cursor}
        </div>
      );
    }
  }

  // Legacy format
  const list = splitPoints(text, streaming);
  const { main, unsure, after } = splitUnsure(list ? list.rest : text);
  const mainLast = !unsure && !after;
  const listLast = Boolean(list) && !main && mainLast;
  const counter = words && listLast ? { n: 0 } : undefined;
  const cursor = streaming && listLast ? <span className="cursor" /> : null;
  const points = list?.points ?? [];
  return (
    <div className="short-answer">
      {points.length ? (
        <ul className="short-answer__points">
          {points.map((point, i) => {
            const open = streaming && listLast && i === points.length - 1;
            return <li key={i}>{pointNodes(point, i === 1, open, counter)}{open ? cursor : null}</li>;
          })}
        </ul>
      ) : cursor}
      {main ? renderRich(main, streaming && mainLast, { words: words && mainLast }) : null}
      {unsure ? <div className="short-answer__unsure">{renderRich(unsure, streaming && !after, { words: words && !after })}</div> : null}
      {after ? renderRich(after, streaming, { words }) : null}
    </div>
  );
}
