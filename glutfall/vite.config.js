import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, out = path.join(here, '../dist/glutfall');
// Modelle zusaetzlich als JSON, weil manche Hoster .glb nur als Download ausliefern
const models = { name: 'glb-json', apply: 'build', closeBundle() { for (const d of [out + '/mdl/', ...readdirSync(out + '/bosse', { withFileTypes: true }).filter(e => e.isDirectory()).map(e => `${out}/bosse/${e.name}/`)]) for (const f of readdirSync(d)) if (f.endsWith('.glb')) writeFileSync(d + f.replace('.glb', '.json'), JSON.stringify({ glb: readFileSync(d + f).toString('base64') })); } };
export default defineConfig({ root: here, base: './', plugins: [models], build: { outDir: out, emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false }, server: { port: 5199, proxy: { '/api': { target: 'http://127.0.0.1:8080', changeOrigin: false } } } });
