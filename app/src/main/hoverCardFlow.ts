/**
 * The hover card's rules that Security S-2 on #460 asked for, kept free of Electron so tests can hold them:
 * - M1: an automatic explanation at the limit goes to the panel's own path (it shows the limit and sends nothing), and
 *   the card takes a trial build's selected-code credit exactly as a press does.
 * - M2: the card's Open and Save act on the run that already streamed; neither starts a review.
 * - L1: closing the card stops its stream.
 */
import type { SelectionCredit } from './selectionCredit';

/** Which explainer an automatic explanation goes to. `show-limit` is the gate's "at the limit, say so once". */
export function autoExplainer<F>(gate: 'start' | 'show-limit', d: { explainAuto: F; explainHoverCard?: F; explainInstant?: F }): F {
  return gate === 'show-limit' ? d.explainAuto : (d.explainHoverCard ?? d.explainInstant ?? d.explainAuto);
}

/**
 * Shows the card for `code` once a credit is taken: 'held' (a trial build counted one, refunded if the run fails) or
 * 'free'. With none left, `takeCredit` has already said so, and nothing is shown or sent.
 */
export function startHoverExplain(code: string, sourceApp: string, deps: {
  takeCredit: () => SelectionCredit | null;
  show: (code: string, sourceApp: string, credit: SelectionCredit) => void;
}): boolean {
  const credit = deps.takeCredit();
  if (credit === null) return false;
  deps.show(code, sourceApp, credit);
  return true;
}

/** The run the card shows: still streaming while `abort` is set (review.ts clears it when the run ends). */
export interface CardRun { abort: AbortController | null; explanationText?: string }

/**
 * Open or Save on a finished card: Save pins the lesson this run already recorded; Open hands this run to the panel.
 * A run still streaming, or one with no answer, does nothing.
 */
export function cardAction<S extends CardRun>(action: 'open' | 'save', run: S | null, deps: { pin: (run: S) => boolean; adopt: (run: S) => void }): boolean {
  if (!run || run.abort || !run.explanationText) return false;
  if (action === 'save') return deps.pin(run);
  deps.adopt(run);
  return true;
}

/** Closing the card stops its stream, unless the panel has taken the run over. */
export function closeCardRun(run: CardRun | null, handedOver: boolean): void {
  if (run && !handedOver) run.abort?.abort();
}
