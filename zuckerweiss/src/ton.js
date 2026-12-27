// Ton: Stimmen, Raumklang, Musik. Ohne Freigabe des Browsers bleibt alles still, das Spiel laeuft trotzdem.
const warte = s => new Promise(r => setTimeout(r, s * 1000));
export class Ton {
  constructor() { this.puf = new Map(); this.loops = {}; this.laut = { stimme: 1, rest: 1 }; this.hoer = [0, 1.6, 0, 0, 0, -1]; }
  start() {
    if (this.c) { this.c.resume?.(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    try { const c = this.c = new C(); this.aus = c.createDynamicsCompressor(); this.aus.threshold.value = -14; this.aus.ratio.value = 3; this.haupt = c.createGain(); this.haupt.gain.value = this.pegel ?? 1; this.aus.connect(this.haupt); this.haupt.connect(c.destination); this.rest = c.createGain(); this.rest.connect(this.aus); this.duck = c.createGain(); this.duck.connect(this.rest); this.st = c.createGain(); this.st.gain.value = 1.15; this.st.connect(this.aus); this.ana = c.createAnalyser(); this.ana.fftSize = 1024; this.ana.smoothingTimeConstant = .3; this.sp = new Uint8Array(512); c.resume?.(); } catch { this.c = null; }
  }
  lade(n) { if (!this.puf.has(n)) this.puf.set(n, fetch(`./snd/${n}.mp3`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(b => this.c ? this.c.decodeAudioData(b) : null).catch(() => null)); return this.puf.get(n); }
  vor(...n) { if (this.c) n.flat().forEach(x => this.lade(x)); }
  lage(p, f) { this.hoer = [p.x, p.y, p.z, f.x, f.y, f.z]; const l = this.c?.listener; if (!l) return; if (l.positionX) { const t = this.c.currentTime + .03; [l.positionX, l.positionY, l.positionZ, l.forwardX, l.forwardY, l.forwardZ].forEach((a, i) => a.linearRampToValueAtTime(this.hoer[i], t)); } else { l.setPosition(p.x, p.y, p.z); l.setOrientation(f.x, f.y, f.z, 0, 1, 0); } }
  raum(pos, ref = 1.2, f = 1.1) { const p = this.c.createPanner(); p.panningModel = 'HRTF'; p.refDistance = ref; p.rolloffFactor = f; p.positionX ? (p.positionX.value = pos.x, p.positionY.value = pos.y, p.positionZ.value = pos.z) : p.setPosition(pos.x, pos.y, pos.z); return p; }
  async spiel(n, { v = 1, pos = null, rate = 1, dumpf = 0, nach = 0 } = {}) { if (!this.c) return; const b = await this.lade(n); if (!b || !this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = v; let e = s; if (dumpf) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dumpf; e.connect(f); e = f; } if (pos) { const p = this.raum(pos); e.connect(p); e = p; } e.connect(g); g.connect(this.rest); s.start(c.currentTime + nach); return s; }
  async loop(k, n, v, zeit = 1.5, pos = null) {
    if (!this.c) return; const a = this.loops[k], t = this.c.currentTime; if (a && a.n === n) { a.v = v; a.g?.gain.setTargetAtTime(v, t, zeit / 3); return; } if (a) { a.g?.gain.setTargetAtTime(0, t, zeit / 3); a.s?.stop(t + zeit * 2); a.tot = true; delete this.loops[k]; } if (!n || !v) return;
    const o = this.loops[k] = { n, v }; const b = await this.lade(n); if (!b || o.tot || !this.c) return; const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(o.v, c.currentTime, zeit / 3); if (pos) { const p = this.raum(pos, 1, 1.4); s.connect(p); p.connect(g); } else s.connect(g); g.connect(k === 'musik' || k === 'druck' ? this.duck : this.rest); s.start(); Object.assign(o, { s, g });
  }
  // Stimme: liefert Dauer sofort und ein Versprechen fuers Ende
  async stimme(id, pos, text, tempo) {
    const len = Math.max(1.3, .5 + text.length * .062); this.haltSt = false; if (!this.c) { await this.halt(len / tempo); return; } const b = await Promise.race([this.lade('v_' + id), warte(4)]); if (!b) { await this.halt(len / tempo); return; }
    const c = this.c, s = c.createBufferSource(); s.buffer = b; this.rede = s; s.connect(this.ana); if (pos) { const p = this.raum(pos, 1.6, .7); s.connect(p); p.connect(this.st); } else s.connect(this.st); this.duck.gain.setTargetAtTime(.45, c.currentTime, .15); s.start(); await this.halt(b.duration / tempo); try { s.stop(); } catch { } this.rede = null; this.duck.gain.setTargetAtTime(1, c.currentTime, .5);
  }
  // Zaehlt nur, solange nicht pausiert ist: Der Satz geht danach weiter, wo er stand
  async halt(s) { while (s > 0 && !this.haltSt) { const a = performance.now(); await warte(.05); if (!this.steht) s -= (performance.now() - a) / 1000; } }
  weiter() { this.haltSt = true; }
  mund() { if (!this.rede || !this.ana) return [0, 0, 0]; this.ana.getByteFrequencyData(this.sp); const m = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += this.sp[i]; return s / (b - a) / 255; }; const t = m(3, 14), mi = m(14, 45), h = m(60, 160); return [Math.max(0, t * .75 + mi * .7 - .38) * 1.5, Math.max(0, h - .12) * 2, Math.max(0, t - mi * 1.15) * 1.1]; }
  pegeln(v) { this.pegel = v; this.haupt?.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  pause(an) { this.steht = an; if (this.c) an ? this.c.suspend() : this.c.resume(); }
}
