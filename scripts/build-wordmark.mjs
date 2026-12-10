import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const FONTS_DIR = path.join(ROOT, 'assets', 'fonts');

function findCustomFont() {
  if (!fs.existsSync(FONTS_DIR)) return null;
  for (const ext of ['otf', 'ttf', 'woff2']) {
    const candidate = path.join(FONTS_DIR, `dwarka-wordmark.${ext}`);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

const found = findCustomFont();
if (!found) {
  console.log(
    '[wordmark:build] No font supplied at assets/fonts/dwarka-wordmark.(otf|ttf|woff2). Keeping original hand-drawn vector wordmark in src/loader/wordmark.ts (logged in ASSETS_TO_SUPPLY.md).'
  );
  process.exit(0);
}

console.log(
  `[wordmark:build] Detected ${path.relative(ROOT, found)}. Verify its open license in CREDITS.md before outlining with opentype.js / fontTools.`
);
