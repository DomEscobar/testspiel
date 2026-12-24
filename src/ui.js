// DOM-Schicht: Bildschirme und HUD. Fremde Texte (Namen) nur per textContent.
import { touch } from './input.js';
export const $ = id => document.getElementById(id);
export const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
const svg = id => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); u.setAttribute('href', '#' + id); s.append(u); return s; };
export const NAMES = [['Leiser Schleicher', 'Hauch des Todes', 'Der Stille Uwe'], ['Solider Knatterer', 'Klassischer Kracher', 'Amtlich'], ['DONNERHALL', 'APOKALYPSE', 'SCHALLMAUER']];
export class UI {
  constructor() {
    document.body.classList.toggle('t', touch); this.c = {}; this.cur = 'load'; this.back = 'title';
    let t = ''; for (let i = 0; i <= 10; i++) { const a = (-130 + i * 26) * Math.PI / 180, r = i % 5 ? 36 : 33; t += `<path d="M${60 + Math.sin(a) * r} ${58 - Math.cos(a) * r}L${60 + Math.sin(a) * 39} ${58 - Math.cos(a) * 39}"/>`; } $('ticks').innerHTML = t;
    for (const [d, n] of [[0, 'N'], [90, 'O'], [180, 'S'], [270, 'W']]) this.mark(n, d * Math.PI / 180, '', n); for (let i = 0; i < 24; i++) if (i % 6) this.mark('t' + i, i * 15 * Math.PI / 180, 't', '');
  }
  show(n) { this.cur = n; document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === n)); }
  sub(n) { this.back = this.cur; this.show(n); }
  css(e, k, v) { const q = e + k; if (this.c[q] === v) return; this.c[q] = v; $(e).style.setProperty(k, v); }
  txt(e, v) { if (this.c[e] === v) return; this.c[e] = v; $(e).textContent = v; }
  cls(e, v) { if (this.c['c' + e] === v) return; this.c['c' + e] = v; $(e).className = v; }
  hid(e, v) { if (this.c['h' + e] === v) return; this.c['h' + e] = v; $(e).hidden = v; }
  mark(id, a, c, x) { this.marks ??= {}; const s = el('span', c, x); $('cs').append(s); this.marks[id] = { s, a }; return s; }
  compass(yaw) { const w = this.cw ??= $('comp').clientWidth || 200, F = 1.9; for (const k in this.marks) { const m = this.marks[k], q = this.marks.lift; let d = m.a - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); const v = Math.abs(d) < F / 2 + .1 && !m.off && (m === q || !q || k[0] === 'p' || Math.abs(Math.atan2(Math.sin(m.a - q.a), Math.cos(m.a - q.a))) > .3); m.s.style.display = v ? '' : 'none'; if (v) m.s.style.left = (w / 2 + d / F * w).toFixed(1) + 'px'; } }
  setMark(id, a, x, c) { if (!this.marks[id]) this.mark(id, 0, c || '', x); this.marks[id].a = a; this.marks[id].off = a === null; }
  delMark(id) { this.marks[id]?.s.remove(); delete this.marks[id]; }
  fuses(need, ins, me) { const k = need + ',' + ins + ',' + me; if (this.c.fu === k) return; this.c.fu = k; const f = $('fus'); f.replaceChildren(); for (let i = 0; i < need; i++) { const s = svg('i-fuse'); if (i < ins) s.classList.add('in'); else if (i < ins + me) s.classList.add('me'); f.append(s); } }
  gauge(g, hot) { this.css('needle', 'transform', `rotate(${(-130 + g * 2.6).toFixed(1)}deg)`); const c = hot ? 'hot' : ''; if (this.c.gh !== c) { this.c.gh = c; $('gauge').setAttribute('class', c); } }
  bars(hp, st) { $('vit').querySelector('.hp i').style.transform = `scaleX(${Math.max(0, hp / 100).toFixed(3)})`; $('vit').querySelector('.st i').style.transform = `scaleX(${Math.max(0, st / 100).toFixed(3)})`; }
  big(t, s, l = 2) { const b = $('big'); b.replaceChildren(t); if (s) b.append(el('small', '', s)); b.className = 'l' + l; void b.offsetWidth; b.classList.add('go'); }
  ring(r) { const e = $('ring'); e.style.setProperty('--r', r); e.classList.remove('go'); void e.offsetWidth; e.classList.add('go'); }
  note(t, ms = 3200) { const n = $('note'); n.textContent = t; n.classList.add('on'); clearTimeout(this.nt); this.nt = setTimeout(() => n.classList.remove('on'), ms); }
  card(a, b, c) { const e = $('card'), n = e.cloneNode(true); n.querySelector('small').textContent = a; n.querySelector('h2').textContent = b; n.querySelector('p').textContent = c; n.hidden = false; e.replaceWith(n); }
  prompt(key, t, k = 0) { if (!t) { this.hid('prompt', true); return; } this.hid('prompt', false); const p = $('prompt'), id = key + t; if (this.c.pr !== id) { this.c.pr = id; p.children[0].textContent = key; p.children[1].textContent = t; } p.children[2].style.transform = `scaleX(${k})`; }
  team(list) { const T = $('team'); while (T.children.length > list.length) T.lastChild.remove(); list.forEach((p, i) => { let e = T.children[i]; if (!e) { e = el('div', 'tm'); e.append(el('span')); const d = el('div'); d.append(el('i')); e.append(d); T.append(e); } const s = p.dead ? ' (tot)' : p.down ? ' am Boden' : p.fu ? ` · ${p.fu} Sich.` : ''; const t = p.n + s; if (e.firstChild.textContent !== t) e.firstChild.textContent = t; e.className = 'tm' + (p.down && !p.dead ? ' dn' : ''); const b = e.lastChild.firstChild; b.style.width = p.hp + '%'; b.style.background = p.col; }); }
  slots(list) { const S = $('slots'), key = JSON.stringify(list); if (this.c.sl === key) return; this.c.sl = key; S.replaceChildren(); for (let i = 0; i < 4; i++) { const p = list[i], d = el('div', 'slot' + (p ? '' : ' e')); if (p) { d.innerHTML = `<svg viewBox="0 0 90 120"><rect width="90" height="120" fill="#1b150b"/><path d="M8 120C10 84 24 74 45 74s35 10 37 46Z" fill="${p.col}"/><path d="M45 12c17 0 25 13 25 31 0 20-9 33-25 33S20 63 20 43c0-18 8-31 25-31Z" fill="${p.col}"/><path d="M45 25c12 0 17 8 17 20 0 14-6 24-17 24S28 59 28 45c0-12 5-20 17-20Z" fill="#17130c"/><circle cx="37" cy="42" r="6.500" fill="#cfd6c0"/><circle cx="53" cy="42" r="6.500" fill="#cfd6c0"/><circle cx="45" cy="59" r="6" fill="#3b372c"/></svg>`; d.append(el('b', '', p.n), el('span', '', p.host ? 'Host' : p.me ? 'Du' : 'Bereit')); } else d.append(el('span', '', 'Freier Platz')); S.append(d); } }
  stats(list) { const S = $('stats'); S.replaceChildren(); for (const p of list) { const r = el('div', 'stat'); r.append(el('b', '', p.n)); for (const [v, l] of [[p.s[0], p.s[0] === 1 ? 'Furz' : 'Fürze'], [p.s[1], 'davon Donner'], [p.s[2], 'Monster besiegt']]) { const c = el('span', '', l); c.prepend(el('i', '', String(v | 0))); r.append(c); } S.append(r); } }
  stick(x, y, dx, dy, on, run) { const s = $('stick'); s.classList.toggle('on', on); s.classList.toggle('run', !!run); if (on) { s.style.left = x + 'px'; s.style.top = y + 'px'; } else { s.style.left = s.style.top = ''; } s.firstElementChild.style.transform = `translate(${dx}px,${dy}px)`; }
}
