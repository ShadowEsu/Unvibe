import type { ReactNode } from 'react';
import { highlight, renderInline, renderRich, wrapWords, type WordCounter } from './richText';

const UNSURE = 'Not sure:';
const POINT = /^[ \t]*- /;
const V8_MARKER = '## What it does';
/** A grouped answer still arriving: a plain first line (not a point, not a heading) and then the "Risk:" line. */
const GROUPED_START = /^\s*[^\s#-][^\n]*\n\s*Risk:/;
const LINE_REF = /^L(\d+(?:-\d+)?)\s+/;

interface GroupedAnswer {
  summary: string;
  risk: string;
  body: string;
}

/** The summary line, the "Risk:" line's words, and the ## groups under them. A first line that is a heading or a point has no summary. */
function parseGroupedAnswer(text: string): GroupedAnswer {
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  let i = lines.findIndex((line) => line.trim() !== '');
  if (i < 0) return { summary: '', risk: '', body: '' };
  let summary = '';
  if (!/^\s*(#|[-*•]\s)/.test(lines[i]!)) {
    summary = lines[i]!.trim();
    i += 1;
  }
  while (i < lines.length && !lines[i]!.trim()) i += 1;
  let risk = '';
  if (i < lines.length && lines[i]!.trim().startsWith('Risk:')) {
    risk = lines[i]!.trim().replace(/^Risk:\s*/, '');
    i += 1;
  }
  return { summary, risk, body: lines.slice(i).join('\n').trim() };
}

/**
 * One grouped bullet: its words (inline code chips stay inline in the text span, so a long one still wraps inside
 * its chip, MUST-655c), then the line pill at the right end of the row (v8 stills). "Not sure:" reads quiet.
 */
function groupedBullet(text: string, words?: WordCounter): ReactNode[] {
  const m = text.match(LINE_REF);
  const rest = m ? text.slice(m[0].length) : text;
  const unsure = rest.startsWith(UNSURE);
  return [
    <span key="t" className={unsure ? 'short-answer__text is-unsure' : 'short-answer__text'}>{renderInline(rest, words)}</span>,
    m ? <span key="lp" className="line-pill">{`L${m[1]}`}</span> : null,
  ];
}

/** The v8 grouped body: each `## Label` as a quiet label, its "- L3 …" bullets as rows, any stray line as plain text. */
function renderGroupedBody(body: string, words?: WordCounter): ReactNode[] {
  const lines = body.split('\n');
  const nodes: ReactNode[] = [];
  let i = 0;
  let k = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    if (!line.trim()) { i += 1; continue; }
    const hm = line.match(/^\s*#{1,6}\s+(.+?)\s*$/);
    if (hm) {
      // A div, not h3: the companion's page rules style every h3 and p; the role keeps the outline for screen readers.
      nodes.push(<div key={`h${k++}`} className="t-label" role="heading" aria-level={3}>{renderInline(hm[1]!, words)}</div>);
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
        <ul key={`l${k++}`} className="short-answer__points short-answer__rows">
          {items.map((item, j) => <li key={j}>{groupedBullet(item, words)}</li>)}
        </ul>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^\s*#{1,6}\s/.test(lines[i]!) && !/^\s*[-*•]\s+/.test(lines[i]!)) {
      para.push(lines[i]!.trim());
      i += 1;
    }
    nodes.push(<div key={`p${k++}`} className="short-answer__para">{renderInline(para.join(' '), words)}</div>);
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
        {highlight(code)}
      </code>,
    );
  });
  return out;
}

/**
 * The short default answer. The v8 grouped format (ledger 691: a summary line, a "Risk:" line, then ## groups of
 * "- L3 …" bullets) is drawn as the serif summary, the quiet risk line and rows with line pills; it counts as grouped
 * once "## What it does" or a "Risk:" second line has arrived. Otherwise (a server without the grouped flag) the
 * answer is one plain paragraph, or (select anywhere and auto mode, ledger 655) a list of 3 to 5 points; then the
 * "Not sure:" line in the quiet style, then anything after it (Suggested fixes).
 * `words` fades words in as they arrive (renderRich), in whichever part is still arriving.
 */
export function ShortAnswer({ text, streaming = false, words = false }: { text: string; streaming?: boolean; words?: boolean }) {
  const parsed = text.includes(V8_MARKER) || GROUPED_START.test(text) ? parseGroupedAnswer(text) : null;
  if (parsed) {
    const counter = words ? { n: 0 } : undefined;
    return (
      <div className="short-answer short-answer--grouped">
        {parsed.summary ? <div className="t-summary">{renderInline(parsed.summary, counter)}</div> : null}
        {parsed.risk ? <div className="t-risk">{parsed.risk}</div> : null}
        {renderGroupedBody(parsed.body, counter)}
        {streaming ? <span className="cursor" /> : null}
      </div>
    );
  }

  // Plain dot points or a paragraph (servers without the grouped flag, a local model's prose).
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
