// Alle Gegner: Angriffslisten, Bewegungen und Laufverhalten je Kennung. Ohne Browser lauffaehig.
import { BOSS } from './clips.js'; import { ATK } from './atk.js'; import { MIF, MATK } from './mifuel.js'; import { AMT, AATK } from './amt.js'; import { hefte } from './zonen.js'; hefte('jens', BOSS); hefte('mifuel', MIF); hefte('amt', AMT);
export { ATK };
// Drei Kampfstile. ki: weit = ab hier laeuft er heran, eng = naeher will er nicht, seit = Umkreisen, v = Schritttempo, ruhe = Pause, kette = Lust auf Folgeangriffe
export const VORLAGE = {
  jens: { A: ATK, C: BOSS, base: 'jens', ki: { weit: 11, eng: 7.5, vor: .15, zur: .35, seit: .5, v: 1, ruhe: 1, kette: 1 } },
  mifuel: { A: MATK, C: MIF, base: 'mifuel', ki: { weit: 6.5, eng: 2, vor: .5, zur: 0, seit: .16, v: .92, ruhe: .7, kette: 1.25, schwank: 1 } },
  amt: { A: AATK, C: AMT, base: 'amt', ki: { weit: 21, eng: 13, vor: 0, zur: .95, seit: .7, v: .78, ruhe: .85, kette: .8 } } };
export const KIND = { jens: { ...VORLAGE.jens, tempo: 1, zaeh: 1 }, mifuel: { ...VORLAGE.mifuel, tempo: 1, zaeh: 1 } };
export const kennt = k => typeof k === 'string' && Object.hasOwn(KIND, k);
