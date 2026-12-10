import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { buildChakra } from './src/loader/buildChakra';
import { renderLoaderShellHtml } from './src/loader/inlineShell';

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
  const ogEmblemSvg = buildChakra({
    N: 11,
    size: 512,
    detail: 2,
    includeRing: false,
    includeTrail: false,
  }).replace(
    '<svg ',
    '<svg style="background:#000000" '
  );

  return {
    name: 'dwarka-loader-and-emblem',
    transformIndexHtml(html) {
      const faviconSvg = buildChakra({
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
