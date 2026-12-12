import { parseHex, toHex, visibleColor, type Rgba } from './statusBarColor';

/** Checked again after a change, once transitions (theme switch, page fade) have settled. */
const SETTLE_MS = 400;
const WHITE: Rgba = { red: 255, green: 255, blue: 255, alpha: 1 };

function themeColorMeta(): HTMLMetaElement {
  const existing = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (existing) return existing;
  const meta = document.createElement('meta');
  meta.name = 'theme-color';
  document.head.appendChild(meta);
  return meta;
}

/** The page background token of the current theme (tokens.css). */
function pageBackground(): Rgba {
  const token = getComputedStyle(document.documentElement).getPropertyValue('--color-background');
  return parseHex(token) ?? WHITE;
}

/** The colour at the top middle of the screen, where the page meets the status bar. */
function topOfPageColor(): string {
  const layers = document
    .elementsFromPoint(window.innerWidth / 2, 1)
    .map((element) => getComputedStyle(element));
  return toHex(visibleColor(layers, pageBackground()));
}

/**
 * Keeps the phone's status bar (`<meta name="theme-color">`) the colour of the top of the
 * page shown: it follows page changes, the light/dark theme and scrolling. A Capacitor build
 * will set the native status bar here instead.
 */
export function initStatusBar() {
  if (typeof document.elementsFromPoint !== 'function') return;
  const meta = themeColorMeta();
  let frame = 0;
  let settleTimer = 0;

  const update = () => {
    frame = 0;
    const color = topOfPageColor();
    if (meta.content !== color) meta.content = color;
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(update);
    window.clearTimeout(settleTimer);
    settleTimer = window.setTimeout(update, SETTLE_MS);
  };

  const observer = new MutationObserver(schedule);
  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'style', 'data-theme', 'hidden', 'open'],
  });
  // Page transitions move the page while they run: check again once they end.
  for (const event of ['scroll', 'animationend', 'transitionend']) {
    window.addEventListener(event, schedule, { capture: true, passive: true });
  }
  window.addEventListener('resize', schedule);
  schedule();
}
