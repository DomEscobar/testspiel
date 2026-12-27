"""Baut Haus und Apotheke, exportiert Modelle, Kollision und backt Licht.
Aufruf: python haus.py <cc0-ordner> <ausgabe> bau|backen|bild [aufloesung] [proben] [nur=raum,...]"""
import bpy, bmesh, sys, os, json, math, random
from mathutils import Vector, Matrix
from PIL import Image, ImageDraw, ImageFilter, ImageChops
import numpy as np
PH, OUT, MODUS = sys.argv[1:4]; RES = int(sys.argv[4]) if len(sys.argv) > 4 else 512; SPP = int(sys.argv[5]) if len(sys.argv) > 5 else 32
NUR = next((a[4:].split(',') for a in sys.argv if a.startswith('nur=')), None); ZEIT = next((a[5:].split(',') for a in sys.argv if a.startswith('zeit=')), ['nacht', 'tag'])
os.makedirs(OUT + '/tex', exist_ok=True); random.seed(1828); rnd = np.random.default_rng(1828)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
H = 2.7
RAUM = dict(stube=(-5.2, 0, -.2, 4.6), kueche=(-5.2, 4.8, -.2, 9), kammer=(2.4, 0, 6.6, 4.6), gesche=(2.4, 4.8, 6.6, 9), diele=(0, 0, 2.2, 9), apotheke=(20, 0, 25.2, 4.4))
TUER = [('x', -.2, 0, 2.9), ('x', -.2, 0, 6.9), ('x', 2.2, 2.4, 2.9), ('x', 2.2, 2.4, 6.9)]  # Innentueren: Achse, Wand von, bis, Mitte y
FENSTER = [('stube', 'y0', -3.9), ('stube', 'y0', -1.7), ('kammer', 'y0', 4.5), ('kueche', 'y1', -2.6), ('gesche', 'y1', 4.6), ('apotheke', 'y0', 22.6)]
TB, TH, FB, FU, FO = .96, 2.06, 1.06, .85, 2.2
teile = {}; kollision = []; orte = {}; dyn = []; flammen = []

# ---------- Texturen ----------
def rauschen(n, s, seed=0):
    r = np.random.default_rng(seed); a = Image.fromarray((r.random((n // s, n // s)) * 255).astype('uint8')); return np.asarray(a.resize((n, n), Image.BICUBIC)) / 255
def tapete(name, a, b, blume, breit=8):
    n = 1024; im = Image.new('RGB', (n, n), a); d = ImageDraw.Draw(im); w = n // breit
    for i in range(breit):
        if i % 2: d.rectangle((i * w, 0, i * w + w, n), fill=b)
        for k in (0, 6): d.line((i * w + k, 0, i * w + k, n), fill=blume, width=2)
        for j in range(8):
            x, y = i * w + w // 2, j * n // 8 + (n // 16 if i % 2 else 0) + 24
            for q in range(5):
                an = q * 1.257; d.ellipse((x + 9 * math.cos(an) - 6, y + 9 * math.sin(an) - 6, x + 9 * math.cos(an) + 6, y + 9 * math.sin(an) + 6), fill=blume)
            d.line((x, y + 14, x - 4, y + 44), fill=blume, width=3); d.ellipse((x - 18, y + 26, x - 4, y + 34), fill=blume); d.ellipse((x + 1, y + 32, x + 15, y + 40), fill=blume)
    A = np.asarray(im.filter(ImageFilter.GaussianBlur(.7))) / 255.; g = .82 + .18 * rauschen(n, 128, 3) + .10 * (rauschen(n, 8, 4) - .5) + .05 * (rnd.random((n, n)) - .5)
    fl = np.clip((rauschen(n, 256, 5) - .55) * 3, 0, 1)[..., None]; A = A * g[..., None] * (1 - fl * [.10, .16, .26])
    p = f'{OUT}/tex/{name}_d.jpg'; Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save(p, quality=90); return p
def etikett(name, zeilen, w=512, h=320, rahmen=True):
    from PIL import ImageFont
    im = Image.new('RGB', (w, h), (214, 196, 158)); A = np.asarray(im) * (.8 + .2 * np.asarray(Image.fromarray((rauschen(512, 64, 9) * 255).astype('uint8')).resize((w, h))) / 255)[..., None]; im = Image.fromarray(A.astype('uint8')); d = ImageDraw.Draw(im)
    if rahmen: d.rectangle((14, 14, w - 14, h - 14), outline=(50, 34, 22), width=4); d.rectangle((24, 24, w - 24, h - 24), outline=(50, 34, 22), width=1)
    y = h / 2 - sum(s * 1.15 for _, s in zeilen) / 2
    for t, s in zeilen:
        f = ImageFont.truetype(os.environ['SCHRIFT'], s); d.text((w / 2, y + s * .55), t, font=f, fill=(44, 28, 18), anchor='mm'); y += s * 1.15
    p = f'{OUT}/tex/{name}_d.jpg'; im.save(p, quality=90); return p
def aussen():
    n = 1024
    for z, (himmel, haus, li) in dict(nacht=((30, 38, 54), (12, 15, 22), (255, 170, 80)), tag=((196, 200, 200), (150, 154, 156), None)).items():
        im = Image.new('RGB', (n, n // 2), himmel); d = ImageDraw.Draw(im); x = 0; r = random.Random(4)
        while x < n:
            w = r.randint(120, 190); t = r.randint(60, 150); d.polygon([(x, n // 2), (x, t + 80), (x + w * .2, t + 60), (x + w * .3, t + 20), (x + w / 2, t), (x + w * .7, t + 20), (x + w * .8, t + 60), (x + w, t + 80), (x + w, n // 2)], fill=tuple(int(c * r.uniform(.85, 1.1)) for c in haus))
            for i in range(3):
                for j in range(3):
                    a = (x + w * (.2 + .27 * i), t + 120 + j * 90); d.rectangle((*a, a[0] + w * .13, a[1] + 48), fill=li if li and r.random() < .1 else tuple(int(c * .8) for c in haus))
            x += w
        im.filter(ImageFilter.GaussianBlur(7)).save(f'{OUT}/aussen_{z}.jpg', quality=85)

# ---------- Material ----------
def arm(name, rough=None, r=.8, m=0.):
    p = f'{OUT}/tex/{name}_arm.jpg'
    if rough: g = Image.open(rough).convert('L')
    else: g = Image.fromarray(np.clip((r + .12 * (rauschen(256, 16, 11) - .5)) * 255, 0, 255).astype('uint8'))
    Image.merge('RGB', (Image.new('L', g.size, 255), g, Image.new('L', g.size, int(m * 255)))).save(p, quality=90); return p
MATS = {}
def mat(name, tex=None, scale=1., bild=None, farbe=(.8, .8, .8), r=.7, m=0., tint=None, nstark=1., emit=None):
    if name in MATS: return MATS[name]
    M = bpy.data.materials.new(name); M.use_nodes = True; nt = M.node_tree; b = nt.nodes['Principled BSDF']; MATS[name] = M; M['scale'] = scale; M.use_backface_culling = False
    def img(p, cs):
        n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p, check_existing=True); n.image.colorspace_settings.name = cs; return n
    if tex or bild:
        p = bild or f'{PH}/t/{tex}_d.jpg'
        if tint:
            q = f'{OUT}/tex/{name}_d.jpg'; A = np.asarray(Image.open(p).convert('RGB')) / 255. * np.array(tint); Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save(q, quality=92); p = q
        nt.links.new(img(p, 'sRGB').outputs[0], b.inputs['Base Color'])
    else: b.inputs['Base Color'].default_value = (*farbe, 1)
    if tex:
        s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(img(arm(name, f'{PH}/t/{tex}_r.jpg', m=m), 'Non-Color').outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness']); nt.links.new(s.outputs[2], b.inputs['Metallic'])
        k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = nstark; nt.links.new(img(f'{PH}/t/{tex}_n.jpg', 'Non-Color').outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    else: b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if emit: b.inputs['Emission Color'].default_value = (*emit[:3], 1); b.inputs['Emission Strength'].default_value = emit[3]
    return M
def alle_materialien():
    mat('dielenbrett', 'weathered_brown_planks', 1.6, tint=(.72, .62, .54)); mat('fliesen', 'worn_tile_floor', 1.7, tint=(.95, .88, .8)); mat('kuechenboden', 'terracotta_floor_tiles', 1.5, tint=(.8, .75, .7)); mat('kalk', 'white_plaster_02', 2.2, tint=(1.0, .93, .82))
    mat('putz', 'plastered_wall', 2., tint=(.72, .62, .48)); mat('decke', 'dark_wooden_planks', 1.8, tint=(.95, .85, .75)); mat('balken', 'wood_table_worn', 1.1, tint=(.55, .45, .38)); mat('holz', 'wood_table_worn', 1.2, tint=(.95, .85, .75)); mat('mahagoni', 'wood_table_001', 1.2, tint=(.9, .85, .8))
    mat('blauholz', 'blue_painted_planks', 1.5, tint=(.62, .72, .7)); mat('weissholz', 'wood_table_worn', 1.4, bild=weisslack()); mat('ziegel', 'red_brick', 1.3, tint=(.72, .62, .58)); mat('kachel', 'interior_tiles', .55, bild=delft()); mat('leinen', 'rough_linen', .5, tint=(1.25, 1.1, .82)); mat('leinenweiss', 'rough_linen', .5, bild=leinenhell())
    mat('teppich', 'quatrefoil_jacquard_fabric', .7, tint=(.55, .5, .5)); mat('vorhang', 'quatrefoil_jacquard_fabric', .5, tint=(.42, .3, .32)); mat('pflaster', 'cobblestone_floor_08', 2.); mat('leder', 'fabric_leather_01', .5, tint=(.6, .5, .45))
    mat('tapete_stube', 'beige_wall_001', 1.1, bild=tapete('tapete_stube', (92, 106, 84), (80, 93, 74), (124, 130, 96))); mat('tapete_gesche', 'beige_wall_001', 1.1, bild=tapete('tapete_gesche', (150, 112, 100), (134, 92, 84), (176, 140, 112)))
    mat('eisen', farbe=(.035, .033, .032), r=.55, m=.85); mat('messing', farbe=(.55, .36, .13), r=.32, m=1); mat('kupfer', farbe=(.5, .2, .1), r=.35, m=1); mat('asche', farbe=(.09, .08, .075), r=1); mat('glut', farbe=(.05, .02, .01), r=1, emit=(1, .23, .04, 9)); mat('steingut', farbe=(.30, .22, .15), r=.32); mat('porzellan', farbe=(.80, .77, .70), r=.18)
    mat('wachs', farbe=(.78, .66, .45), r=.45); mat('papier', farbe=(.66, .56, .40), r=.95); mat('schwarte', 'fabric_leather_01', .25, tint=(1.05, .85, .6)); mat('fett', farbe=(.80, .64, .50), r=.30); mat('fleisch', farbe=(.36, .075, .055), r=.34); mat('koerner', farbe=(.96, .96, .98), r=.35); mat('salat', farbe=(.13, .22, .05), r=.45); mat('bouillon', farbe=(.30, .15, .035), r=.08); mat('rouge', farbe=(.55, .05, .07), r=.8)
    mat('glas', farbe=(.75, .85, .82), r=.05); mat('tinte', farbe=(.02, .015, .02), r=.2); mat('buch', 'fabric_leather_01', .3, tint=(.4, .28, .24)); mat('kohle', farbe=(.02, .02, .02), r=.9)
def weisslack():
    A = np.asarray(Image.open(f'{PH}/t/wood_table_worn_d.jpg').convert('L').resize((1024, 1024))) / 255.; A = (A - A.mean()) * 1.1; ab = np.clip((rauschen(1024, 8, 21) * .45 + rauschen(1024, 32, 23) * .3 + rauschen(1024, 128, 22) * .45 - .84) * 12, 0, 1)[..., None]
    B = np.array([.60, .55, .44]) + A[..., None] * .5; C = np.array([.27, .19, .13]) + A[..., None]; p = f'{OUT}/tex/weisslack.jpg'; Image.fromarray((np.clip(B * (1 - ab) + C * ab, 0, 1) * 255).astype('uint8')).save(p, quality=92); return p
def leinenhell():
    A = np.asarray(Image.open(f'{PH}/t/rough_linen_d.jpg').convert('L')) / 255.; A = A / A.mean(); p = f'{OUT}/tex/leinenhell.jpg'; Image.fromarray((np.clip(A[..., None] * [.62, .56, .45], 0, 1) * 255).astype('uint8')).save(p, quality=92); return p
def delft():
    n = 1024; im = Image.new('RGB', (n, n), (196, 190, 172)); d = ImageDraw.Draw(im); q = n // 4; bl = (44, 66, 108); r = random.Random(8)
    for i in range(4):
        for j in range(4):
            x, y = i * q, j * q; d.rectangle((x, y, x + q, y + q), fill=tuple(int(c * r.uniform(.9, 1.02)) for c in (196, 190, 172)), outline=(104, 94, 78), width=5)
            for a, b in ((0, 0), (1, 0), (0, 1), (1, 1)): cx, cy = x + 22 + a * (q - 44), y + 22 + b * (q - 44); d.pieslice((cx - 26, cy - 26, cx + 26, cy + 26), 0, 360, outline=bl, width=3)
            cx, cy = x + q // 2, y + q // 2; k = (i * 3 + j * 5) % 3
            if k == 0: d.line((cx - 50, cy + 34, cx + 50, cy + 34), fill=bl, width=4); d.polygon([(cx - 34, cy + 20), (cx + 34, cy + 20), (cx + 22, cy + 34), (cx - 24, cy + 34)], fill=bl); d.line((cx, cy + 20, cx, cy - 44), fill=bl, width=4); d.polygon([(cx + 4, cy - 40), (cx + 36, cy + 10), (cx + 4, cy + 12)], fill=(90, 112, 150))
            elif k == 1:
                for a in range(7): an = a * .9; d.ellipse((cx + 24 * math.cos(an) - 11, cy - 12 + 24 * math.sin(an) - 11, cx + 24 * math.cos(an) + 11, cy - 12 + 24 * math.sin(an) + 11), fill=bl)
                d.line((cx, cy + 14, cx, cy + 50), fill=bl, width=5)
            else: d.polygon([(cx - 14, cy + 36), (cx + 14, cy + 36), (cx + 8, cy - 14), (cx - 8, cy - 14)], fill=bl); [d.line((cx, cy - 16, cx + 44 * math.cos(a), cy - 16 + 44 * math.sin(a)), fill=bl, width=6) for a in (.6, 2.17, 3.74, 5.31)]
    A = np.asarray(im.filter(ImageFilter.GaussianBlur(1.2))) / 255. * (.86 + .14 * rauschen(n, 64, 31))[..., None]; p = f'{OUT}/tex/delft.jpg'; Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).save(p, quality=92); return p

# ---------- Formen ----------
def neu(name, bm, M, glatt=False):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); sc.collection.objects.link(o)
    for x in (M if isinstance(M, list) else [M]): me.materials.append(MATS[x])
    if glatt: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o
def uvbox(o, eigen=False):
    me = o.data; uv = me.uv_layers.get('uv') or me.uv_layers.new(name='uv'); W = Matrix() if eigen else o.matrix_world; N = W.to_3x3()
    for p in me.polygons:
        n = N @ p.normal; a = max(range(3), key=lambda i: abs(n[i])); s = me.materials[p.material_index].get('scale', 1.); lang = me.materials[p.material_index].name in ('holz', 'balken', 'mahagoni', 'weissholz')
        c = [W @ me.vertices[v].co for v in p.vertices]; e = [max(q[i] for q in c) - min(q[i] for q in c) for i in range(3)]
        for li, q in zip(p.loop_indices, c):
            u, v = ((q.y, q.z), (q.x, q.z), (q.x, q.y))[a]
            if lang and ((e[2] > e[1], e[2] > e[0], e[1] > e[0])[a]): u, v = v, u   # Maserung laengs
            uv.data[li].uv = (u / s, v / s)
def lege(o, raum, solid=False, uv=True, d=None):
    bpy.context.view_layer.update()
    if uv: uvbox(o)
    if d is not None: o['dyn'] = d; dyn.append(o)
    else: teile.setdefault((raum, 'a' if uv else 'p'), []).append(o)
    if solid: fest(o)
    return o
def fest(o, rand=0):
    bpy.context.view_layer.update(); P = [o.matrix_world @ Vector(c) for c in o.bound_box]; kollision.append([round(f(p[i] for p in P) + s * rand, 3) for f, s in ((min, -1), (max, 1)) for i in (0, 1)])
def kasten(raum, x0, y0, z0, x1, y1, z1, M, fase=.006, solid=False, name='k', d=None, rot=None, lose=False):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); S = Matrix.Diagonal((x1 - x0, y1 - y0, z1 - z0, 1)); bm.transform(S)
    if fase and min(x1 - x0, y1 - y0, z1 - z0) > fase * 2.5: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=fase, segments=1, affect='EDGES', profile=.5)
    o = neu(name, bm, M); o.location = ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    if rot: o.rotation_euler = rot
    return o if lose else lege(o, raum, solid, d=d)
def drehform(profil, n=32, M='steingut', name='d'):
    bm = bmesh.new(); V = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in profil]
    for a, b in zip(V, V[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); o = neu(name, bm, M, True); me = o.data; uv = me.uv_layers.new(name='uv'); zs = [z for _, z in profil]; z0, z1 = min(zs), max(zs)
    for p in me.polygons:
        a = [math.atan2(me.vertices[v].co.y, me.vertices[v].co.x) / (2 * math.pi) % 1 for v in p.vertices]
        if max(a) - min(a) > .5: a = [x + 1 if x < .5 else x for x in a]
        for li, v, x in zip(p.loop_indices, p.vertices, a): uv.data[li].uv = (x, (me.vertices[v].co.z - z0) / max(z1 - z0, 1e-6))
    return o
def verbinde(L, name):
    bpy.ops.object.select_all(action='DESELECT'); L = [o for o in L if o]; bpy.context.view_layer.update()
    for o, W in [(o, o.matrix_world.copy()) for o in L]: o.data.transform(W); o.matrix_world = Matrix(); o.select_set(True)
    bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    o = L[0]; o.name = name; return o
def an(o, x, y, z, rz=0, s=1.): o.location = (x, y, z); o.rotation_euler = (0, 0, math.radians(rz)); o.scale = (s, s, s) if not isinstance(s, tuple) else s; return o

# ---------- Architektur ----------
def flaeche(raum, achse, wert, a0, a1, b0, b1, M, innen, loecher=()):
    """Wand/Boden/Decke mit rechteckigen Loechern. achse: Normale, innen: Richtung der Vorderseite"""
    A = sorted({a0, a1, *[l[i] for l in loecher for i in (0, 1)]}); B = sorted({b0, b1, *[l[i] for l in loecher for i in (2, 3)]}); bm = bmesh.new()
    P = lambda a, b: {'x': (wert, a, b), 'y': (a, wert, b), 'z': (a, b, wert)}[achse]
    for i in range(len(A) - 1):
        for j in range(len(B) - 1):
            ma, mb = (A[i] + A[i + 1]) / 2, (B[j] + B[j + 1]) / 2
            if any(l[0] < ma < l[1] and l[2] < mb < l[3] for l in loecher): continue
            f = bm.faces.new([bm.verts.new(P(*q)) for q in ((A[i], B[j]), (A[i + 1], B[j]), (A[i + 1], B[j + 1]), (A[i], B[j + 1]))]); f.normal_update()
            if f.normal['xyz'.index(achse)] * innen < 0: f.normal_flip()
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-5); return lege(neu('w', bm, M), raum)
def raeume():
    W = dict(stube='tapete_stube', gesche='tapete_gesche', kueche='kalk', kammer='putz', diele='kalk', apotheke='putz'); B = dict(stube='dielenbrett', gesche='dielenbrett', kammer='dielenbrett', kueche='kuechenboden', diele='fliesen', apotheke='fliesen')
    for r, (x0, y0, x1, y1) in RAUM.items():
        flaeche(r, 'z', 0, x0, x1, y0, y1, B[r], 1); flaeche(r, 'z', H, x0, x1, y0, y1, 'decke', -1)
        fe = lambda s: [(c - FB / 2, c + FB / 2, FU, FO) for q, t, c in FENSTER if q == r and t == s]
        tx = lambda w: [(c - TB / 2, c + TB / 2, 0, TH) for _, a, b, c in TUER if abs(a - w) < .01 or abs(b - w) < .01 if y0 < c < y1 and r != 'apotheke']
        sock = r in ('stube', 'gesche', 'diele', 'apotheke'); LH = .92 if r == 'diele' else .78
        for s, (ax, w, a0, a1, inn, lo) in dict(y0=('y', y0, x0, x1, 1, fe('y0')), y1=('y', y1, x0, x1, -1, fe('y1')), x0=('x', x0, y0, y1, 1, tx(x0)), x1=('x', x1, y0, y1, -1, tx(x1))).items():
            flaeche(r, ax, w, a0, a1, 0, H, W[r], inn, lo)
            stuecke = [(a0, a1)]
            for l in lo:
                if l[2] == 0: stuecke = [q for (p0, p1) in stuecke for q in ((p0, l[0] - .1), (l[1] + .1, p1)) if q[1] - q[0] > .05]
            HM = {'stube': 'mahagoni', 'gesche': 'weissholz', 'diele': 'blauholz', 'apotheke': 'mahagoni'}.get(r, 'holz')
            for p0, p1 in stuecke:
                def leiste(a, b, z, zz, t, M):
                    return kasten(r, *((a, w, z, b, w + t * inn, zz) if ax == 'y' and inn > 0 else (a, w - t, z, b, w, zz) if ax == 'y' else (w, a, z, w + t, b, zz) if inn > 0 else (w - t, a, z, w, b, zz)), M, fase=.004)
                leiste(p0, p1, 0, .13, .025, HM)
                if sock:
                    leiste(p0, p1, .13, LH - .04, .012, HM); leiste(p0, p1, LH - .04, LH, .035, HM); n = max(1, round((p1 - p0) / .62)); b = (p1 - p0) / n
                    for i in range(n):
                        q0, q1 = p0 + i * b, p0 + (i + 1) * b; leiste(q0, q0 + .045, .13, LH - .04, .024, HM); leiste(q1 - .045, q1, .13, LH - .04, .024, HM); leiste(q0 + .045, q1 - .045, .13, .20, .024, HM); leiste(q0 + .045, q1 - .045, LH - .11, LH - .04, .024, HM)
        # Balken
        if x1 - x0 > 3:
            for i in range(4): x = x0 + (x1 - x0) * (i + .5) / 4; kasten(r, x - .09, y0, H - .2, x + .09, y1, H + .02, 'balken', .012)
        else:
            for i in range(8): y = y0 + (y1 - y0) * (i + .5) / 8; kasten(r, x0, y - .08, H - .18, x1, y + .08, H + .02, 'balken', .012)
        kollision.extend([[x0 - .2, y0 - .2, x1 + .2, y0], [x0 - .2, y1, x1 + .2, y1 + .2]])
        for w, d in ((x0, -.2), (x1, .2)):
            L = sorted(tx(w)); p = y0
            for l in L: kollision.append([min(w, w + d), p, max(w, w + d), l[0]]); p = l[1]
            kollision.append([min(w, w + d), p, max(w, w + d), y1])
    # Tuerrahmen in der Diele gezaehlt
    for i, (_, a, b, c) in enumerate(TUER):
        for s in (-1, 1): kasten('diele', a - .02, c + s * (TB / 2) - (.0 if s > 0 else .05) - 0.0, 0, b + .02, c + s * (TB / 2) + (.05 if s > 0 else .0), TH + .05, 'weissholz' if i == 3 else 'holz', .008)
        kasten('diele', a - .02, c - TB / 2, TH, b + .02, c + TB / 2, TH + .09, 'weissholz' if i == 3 else 'holz', .008); kasten('diele', a, c - TB / 2, -.02, b, c + TB / 2, .012, 'holz', .004)
    for r, s, c in FENSTER: fenster(r, s, c)
def fenster(r, s, c):
    y, inn = (RAUM[r][1], 1) if s == 'y0' else (RAUM[r][3], -1); K = lambda x0, z0, x1, z1, t0, t1, M='weissholz', **k: kasten(r, x0, min(y - inn * t0, y - inn * t1), z0, x1, max(y - inn * t0, y - inn * t1), z1, M, .004, **k)
    a, b = c - FB / 2, c + FB / 2
    for q in ((a - .02, FU - .02, a + .02, FO + .02), (b - .02, FU - .02, b + .02, FO + .02), (a, FO - .02, b, FO + .02)): K(*q, -.02, .24)          # Laibung
    K(a - .1, FU - .05, b + .1, FU, -.10, .24)                                                                                                       # Fensterbank
    for q in ((a - .09, FU - .05, a, FO + .09), (b, FU - .05, b + .09, FO + .09), (a, FO, b, FO + .09)): K(*q, -.03, 0)
    for q in ((a, FU, a + .05, FO), (b - .05, FU, b, FO), (c - .035, FU, c + .035, FO), (a, FU, b, FU + .05), (a, FO - .05, b, FO), (a, FO - .46, b, FO - .41)): K(*q, .11, .16)
    for x in (a + (c - a) / 2, b - (b - c) / 2): K(x - .011, FU, x + .011, FO, .12, .15)
    for z in (FU + .33, FU + .62): K(a, z - .011, b, z + .011, .12, .15)
    if r != 'kueche': [vorhang(r, a - .2 if k < 0 else b + .2, y + inn * .12, k, 'leinen' if r in ('kammer', 'apotheke') else 'vorhang') for k in (-1, 1)]; o = kasten(r, a - .42, y + inn * .12 - .012, FO + .2, b + .42, y + inn * .12 + .012, FO + .224, 'messing' if r != 'kammer' else 'eisen', .004)
def vorhang(r, x, y, k, M):
    bm = bmesh.new(); nx, nz = 44, 26; V = []; z0, z1 = .06, FO + .21; ph = random.random() * 6
    for j in range(nz + 1):
        t = j / nz; z = z0 + (z1 - z0) * t; raff = 1 - .52 * math.exp(-((z - 1.15) / .32) ** 2) * (1 if M != 'leinen' else .6); w = .46 * raff
        V.append([bm.verts.new((x + k * .1 * (1 - raff) * 1.2 + (i / nx - .5) * w, y + .035 * math.sin(i / nx * 2 * math.pi * 6.5 + ph + .6 * math.sin(3 * t)) * (.55 + .6 * (1 - t)) + .012 * math.sin(i * .9 + 5 * t), z)) for i in range(nx + 1)])
    for a, b in zip(V, V[1:]):
        for i in range(nx): bm.faces.new((a[i], a[i + 1], b[i + 1], b[i]))
    o = neu('vorhang', bm, M, True); uv = o.data.uv_layers.new(name='uv')
    for p in o.data.polygons:
        for li, v in zip(p.loop_indices, p.vertices): uv.data[li].uv = ((v % (nx + 1)) / nx * 1.8, (v // (nx + 1)) / nz * 4)
    teile.setdefault((r, 'a'), []).append(o)

# ---------- CC0-Moebel ----------
def ph(name, raum, x, y, z=0, rz=0, s=1., tris=6000, solid=False, d=None, nur=None, ohne=()):
    vor = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{PH}/m/{name}/{name}.gltf'); L = [o for o in bpy.data.objects if o not in vor]; E = []; bpy.context.view_layer.update(); WM = {o: o.matrix_world.copy() for o in L}
    for o in L: o.parent = None
    for o in L:
        if o.type != 'MESH' or (nur and not any(o.name.startswith(n) for n in nur)) or any(q in o.name for q in ohne): bpy.data.objects.remove(o); continue
        o.data = o.data.copy(); o.data.transform(WM[o]); o.matrix_world = Matrix(); E.append(o)
    for o in E: o.rotation_mode = 'XYZ'
    for o in E:
        for i, m in enumerate(o.data.materials):
            q = m.name.split('.0')[0]
            if q in MATS and MATS[q] != m: o.data.materials[i] = MATS[q]
            else: m.name = q; MATS[q] = m
        while len(o.data.uv_layers) > 1: o.data.uv_layers.remove(o.data.uv_layers[-1])
        o.data.uv_layers[0].name = 'uv'
    if nur:
        A = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in E]); c = (A.min(0) + A.max(0)) / 2; [o.data.transform(Matrix.Translation((-c[0], -c[1], -A[:, 2].min()))) for o in E if name == 'brass_candleholders']
        if name == 'brass_candleholders' and raum:
            A = np.concatenate([np.array([v.co for v in o.data.vertices]) for o in E]); mitten = [A[:, 0].min() + .02, 0, A[:, 0].max() - .02] if nur[0].endswith('2') else [0]; an_ = math.radians(rz)
            for q in mitten: k = A[np.abs(A[:, 0] - q) < .03]; t = k[np.argmax(k[:, 2])]; flammen.append([raum, float(round(x + (t[0] * math.cos(an_) - t[1] * math.sin(an_)) * s, 4)), float(round(y + (t[0] * math.sin(an_) + t[1] * math.cos(an_)) * s, 4)), float(round(z + t[2] * s, 4))])
    def fertig(o):
        n = sum(len(p.vertices) - 2 for p in o.data.polygons)
        if n > tris: bpy.context.view_layer.objects.active = o; M = o.modifiers.new('d', 'DECIMATE'); M.ratio = tris / n; bpy.ops.object.modifier_apply(modifier='d')
        an(o, x, y, z, rz, s); return o
    if d is None: o = fertig(verbinde(E, name)); lege(o, raum, solid, uv=False); return o
    return [lege(fertig(o), raum, uv=False, d=d) for o in E]

# ---------- Einrichtung ----------
def ding(o, name, x, y, z, rz=0, uv=False):
    o.name = name; an(o, x, y, z, rz); return lege(o, None, uv=uv, d=name)
def schrank():
    r = 'stube'; x0, x1, y0, y1, h = -5.2, -4.74, 2.38, 3.42, 1.95; K = lambda *q, **k: kasten(r, *q, 'mahagoni', **k)
    for q in ((x0, y0, 0, x1, y0 + .035, h), (x0, y1 - .035, 0, x1, y1, h), (x0, y0, 0, x0 + .02, y1, h), (x0, y0, .06, x1, y1, .10), (x0, y0, .80, x1, y1, .84), (x0, y0, 1.10, x1 - .03, y1, 1.125), (x0, y0, 1.48, x1 - .03, y1, 1.505)): K(*q, fase=.004)
    K(x0, y0 - .04, h, x1 + .05, y1 + .04, h + .05, fase=.015); K(x0, y0 - .02, h - .05, x1 + .025, y1 + .02, h, fase=.01); K(x0, y0 - .02, 0, x1 + .02, y1 + .02, .08, fase=.01)
    m = (y0 + y1) / 2
    for z0, z1 in ((.12, .79),):  # untere Tueren fest
        for a, b in ((y0 + .04, m - .003), (m + .003, y1 - .04)): blatt(None, x1 - .025, a, b, z0, z1, 'mahagoni', r)
    for i, (a, b) in enumerate(((y0 + .04, m - .003), (m + .003, y1 - .04))):
        L = blatt('schrank', 0, 0 if i == 0 else a - b, b - a if i == 0 else 0, .85 - 1.36, h - .06 - 1.36, 'mahagoni', None); o = verbinde(L, f'schranktuer{i}'); an(o, x1 - .012, a if i == 0 else b, 1.36); o['dyn'] = o.name; dyn.append(o)
    kollision.append([x0, y0, x1 + .02, y1]); orte.update(schrank=[x1, m, 1.2], speck_schrank=[-4.95, 2.72, 1.125], haken_l=[-5.17, 1.98, 1.52], haken_r=[-5.17, 1.78, 1.52])
    kasten(r, -5.2, 1.66, 1.50, -5.18, 2.10, 1.58, 'mahagoni', .004)
    for y in (1.78, 1.98): o = drehform([(0, 0), (.006, 0), (.006, .05), (.011, .055), (0, .062)], 10, 'messing'); o.rotation_euler = (0, math.pi / 2, 0); o.location = (-5.18, y, 1.535); lege(o, r)
    for y, z, p in ((3.1, 1.125, 'teller'), (3.15, 1.505, 'krug'), (2.75, 1.505, 'krug'), (2.95, 1.505, 'teller')): lege(an(teller() if p == 'teller' else krug(), -4.98, y, z), r, uv=False)
def blatt(dn, x, a, b, z0, z1, M, raum):
    """Fuellungstuer: Rahmen, Fuellung, liegt in der Ebene x, Flaeche a..b mal z0..z1"""
    L = []; f = .07
    for q in ((a, a + f, z0, z1, 0), (b - f, b, z0, z1, 0), (a + f, b - f, z0, z0 + f, 0), (a + f, b - f, z1 - f, z1, 0), (a + f, b - f, z0 + f, z1 - f, .009), (a + f + .035, b - f - .035, z0 + f + .035, z1 - f - .035, .003)):
        L.append(kasten(raum, x - .012 + (.004 if q[4] else 0), q[0], q[2], x + .012 - q[4], q[1], q[3], M, .004, lose=dn is not None))
    if dn is not None:
        k = drehform([(0, 0), (.012, 0), (.008, .012), (.014, .024), (0, .032)], 12, 'messing'); k.rotation_euler = (0, math.pi / 2, 0); k.location = (x + .012, a + .035 if b == 0 else b - .035, (z0 + z1) / 2); L.append(k)
        for o in L: bpy.context.view_layer.update(); (uvbox(o) if o is not k else None)
    return L
def teller(r=.12): return drehform([(0, .006), (r * .6, .006), (r * .72, .016), (r, .024), (r, .028), (r * .7, .020), (r * .58, .011), (0, .011)], 40, 'porzellan', 'teller')
def krug(s=1.): return drehform([(0, 0), (.05 * s, 0), (.075 * s, .05 * s), (.08 * s, .1 * s), (.05 * s, .16 * s), (.045 * s, .19 * s), (.052 * s, .2 * s), (.045 * s, .2 * s), (.038 * s, .17 * s), (0, .16 * s)], 28, 'steingut', 'krug')
def tuerblatt(i):
    _, a, b, c = TUER[i]; M = 'weissholz' if i == 3 else 'holz'; w = TB - .012; L = []; X = .02
    for q in ((0, .1, 0, 2.04), (w - .1, w, 0, 2.04), (.1, w - .1, 0, .2), (.1, w - .1, .95, 1.07), (.1, w - .1, 1.93, 2.04)): L.append(kasten(None, -X, q[0], q[2], X, q[1], q[3], M, .005, lose=True))
    for z0, z1 in ((.2, .95), (1.07, 1.93)): L.append(kasten(None, -.009, .1, z0, .009, w - .1, z1, M, 0, lose=True)); L.append(kasten(None, -.016, .16, z0 + .06, .016, w - .16, z1 - .06, M, .006, lose=True))
    for o in L: bpy.context.view_layer.update(); uvbox(o)
    for s in (-1, 1):
        g = drehform([(0, 0), (.02, 0), (.02, .006), (.009, .012), (.009, .04), (.026, .052), (.026, .064), (0, .074)], 16, 'messing'); g.rotation_euler = (0, s * math.pi / 2, 0); g.location = (s * X, w - .06, 1.0); L.append(g); L.append(kasten(None, s * X - .003, w - .085, .88, s * X + .003, w - .035, .95, 'eisen', 0, lose=True)); uvbox(L[-1])
    o = verbinde(L, f'tuer{i}'); an(o, a + .02 if i < 2 else b - .02, c - TB / 2 + .006, .012); o['dyn'] = o.name; dyn.append(o)
def herd():
    r = 'kueche'; x0, y0, y1 = -5.2, 5.95, 7.85; K = lambda *q, **k: kasten(r, *q, **k)
    K(x0, y0, 0, x0 + .95, y1, .42, 'ziegel', solid=True); K(x0, y0 - .03, .42, x0 + 1.0, y1 + .03, .48, 'kalk', fase=.01); K(x0, y0, .48, x0 + .06, y1, 1.5, 'kachel', fase=0)
    for y in (y0, y1 - .16): K(x0, y, .48, x0 + .75, y + .16, 1.55, 'ziegel')
    K(x0, y0 - .08, 1.55, x0 + .92, y1 + .08, 1.68, 'balken', fase=.015); K(x0, y0 - .1, 1.68, x0 + 1.0, y1 + .1, 1.72, 'balken', fase=.01)
    bm = bmesh.new(); u = [bm.verts.new((x0 + a, b, 1.72)) for a, b in ((0, y0), (.88, y0), (.88, y1), (0, y1))]; o = [bm.verts.new((x0 + a, b, H)) for a, b in ((0, y0 + .45), (.5, y0 + .45), (.5, y1 - .45), (0, y1 - .45))]
    for i in range(4): bm.faces.new((u[i], u[(i + 1) % 4], o[(i + 1) % 4], o[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:]); lege(neu('haube', bm, 'kalk'), r)
    bm = bmesh.new()
    for i in range(90): a = random.random() * 6.28; q = random.random() ** .5 * .3; bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(.02, .05), matrix=Matrix.Translation((x0 + .45 + q * math.cos(a) * .8, 6.9 + q * math.sin(a), .49 + (.3 - q) * .16)))
    for v in bm.verts: v.co += Vector([random.uniform(-.008, .008) for _ in range(3)])
    o = neu('kohlen', bm, ['kohle', 'glut', 'asche'])
    for p in o.data.polygons: p.material_index = random.choice((0, 0, 0, 1, 2)) if (p.center.y - 6.9) ** 2 + (p.center.x - x0 - .45) ** 2 < .05 else random.choice((0, 2))
    lege(o, r)
    for i in range(4): o = drehform([(0, 0), (.045, 0), (.045, .5), (0, .5)], 9, 'balken'); o.rotation_euler = (math.pi / 2 + .1 * i, 0, .5 + i * .9); o.location = (x0 + .45 + .1 * math.cos(i), 6.9 + .22 * math.cos(i * 1.7), .55 + .03 * i); lege(o, r)
    K(x0 + .44, 6.89, 1.0, x0 + .46, 6.91, 1.6, 'eisen', fase=0); K(x0 + .05, 6.88, 1.58, x0 + .85, 6.92, 1.6, 'eisen', fase=0)
    ph('ceramic_pot', r, x0 + .45, 6.9, .74, 20, .72, 2500); ph('brass_pot_01', r, x0 + .3, 6.05 + .15, 1.72, 0, .9, 2500); ph('brass_pot_02', r, x0 + .35, 7.45, 1.72, 30, 1, 2000)
    for i, (y, s) in enumerate(((5.15, 1.15), (5.45, .95), (5.72, .8))): o = ph('brass_pan_01', r, 0, 0, 0, 0, s, 2500); o.rotation_euler = (math.pi / 2, 0, math.pi / 2); o.rotation_euler = (0, math.pi / 2, 0); o.rotation_euler = Matrix(((0, 0, 1), (1, 0, 0), (0, 1, 0))).to_euler(); o.location = (x0 + .06, y, 1.55)
    K(x0, 4.95, 1.86, x0 + .03, 5.9, 1.93, 'holz')
def ofen():
    r = 'stube'; x, y = -4.62, 4.08
    for i, (w, z0, z1, M) in enumerate(((.42, 0, .1, 'holz'), (.40, .1, .16, 'eisen'), (.37, .16, .9, 'kachel'), (.41, .9, .98, 'kachel'), (.29, .98, 1.75, 'kachel'), (.33, 1.75, 1.83, 'kachel'), (.24, 1.83, 1.92, 'kachel'))): kasten(r, x - w, y - w, z0, x + w, y + w, z1, M, .012, solid=i == 0)
    kasten(r, x - .13, y - .385, .26, x + .13, y - .36, .52, 'eisen'); kasten(r, x - .09, y - .392, .30, x + .09, y - .384, .34, 'glut', 0); o = drehform([(.07, 0), (.07, .8)], 20, 'eisen'); an(o, x, y + .1, 1.92); lege(o, r, uv=False)
def rad(r=.52, n=12):
    L = [drehform([(0, -.14), (.05, -.14), (.075, -.08), (.09, 0), (.075, .08), (.05, .14), (0, .14)], 24, 'holz')]
    L.append(drehform([(r - .07, -.03), (r - .01, -.03), (r - .01, .03), (r - .07, .03), (r - .07, -.03)], 48, 'holz')); L.append(drehform([(r - .01, -.032), (r, -.032), (r, .032), (r - .01, .032), (r - .01, -.032)], 48, 'eisen'))
    for i in range(n): a = 2 * math.pi * i / n; o = kasten(None, .06, -.02, -.014, r - .06, .02, .014, 'holz', .006, lose=True); m = r / 2; o.location = (m * math.cos(a), m * math.sin(a), 0); o.rotation_euler = (0, 0, a); bpy.context.view_layer.update(); uvbox(o); L.append(o)
    return verbinde(L, 'rad')
def tuch(raum, x0, y0, x1, y1, z, M, faell, huegel=()):
    """Stoff mit weichen Falten, faellt an den Raendern"""
    bm = bmesh.new(); nx, ny = 56, 84; V = []
    A, B, C = [random.random() * 6 for _ in range(3)]
    for j in range(ny + 1):
        for i in range(nx + 1):
            x, y = x0 - faell + (x1 - x0 + 2 * faell) * i / nx, y0 - faell + (y1 - y0 + faell) * j / ny; dx, dy = max(x0 - x, 0, x - x1), max(y0 - y, 0); d = math.hypot(dx, dy)
            h = z + .010 * math.sin(7 * x + 3 * y + A) + .008 * math.sin(11 * y - 5 * x + B) + .006 * math.sin(23 * x + 9 * y + C) + sum(q[3] * math.exp(-(((x - q[0]) / q[2]) ** 2 + ((y - q[1]) / (q[4] if len(q) > 4 else q[2])) ** 2)) for q in huegel)
            if d > 0: f = min(d, .05); h -= d * 1.0 + 0; x -= (dx - .03) * (1 if x > x1 else -1 if x < x0 else 0) * .93 * (dx > .03) - .014 * math.sin(26 * y) * (dx > .02); y += (dy - .03) * .93 * (dy > .03) + .014 * math.sin(26 * x) * (dy > .02)
            V.append(bm.verts.new((x, y, h)))
    for j in range(ny):
        for i in range(nx): a = j * (nx + 1) + i; bm.faces.new((V[a], V[a + 1], V[a + nx + 2], V[a + nx + 1]))
    o = neu('tuch', bm, M, True); return lege(o, raum)
def kissen(raum, x, y, z, w, l, M='leinenweiss'):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=1)
    for v in bm.verts: c = v.co; k = lambda t: math.copysign(abs(t) ** .45, t); v.co = Vector((k(c.x) * w / 2, k(c.y) * l / 2, c.z * .085 + .012 * math.sin(9 * c.x + 4 * c.y)))
    o = neu('kissen', bm, M, True); an(o, x, y, z); return lege(o, raum)
def speck():
    """Speckseite: Schwarte unten (z=0), Fett, Fleischstreifen, an einer Seite angeschnitten"""
    bm = bmesh.new(); nx, ny, nz = 40, 24, 14; lx, ly, lz = .21, .12, .065; bmesh.ops.create_cube(bm, size=1); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=22, use_grid_fill=True)
    n3 = lambda p, f: math.sin(p.x * f + 1.3) * math.sin(p.y * f * 1.3 + .4) * math.sin(p.z * f * .9 + 2.1)
    for v in bm.verts:
        c = v.co.copy(); r = .5 - .08; q = Vector([max(-r, min(r, t)) for t in c]); d = c - q
        if d.length > 0: c = q + d.normalized() * min(d.length, .08)
        v.co = Vector((c.x * lx, c.y * ly * (1 - .12 * c.x), (c.z + .5) * lz + .004 * math.sin(6 * c.x))); v.co += Vector((1, 1, .6)) * .0022 * n3(v.co * 40, 1.6)
    mat('speckbild', bild=speckbild(), r=.33); o = neu('speck', bm, 'speckbild', True); me = o.data; uv = me.uv_layers.new(name='uv')
    for p in me.polygons:
        n = p.normal; seite = abs(n.z) < .75
        for li, v in zip(p.loop_indices, p.vertices):
            c = me.vertices[v].co
            if seite: u = (c.x / .24 + .5 + c.y * .7) if abs(n.y) >= abs(n.x) else (c.y / .24 + .5); w = .5 + .5 * min(1, max(0, c.z / lz))
            else: u = c.x / .24 + .5; w = (.27 + (c.y / .13) * .20) if n.z > 0 else .02 + (c.y / .13 + .5) * .03
            uv.data[li].uv = (u, w)
    return o
def speckbild():
    n = 1024; Y, X = np.mgrid[0:n, 0:n] / n; w1, w2, w3 = rauschen(n, 128, 41), rauschen(n, 32, 42), rauschen(n, 8, 43); v = 1 - Y; t = (v - .5) * 2 + .10 * (w1 - .5) + .035 * (w2 - .5) + .05 * np.sin(X * 9)
    fett = np.array([.80, .60, .47]); fl = np.array([.36, .085, .06]); rinde = np.array([.33, .17, .07]); st = lambda a, b, k: 1 / (1 + np.exp(-(t - a) * k)) / (1 + np.exp((t - b) * k))
    m = np.clip(st(.34, .50, 60) * (.75 + .5 * w2) + st(.62, .69, 80) * .8 + st(.80, .93, 60) * (.6 + .6 * w2), 0, 1); m = m * (1 - .55 * (rauschen(n, 16, 44) > .72))
    o = np.clip((rauschen(n, 64, 45) * .7 + w2 * .3 - .60) * 9, 0, 1) * .75; m = np.where(v < .5, o, m); q = np.where(v < .5, (v < .06) * 1., 1 / (1 + np.exp((t - .10) * 70)))
    A = fett * (1 - m[..., None]) + fl * m[..., None]; A = A * (1 - q[..., None]) + rinde * q[..., None]; A = A * (.86 + .16 * w3 + .12 * (w1 - .5))[..., None]
    p = f'{OUT}/tex/speck.jpg'; Image.fromarray((np.clip(A, 0, 1) ** (1 / 1.25) * 255).astype('uint8')).save(p, quality=93); return p
def koerner(n, fl, name, r=.0011):
    bm = bmesh.new()
    for i in range(n):
        p = fl(random.Random(i)); bmesh.ops.create_icosphere(bm, subdivisions=1, radius=r * random.uniform(.5, 1.5), matrix=Matrix.Translation(p) @ Matrix.Diagonal((1, random.uniform(.6, 1.2), random.uniform(.5, .9), 1)))
    return neu(name, bm, 'koerner')
def kerze(h=.13, r=.011): return drehform([(0, 0), (r, 0), (r, h * .93), (r * .9, h * .97), (r * .5, h * .985), (r * .3, h * .97), (0, h * .97)], 18, 'wachs', 'kerze')
def lade_papier(name, w, h, M, x, y, z, rz, dick=.0015):
    o = kasten(None, -w / 2, -h / 2, 0, w / 2, h / 2, dick, M, 0, lose=True); bpy.context.view_layer.update(); me = o.data; uv = me.uv_layers.new(name='uv')
    for p in me.polygons:
        for li, v in zip(p.loop_indices, p.vertices): c = me.vertices[v].co; uv.data[li].uv = (c.x / w + .5, c.y / h + .5)
    return ding(o, name, x, y, z, rz)
def einrichten():
    schrank(); herd(); ofen(); [tuerblatt(i) for i in range(4)]
    # Stube
    r = 'stube'; ph('round_wooden_table_01', r, -2.65, 1.95, 0, 20, .76, 5000); kollision.append([-3.05, 1.55, -2.25, 2.35]); ph('painted_wooden_chair_02', r, -1.95, 1.65, 0, -70, .8, 1300, True); ph('GreenChair_01', r, -3.55, 3.75, 0, 55, .95, 4000, True); ph('vintage_grandfather_clock_01', r, -1.15, 4.39, 0, 0, 1, 6000, True); ph('spinning_wheel_01', r, -4.35, .85, 0, 35, 1, 14000); kollision.append([-4.75, .4, -3.95, 1.3])
    ph('fancy_picture_frame_01', r, -2.55, 4.6, 1.7, 0, 1.7, 1500); ph('wicker_basket_01', r, -4.75, .35, 0, 20, 1, 3000); ph('side_table_tall_01', r, -.52, .42, 0, 0, 1, 2500, True); ph('antique_ceramic_vase_01', r, -.52, .42, .76, 40, .8, 3000)
    t = kasten(r, -3.75, .95, .003, -1.45, 2.95, .012, 'teppich', .002); orte.update(tisch=[-2.65, 1.95, .765], uhr=[-1.15, 4.15, 1.6], spinnrad=[-4.35, .85, .6], bild=[-2.55, 4.55, 1.7], fenster_stube=[-1.7, .1, 1.5])
    ph('brass_candleholders', r, -2.75, 2.2, .765, 0, 1, 7000, nur=['brass_candleholder_02']); orte['leuchter_stube'] = [-2.75, 2.2, 1.0]
    # Kueche
    r = 'kueche'; ph('WoodenTable_01', r, -2.6, 8.45, 0, 0, (1., 1.05, 1.42), 1200, True); ph('painted_wooden_cabinet_02', r, -3.0, 5.12, 0, 180, .88, 1200, True); ph('wine_barrel_01', r, -.68, 8.5, 0, 15, .95, 5000, True); ph('wooden_bucket_01', r, -1.25, 8.6, 0, 60, 1, 2500); ph('wooden_bucket_02', r, -4.75, 8.45, 0, 0, .9, 3000, True)
    ph('wooden_stool_01', r, -2.2, 7.6, 0, 10, 1, 2500); ph('wicker_basket_01', r, -3.15, 8.5, .78, 12, 1, 3000); ph('wooden_cutting_board', r, -2.35, 8.4, .78, 80, 1, 1500); ph('wooden_bowl_01', r, -1.95, 8.55, .78, 0, 1, 2500); ph('wooden_spoon', r, -2.05, 8.3, .80, 60, 1, 1200); ph('wooden_axe', r, -4.0, 8.83, .24, 0, 1, 1500); ph('wooden_crate_01', r, -1.0, 5.1, 0, 180, .9, 3000, True)
    for i in range(6): ph('yellow_onion', r, -3.15 + .09 * math.cos(i * 1.05), 8.5 + .06 * math.sin(i * 1.05), .80 + (.03 if i == 5 else 0), i * 70, 1, 500)
    for i in range(14): o = drehform([(0, 0), (.05, 0), (.052, .4), (0, .4)], 8, 'balken'); o.rotation_euler = (math.pi / 2, random.uniform(0, 6), 0); o.location = (-4.95 + (i % 5) * .1 + (.05 if i // 5 % 2 else 0), 5.65, .055 + .09 * (i // 5)); lege(o, r)
    kasten(r, -.2 - .25, 5.3, 1.6, -.2, 6.2, 1.63, 'holz'); [lege(an(krug(.8 + .2 * (i % 2)), -.33, 5.42 + i * .17, 1.63), r, uv=False) for i in range(5)]; orte.update(herd=[-4.6, 6.9, .8], kueche_tisch=[-2.6, 8.4, .8])
    # Kammer
    r = 'kammer'; bx0, bx1, by0, by1 = 5.55, 6.55, 2.35, 4.5
    for q in ((bx0, by1 - .06, 0, bx1, by1, 1.15), (bx0, by0, 0, bx1, by0 + .06, .72), (bx0, by0, .22, bx0 + .04, by1, .42), (bx1 - .04, by0, .22, bx1, by1, .42), (bx0, by0, .22, bx1, by1, .27)): kasten(r, *q, 'holz', .012)
    for x in (bx0, bx1):
        for y, h in ((by0 + .03, .82), (by1 - .03, 1.28)): lege(an(drehform([(0, 0), (.035, 0), (.04, .1), (.032, .2), (.04, h - .12), (.022, h - .09), (.04, h - .04), (.025, h), (0, h + .01)], 16, 'holz'), x, y, 0), r, uv=False)
    kollision.append([bx0, by0, bx1 + .1, by1 + .1]); tuch(r, bx0 + .05, by0 + .09, bx1 - .05, by1 - .1, .5, 'leinenweiss', .13); tuch(r, bx0 + .04, by0 + .08, bx1 - .04, by1 - .85, .54, 'teppich', .2, ((5.95, 3.5, .22, .14, .10), (6.2, 3.0, .2, .08), (5.8, 2.8, .12, .05, .4))); kissen(r, 6.05, 4.15, .60, .78, .45)
    ph('painted_wooden_nightstand', r, 5.22, 4.3, 0, 0, 1.05, 500, True); ph('painted_wooden_chair_02', r, 5.0, 1.0, 0, 200, .8, 1300, True); ph('wooden_bucket_01', r, 5.3, 3.35, 0, 0, .8, 2500); ph('wooden_crate_01', r, 2.75, 3.95, 0, 90, 1.05, 3000, True); ph('painted_wooden_shelves', r, 3.7, 4.6, 1.05, 0, .8, 524); ph('ornate_mirror_01', r, 2.4, 1.4, 1.6, 90, 1, 5000); ph('wooden_stool_01', r, 2.8, 1.35, 0, 0, 1, 2500, True); ph('wooden_bowl_01', r, 2.8, 1.35, .44, 0, 1.1, 2500); lege(an(krug(1.2), 5.12, 4.4, .652), r, uv=False)
    orte.update(bett=[6.0, 3.3, .6], start=[5.0, 3.1, 0], nachttisch=[5.25, 4.22, .652], spiegel=[2.45, 1.4, 1.6], fenster_kammer=[4.5, .1, 1.5])
    # Gesche
    r = 'gesche'; ph('GothicBed_01', r, 5.5, 5.95, 0, -90, 1, 16000); kollision.append([4.5, 5.2, 6.7, 6.72]); ph('GothicCommode_01', r, 2.72, 5.5, 0, 90, .92, 3500, ohne=['door'], solid=True); [setattr(o, 'name', f'lade{i}') or o.__setitem__('dyn', f'lade{i}') for i, o in enumerate(ph('GothicCommode_01', r, 2.72, 5.5, 0, 90, .92, 3500, nur=['GothicCommode_01_door'], d='lade'))]
    ph('ClassicConsole_01', r, 3.25, 8.66, 0, 0, .82, 5000, True); ph('ornate_mirror_01', r, 3.25, 8.985, 1.42, 0, 1.15, 5000); ph('ArmChair_01', r, 5.95, 8.3, 0, -35, .9, 4500, True); ph('fancy_picture_frame_02', r, 6.6, 5.95, 1.95, -90, .9, 6000); ph('side_table_tall_01', r, 6.32, 7.0, 0, 0, .95, 2500, True); ph('antique_ceramic_vase_01', r, 2.75, 5.2, 1.11, 0, .7, 3000); ph('brass_candleholders', r, 3.72, 8.7, .78, 0, 1, 3500, nur=['brass_candleholder_01']); ph('tea_set_01', r, 4.0, 8.3, 0, 0, 1, 1, nur=['nix']) if 0 else None
    kasten(r, 3.0, 7.0, .003, 4.4, 8.3, .012, 'teppich', .002); orte.update(kommode=[3.05, 5.5, .8], schminktisch=[3.25, 8.6, .79], gesche_bett=[5.6, 5.95, .75], tischchen=[6.32, 7.0, .725], leuchter_gesche=[3.62, 8.7, 1.05], sessel=[5.95, 8.3, .45])
    # Diele
    r = 'diele'; ph('painted_wooden_bench', r, 1.93, 4.95, 0, -90, .95, 700, True); ph('wooden_lantern_01', r, .35, .35, 0, 20, .9, 4000); ph('wine_barrel_01', r, .42, 8.5, 0, 0, .9, 4000, True)
    for i, (x, y, k, a) in enumerate(((1.62, 8.78, .17, 0), (1.35, 8.62, .20, .5))): o = rad(.52 if i else .56); o.rotation_euler = (math.pi / 2 - k, a, 0); o.location = (x, y, .54); lege(o, r, uv=False)
    kollision.append([.9, 8.45, 2.2, 9]); ph('wooden_crate_01', r, .28, 4.85, 0, 90, .8, 3000, True)
    for i in range(7): kasten(r, .02 + i * .032, 5.35, .0, .045 + i * .032, 5.40, .95 + .05 * (i % 3), 'holz', .004, rot=(.05, -.12, 0))
    kasten(r, 0, 4.2, 1.62, .025, 5.5, 1.7, 'holz'); [lege(kasten(r, 0, 4.35 + i * .33, 1.63, .1, 4.37 + i * .33, 1.65, 'holz', .003, lose=True), r) for i in range(4)]
    kasten(r, 0, 4.92, 1.55, .17, 5.08, 1.575, 'holz'); kasten(r, 0, 4.99, 1.42, .10, 5.01, 1.55, 'holz'); ph('brass_candleholders', r, .10, 5.0, 1.575, 0, 1, 3500, nur=['brass_candleholder_01'])
    haustuer(); kasten(r, .15, 3.9, .001, .95, 4.7, .006, 'holz', .002); orte.update(haustuer=[1.1, .1, 1.2], rad=[1.4, 8.5, .6], dielen=[.55, 4.3, .02], leuchter_diele=[.12, 5.0, 1.75])
    # Apotheke
    r = 'apotheke'
    for x in (20.85, 22.35, 23.85): ph('wooden_bookshelf_worn', r, x, 4.12, 0, 0, 1, 3000, True)
    ph('vintage_wooden_drawer_01', r, 20.5, 1.9, 0, 90, .9, 3000, True); ph('WoodenTable_01', r, 22.5, 2.1, 0, 0, (1.15, 1.25, 1.45), 1200, True); ph('wooden_stool_01', r, 24.4, 2.9, 0, 0, 1.1, 2500, True); ph('brass_candleholders', r, 23.25, 2.32, .80, 0, 1, 7000, nur=['brass_candleholder_02']); ph('book_encyclopedia_set_01', r, 20.55, 1.65, .98, 90, 1, 9000)
    ph('brass_candleholders', r, 20.5, 2.42, .98, 0, 1, 3500, nur=['brass_candleholder_01'])
    ph('magnifying_glass_01', r, 21.75, 1.9, .815, 40, 1, 1500).rotation_euler = (math.pi / 2, 0, 2.4)
    for n, t in enumerate(('Rhabarb.', 'Kampfer', 'Schwefel', 'Alaun', 'Salpeter', 'Myrrha', 'Zimmet', 'Borax')): b = etikett(f'eti{n}', [(t, 92)], 512, 200); mat(f'topf{n}', bild=b, r=.3)
    regal = [.19, .56, .92, 1.29, 1.65]
    for i, x in enumerate((20.85, 22.35, 23.85)):
        for z in regal[1:]:
            q = -.52
            while q < .52:
                s = random.uniform(.75, 1.05); k = random.random(); o = topf(s, random.randrange(8)) if k < .6 else flasche(s) if k < .85 else krug(.8 * s); lege(an(o, x + q, 4.08 + random.uniform(-.05, .05), z + .005, -90 + random.uniform(-14, 14)), r, uv=False); q += random.uniform(.13, .2)
    waage(r, 23.0, 1.85, .8); kohlebecken(r, 22.42, 2.02, .8); orte.update(labor=[22.5, 2.1, .8], leuchter_apo=[23.25, 2.32, 1.05], fenster_apo=[22.6, .1, 1.5])
    b = kasten(r, 25.16, 1.3, 0, 25.2, 2.3, 2.06, 'holz'); kasten(r, 25.14, 1.38, .2, 25.17, 2.22, .9, 'holz', .01); kasten(r, 25.14, 1.38, 1.05, 25.17, 2.22, 1.92, 'holz', .01)
    bewegliches()
def haustuer():
    r = 'diele'; kasten(r, .5, 0, 0, 1.7, .05, 2.15, 'blauholz', .006)
    for x0, x1 in ((.44, .5), (1.7, 1.76)): kasten(r, x0, 0, 0, x1, .1, 2.25, 'holz', .01)
    kasten(r, .44, 0, 2.15, 1.76, .1, 2.25, 'holz', .01)
    for z0, z1 in ((.18, .95), (1.08, 2.0)):
        for x0, x1 in ((.6, 1.06), (1.14, 1.6)): kasten(r, x0, .04, z0, x1, .066, z1, 'blauholz', .012)
    kasten(r, .52, .05, 1.0, 1.68, .075, 1.045, 'eisen', .004); lege(an(drehform([(0, 0), (.03, 0), (.03, .008), (.012, .015), (.012, .04), (.03, .055), (0, .08)], 18, 'messing'), 1.55, .05, 1.2), r, uv=False).rotation_euler = (-math.pi / 2, 0, 0)
def topf(s, i):
    o = drehform([(0, 0), (.045 * s, 0), (.052 * s, .01 * s), (.056 * s, .1 * s), (.05 * s, .15 * s), (.038 * s, .165 * s), (.038 * s, .175 * s), (.044 * s, .178 * s), (.044 * s, .19 * s), (.02 * s, .2 * s), (.012 * s, .215 * s), (0, .22 * s)], 24, 'porzellan', 'topf')
    bm = bmesh.new(); V = []
    for j in (0, 1): V.append([bm.verts.new(((.0535 + .002 * j) * s * 1.02 * math.cos(a), (.0535 + .002 * j) * s * 1.02 * math.sin(a), (.055 + .05 * j) * s)) for a in [-.85 + 1.7 * k / 8 for k in range(9)]])
    F = [bm.faces.new((V[0][k], V[0][k + 1], V[1][k + 1], V[1][k])) for k in range(8)]; e = neu('eti', bm, f'topf{i}', True); uv = e.data.uv_layers.new(name='uv')
    for p in e.data.polygons:
        for li, v in zip(p.loop_indices, p.vertices): uv.data[li].uv = ((v % 9) / 8, v // 9)
    return verbinde([o, e], 'topf')
def flasche(s): o = drehform([(0, 0), (.04 * s, 0), (.045 * s, .01 * s), (.045 * s, .11 * s), (.02 * s, .145 * s), (.016 * s, .18 * s), (.021 * s, .185 * s), (.012 * s, .19 * s), (.014 * s, .215 * s), (0, .22 * s)], 20, 'braunglas', 'flasche'); return o
def waage(r, x, y, z):
    L = [an(drehform([(0, 0), (.07, 0), (.07, .012), (.015, .025), (.008, .05), (.008, .3), (.014, .31), (0, .325)], 20, 'messing'), x, y, z)]; b = kasten(r, x - .16, y - .004, z + .295, x + .16, y + .004, z + .307, 'messing', .002)
    for s in (-1, 1): L.append(an(drehform([(0, 0), (.03, .003), (.05, .014), (.052, .014), (.03, .001), (0, -.002)], 24, 'messing'), x + s * .155, y, z + .06)); [lege(kasten(r, x + s * .155 - .0008 + .04 * math.cos(a), y - .0008 + .04 * math.sin(a), z + .075, x + s * .155 + .0008 + .04 * math.cos(a), y + .0008 + .04 * math.sin(a), z + .30, 'messing', 0, lose=True), r) for a in (0, 2.1, 4.2)]
    for o in L: lege(o, r, uv=False)
def kohlebecken(r, x, y, z):
    lege(an(drehform([(0, .02), (.05, .02), (.055, 0), (.06, 0), (.06, .03), (.09, .075), (.095, .075), (.09, .07), (.06, .045), (0, .045)], 28, 'eisen'), x, y, z), r, uv=False); bm = bmesh.new()
    for i in range(40): a = i * 2.4; q = (i / 40) ** .5 * .065; bmesh.ops.create_icosphere(bm, subdivisions=1, radius=random.uniform(.009, .015), matrix=Matrix.Translation((x + q * math.cos(a), y + q * math.sin(a), z + .055 + (.065 - q) * .15)))
    o = neu('k', bm, ['kohle', 'glut']); [setattr(p, 'material_index', 1 if random.random() < .45 else 0) for p in o.data.polygons]; lege(o, r)
def bewegliches():
    """Alles, was man anfassen kann. Lage im Spiel gesetzt, Ursprung am Fuss."""
    mat('eti_maeuse', bild=etikett('maeuse', [('Mäusebutter', 84), ('Gift!', 70)], 512, 300), r=.8)
    s = speck(); ding(s, 'speck', *orte['tisch'][:2], .79, 15); R = lambda q: Vector((q.uniform(-.08, .08), q.uniform(-.045, .045), q.uniform(-.0008, .0008)))
    ding(koerner(260, lambda q: R(q) + Vector((.012 * q.gauss(0, 1), .006 * q.gauss(0, 1), 0)), 'speckgift', .0016), 'speckgift', 0, 0, 0); ding(teller(.15), 'brett', 0, 0, 0)
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1); o = neu('scheibe', bm, ['fett', 'fleisch']); o.scale = (.09, .012, .055); bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; bpy.ops.object.transform_apply(scale=True, location=False, rotation=False); uvbox(o, True); ding(o, 'scheibe', 0, 0, 0)
    ph('fish_knife', None, 0, 0, 0, 0, 1.1, 1500, d='messer')
    # Schluessel
    L = [drehform([(0, 0), (.0035, 0), (.0035, .075), (.005, .078), (.0035, .081), (0, .082)], 12, 'eisen')]; L.append(kasten(None, .003, -.0012, .004, .02, .0012, .02, 'eisen', .0005, lose=True)); bpy.ops.mesh.primitive_torus_add(major_radius=.013, minor_radius=.0028, major_segments=24, minor_segments=8, location=(0, 0, .094), rotation=(math.pi / 2, 0, 0)); t = bpy.context.object; t.data.materials.append(MATS['eisen']); L.append(t)
    for o in L[1:]:
        for u in list(o.data.uv_layers): o.data.uv_layers.remove(u)
        o.data.uv_layers.new(name='uv')
    ding(verbinde(L, 'schluessel'), 'schluessel', 0, 0, 0)
    ph('brass_candleholders', None, 0, 0, 0, 0, 1, 5000, d='handkerze', nur=['brass_candleholder_01'])
    k = drehform([(0, 0), (.055, 0), (.066, .02), (.07, .06), (.062, .1), (.05, .115), (.05, .125), (.056, .13), (.056, .138), (.046, .138), (.046, .1), (0, .098)], 36, 'steingut'); b = drehform([(0, .1), (.046, .1)], 36, 'fett'); bm = bmesh.new(); V = [[bm.verts.new((.0712 * math.cos(a), .0712 * math.sin(a), z)) for a in [-.75 + 1.5 * i / 10 for i in range(11)]] for z in (.032, .083)]
    for i in range(10): bm.faces.new((V[0][i], V[0][i + 1], V[1][i + 1], V[1][i]))
    e = neu('e', bm, 'eti_maeuse', True); uv = e.data.uv_layers.new(name='uv'); [setattr(uv.data[li], 'uv', ((v % 11) / 10, v // 11)) for p in e.data.polygons for li, v in zip(p.loop_indices, p.vertices)]; ding(verbinde([k, b, e], 'kruke'), 'kruke', 0, 0, 0)
    # Schuessel mit Salat, Tasse mit Bouillon
    s = drehform([(0, 0), (.05, 0), (.055, .012), (.12, .06), (.125, .062), (.118, .062), (.05, .02), (0, .016)], 36, 'porzellan'); bm = bmesh.new()
    for i in range(34):
        a = i * 2.4; q = .085 * (i / 34) ** .5; w = random.uniform(.03, .05); M4 = Matrix.Translation((q * math.cos(a), q * math.sin(a), .035 + .025 * random.random())) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Rotation(random.uniform(-.7, .5), 4, 'Y') @ Matrix.Rotation(random.uniform(-.5, .5), 4, 'X'); G = [[bm.verts.new(M4 @ Vector(((u / 5 - .5) * w * 1.5, (v / 5 - .5) * w * math.sin(math.pi * (u + .6) / 6.2) * 1.3, .006 * math.sin(u * 2.3 + i) + .007 * math.cos(v * 2.9) + .01 * abs(v / 5 - .5)))) for v in range(6)] for u in range(6)]
        for u in range(5):
            for v in range(5): bm.faces.new((G[u][v], G[u + 1][v], G[u + 1][v + 1], G[u][v + 1]))
    l = neu('l', bm, 'salat', True); l.data.uv_layers.new(name='uv'); g = koerner(220, lambda q: Vector((q.gauss(0, .04), q.gauss(0, .04), .066 + q.uniform(-.006, .008))), 'g', .0016); g.data.uv_layers.new(name='uv'); ding(verbinde([s, l, g], 'salat'), 'salat', 0, 0, 0)
    s = drehform([(0, 0), (.03, 0), (.034, .01), (.05, .05), (.053, .07), (.05, .07), (.046, .05), (.028, .012), (0, .01)], 32, 'porzellan'); f = drehform([(0, .045), (.044, .045)], 32, 'bouillon'); g = koerner(260, lambda q: Vector((q.gauss(0, .016), q.gauss(0, .016), .0462)), 'g', .0014); g.data.uv_layers.new(name='uv'); u = teller(.085); bpy.ops.mesh.primitive_torus_add(major_radius=.02, minor_radius=.0035, location=(.062, 0, .04), rotation=(math.pi / 2, 0, 0)); h = bpy.context.object; h.data.materials.append(MATS['porzellan']); [setattr(p, 'use_smooth', True) for p in h.data.polygons]; h.data.uv_layers[0].name = 'uv'; s.location.z = f.location.z = g.location.z = .012; h.location.z += .012; ding(verbinde([s, f, g, u, h], 'tasse'), 'tasse', 0, 0, 0)
    # Schriftstuecke
    for n, w, h in (('zettel', .11, .15), ('brief', .19, .23), ('vertrag', .22, .33), ('anzeige', .09, .07), ('faltpapier', .07, .045)): lade_papier(n, w, h, 'papier', 0, 0, 0, 0)
    L = [kasten(None, -.09, -.125, 0, .09, .125, .006, 'buch', .002, lose=True), kasten(None, -.084, -.119, .006, .086, .119, .05, 'papier', .001, lose=True), kasten(None, -.09, -.125, .05, .09, .125, .056, 'buch', .002, lose=True), kasten(None, -.094, -.125, 0, -.086, .125, .056, 'buch', .002, lose=True), kasten(None, .078, -.02, .018, .094, .02, .038, 'messing', .002, lose=True)]
    for o in L: bpy.context.view_layer.update(); uvbox(o)
    ding(verbinde(L, 'bibel'), 'bibel', 0, 0, 0)
    d = drehform([(0, 0), (.028, 0), (.03, .004), (.03, .018), (.026, .018), (.026, .008), (0, .008)], 28, 'porzellan'); p = drehform([(0, .013), (.026, .013)], 28, 'rouge'); ding(verbinde([d, p], 'schminke'), 'schminke', 0, 0, 0)
    # Labor: Schaelchen, Loeffel, Glas
    for i, M in enumerate(('fett', 'koerner', 'papier', 'koerner')):
        d = drehform([(0, 0), (.025, 0), (.04, .015), (.042, .015), (.026, .003), (0, .003)], 28, 'porzellan')
        if i == 0: h = drehform([(0, .02), (.012, .018), (.022, .010), (.025, .004)], 18, 'fett')
        else: h = koerner(300 if i != 2 else 420, lambda q: (lambda a, w: Vector((w * math.cos(a), w * math.sin(a), .004 + (.026 - w) * .45 * q.random())))(q.random() * 6.28, .024 * q.random() ** .6), 'h', {1: .0019, 2: .0008, 3: .0014}[i]); h.data.materials[0] = MATS['koerner']; h.data.uv_layers.new(name='uv')
        ding(verbinde([d, h], f'probe{i}'), f'probe{i}', 0, 0, 0)
    g = drehform([(0, 0), (.032, 0), (.034, .003), (.036, .09), (.0375, .092), (.035, .092), (.032, .006), (0, .006)], 32, 'glas'); ding(g, 'becher', 0, 0, 0); ding(drehform([(0, 0), (.0335, .0), (.0345, .055), (0, .055)], 32, 'wasser'), 'wasser', 0, 0, 0)
    L = [drehform([(0, 0), (.012, .001), (.018, .006), (.019, .006), (.013, -.001), (0, -.002)], 24, 'messing'), kasten(None, .017, -.003, .004, .15, .003, .0065, 'messing', .001, lose=True)]; uvbox(L[1]); ding(verbinde(L, 'loeffel'), 'loeffel', 0, 0, 0)
    # Bettdecke fuer Kapitel 5: Berg ueber den Beinen
    tuch('_', 4.72, 5.36, 6.02, 6.54, .74, 'leinenweiss', .05, ((5.75, 5.95, .22, .17, .26), (5.2, 5.8, .5, .09, .10), (5.2, 6.1, .5, .09, .10), (4.8, 5.95, .10, .12, .22))); o = teile.pop(('_', 'a'))[0]; bpy.context.view_layer.update(); o.name = 'decke'; o['dyn'] = 'decke'; dyn.append(o)

# ---------- Licht ----------
LICHT = {}
def lampe(z, art, name, x, y, zz, farbe, watt, gr=.03, gry=None, rot=None):
    d = bpy.data.lights.new(name, art); d.color = farbe; d.energy = watt
    if art == 'AREA': d.shape = 'RECTANGLE'; d.size = gr; d.size_y = gry
    else: d.shadow_soft_size = gr
    o = bpy.data.objects.new(name, d); o.location = (x, y, zz); o.rotation_euler = rot or (0, 0, 0); o['z'] = z; sc.collection.objects.link(o); LICHT.setdefault(z, []).append(o)
def beleuchten():
    W, F = (1, .56, .22), (1, .33, .08)
    for r, s, c in FENSTER:
        y, inn = (RAUM[r][1], 1) if s == 'y0' else (RAUM[r][3], -1); rot = (math.pi / 2 * (1 if inn > 0 else -1) * 1, 0, 0); rot = (math.radians(68) if inn > 0 else -math.radians(68), 0, 0)
        lampe('tag', 'AREA', 'f', c, y - inn * .10, (FU + FO) / 2, (.80, .90, 1.0), 95 if r != 'apotheke' else 5, FB * .95, FO - FU - .1, rot)
        lampe('nacht', 'AREA', 'f', c, y - inn * .10, (FU + FO) / 2, (.32, .48, 1.0), 9, FB * .95, FO - FU - .1, rot)
    for z, k in (('nacht', 1.), ('tag', .5)):
        lampe(z, 'POINT', 'herd', -4.72, 6.9, .72, F, 46 * k, .12); lampe(z, 'POINT', 'ofen', -4.62, 3.62, .32, F, 2.2 * k, .04)
    st = dict(stube=11, gesche=26, diele=20, apotheke=9)
    for r, x, y, zz in flammen:
        w = 14 if r == 'apotheke' and x < 21 else st[r]
        for z in ('nacht', 'tag'):
            if r in ('stube', 'gesche') and z == 'tag': continue
            lampe(z, 'POINT', 'fl', x, y, zz + .035, W, w, .018)
    for z in ('nacht', 'tag'): lampe(z, 'POINT', 'kohle', 22.42, 2.02, .9, F, 1.6, .05)

# ---------- Zusammenfassen, Lichtkarten-Koordinaten ----------
def zusammen():
    E = {}
    for (r, art), L in sorted(teile.items()):
        # Props: jedes Teil bekommt ein Quadrat im Atlas, seine eigene UV fuellt es
        for o in L:
            me = o.data
            if not me.uv_layers: me.uv_layers.new(name='uv')
            me.uv_layers[0].name = 'uv'; lm = me.uv_layers.new(name='lm', do_init=True)
        if art == 'p':
            gr = []
            for o in L:
                bpy.context.view_layer.update(); f = sum(p.area for p in o.data.polygons) * abs(o.matrix_world.determinant()) ** (2 / 3); gr.append((max(f, .004) ** .42, o))
            gr.sort(key=lambda t: -t[0]); s = 1 / sum(g * g for g, _ in gr) ** .5
            while True:   # Regal-Packung
                x = y = h = 0; P = []; ok = True
                for g, o in gr:
                    w = g * s
                    if x + w > 1: x = 0; y += h; h = 0
                    if y + w > 1 or w > 1: ok = False; break
                    P.append((o, x, y, w)); x += w; h = max(h, w)
                if ok: break
                s *= .97
            for o, x, y, w in P:
                d = o.data.uv_layers['lm'].data; a = np.empty(len(d) * 2, 'f'); d.foreach_get('uv', a); a = a.reshape(-1, 2); mn, mx = a.min(0), a.max(0); a = (a - mn) / np.maximum(mx - mn, 1e-6) * (w * .96) + [x + w * .02, y + w * .02]; d.foreach_set('uv', a.astype('f').ravel())
        o = verbinde(L, f'L_{r}_{art}'); E[o.name] = o; me = o.data; bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
        me.uv_layers.active = me.uv_layers['lm']
        if art == 'a':
            bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=1.1, island_margin=.0012, area_weight=0., correct_aspect=True, scale_to_bounds=False); bpy.ops.object.mode_set(mode='OBJECT')
        me.uv_layers['uv'].active_render = True
    return E
def bauen():
    alle_materialien(); mat('braunglas', farbe=(.09, .035, .012), r=.12); mat('wasser', farbe=(.75, .85, .9), r=.02); aussen(); raeume(); einrichten(); beleuchten(); return zusammen()
def exportieren(E):
    def ex(L, p):
        bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]
        bpy.ops.export_scene.gltf(filepath=p, export_format='GLB', use_selection=True, export_image_format='AUTO', export_apply=False, export_yup=True, export_animations=False, export_normals=True, export_tangents=False)
    ex(E.values(), OUT + '/haus.glb'); ex(dyn, OUT + '/dinge.glb')
    json.dump(dict(raum=RAUM, wand=kollision, orte=orte, flammen=flammen, tuer=[[a, b, c] for _, a, b, c in TUER], fenster=FENSTER, H=H), open(OUT + '/plan.json', 'w'))
    print('TRIS', {n: sum(len(p.vertices) - 2 for p in o.data.polygons) for n, o in E.items()}, 'dyn', sum(len(p.vertices) - 2 for o in dyn for p in o.data.polygons), 'MATS', {n: len(o.data.materials) for n, o in E.items()})
def cycles(spp):
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = spp; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.diffuse_bounces = 5; sc.cycles.glossy_bounces = 1; sc.cycles.caustics_reflective = False; sc.cycles.caustics_refractive = False; sc.cycles.sample_clamp_indirect = 4; sc.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
def schalte(z):
    for k, L in LICHT.items():
        for o in L: o.hide_render = k != z
def backen(E):
    cycles(SPP); [setattr(o, 'hide_render', True) for o in dyn]; os.makedirs(OUT + '/roh', exist_ok=True); sc.render.bake.margin = 6; sc.render.bake.margin_type = 'EXTEND'
    N = {}
    for M in bpy.data.materials:
        if M.use_nodes: n = M.node_tree.nodes.new('ShaderNodeTexImage'); N[M.name] = n; M.node_tree.nodes.active = n; [setattr(q, 'select', q == n) for q in M.node_tree.nodes]
    import time
    for z in ZEIT:
        schalte(z)
        for n, o in E.items():
            if NUR and n.split('_')[1] not in NUR: continue
            t = time.time(); g = RES if n.endswith('_a') else RES * 3 // 4; I = bpy.data.images.new(n + z, g, g, float_buffer=True, alpha=False); [setattr(q, 'image', I) for q in N.values()]
            bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o; o.data.uv_layers.active = o.data.uv_layers['lm']
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, use_clear=True); a = np.empty(g * g * 4, 'f'); I.pixels.foreach_get(a); np.save(f'{OUT}/roh/{n}_{z}.npy', a.reshape(g, g, 4)[::-1, :, :3].astype('f2')); print('GEBACKEN', n, z, f'{time.time()-t:.0f}s', flush=True); bpy.data.images.remove(I)
KAM = dict(speck=((-2.35, 1.7, .98), (-2.65, 1.95, .8)), stube=((-.6, 3.2, 1.6), (-4.2, 1.9, 1.1)), stube2=((-4.3, 1.6, 1.6), (-1.2, 3.9, 1.2)), kueche=((-.5, 7.4, 1.6), (-5, 6.6, 1.0)), kammer=((2.8, 2.9, 1.6), (6.2, 3.1, .8)), gesche=((2.8, 7.0, 1.6), (6.2, 6.3, .9)), gesche2=((6.2, 7.4, 1.6), (2.6, 6.8, 1.0)), diele=((1.1, 1.0, 1.6), (1.1, 8.5, 1.1)), apotheke=((24.7, .6, 1.65), (21.3, 3.6, 1.1)))
def bild(E):
    cycles(SPP); sc.render.resolution_x = RES; sc.render.resolution_y = RES * 9 // 16; sc.view_settings.view_transform = 'AgX'; sc.view_settings.exposure = 1.6; [setattr(o, 'hide_render', True) for o in dyn if o.location.length < .01]
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); c.data.lens = 20; sc.collection.objects.link(c); sc.camera = c
    for z in ZEIT:
        schalte(z)
        for n, (p, q) in KAM.items():
            if NUR and n not in NUR: continue
            c.location = p; c.rotation_euler = (Vector(q) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/bild_{n}_{z}.png'; bpy.ops.render.render(write_still=True)
if MODUS == 'bau': E = bauen(); bpy.ops.wm.save_as_mainfile(filepath=OUT + '/haus.blend'); exportieren(E)
else:   # gespeicherte Szene laden, spart den Neubau
    bpy.ops.wm.open_mainfile(filepath=OUT + '/haus.blend'); sc = bpy.context.scene; E = {o.name: o for o in sorted(sc.objects, key=lambda o: o.name) if o.name.startswith('L_')}; dyn = [o for o in sc.objects if 'dyn' in o]
    for o in sc.objects:
        if o.type == 'LIGHT': LICHT.setdefault(o['z'], []).append(o)
if MODUS == 'backen': backen(E)
if MODUS == 'bild': bild(E)
print('FERTIG')
