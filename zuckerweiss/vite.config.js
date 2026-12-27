import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
const here = import.meta.dirname, out = path.join(here, '../dist/zuckerweiss');
// Modelle zusaetzlich als JSON, weil manche Hoster .glb nur als Download ausliefern
const modelle = { name: 'glb-json', apply: 'build', closeBundle() { const d = out + '/mdl/'; for (const f of readdirSync(d)) if (f.endsWith('.glb')) writeFileSync(d + f.replace('.glb', '.json'), JSON.stringify({ glb: readFileSync(d + f).toString('base64') })); } };
export default defineConfig({ root: here, base: './', plugins: [modelle], build: { outDir: out, emptyOutDir: true, target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false }, server: { port: 5299 } });
