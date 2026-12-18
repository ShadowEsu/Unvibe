/**
 * The hover card's rules that Security S-2 on #460 asked for, kept free of Electron so tests can hold them:
 * - M1: an automatic explanation at the limit goes to the panel's own path (it shows the limit and sends nothing), and
 *   the card takes a trial build's selected-code credit exactly as a press does.
 * - M2: the card's Open and Save act on the run that already streamed; neither starts a review.
 * - L1: closing the card stops its stream.
 */
import type { SelectionCredit } from './selectionCredit';

/** Which explainer an automatic explanation goes to. `show-limit` is the gate's "at the limit, say so once". */
export function autoExplainer<F>(gate: 'start' | 'show-limit', d: { explainAuto: F; explainHoverCard?: F }): F {
  return gate === 'show-limit' ? d.explainAuto : (d.explainHoverCard ?? d.explainAuto);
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

/**
 * The run the card shows: still streaming while `abort` is set (review.ts clears it when the run ends). review.ts
 * clears `selectionCredit` once the answer arrives, so 'held' means the credit paid for an answer that hasn't come.
 */
export interface CardRun { abort: AbortController | null; explanationText?: string; selectionCredit?: 'held' | 'returned' }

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

/**
 * Closing the card stops its stream, unless the panel has taken the run over. A credit still held goes back, as when a
 * press's run is replaced before its answer (main.ts loadCodeIntoSession): the answer it paid for never came.
 */
export function closeCardRun(run: CardRun | null, handedOver: boolean, refund: () => void): void {
  if (!run || handedOver) return;
  run.abort?.abort();
  if (run.selectionCredit === 'held') refund();
  run.selectionCredit = undefined;
}

/**
 * The card's Esc after `globalShortcut.unregisterAll()` (registerShortcut): while the card shows and Escape was held but
 * is no longer registered, register it again. Returns whether Escape is held now.
 */
export function reholdEscape(held: boolean, deps: { isRegistered: () => boolean; register: () => boolean }): boolean {
  if (!held || deps.isRegistered()) return held;
  try {
    return deps.register();
  } catch {
    return false;
  }
}
