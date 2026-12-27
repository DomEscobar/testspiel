"""Erzeugt Geraeusche und Musik (eigene Komposition im Stil der Zeit, Hammerklavier als physikalisches Modell) und bereitet Stimmen auf.
Aufruf: python klang.py <sprachordner> <ausgabe> [nur-stimmen]"""
import numpy as np, sys, os, subprocess, glob
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
from scipy.io import wavfile
VOC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); SR = 44100; R = np.random.default_rng(1828)
n_ = lambda s: int(s * SR); t_ = lambda s: np.arange(n_(s)) / SR; rau = lambda s: R.standard_normal(n_(s))
def bp(x, a, b, o=2): return sosfilt(butter(o, [a, b], 'band', fs=SR, output='sos'), x)
def tp(x, f, o=2): return sosfilt(butter(o, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, o=2): return sosfilt(butter(o, f, 'high', fs=SR, output='sos'), x)
def env(s, a, d): t = t_(s); return np.minimum(1, t / max(a, 1e-5)) * np.exp(-t / d)
def modi(s, F, D, A): t = t_(s); return sum(a * np.sin(2 * np.pi * f * t + R.random() * 6) * np.exp(-t / d) for f, d, a in zip(F, D, A))
def hall(s, d, hell=5000): x = R.standard_normal((n_(s), 2)) * np.exp(-t_(s) / d)[:, None]; return np.stack([tp(x[:, i], hell) for i in (0, 1)], 1)
def raum(x, s=1.2, d=.28, w=.25, hell=4500):
    h = hall(s, d, hell); h /= np.sqrt((h ** 2).sum(0)).max(); x = x if x.ndim == 2 else np.stack([x, x], 1); y = np.stack([fftconvolve(x[:, i], h[:, i]) for i in (0, 1)], 1); y[:len(x)] = y[:len(x)] * w + x; y[len(x):] *= w; return y
def raus(name, x, br='72k', pegel=.8, mono=False):
    x = np.asarray(x, float); x = x / (np.abs(x).max() + 1e-9) * pegel; p = f'/tmp/_{os.getpid()}.wav'; wavfile.write(p, SR, (x * 32767).astype('int16')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p, *(['-ac', '1'] if mono else []), '-b:a', br, f'{OUT}/{name}.mp3'], check=True); os.remove(p)
def setze(L, s):
    y = np.zeros((n_(s), 2))
    for t, x, v, pan in L:
        x = x if x.ndim == 2 else np.stack([x * (1 - max(0, pan)), x * (1 + min(0, pan))], 1); i = n_(t); m = min(len(x), len(y) - i); y[i:i + m] += x[:m] * v if m > 0 else 0
    return y
def schleife(x, f=1.):  # nahtlos
    k = n_(f); w = np.linspace(0, 1, k)[:, None]; y = x[:-k].copy(); y[:k] = y[:k] * np.sqrt(w) + x[-k:] * np.sqrt(1 - w); return y

def geraeusche():
    for i in range(4):   # Schritte auf Dielen: Ferse, Brett, leises Knarren
        s = .5; f = 74 + 9 * i; x = modi(s, [f, f * 2.3, f * 4.1, f * 6.7], [.05, .035, .02, .012], [1, .5, .25, .12]) + .5 * bp(rau(s), 500, 2600) * env(s, .001, .012) + .22 * np.r_[np.zeros(n_(.09)), (bp(rau(s), 200, 1400) * env(s, .002, .03))[:-n_(.09)]]
        if i % 2: t = t_(s); x += .10 * np.sin(2 * np.pi * np.cumsum(330 + 90 * np.sin(5 * t + i)) / SR) * (np.sin(2 * np.pi * 37 * t) > .2) * np.exp(-((t - .16) / .07) ** 2)
        raus(f'holz{i}', raum(x, .5, .09, .15), pegel=.6, mono=True); x = modi(s, [150 + 20 * i, 410, 1180, 2300], [.018, .014, .008, .005], [.8, .5, .4, .25]) + .55 * bp(rau(s), 900, 5000) * env(s, .001, .009); raus(f'stein{i}', raum(x, .9, .18, .3), pegel=.5, mono=True)
    def knarren(s, f0, f1, k=1.):   # Haft-Gleit-Reibung: Impulsfolge durch Holzresonanzen
        t = t_(s); r = f0 + (f1 - f0) * (t / s) ** 1.4 + 14 * np.interp(t, np.linspace(0, s, 14), R.standard_normal(14)); ph = np.cumsum(np.maximum(r, 6)) / SR; im = np.diff(np.floor(ph), prepend=0) * (1 + .5 * R.random(len(t))); y = sum(a * bp(im, f * .96, f * 1.04) for f, a in ((310, 1), (640, .9), (1130, .8), (1850, .5), (2700, .3))); return y * np.minimum(1, t / .06) * np.minimum(1, (s - t) / .15) * k
    raus('tuer', raum(np.r_[modi(.12, [900, 2100], [.01, .006], [.4, .3]), knarren(1.3, 26, 58), modi(.3, [90, 210], [.05, .03], [.9, .5])], 1.3, .25, .3), pegel=.62); raus('tuerzu', raum(modi(.6, [68, 122, 240, 610], [.09, .06, .03, .015], [1, .8, .4, .3]) + .4 * bp(rau(.6), 400, 3000) * env(.6, .001, .014), 1.5, .3, .35), pegel=.8); raus('schranktuer', raum(knarren(.8, 48, 95, 1), .8, .12, .2), pegel=.4); raus('knarren', raum(knarren(1.7, 17, 31), 2, .5, .6, 2200), pegel=.45)
    kl = lambda f: modi(.25, [f, f * 1.7, f * 2.9, f * 4.2], [.03, .02, .012, .008], [1, .8, .5, .3]) + .7 * bp(rau(.25), 2000, 9000) * env(.25, .0005, .005)
    raus('schloss', raum(setze([(0, kl(1300), .4, 0), (.16, kl(1750), .5, 0), (.34, kl(900), 1, 0), (.36, modi(.25, [180, 320], [.03, .02], [1, .6]), .7, 0)], .8), .8, .14, .22), pegel=.7); raus('schluessel', raum(setze([(R.random() * .3, modi(.4, [2600 + 900 * R.random(), 4700 + 900 * R.random(), 7100], [.09, .06, .03], [1, .6, .3]), .5, 0) for _ in range(5)], .8), .6, .1, .2), pegel=.35)
    tick = lambda f: modi(.12, [f, f * 2.4, f * 4.6], [.012, .008, .004], [1, .6, .4]) + .3 * modi(.12, [160], [.03], [1]); raus('uhr', raum(setze([(k + .02, tick(1500 if k % 2 else 1180), 1, 0) for k in range(8)], 8), .7, .12, .25)[:n_(8)], '56k', .45, True)
    def glocke(f, s): return modi(s, [f * k for k in (.5, 1, 1.19, 1.5, 2, 2.52, 3.01, 4.1)], [s * .5, s * .32, s * .25, s * .18, s * .16, s * .1, s * .07, s * .04], [.7, 1, .6, .35, .5, .25, .2, .12]) * np.minimum(1, t_(s) / .003)
    raus('dom', raum(tp(setze([(k * 2.4, glocke(147, 6), 1, 0) for k in range(4)], 14), 1500), 4, 1.2, .8, 1200), '64k', .6); raus('ladenglocke', raum(setze([(k * .13, glocke(1850 + 60 * (k % 2), .9), .8 ** k, 0) for k in range(6)], 2), .6, .12, .2), pegel=.4)
    s = 13.; x = tp(rau(s), 160, 1) * 2 + .25 * bp(rau(s), 300, 1200) * (1 + .5 * np.interp(t_(s), np.linspace(0, s, 30), R.standard_normal(30))); x = np.stack([x, np.roll(x, 700)], 1); kn = [(R.random() * (s - .2), bp(rau(.08), 900 + 2500 * R.random(), 7000 + 5000 * R.random()) * env(.08, .0004, .002 + .010 * R.random()), .3 + 5 * R.random() ** 4, R.random() * 1.6 - .8) for _ in range(170)]; raus('feuer', schleife(x * .5 + setze(kn, s)), '72k', .6)
    s = 18.; t = t_(s); a = np.interp(t, np.linspace(0, s, 12), .35 + .65 * R.random(12)); y = [sum(bp(rau(s), f * .93, f * 1.07) * g for f, g in ((210, 1.4), (420, 1), (690, .6), (1100, .25))) * a ** 1.5 + .5 * tp(rau(s), 220) * a for _ in (0, 1)]; raus('wind', schleife(np.stack(y, 1), 2.), '56k', .55)
    h = lambda f, d: np.sin(2 * np.pi * (f * t_(.3) + 22 * (1 - np.exp(-t_(.3) * 30)) / 30 * 3)) * env(.3, .006, d); raus('herz', tp(setze([(0, h(46, .07), 1, 0), (.27, h(54, .05), .7, 0)], 1.0), 190), '48k', .9, True)
    s = .7; raus('papier', raum(bp(rau(s), 1500, 9000) * np.abs(np.interp(t_(s), np.linspace(0, s, 40), R.random(40) ** 3)) * np.sin(np.pi * t_(s) / s), .4, .06, .1), pegel=.4, mono=True); s = 1.1; raus('schneiden', raum(bp(rau(s), 700, 4200) * (np.sin(2 * np.pi * 2.6 * t_(s)) ** 2) ** 1.5 * np.interp(t_(s), [0, .1, .9, 1.1], [0, 1, .8, 0]), .4, .06, .1), pegel=.3, mono=True)
    raus('teller', raum(modi(.7, [1480, 2960, 4710, 6900], [.10, .06, .035, .02], [1, .7, .5, .3]) + .3 * modi(.7, [210], [.03], [1]), .6, .1, .15), pegel=.35, mono=True); raus('lade', raum(bp(rau(.7), 180, 1600) * np.sin(np.pi * t_(.7) / .7) * (1 + .5 * np.sin(2 * np.pi * 31 * t_(.7))) + .0, .5, .08, .15), pegel=.42, mono=True); s = 2.4; raus('zischen', bp(rau(s), 2500, 12000) * np.interp(t_(s), [0, .05, .5, 2.4], [0, 1, .5, 0]) * (1 + .4 * tp(rau(s), 30) * 8), pegel=.3, mono=True)
    pl = lambda f: np.sin(2 * np.pi * np.cumsum(f * (1 + 2.2 * t_(.16) / .16)) / SR) * env(.16, .003, .035); raus('tropfen', raum(setze([(0, pl(620), 1, 0), (.09, pl(900), .4, 0)], .6), .5, .1, .3), pegel=.4, mono=True); s = 1.4; raus('kerzean', bp(rau(s), 300, 5000) * np.interp(t_(s), [0, .02, .25, 1.4], [0, 1, .2, 0]), pegel=.3, mono=True)
    s = 3.4; t = t_(s); raus('atem', raum(bp(rau(s), 350, 2400) * (np.exp(-((t - .8) / .38) ** 2) + .8 * np.exp(-((t - 2.2) / .5) ** 2)) + .3 * bp(rau(s), 900, 1500) * np.exp(-((t - .8) / .3) ** 2), .5, .08, .1), pegel=.32, mono=True)
    s = 7.; t = t_(s); x = sum(np.sin(2 * np.pi * f * t * (1 + .002 * np.sin(2 * np.pi * (.1 + .07 * i) * t)) + i) * a for i, (f, a) in enumerate(((36.7, 1), (38.9, .8), (73.4, .5), (77.8, .45), (110, .2), (116.5, .2), (233, .08), (247, .09)))); x *= np.minimum(1, t / .02) * np.exp(-t / 2.4); x += modi(s, [55, 61, 92], [.6, .5, .4], [1.4, 1, .7]) + .5 * bp(rau(s), 300, 1800) * env(s, .01, .18); raus('schreck', raum(x, 4, 1.1, .7, 2500), '80k', .85)
    s = 26.; t = t_(s); L = []
    for c in (0, 1): L.append(sum(np.sin(2 * np.pi * f * (1 + d * (1 if c else -1)) * t + 2.5 * np.sin(2 * np.pi * v * t + p + c)) * a * (.55 + .45 * np.sin(2 * np.pi * u * t + p)) for f, d, v, u, p, a in ((36.7, .001, .07, .05, 0, 1), (55, .0014, .05, .08, 1, .55), (73.6, .002, .09, .04, 2, .4), (77.8, .002, .06, .031, 4, .22), (110.3, .0015, .11, .06, 3, .16), (155.6, .003, .08, .043, 5, .07))) + .16 * bp(rau(s), 140, 420) * (.5 + .5 * np.sin(2 * np.pi * .06 * t + c)))
    raus('druck', schleife(raum(np.stack(L, 1), 3, .9, .4, 1500)[:n_(s)], 3.), '64k', .6)

# ---------- Hammerklavier ----------
def ton(m, s, v=.6):
    f = 440 * 2 ** ((m - 69 - .35) / 12); t = t_(s); y = np.zeros(len(t)); B = 4e-4 * (f / 260) ** 1.1; h = 1 / 8.3
    for k in range(1, 26):
        fk = f * k * np.sqrt(1 + B * k * k)
        if fk > 9000: break
        a = abs(np.sin(np.pi * k * h)) / k ** (1.05 + .9 * (1 - v)) + .002
        for d, g in ((-.9, 1), (.7, .8)): y += a * g * np.sin(2 * np.pi * (fk + d * .22 * k ** .3) * t + k) * (.75 * np.exp(-t * (1.5 + f / 260 + k * .55)) + .25 * np.exp(-t * (.45 + k * .12)))
    kl = bp(rau(.05), 150, 2400) * env(.05, .0005, .009) * .35 * v; y[:len(kl)] += kl; return y * np.minimum(1, t / .0012) * np.minimum(1, (s - t) / .12) * v
def klavier(stueck, s, name, br='96k', pegel=.75, hallw=.38):
    y = setze([(t + R.random() * .012, ton(m, d, v * (.92 + .16 * R.random())), .3, (m - 60) / 60) for t, m, d, v in stueck], s); raus(name, raum(y, 3.2, .85, hallw, 3200), br, pegel)
def musik():
    # Trauerdaktylen in d-Moll: lang-kurz-kurz, darunter leere Quinten. Eigene Musik.
    H = [((50, 57, 62, 65), 69), ((50, 58, 62, 67), 70), ((49, 57, 64, 67), 69), ((50, 57, 62, 65), 69), ((46, 58, 62, 65), 74), ((43, 58, 62, 67), 70), ((45, 57, 61, 64), 73), ((45, 57, 61, 67), 69), ((50, 57, 62, 65), 69), ((48, 57, 60, 66), 72), ((43, 58, 62, 67), 74), ((43, 55, 58, 63), 75), ((45, 57, 62, 65), 74), ((45, 57, 61, 64), 73), ((38, 57, 62, 65), 74), ((38, 57, 62, 65), 62)]
    S = []; T = 3.5
    for i, (a, m) in enumerate(H):
        v = .34 + .16 * np.sin(np.pi * i / 15)
        for off, d in ((0, 1.9), (T / 2, 1.0), (T * .75, 1.0)):
            for k in a: S.append((i * T + off + .015 * (k - a[0]) / 12, k, d, v * (1 if off == 0 else .7)))
            S.append((i * T + off, m if off == 0 or i % 4 != 3 else m - (2 if off > T * .6 else 0), d + .3, v * 1.35 * (1 if off == 0 else .78)))
        S.append((i * T, a[0] - 12 if a[0] > 40 else a[0], 3.4, v * .8))
    klavier(S, 58, 'thema')
    M = [74, 77, 76, 74, 73, 74, 69, None, 70, 74, 72, 70, 69, 70, 67, None, 65, 69, 74, 77, 76, 73, 74, None]; S = []; q = .92    # Epilog: einzelne Stimme, Bass spaet
    for i, m in enumerate(M):
        if m: S += [(i * q * 1.5, m, 2.8, .42)]
        if i % 4 == 0: b = [50, 57, 43, 50, 46, 45][i // 4]; S += [(i * q * 1.5 + .02, b, 5, .3), (i * q * 1.5 + .7, b + 7, 4.4, .2), (i * q * 1.5 + 1.4, b + (15 if b != 45 else 16), 3.8, .2)]
    klavier(S, 40, 'epilog', pegel=.6, hallw=.6)
    klavier([(0, 50, 5, .3), (.02, 57, 5, .25), (.6, 65, 4, .35), (1.3, 63, 4, .3)], 7, 'fund', pegel=.5, hallw=.6)
def stimmen():
    for p in sorted(glob.glob(VOC + '/*.wav')):
        n = os.path.basename(p)[:-4]
        if n.startswith('ref_'): continue
        sr, x = wavfile.read(p); x = x.astype(float) / (32768 if x.dtype == np.int16 else 1); x = resample_poly(x, SR, sr) if sr != SR else x; e = np.sqrt(tp(x ** 2, 30).clip(0)); a = np.where(e > e.max() * .02)[0]; x = x[max(0, a[0] - n_(.06)):a[-1] + n_(.22)]; x[:n_(.03)] *= np.linspace(0, 1, n_(.03)); x[-n_(.12):] *= np.linspace(1, 0, n_(.12)); x = hp(x, 70)
        x = x + .25 * tp(hp(x, 90), 220) if n[0] in 'rd' else x; x = np.tanh(x / np.sqrt((x ** 2).mean()) * .16 * 1.25) / 1.0; y = raum(x, .5, .07, .05) if n[0] == 'r' else raum(x, .9, .16, .16); y = y[:len(x) + n_(.25)]; p2 = f'/tmp/_{os.getpid()}.wav'; wavfile.write(p2, SR, (np.clip(y * 1.5, -1, 1) * 32000).astype('int16')); subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p2, '-ac', '1', '-b:a', '64k', f'{OUT}/v_{n}.mp3'], check=True)
if 'nur-stimmen' not in sys.argv: geraeusche(); musik()
stimmen(); print('FERTIG', len(os.listdir(OUT)), sum(os.path.getsize(OUT + '/' + f) for f in os.listdir(OUT)) // 1024, 'KB')
