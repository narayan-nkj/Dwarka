import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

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

export default defineConfig({
  plugins: [react(), dwarkaBlocklistGuardPlugin()],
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
