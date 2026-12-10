export interface WordmarkRenderOptions {
  /** SVG width attribute / CSS class helper. */
  id?: string;
  /** Disable SVG gradient defs when embedded inside another SVG carrying its own gradient. */
  gradientId?: string;
  /** Decorative aria-hidden override when used inside an already-labelled composite image (e.g. OG). */
  decorative?: boolean;
}

/**
 * Hand-crafted original Devanagari-style lowercase Latin wordmark for "dwarka".
 * Features a continuous shirorekha headline bar (~41% from top of ink, ~6% thick),
 * tall hooked wedge ascenders on 'd' and 'k', pointed 'w' valleys with oblique nib toes,
 * tilted almond counters on 'd'/'a'/'a', and sharp angled calligraphic chisel terminals.
 * Ink bounds: x=[6..346] (340w), y=[2..98] (96h) -> 3.54:1 aspect ratio.
 */
export const WORDMARK_VIEWBOX = '0 0 352 100';
export const WORDMARK_INK_WIDTH = 340;
export const WORDMARK_INK_HEIGHT = 96;
export const WORDMARK_INK_ASPECT = Number((WORDMARK_INK_WIDTH / WORDMARK_INK_HEIGHT).toFixed(3));

/** Continuous horizontal shirorekha bar (~41% down from ink top y=2, ~6% of 96 = 5.8 high). */
const SHIROREKHA_PATH =
  'M 8 38.4 L 346 38.4 L 343.2 44.2 L 6 44.2 Z';

/** Individual calligraphic Devanagari-style lowercase letterpaths hanging from the headline bar. */
const LETTER_PATHS: readonly string[] = [
  // 'd': tall hooked wedge ascender rising above bar + vertical stem down + tilted almond bowl (evenodd counter)
  'M 48.5 41 L 48.5 14 C 48.5 7.5 43.2 4.2 36.5 2 C 44.5 1.8 55.5 5.2 59.5 11.8 L 59.5 92.2 L 48.2 98 L 48.2 87 C 42.5 94.6 32.8 97.6 22.5 95.8 C 10.2 93.6 5.5 83.2 8.2 71.0 C 11.4 56.2 25.6 46.8 39.2 49.4 C 43.4 50.2 46.4 51.8 48.5 54.0 Z M 47.8 61.2 C 43.2 57.2 36.0 56.8 29.8 60.4 C 22.2 64.8 17.6 73.2 19.8 80.2 C 21.6 86.2 28.8 88.2 36.4 85.2 C 42.6 82.8 47.2 77.6 48.2 71.2 Z',

  // 'w': two pointed hanging valleys with oblique chisel toes
  'M 70.5 42.5 L 82.0 42.5 L 92.6 77.2 L 103.2 43.0 L 113.8 43.0 L 124.4 77.2 L 135.0 42.5 L 145.5 42.5 L 128.4 98 L 118.4 94.6 L 108.5 63.5 L 97.4 98 L 87.4 94.6 Z',

  // first 'a': hanging vertical stem with chisel foot + tilted almond bowl (evenodd counter)
  'M 187.5 42.5 L 198.5 42.5 L 198.5 92.2 L 187.2 98 L 187.2 87 C 181.5 94.6 171.8 97.6 161.5 95.8 C 149.2 93.6 144.5 83.2 147.2 71.0 C 150.4 56.2 164.6 46.8 178.2 49.4 C 182.4 50.2 185.4 51.8 187.5 54.0 Z M 186.8 61.2 C 182.2 57.2 175.0 56.8 168.8 60.4 C 161.2 64.8 156.6 73.2 158.8 80.2 C 160.6 86.2 167.8 88.2 175.4 85.2 C 181.6 82.8 186.2 77.6 187.2 71.2 Z',

  // 'r': hanging stem + crisp flared Devanagari calligraphic shoulder hook
  'M 208.5 42.5 L 219.5 42.5 L 219.5 55.2 C 223.8 49.0 230.8 46.2 239.2 48.0 C 242.5 48.7 245.0 50.4 246.2 52.8 L 238.5 63.5 C 236.5 60.0 233.5 58.6 230.0 59.5 C 224.2 61.0 219.5 67.2 219.5 75.5 L 219.5 92.5 L 208.5 98 Z',

  // 'k': tall hooked wedge ascender + stem + diagonal wings spaced cleanly before final 'a'
  'M 251.0 13.5 C 251.0 7.2 245.8 4.0 239.0 2.0 C 247.2 1.8 258.0 5.0 262.2 11.8 L 262.2 64.0 L 281.5 42.5 L 294.2 42.5 L 274.0 64.2 L 296.0 97.5 L 282.6 97.5 L 266.2 71.8 L 262.2 76.2 L 262.2 92.5 L 251.0 98 Z',

  // final 'a': cleanly separated tilted almond bowl + hanging stem ending near bar right edge
  'M 333.5 42.5 L 343.8 42.5 L 343.8 92.2 L 332.8 98 L 332.8 87 C 327.2 94.6 317.8 97.6 307.5 95.8 C 295.6 93.6 291.0 83.2 293.6 71.0 C 296.8 56.2 310.8 46.8 324.2 49.4 C 328.4 50.2 331.4 51.8 333.5 54.0 Z M 332.8 61.2 C 328.2 57.2 321.0 56.8 314.8 60.4 C 307.2 64.8 302.6 73.2 304.8 80.2 C 306.6 86.2 313.8 88.2 321.4 85.2 C 327.6 82.8 332.2 77.6 333.2 71.2 Z',
];

export function getWordmarkPaths(): { shirorekha: string; letters: readonly string[] } {
  return { shirorekha: SHIROREKHA_PATH, letters: LETTER_PATHS };
}

/**
 * Renders the "dwarka" wordmark as pure inline vector SVG using a vertical light-gold (#F6C657)
 * to gold (#E3A21A) fill gradient with CSS-only entrance reveal hooks (.dwarka-wm-bar, .dwarka-wm-letters).
 */
export function renderDwarkaWordmarkSvg(opts: WordmarkRenderOptions = {}): string {
  const gradId = opts.gradientId ?? 'dwarka-wm-grad';
  const idAttr = opts.id ? ` id="${opts.id}"` : '';
  const ariaAttrs = opts.decorative
    ? 'aria-hidden="true"'
    : 'role="img" aria-label="Dwarka"';
  const lettersMarkup = LETTER_PATHS.map(
    (d) => `<path d="${d}" fill="url(#${gradId})" fill-rule="evenodd" />`
  ).join('');

  return `<svg${idAttr} xmlns="http://www.w3.org/2000/svg" viewBox="${WORDMARK_VIEWBOX}" ${ariaAttrs} shape-rendering="geometricPrecision"><defs><linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#F6C657" /><stop offset="100%" stop-color="#E3A21A" /></linearGradient></defs><g class="dwarka-wm-bar"><path d="${SHIROREKHA_PATH}" fill="url(#${gradId})" /></g><g class="dwarka-wm-letters">${lettersMarkup}</g></svg>`;
}
