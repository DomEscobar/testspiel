// Spielserver: liefert dist/ aus und leitet Nachrichten innerhalb eines Raums weiter (max. 4 Spieler).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { WebSocketServer } from 'ws'; import { schmiede } from './server/schmiede.mjs';
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist'), PORT = +process.env.PORT || 8080, rooms = new Map();
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.json': 'application/json', '.png': 'image/png' };
const S = schmiede(); if (S.test) console.log('Boss-Schmiede im TESTMODUS: nichts wird abgebucht, Koerper und Stimme kommen von Detlef'); else if (!S.offen) console.log('Boss-Schmiede geschlossen. Es fehlt: ' + S.fehlt.join(', '));
const srv = http.createServer((q, r) => {
  let p; try { p = decodeURIComponent(new URL(q.url, 'http://x').pathname); } catch { r.writeHead(400).end(); return; } if (p.includes('\0')) { r.writeHead(400).end(); return; }
  if (p === '/healthz') { r.writeHead(200, { 'content-type': 'text/plain' }).end('dicke-luft'); return; }
  if (p.startsWith('/api/')) { S.bearbeite(q, r, p); return; }
  if (p === '/glutfall' || p === '/zuckerweiss') { r.writeHead(302, { location: p + '/' }).end(); return; }
  const f = path.normalize(path.join(ROOT, p.endsWith('/') ? p + 'index.html' : p)); if (!f.startsWith(ROOT + path.sep)) { r.writeHead(403).end(); return; }
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404).end('404'); return; } r.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': /^\/((glutfall|zuckerweiss)\/)?assets\//.test(p) ? 'public,max-age=31536000,immutable' : 'no-cache' }).end(d); });
});
const wss = new WebSocketServer({ server: srv, maxPayload: 16384 });
wss.on('connection', (ws, q) => {
  let code = ''; try { code = (new URL(q.url, 'http://x').searchParams.get('room') || '').toUpperCase(); } catch { } if (!/^[A-Z0-9]{4,8}$/.test(code)) { ws.close(1008, 'Ungueltiger Raum'); return; }
  const R = rooms.get(code) || rooms.set(code, new Set()).get(code); if (R.size >= 4) { ws.close(1008, 'Raum ist voll'); return; } R.add(ws); let id = null, n = 0, t0 = Date.now(); ws.alive = true; ws.on('pong', () => ws.alive = true); ws.on('error', () => { });
  ws.on('message', m => { const now = Date.now(); if (now - t0 > 1000) { t0 = now; n = 0; } if (++n > 80) return; const s = m.toString(); if (!id) { try { id = String(JSON.parse(s).i).slice(0, 16); } catch { return; } } for (const o of R) if (o !== ws && o.readyState === 1 && o.bufferedAmount < 2e5) o.send(s); });
  ws.on('close', () => { R.delete(ws); if (id) for (const o of R) o.send(JSON.stringify({ i: id, bye: 1 })); if (!R.size) rooms.delete(code); });
});
setInterval(() => { for (const w of wss.clients) { if (!w.alive) { w.terminate(); continue; } w.alive = false; w.ping(); } }, 15000);
srv.listen(PORT, () => console.log('Dicke Luft laeuft auf http://localhost:' + PORT));
