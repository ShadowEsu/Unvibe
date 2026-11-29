/**
 * Ledger 658 (Preston: everything in the app smaller; lead: page zoom 7/8). Every window draws its page at this zoom
 * (main/windows.ts applyUiZoom), so the CSS keeps its own sizes and a 16 px value shows at 14. 7/8 keeps the 8 px grid
 * on whole pixels. The renderer lays out in CSS px; a window's native size, set in main in screen points, is the CSS
 * size it was designed for times this (`shown`). What is physical stays physical: the camera notch's gap and the
 * menu bar's height (bar.tsx), the Windows caption buttons (the companion's top bar).
 */
export const UI_ZOOM = 0.875;

/** A size designed in CSS px, in screen points once drawn at UI_ZOOM. */
export function shown(cssPx: number): number {
  return Math.round(cssPx * UI_ZOOM);
}
