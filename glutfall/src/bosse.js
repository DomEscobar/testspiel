// Alle Gegner: Angriffslisten und Bewegungen je Kennung. Ohne Browser lauffaehig.
import { BOSS } from './clips.js'; import { MIF, MATK } from './mifuel.js';
// r Reichweite, a Winkel (halb), w Gewicht, p ab Phase, cd Abklingzeit, tr [drehen bis, Tempo], nx Folgeangriffe
export const ATK = {
  sweepR: { r: [2.5, 13.5], a: 1.3, w: 4, p: 1, cd: 3, tr: [.98, 1.5], nx: ['sweepL', 'slam', 'spin'] },
  sweepL: { r: [2.5, 13.5], a: 1.3, w: 3, p: 1, cd: 3, tr: [.75, 1.6], nx: ['sweepR', 'thrust', 'slam'] },
  slam: { r: [5, 14], a: .6, w: 3, p: 1, cd: 5, tr: [1.24, 1.4] },
  slamLate: { r: [5, 14], a: .6, w: 2.4, p: 1, cd: 9, tr: [1.9, 1.2] },
  thrust: { r: [9, 20], a: .5, w: 4, p: 1, cd: 5, tr: [1.04, 1.7], nx: ['sweepR', 'spin'] },
  stomp: { r: [0, 5.5], a: 3.2, w: 3, p: 1, cd: 5, tr: [.6, .8] },
  kick: { r: [2, 7.5], a: .7, w: 2.6, p: 1, cd: 6, tr: [.5, 2], nx: ['slam', 'sweepL', 'stomp'] },
  fist: { r: [2, 8], a: 1.2, w: 2.2, p: 1, cd: 6, tr: [.84, 1.4], nx: ['sweepR', 'kick'] },
  spin: { r: [0, 11], a: 3.2, w: 1.7, p: 1, cd: 9, tr: [.6, .8], behind: 3 },
  leap: { r: [13, 40], a: .9, w: 5, p: 1, cd: 11, tr: [.85, 2] },
  wave: { r: [8, 30], a: .8, w: 4, p: 2, cd: 7, tr: [1.16, 1.5], nx: ['sweepL', 'leap'] },
  breath: { r: [6, 18], a: .8, w: 3, p: 2, cd: 14, tr: [1.35, 1.1] },
  rain: { r: [0, 40], a: 3.2, w: 2.6, p: 2, cd: 16, tr: [.5, 1] },
  rupture: { r: [0, 24], a: 3.2, w: 3.2, p: 3, cd: 13, tr: [.7, 1] },
  // Finten; w 0 = nur auf Anlass
  psych: { r: [3, 9], a: .8, w: 3, p: 1, cd: 13, tr: [2.6, 1.7], nx: ['sweepL'] },
  clutch: { r: [2.5, 13], a: 1.2, w: 3, p: 1, cd: 9, tr: [1.9, 1.4], nx: ['sweepL', 'psych'] },
  moon: { r: [2.5, 12], a: .9, w: 2.4, p: 1, cd: 18, tr: [3.3, 1.8] },
  afk: { r: [0, 20], a: 1.6, w: 1.5, p: 1, cd: 34, tr: [.6, 1] },
  drop: { r: [0, 22], a: 3.2, w: 3, p: 2, cd: 20, tr: [1, 1] },
  counter: { r: [0, 0], a: 0, w: 0, p: 1, cd: 0, tr: [.4, 2.4] },
  prost: { r: [0, 0], a: 0, w: 0, p: 1, cd: 15, tr: [.8, 2.5] },
  tpose: { r: [0, 0], a: 0, w: 0, p: 1, cd: 22, tr: [.4, 1.5] },
};
export const KIND = { jens: { A: ATK, C: BOSS }, mifuel: { A: MATK, C: MIF } }, KINDS = Object.keys(KIND);
