// Netzwerk: jeder Peer haelt EIN aktuelles Zustandsobjekt + Ereignis-Ausgangskorb (Sequenznummern). Gleiche API fuer alle Transporte.
const uid = () => Math.random().toString(36).slice(2, 10);
class Net {
  constructor(kind) { this.kind = kind; this.id = uid(); this.me = {}; this.peers = new Map(); this.out = []; this.seq = 0; this.seen = new Map(); this.onEvent = () => { }; this.onLeave = () => { }; this.last = 0; this.rate = 50; this.status = 'ok'; }
  set(p) { Object.assign(this.me, p); }
  event(...e) { this.out.push([++this.seq, ...e]); if (this.out.length > 14) this.out.shift(); this.last = 0; this.onEvent(this.id, e); }
  tick(now) { if (now - this.last < this.rate) return; this.last = now; this.me.h = now / 3000 | 0; /* Lebenszeichen, auch wenn sich nichts aendert */ this.me.e = this.out; this.send(this.me); }
  recv(id, d) {
    if (id === this.id || !d || typeof d !== 'object') return; const neu = !this.peers.has(id); if (neu && this.peers.size >= 3 && this.kind !== 'solo') { const j = [...this.peers.values()]; if (j.length >= 3) return; }
    this.peers.set(id, { d, t: performance.now() }); const ev = Array.isArray(d.e) ? d.e : [];
    if (neu) this.seen.set(id, Math.max(0, ...ev.map(e => +e[0] || 0))); let s = this.seen.get(id) || 0;
    for (const e of ev) if (Array.isArray(e) && e[0] > s) { s = e[0]; try { this.onEvent(id, e.slice(1)); } catch (x) { console.warn(x); } } this.seen.set(id, s);
  }
  drop(id) { if (this.peers.delete(id)) { this.seen.delete(id); this.onLeave(id); } }
  prune(now, ms = 8000) { for (const [id, p] of this.peers) if (now - p.t > ms) this.drop(id); }
  send() { } close() { }
}
export class Solo extends Net { constructor() { super('solo'); } }

class Local extends Net { // zwei Tabs im selben Browser (Tests)
  constructor(code) { super('local'); this.c = new BroadcastChannel('gf-' + code); this.c.onmessage = ({ data }) => data.bye ? this.drop(data.i) : this.recv(data.i, data.d); }
  send(d) { this.c.postMessage({ i: this.id, d }); } close() { this.c.postMessage({ i: this.id, bye: 1 }); this.c.close(); }
}
class Relay extends Net { // eigener Node-Server (server.mjs)
  constructor(ws) { super('server'); this.ws = ws; ws.onmessage = m => { const d = JSON.parse(m.data); d.bye ? this.drop(d.i) : this.recv(d.i, d.d); }; ws.onclose = () => { this.status = 'weg'; }; }
  send(d) { if (this.ws.readyState === 1 && this.ws.bufferedAmount < 60000) this.ws.send(JSON.stringify({ i: this.id, d })); } close() { this.ws.close(); }
}
class Room extends Net { // Claude-Artifact: Presence in benanntem Raum
  constructor(r) { super('claude'); this.r = r; this.rate = 45; this.last5 = ''; this.un = r.onPeers(({ joined, updated, left }) => { for (const p of [...joined, ...updated]) { if (p.sameTab) { this.id = p.peer; continue; } if (p.presence && p.presence.v) this.recv(p.peer, p.presence); } for (const p of left) this.drop(p.peer); }, e => { this.status = e.code; }); }
  prune(now) { super.prune(now, 20000); }
  send(d) { const p = { v: 1 }; for (const k in d) p[k] = d[k] === undefined ? null : d[k]; this.r.presence(p).catch(e => { this.status = e.code; if (e.code === 'invalid_argument') { this.out.splice(0, this.out.length - 4); } }); }
  close() { this.un(); this.r.leave().catch(() => { }); }
}
class P2P extends Net { // WebRTC, Signalisierung ueber oeffentliche Nostr-Relays
  constructor(lib, code) { super('p2p'); this.room = lib.joinRoom({ appId: 'glutfall-coop-v1' }, code); this.a = this.room.makeAction('s'); this.map = {}; const h = (d, x) => { const p = x.peerId; this.map[p] = d.i; this.recv(d.i, d.d); }; this.a.onMessage(h); this.room.onPeerLeave(x => { const p = typeof x === 'string' ? x : x.peerId; if (this.map[p]) this.drop(this.map[p]); }); }
  send(d) { this.a.send({ i: this.id, d }).catch?.(() => { }); } close() { this.room.leave(); }
}
let roomNs; export const claudeRoom = () => roomNs ??= (async () => { try { return window.claude?.use ? await Promise.race([window.claude.use('room'), new Promise(r => setTimeout(r, 9000, null))]) : null; } catch { return null; } })();
const timeout = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(r, ms, new Error('timeout')))]);

export async function connect(code) {
  const force = new URLSearchParams(location.search).get('net'); if (force === 'local') return new Local(code);
  const ns = await claudeRoom(); if (ns) return new Room(await timeout(ns.join('gf-' + code.toLowerCase()), 12000));
  if (window.claude?.use) throw new Error('Mehrspieler braucht hier ein angemeldetes Claude-Konto mit Zugriff auf diese Seite.');
  if (force !== 'p2p' && /^http/.test(location.protocol)) try { // eigener Server vorhanden?
    const h = await timeout(fetch('../healthz', { cache: 'no-store' }), 2500); if (h.ok && (await h.text()).trim() === 'dicke-luft') { const ws = new WebSocket(location.href.replace(/^http/, 'ws').replace(/[?#].*$/, '').replace(/[^/]*$/, '').replace(/[^/]+\/$/, '') + 'ws?room=GF' + code); await timeout(new Promise((o, r) => { ws.onopen = o; ws.onerror = () => r(new Error('ws')); ws.onclose = e => r(new Error(e.reason || 'Raum ist voll')); }), 5000); return new Relay(ws); }
  } catch (e) { if (/voll/.test(e.message)) throw e; }
  return new P2P(await import('trystero'), code);
}
export const newCode = () => { const A = 'ABCDEFGHKLMNPRSTUVWXYZ'; return Array.from({ length: 4 }, () => A[Math.random() * A.length | 0]).join(''); };
