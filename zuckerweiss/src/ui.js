// Oberflaeche: so wenig wie moeglich, im Ton eines alten Drucks
import { NAME, KARTE } from './text.js'; import { KAPITEL, PROBEN, VERSUCHE, ERGEBNIS } from './logik.js';
const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; }; export const sicher = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export class UI {
  constructor(w) {
    this.w = w; const a = (id, h = '', t = 'div') => { const e = el(t, '', h); e.id = id; w.append(e); return this[id] = e; }; a('punkt'); a('verb', '', 'button'); a('unter').setAttribute('aria-live', 'polite'); a('ziel'); a('wahl'); a('karte'); a('pruef'); a('tafel'); a('stick', '<i></i>'); a('knoepfe', '<button data-k="KeyH" aria-label="Gedanke: Was wollte ich tun?">?</button><button data-k="KeyJ" aria-label="Notizheft">Heft</button><button data-k="Escape" aria-label="Pause">II</button>'); a('hilfe'); a('heft'); a('voll'); a('pausen'); for (const x of ['wahl', 'heft', 'voll', 'pausen']) this[x].setAttribute('role', x === 'wahl' ? 'group' : 'dialog'); this.verb.hidden = this.wahl.hidden = this.heft.hidden = this.voll.hidden = this.pausen.hidden = this.hilfe.hidden = this.pruef.hidden = this.tafel.hidden = true;
  }
  sprich(id, text, name) { this.unter.innerHTML = name ? `<span><b class="s_${id}">${sicher(name)}</b> ${sicher(text)}</span>` : `<span><em>${sicher(text)}</em></span>`; this.unter.classList.add('an'); }
  geraeusch(t) { this.unter.innerHTML = `<span class="laut">[${sicher(t)}]</span>`; this.unter.classList.add('an'); }
  still() { this.unter.classList.remove('an'); }
  zeigVerb(v, touch) { if (v === this._v) return; this._v = v; this.verb.hidden = !v; this.punkt.classList.toggle('nah', !!v); if (v) this.verb.innerHTML = touch ? sicher(v) : `<kbd>E</kbd>${sicher(v)}`; }
  zeigZiel(t, dauer = 6) { clearTimeout(this._z); this.ziel.textContent = t; this.ziel.classList.add('an'); this._z = setTimeout(() => this.ziel.classList.remove('an'), dauer * 1000); }
  // Antworten: kurz gesperrt und ohne Vorauswahl, damit niemand aus Versehen antwortet. misch: Reihenfolge zufaellig
  frage(kopf, L, misch = false) {
    return new Promise(ok => {
      const W = this.wahl, R = L.map((_, i) => i), ab = performance.now() + 600; if (misch) for (let i = R.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [R[i], R[j]] = [R[j], R[i]]; }
      W.innerHTML = kopf ? `<p>${sicher(kopf)}</p>` : ''; const fertig = i => { if (performance.now() < ab) return; removeEventListener('keydown', kd); this.wahlTaste = null; W.hidden = true; ok(R[i]); }; R.forEach((r, i) => { const b = el('button', '', `<kbd>${i + 1}</kbd>${sicher(L[r])}`); b.dataset.r = r; b.onclick = () => fertig(i); W.append(b); }); const B = [...W.querySelectorAll('button')];
      this.wahlTaste = k => { const a = B.indexOf(document.activeElement); if (k === 'ArrowDown' || k === 'ArrowUp') B[(a + (k === 'ArrowDown' ? 1 : a < 0 ? 0 : -1) + B.length) % B.length].focus({ preventScroll: true }); else if (k === 'KeyE' && a >= 0) fertig(a); };
      const kd = e => { if (!this.pausen.hidden) return; const n = +(/^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1] || 0); if (n && n <= B.length) { e.preventDefault(); fertig(n - 1); } }; addEventListener('keydown', kd); W.classList.remove('da'); void W.offsetWidth; W.hidden = false; W.classList.add('da');
    });
  }
  toast(k) { const [t, x, b] = KARTE[k]; this.karte.innerHTML = `<small>Neu im Notizheft</small><strong>${sicher(t)}</strong>`; this.karte.classList.remove('an'); void this.karte.offsetWidth; this.karte.classList.add('an'); }
  kapitel(i) { const K = KAPITEL[i]; this.tafel.innerHTML = `<div class="kap"><span>${i < 5 ? 'Kapitel ' + (i + 1) : 'Epilog'}</span><h2>${K.titel}</h2><p>${K.datum}</p><p>${K.ort}</p></div>`; this.tafel.hidden = false; this.tafel.className = ''; void this.tafel.offsetWidth; this.tafel.className = 'an'; }
  kapitelWeg() { this.tafel.className = ''; setTimeout(() => { if (!this.tafel.className) this.tafel.hidden = true; }, 1300); }
  tabelle(t) { return `<div class="tab"><table><thead><tr><th></th>${Object.values(VERSUCHE).map(v => `<th>${v}</th>`).join('')}</tr></thead><tbody>${Object.entries(PROBEN).map(([p, n]) => `<tr><th>${n}</th>${Object.keys(VERSUCHE).map(v => `<td data-v="${VERSUCHE[v]}"${t[p + '.' + v] ? '' : ' class="leer"'}>${t[p + '.' + v] ? ERGEBNIS[p][v] : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`; }
  zeigHeft(stand, ziel, zu) {
    const H = this.heft; H.innerHTML = `<div class="buch"><button class="zu" aria-label="Schließen">×</button><h2>Notizheft</h2><section><h3>Was ich vorhabe</h3><p>${sicher(ziel || 'Nichts. Erst einmal nachdenken.')}</p></section>${Object.keys(stand.tabelle).length ? `<section><h3>Versuche bei Kindt</h3>${this.tabelle(stand.tabelle)}</section>` : ''}<section><h3>Was ich über diese Zeit weiß</h3>${stand.karten.length ? stand.karten.filter(k => KARTE[k]).map(k => { const [t, x, b] = KARTE[k]; return `<details><summary>${sicher(t)} <i class="${b}">${b === 'b' ? 'belegt' : 'nachgestellt'}</i></summary><p>${sicher(x)}</p></details>`; }).join('') : '<p>Noch nichts. Sehen Sie sich um.</p>'}</section></div>`; H.hidden = false; H.querySelector('.zu').onclick = zu; H.onclick = e => { if (e.target === H) zu(); }; H.querySelector('.zu').focus();
  }
  seite(html, kl = '') { this.voll.className = kl; this.voll.innerHTML = html; this.voll.hidden = false; this.voll.scrollTop = 0; return this.voll; }
  seiteWeg() { this.voll.hidden = true; this.voll.innerHTML = ''; }
  // Die Pause liegt ueber allem und laesst stehen, was darunter offen ist
  pauseZeig(html) { this.pausen.innerHTML = html; this.pausen.hidden = false; return this.pausen; }
  pauseWeg() { this.pausen.hidden = true; this.pausen.innerHTML = ''; }
  // Steuerung in einem Satz, bis man sich bewegt und umgesehen hat
  zeigHilfe(touch) { this.hilfe.innerHTML = touch ? '<span>Linke Bildhälfte: <b>laufen</b></span><span>Rechte Bildhälfte: <b>umsehen</b></span><span>Knopf unten rechts: <b>benutzen</b></span>' : '<span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> laufen</span><span>Maus: umsehen</span><span><kbd>E</kbd> benutzen</span><span><kbd>H</kbd> Was wollte ich?</span>'; this.hilfe.hidden = false; }
  hilfeWeg() { this.hilfe.hidden = true; }
}
export { NAME };
