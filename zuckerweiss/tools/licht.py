"""Lichtkarten entrauschen (Open Image Denoise) und als WebP ablegen. Aufruf: python licht.py <blender-ausgabe> <ziel>"""
import numpy as np, sys, glob, os, json
from PIL import Image
from scipy.ndimage import distance_transform_edt
S, Z = sys.argv[1:3]; os.makedirs(Z, exist_ok=True); info = json.load(open(Z + '/licht.json')) if os.path.exists(Z + '/licht.json') else {}
try:
    import pyoidn
    def entrausche(a): return np.asarray(pyoidn.denoise(a.astype('f4').copy(), hdr=True))
except Exception as e: print('ohne Entrauscher:', e); entrausche = lambda a: a
for p in sorted(glob.glob(S + '/roh/*.npy')):
    n = os.path.basename(p)[2:-4]; a = np.nan_to_num(np.load(p).astype('f4')).clip(0, 60); leer = a.sum(2) <= 0
    if leer.any() and not leer.all(): i = distance_transform_edt(leer, return_distances=False, return_indices=True); a = a[i[0], i[1]]
    a = entrausche(a).clip(0); s = float(np.percentile(a.max(2), 99.7)); b = (a / s).clip(0, 1); b = np.where(b <= .0031308, b * 12.92, 1.055 * b ** (1 / 2.4) - .055); b = b + (np.random.default_rng(0).random(b.shape) - .5) / 255
    Image.fromarray((b.clip(0, 1) * 255 + .5).astype('uint8')).save(f'{Z}/{n}.webp', quality=88, method=5); info[n] = round(s, 4)
json.dump(info, open(Z + '/licht.json', 'w')); print(len(info), 'Karten', sum(os.path.getsize(f) for f in glob.glob(Z + '/*.webp')) // 1024, 'KB', info)
