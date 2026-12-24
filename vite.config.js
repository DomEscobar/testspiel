import { defineConfig } from 'vite';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
// Modelle zusaetzlich als JSON, weil manche Hoster .glb nur als Download ausliefern
const models = { name: 'glb-json', closeBundle() { const d = 'dist/a/mdl/'; for (const f of readdirSync(d)) if (f.endsWith('.glb')) writeFileSync(d + f.replace('.glb', '.json'), JSON.stringify({ glb: readFileSync(d + f).toString('base64') })); } };
export default defineConfig({ base: './', plugins: [models], build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 1500, modulePreload: false } });
