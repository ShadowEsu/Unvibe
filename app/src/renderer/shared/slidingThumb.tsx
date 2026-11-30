import { useLayoutEffect, useRef } from 'react';

/**
 * The sliding pill of Design's motion layer (r2-motion SPEC §3 row 2): one absolutely positioned element inside the
 * sidebar that moves to the selected item with a transform (app-0151.css `.nav-pill`). It measures the descendant
 * marked `.on`, `.is-on`, `[aria-current]`, `[aria-pressed="true"]`, `[aria-checked="true"]` or `[aria-selected="true"]`
 * on every render and on resize, and hides when none is selected. The pill is decorative (pointer-events none,
 * aria-hidden); the buttons keep their own semantics.
 */
export function SlidingPill() {
  const ref = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    const parent = el?.parentElement;
    if (!el || !parent) return;
    const place = () => {
      const on = parent.querySelector<HTMLElement>('.on, .is-on, [aria-current], [aria-pressed="true"], [aria-selected="true"], [aria-checked="true"]');
      if (!on) {
        el.hidden = true;
        return;
      }
      el.hidden = false;
      // Offsets relative to the pill's parent (`position: relative`), whatever sits between: the sidebar's one pill
      // spans two navs and the heading between them.
      const box = parent.getBoundingClientRect();
      const target = on.getBoundingClientRect();
      el.style.setProperty('--pill-y', `${target.top - box.top + parent.scrollTop}px`);
      el.style.setProperty('--pill-h', `${target.height}px`);
    };
    place();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    ro?.observe(parent);
    const mo = new MutationObserver(place);
    mo.observe(parent, { attributes: true, subtree: true, childList: true, attributeFilter: ['class', 'aria-current', 'aria-pressed', 'aria-selected'] });
    return () => {
      ro?.disconnect();
      mo.disconnect();
    };
  });
  return <span ref={ref} className="nav-pill" aria-hidden="true" />;
}
