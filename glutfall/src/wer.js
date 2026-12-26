// Was je Boss anders heisst, klingt und angezeigt wird
export const WER = {
  jens: {
    name: 'Jens the bigD', kurz: 'Jens', card: 'Jens <br>the bigD', title: 'Der Glutkönig', teaser: 'Fintenkönig mit Glutkrone', best: 'best',
    intro: 'v_intro', lines: [[0, 'Schon wieder Besuch? …', 2.4], [2.6, 'Na schön.', 2], [4.8, 'Kommt her.', 2.2], [7.25, 'Ich bin Jens the bigD.', 4.2], [11.55, 'Und meine Krone brennt länger als ihr.', 4.6]], cardT: 10.35,
    m1: ['m1', .82, 1], m2: ['m2', .95, 1], m3: ['m2', 1.12, 1.06], p2: 'v_p2', p3: 'v_p3', die: 'v_die', win: () => 'v_win', fake: 'v_fake', taunt: ['v_skill', 'v_boden'],
    fakeBig: 'Bezwungen', fakeAch: 'fake', fakeAch2: 'entzogen', lose: 'Gegrillt', ult: 'Zerschlagt die Glutkristalle, bevor die Welt verglüht!', counterTip: 'Merke: Jens ist nie AFK. Nutz die Pause zum Trinken', wachTip: 'Vor sich selbst erschrocken: Seine Haltung wackelt', ring: 'Feuerring',
    over: 'Die Krone ist erloschen', verloren: 'Well done', rip: 'Beileid an seine Kopfhörer.', ach: { psych: 'finte', clutch: 'finte', moon: 'moon', counter: 'schlaf', drop: 'drop', prost: 'prost' }, tell: { slam: 1.42, slamLate: 2.08, leap: 1.95, rupture: 1.2, rain: 1.6 }, sieg: 'sieg',
  },
  mifuel: {
    name: 'Mifuel, the drunken Treeboxer', kurz: 'Mifuel', card: 'Mifuel', title: 'The drunken Treeboxer', teaser: 'Boxt mit Baumstämmen', best: 'best_mifuel',
    intro: 'w_intro', lines: [[0, 'Wer hat … meinen Baum angefasst?', 3.6], [3.9, 'Na dann.', 1.6], [7.3, 'Ich bin Mifuel. Der Baumboxer.', 3.8], [11.55, 'Und ihr … seid Kleinholz.', 4.4]], cardT: 10.9,
    m1: ['m3', .8, 1], m2: ['m3', .95, 1.035], m3: ['m3', 1.08, 1.08], p2: 'w_p2', p3: 'w_p3', die: 'w_die', win: n => n > 3 ? 'w_win' : 'w_win1', fake: 'w_nase', taunt: ['w_kopf', 'w_boden'],
    fakeBig: 'Er gibt auf', fakeAch: 'fair', fakeAch2: 'unfair', lose: 'Kleinholz', ult: 'Zerschlagt die Fässer, bevor er austrinkt!', counterTip: 'Merke: Wer ihn stützt, fliegt. Lass ihn einfach umfallen', wachTip: 'Umgefallen wie ein Baum. Ran an ihn!', ring: 'Saftring',
    over: 'Baum gefällt', verloren: 'Auf dem Holzweg', rip: 'Der Förster ist informiert.', ach: { timber: 'finte', torkel: 'finte', flug: 'flug', nase: 'nase', counter: 'stuetze', doppelt: 'doppelt', leap: 'bombe', prost: 'saft' }, sieg: 'holz',
  },
};
// Vorlage fuer Bosse mit dem Stil „Amt“
WER.amt = { ...WER.jens, ach: { storno: 'finte', counter: 'schlaf', prost: 'prost' }, tell: {} };
