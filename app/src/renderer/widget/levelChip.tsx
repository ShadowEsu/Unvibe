import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { ExplanationLevel } from '../../core/protocol';
import { isProPlan } from '../../core/plan';
import { Icon } from './icons';

export const LEVELS: Array<{ id: ExplanationLevel; label: string }> = [
  { id: 'new', label: 'New' },
  { id: 'beginner', label: 'Beginner' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
  { id: 'expert', label: 'Expert' },
];

/** Expert is part of Pro, Teams and Full; every other plan sees it locked. */
export function expertLocked(plan?: string): boolean {
  return plan === undefined || !isProPlan(plan);
}

const LOCKED_TITLE = 'Expert explanations are included with Unvibe Pro';

/**
 * What a key does: on the pill (`at` null) Enter, Space and ArrowDown open the menu on the current level; in the open
 * menu (`at` the focused row) the arrows move and wrap, Home and End jump, Enter and Space choose, Escape closes back
 * to the pill and Tab closes and lets focus move on. Null: not ours.
 */
export type LevelKey = { open: number } | { focus: number } | { choose: number } | { close: 'pill' | 'away' } | null;

export function levelKey(key: string, at: number | null, current: number): LevelKey {
  const last = LEVELS.length - 1;
  if (at === null) return key === 'Enter' || key === ' ' || key === 'ArrowDown' ? { open: current } : null;
  switch (key) {
    case 'ArrowDown': return { focus: at >= last ? 0 : at + 1 };
    case 'ArrowUp': return { focus: at <= 0 ? last : at - 1 };
    case 'Home': return { focus: 0 };
    case 'End': return { focus: last };
    case 'Enter':
    case ' ': return { choose: at };
    case 'Escape': return { close: 'pill' };
    case 'Tab': return { close: 'away' };
    default: return null;
  }
}

/**
 * Choosing a row: the locked Expert is inert (the menu stays open, nothing is picked); the current level only closes;
 * any other closes and is picked, which starts a new explanation.
 */
export function levelChoice(index: number, level: ExplanationLevel, plan?: string): { close: boolean; pick: ExplanationLevel | null } {
  const row = LEVELS[index];
  if (!row || (row.id === 'expert' && expertLocked(plan))) return { close: false, pick: null };
  return { close: true, pick: row.id === level ? null : row.id };
}

/**
 * The open menu: the five levels in order, the current one on the mist fill with a check at the right. Expert always
 * carries its "Pro" marker (Security N3); locked, a 12 px lock goes before its label and it is aria-disabled.
 */
export function LevelMenu({ id, level, plan, rowRef, onChoose, onKeyDown }: {
  id: string;
  level: ExplanationLevel;
  plan?: string;
  rowRef: (index: number, el: HTMLButtonElement | null) => void;
  onChoose: (index: number) => void;
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
}) {
  return (
    <div className="ob-level__menu" id={id} role="menu" aria-label="Explanation depth" onKeyDown={onKeyDown}>
      {LEVELS.map((l, i) => {
        const locked = l.id === 'expert' && expertLocked(plan);
        const on = l.id === level;
        return (
          <button
            key={l.id}
            ref={(el) => rowRef(i, el)}
            type="button"
            role="menuitemradio"
            aria-checked={on}
            aria-disabled={locked || undefined}
            tabIndex={-1}
            data-level={l.id}
            className={`ob-level__item${on ? ' is-on' : ''}`}
            title={locked ? LOCKED_TITLE : `Explain at ${l.label} depth`}
            onClick={() => onChoose(i)}
          >
            {locked ? <Icon name="lock" size={12} className="ob-level__lock" /> : null}
            {l.label}
            {l.id === 'expert' ? <span className="ob-pro">Pro</span> : null}
            {on ? <Icon name="check" size={14} className="ob-level__check" /> : null}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Overlay B's one depth control (0.1.57, Design 20261129-0753 §1): a "Level: Intermediate" pill that opens a menu of
 * the five levels under it, over the answer (nothing below it moves). Picking starts a new explanation, so moving
 * through the rows never picks; only Enter, Space or a click does. A click outside closes it.
 */
export function DepthControl({ level, plan, disabled, onPick }: {
  level: ExplanationLevel;
  plan?: string;
  disabled: boolean;
  onPick: (id: ExplanationLevel) => void;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLButtonElement>(null);
  const rows = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();
  const current = Math.max(0, LEVELS.findIndex((l) => l.id === level));
  const label = LEVELS[current]!.label;

  const show = (at: number) => { setActive(at); setOpen(true); };
  const close = (refocus: boolean) => {
    setOpen(false);
    if (refocus) pill.current?.focus();
  };

  useEffect(() => {
    if (open) rows.current[active]?.focus();
  }, [open, active]);
  // A pick (or anything else) that disables the control closes the menu.
  useEffect(() => {
    if (disabled) setOpen(false);
  }, [disabled]);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: PointerEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [open]);

  const choose = (index: number) => {
    const { close: closes, pick } = levelChoice(index, level, plan);
    if (!closes) return;
    close(true);
    if (pick) onPick(pick);
  };
  const onPillKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    const act = levelKey(event.key, null, current);
    if (!act || !('open' in act) || disabled) return;
    event.preventDefault();
    show(act.open);
  };
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const at = rows.current.indexOf(event.target as HTMLButtonElement);
    const act = levelKey(event.key, at < 0 ? active : at, current);
    if (!act) return;
    if ('close' in act) {
      // Tab keeps its default, so focus moves on from the pill; Escape stays here and must not reach the panel.
      if (act.close === 'pill') { event.preventDefault(); event.stopPropagation(); }
      close(true);
      return;
    }
    event.preventDefault();
    if ('focus' in act) setActive(act.focus);
    else if ('choose' in act) choose(act.choose);
  };

  return (
    <div className="ob-level" ref={root}>
      <button
        ref={pill}
        type="button"
        className="ob-level__pill"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={`Level: ${label}`}
        disabled={disabled}
        onClick={() => (open ? close(false) : show(current))}
        onKeyDown={onPillKey}
      >
        Level:<span className="ob-level__value">{label}</span><span className="ob-level__chev" aria-hidden="true" />
      </button>
      {open ? (
        <LevelMenu
          id={menuId}
          level={level}
          plan={plan}
          rowRef={(i, el) => { rows.current[i] = el; }}
          onChoose={choose}
          onKeyDown={onMenuKey}
        />
      ) : null}
    </div>
  );
}
