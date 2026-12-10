import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { buildChakra } from './src/loader/buildChakra';
import { renderLoaderShellHtml } from './src/loader/inlineShell';
import { renderDwarkaWordmarkSvg } from './src/loader/wordmark';

function dwarkaBlocklistGuardPlugin(): Plugin {
  return {
    name: 'dwarka-archetype-blocklist-guard',
    buildStart() {
      const cfgPath = path.resolve(__dirname, 'src/dwarka/config.ts');
      const src = fs.readFileSync(cfgPath, 'utf8');
      const regMatch = src.match(/DWARKA_ARCHETYPE_REGISTRY[^=]*=\s*\[([\s\S]*?)\]\s*as const/);
      const forbMatch = src.match(/FORBIDDEN_ARCHETYPES\s*=\s*\[([\s\S]*?)\]\s*as const/);
      if (!regMatch || !forbMatch) {
        this.error('Unable to locate DWARKA_ARCHETYPE_REGISTRY or FORBIDDEN_ARCHETYPES in config.ts');
      }
      const extract = (block: string) =>
        Array.from(block.matchAll(/'([^']+)'/g)).map((m) => m[1].toLowerCase());
      const registry = extract(regMatch[1]);
      const forbidden = extract(forbMatch[1]);
      for (const item of registry) {
        for (const bad of forbidden) {
          if (item === bad || item.includes(bad)) {
            this.error(`Build blocked: forbidden modern archetype "${item}" matches "${bad}"`);
          }
        }
      }
    },
  };
}

function dwarkaLoaderAndEmblemPlugin(): Plugin {
  const ogChakra = buildChakra({
    CHAKRA_STYLE: 'v2',
    N: 12,
    size: 380,
    detail: 2,
    includeRing: true,
    includeTrail: false,
  })
    .replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg x="410" y="48"')
    .replace('width="380" height="380"', 'width="380" height="380"');
  const ogWordmark = renderDwarkaWordmarkSvg({
    gradientId: 'og-wm-grad',
    decorative: true,
  }).replace('<svg xmlns="http://www.w3.org/2000/svg"', '<svg x="420" y="466" width="360" height="103"');

  const ogEmblemSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630" role="img" aria-label="Dwarka"><rect width="1200" height="630" fill="#000000" />${ogChakra}${ogWordmark}</svg>`;

  return {
    name: 'dwarka-loader-and-emblem',
    transformIndexHtml(html) {
      const faviconSvg = buildChakra({
        CHAKRA_STYLE: 'v2',
        N: 8,
        size: 64,
        detail: 1,
        includeRing: false,
        includeTrail: false,
      });
      const faviconDataUri = `data:image/svg+xml,${encodeURIComponent(faviconSvg)}`;
      const loaderHtml = renderLoaderShellHtml();
      return html
        .replace('__DWARKA_FAVICON_HREF__', faviconDataUri)
        .replace('<!--__DWARKA_LOADER_SHELL__-->', loaderHtml);
    },
    configureServer(server) {
      server.middlewares.use('/og-dwarka.svg', (_req, res) => {
        res.setHeader('Content-Type', 'image/svg+xml');
        res.end(ogEmblemSvg);
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'og-dwarka.svg',
        source: ogEmblemSvg,
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), dwarkaBlocklistGuardPlugin(), dwarkaLoaderAndEmblemPlugin()],
  build: {
    target: 'esnext',
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
});
