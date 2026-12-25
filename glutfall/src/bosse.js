// Alle Gegner: Angriffslisten und Bewegungen je Kennung. Ohne Browser lauffaehig.
import { BOSS } from './clips.js'; import { ATK } from './atk.js'; import { MIF, MATK } from './mifuel.js';
export { ATK };
export const KIND = { jens: { A: ATK, C: BOSS, base: 'jens', tempo: 1, zaeh: 1 }, mifuel: { A: MATK, C: MIF, base: 'mifuel', tempo: 1, zaeh: 1 } };
export const kennt = k => typeof k === 'string' && Object.hasOwn(KIND, k);
