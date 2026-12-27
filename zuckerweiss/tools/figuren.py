"""Baut Gesche, Luce, Kindt und Droste: Koerper aus MakeHuman/MPFB (CC0), Kleidung um 1828 selbst modelliert.
Aufruf: python figuren.py <mpfb.zip> <mh-assets> <cc0-ordner> <ausgabe> <figur> [bild]"""
import bpy, bmesh, sys, os, math, random, glob
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree
ZIP, MH, PH, OUT, WER = sys.argv[1:6]; BILD = 'bild' in sys.argv; os.makedirs(OUT + '/ftex', exist_ok=True); random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
bpy.ops.extensions.package_install_files(filepath=os.path.abspath(ZIP), repo='user_default', enable_on_install=True)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
import bl_ext.user_default.mpfb as mp; T = os.path.join(os.path.dirname(mp.__file__), 'data', 'targets')
FIG = dict(
 gesche=dict(frau=1, makro=dict(gender=0., age=.60, weight=.56, height=.52, muscle=.42, cupsize=.55), haut='middleage_caucasian_female/middleage_lightskinned_female_diffuse.png', auge='brown', rouge=.55, ton=(1.0, .965, .93),
  ziel={'head/head-oval': .5, 'cheek/l-cheek-volume-incr': .35, 'cheek/r-cheek-volume-incr': .35, 'mouth/mouth-angles-up': .35, 'nose/nose-scale-horiz-decr': .35, 'eyes/l-eye-scale-incr': .25, 'eyes/r-eye-scale-incr': .25, 'mouth/mouth-scale-horiz-decr': .15, 'chin/chin-width-decr': .3}),
 luce=dict(frau=0, makro=dict(gender=1., age=.52, weight=.45, height=.55, muscle=.5), haut='young_caucasian_male/young_lightskinned_male_diffuse.png', auge='blue', rouge=0, ton=(.97, .92, .88), haar='short02', haarton=(.30, .20, .12), rock=(.30, .33, .42), weste=(.62, .52, .36), hose=(.42, .40, .38), ziel={'head/head-rectangular': .4, 'nose/nose-scale-vert-incr': .3, 'chin/chin-prominent-incr': .2}),
 kindt=dict(frau=0, makro=dict(gender=1., age=.86, weight=.42, height=.46, muscle=.35), haut='old_caucasian_male/old_lightskinned_male_diffuse.png', auge='grey', rouge=0, ton=(.98, .93, .88), haar='short04', haarton=(1.25, 1.2, 1.12), rock=(.34, .24, .17), weste=(.25, .28, .22), hose=(.25, .22, .2), brille=1, ziel={'head/head-triangular': .4, 'nose/nose-scale-depth-incr': .3, 'cheek/l-cheek-volume-decr': .5, 'cheek/r-cheek-volume-decr': .5}),
 droste=dict(frau=0, makro=dict(gender=1., age=.72, weight=.6, height=.58, muscle=.5), haut='middleage_caucasian_male/middleage_lightskinned_male_diffuse.png', auge='brown', rouge=0, ton=(.95, .9, .86), haar='short01', haarton=(.5, .46, .42), rock=(.13, .13, .15), weste=(.2, .19, .2), hose=(.2, .2, .21), hut=1, ziel={'head/head-square': .4, 'chin/chin-width-incr': .3}))[WER]

# ---------- Koerper ----------
d = TargetService.get_default_macro_info_dict(); d.update(FIG['makro']); d['race'] = dict(asian=0, caucasian=1, african=0)
body = HumanService.create_human(macro_detail_dict=d, mask_helpers=False)
def ziel(n, w=1.):
    p = next((q for q in (f'{T}/{n}.target.gz', f'{T}/{n}.target') if os.path.exists(q)), None)
    if not p: print('ZIEL FEHLT', n); return None
    TargetService.load_target(body, p, weight=w, name='z_' + n.split('/')[-1]); return body.data.shape_keys.key_blocks['z_' + n.split('/')[-1]]
for n, w in FIG['ziel'].items(): ziel(n, w)
TargetService.bake_targets(body); co = lambda me: np.array([v.co for v in me.vertices]); B = co(body.data); NV = len(B)
rig = HumanService.add_builtin_rig(body, 'game_engine'); rig.name = 'rig'
def asset(p, art):
    vor = set(bpy.data.objects); HumanService.add_mhclo_asset(p, body, asset_type=art, subdiv_levels=0, material_type='MAKESKIN'); return next(o for o in bpy.data.objects if o not in vor and o.type == 'MESH')
auge = asset(f'{MH}/eyes/high-poly/high-poly.mhclo', 'Eyes'); wimper = asset(f'{MH}/eyelashes/eyelashes02/eyelashes02.mhclo', 'Eyelashes'); braue = asset(f'{MH}/eyebrows/eyebrow00{1 if FIG["frau"] else 5}/eyebrow00{1 if FIG["frau"] else 5}.mhclo', 'Eyebrows'); zahn = asset(f'{MH}/teeth/teeth_base/teeth_base.mhclo', 'Teeth')
haar = asset(f'{MH}/hair/{FIG["haar"]}/{FIG["haar"]}.mhclo', 'Hair') if not FIG['frau'] else None
EX = 'expression/units/caucasian/'; MIMIK = {}
for name, L in dict(blink=[('eye-left-closure', 1), ('eye-right-closure', 1)], smile=[('mouth-corner-puller', .8), ('mouth-elevation', .15)], open=[('mouth-open', .75)], rund=[('mouth-pursing', .6), ('mouth-protusion', .4)], breit=[('mouth-retraction', .6), ('mouth-parling', .3)], sorge=[('eyebrows-left-inner-up', 1), ('eyebrows-right-inner-up', 1)], ernst=[('eyebrows-left-down', .8), ('eyebrows-right-down', .8), ('mouth-compression', .5)]).items():
    D = np.zeros((NV, 3))
    for t, w in L:
        k = ziel(EX + t, 0.)
        if k: a = np.empty(NV * 3); k.data.foreach_get('co', a); D += (a.reshape(-1, 3) - B) * w
    MIMIK[name] = D; print('MIMIK', name, round(float(np.abs(D).max()), 4))
if body.data.shape_keys: body.shape_key_clear()
G = {g.name: g.index for g in body.vertex_groups}; bones = [b.name for b in rig.data.bones]; W = np.zeros((NV, len(bones)))
gi = {G[b]: i for i, b in enumerate(bones) if b in G}; grp = {n: np.zeros(NV, bool) for n in ('body', 'scalp', 'helper-tights', 'lips', 'ears', 'helper-upper-teeth', 'helper-lower-teeth')}; gr = {G[n]: n for n in grp}
for v in body.data.vertices:
    for g in v.groups:
        if g.group in gi: W[v.index, gi[g.group]] = g.weight
        if g.group in gr and g.weight > .1: grp[gr[g.group]][v.index] = True
W /= np.maximum(W.sum(1, keepdims=True), 1e-9); J = {b.name: np.array(b.head_local) for b in rig.data.bones}; JT = {b.name: np.array(b.tail_local) for b in rig.data.bones}
haut = grp['body']; hautbaum = cKDTree(B[haut]); hautidx = np.where(haut)[0]
def gewichte(P, erlaubt=None):
    idx = hautidx if erlaubt is None else hautidx[W[hautidx][:, [bones.index(b) for b in erlaubt]].sum(1) > .5]; q, i = cKDTree(B[idx]).query(P, 6); k = 1 / (q + 1e-4) ** 2; k /= k.sum(1, keepdims=True); return (W[idx][i] * k[..., None]).sum(1)
def morph(P, maske=None):
    idx = hautidx if maske is None else np.where(maske)[0]; q, i = cKDTree(B[idx]).query(P, 4); k = 1 / (q + 1e-4) ** 2; k /= k.sum(1, keepdims=True); return {n: (D[idx][i] * k[..., None]).sum(1) for n, D in MIMIK.items()}

# ---------- Material ----------
MATS = {}
def norm_aus(h, st):
    gx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * st; gy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * st; n = np.dstack([-gx, -gy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True); return Image.fromarray(((n * .5 + .5) * 255).astype('uint8'))
def mat(name, bild=None, farbe=(1, 1, 1), r=.7, m=0., normal=None, rough=None, alpha=False, ns=1.):
    M = bpy.data.materials.new(name); M.use_nodes = True; nt = M.node_tree; b = nt.nodes['Principled BSDF']; MATS[name] = M; M.use_backface_culling = False
    def img(p, cs): n = nt.nodes.new('ShaderNodeTexImage'); n.image = bpy.data.images.load(p, check_existing=True); n.image.colorspace_settings.name = cs; return n
    b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m
    if bild:
        i = img(bild, 'sRGB'); nt.links.new(i.outputs[0], b.inputs['Base Color'])
        if alpha: nt.links.new(i.outputs[1], b.inputs['Alpha'])
    else: b.inputs['Base Color'].default_value = (*farbe, 1)
    if normal: k = nt.nodes.new('ShaderNodeNormalMap'); k.inputs[0].default_value = ns; nt.links.new(img(normal, 'Non-Color').outputs[0], k.inputs[1]); nt.links.new(k.outputs[0], b.inputs['Normal'])
    if rough:
        s = nt.nodes.new('ShaderNodeSeparateColor'); nt.links.new(img(rough, 'Non-Color').outputs[0], s.inputs[0]); nt.links.new(s.outputs[1], b.inputs['Roughness'])
    return M
def bildfarbe(quelle, ziel_, f, gr=None, gamma=1.):
    im = Image.open(quelle); a = im.getchannel('A') if im.mode in ('RGBA', 'LA') and ziel_ != 'auge' else None; im = im.convert('RGB')
    if gr: im = im.resize((gr, gr), Image.LANCZOS); a = a.resize((gr, gr), Image.LANCZOS) if a else None
    A = np.clip((np.asarray(im) / 255.) ** gamma * np.array(f), 0, 1); o = Image.fromarray((A * 255).astype('uint8'))
    if a: o.putalpha(a)
    p = f'{OUT}/ftex/{WER}_{ziel_}.' + ('png' if a else 'jpg'); o.save(p, quality=93); return p
def grau(q, n):
    A = np.asarray(Image.open(q).convert('L')) / 255.; A = A / A.mean() * .5; p = f'{OUT}/ftex/{WER}_{n}.png'; Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')).convert('RGB').save(p); return p
# Haut: Ton, Schminke, Poren als Normalmap
im = Image.open(f'{MH}/skins/{FIG["haut"]}').convert('RGB').resize((2048, 2048), Image.LANCZOS); A = np.asarray(im) / 255. * np.array(FIG['ton']); uvl = body.data.uv_layers[0].data; vuv = np.zeros((NV, 2)); lv = np.empty(len(body.data.loops), 'i'); body.data.loops.foreach_get('vertex_index', lv); lu = np.empty(len(uvl) * 2); uvl.foreach_get('uv', lu); vuv[lv] = lu.reshape(-1, 2)
kopf = W[:, bones.index('head')] > .5; ac = co(auge.data); al = ac[ac[:, 0] > 0].mean(0); ar = ac[ac[:, 0] < 0].mean(0); lip = B[grp['lips']]
if FIG['rouge']:
    Y, X = np.mgrid[0:2048, 0:2048] / 2048.
    for s, au in ((1, al), (-1, ar)):
        z = np.array([au[0] * 1.28, 0, au[2] * .55 + lip[:, 2].mean() * .45]); K = np.where(kopf & haut & (B[:, 1] < au[1] + .03))[0]; i = K[np.argmin(((B[K] - z) ** 2)[:, [0, 2]].sum(1))]; u, v = vuv[i]; g = np.exp(-(((X - u) / .024) ** 2 + ((Y - 1 + v) / .018) ** 2)) * FIG['rouge'] * .62; A = A * (1 - g[..., None] * [.05, .42, .34])
    lv2 = np.where(grp['lips'] & haut)[0]
    for i in lv2[::3]: u, v = vuv[i]; g = np.exp(-(((X - u) ** 2 + (Y - 1 + v) ** 2) / .0022 ** 2)) * .05; A = A * (1 - g[..., None] * [.1, .7, .55])
im = Image.fromarray((np.clip(A, 0, 1) * 255).astype('uint8')); im.save(f'{OUT}/ftex/{WER}_haut.jpg', quality=93); L = np.asarray(im.convert('L')) / 255.; hp = L - np.asarray(im.convert('L').filter(ImageFilter.GaussianBlur(6))) / 255.; norm_aus(hp + .03 * (np.random.default_rng(1).random(hp.shape) - .5), 5.).save(f'{OUT}/ftex/{WER}_hautn.jpg', quality=90)
mat('haut', f'{OUT}/ftex/{WER}_haut.jpg', r=.50, normal=f'{OUT}/ftex/{WER}_hautn.jpg', ns=.8)
ab = glob.glob(f'{MH}/eyes/materials/{FIG["auge"]}*.png'); mat('auge', bildfarbe(ab[0], 'auge', (.92, .88, .84), 512), r=.08)
wb = glob.glob(f'{MH}/eyelashes/eyelashes02/*.png'); mat('wimper', bildfarbe(wb[0], 'wimper', (.2, .15, .12), 256), alpha=True, r=.9); bb = glob.glob(f'{MH}/eyebrows/eyebrow00{1 if FIG["frau"] else 5}/*.png'); mat('braue', bildfarbe(bb[0], 'braue', (.62, .5, .42) if WER != 'kindt' else (1.6, 1.55, 1.5), 256), alpha=True, r=.9)
zb = [q for q in glob.glob(f'{MH}/teeth/teeth_base/*.png')]; mat('zahn', bildfarbe(zb[0], 'zahn', (1.35, 1.24, 1.06), 256), r=.45) if zb else mat('zahn', farbe=(.6, .52, .4), r=.35)
if haar: hb = [q for q in glob.glob(f'{MH}/hair/{FIG["haar"]}/*.png') if 'diff' in q] or glob.glob(f'{MH}/hair/{FIG["haar"]}/*.png'); mat('haar', bildfarbe(hb[0], 'haar', np.array(FIG['haarton']) * 1.6, 1024), alpha=True, r=.6)
def stoff(name, tex, ton, r=.8, st=1.): mat(name, bildfarbe(grau(f'{PH}/t/{tex}_d.jpg', name + 'g'), name, ton, 512), r=r, normal=f'{PH}/t/{tex}_n.jpg', ns=st)
def haartex():
    n = 512; r = np.random.default_rng(2); a = r.random((1, n)); a = np.convolve(np.r_[a[0], a[0], a[0]], [.2, .6, .2], 'same')[n:2 * n]; Y = np.linspace(0, 1, n)[:, None]; S = np.repeat(a[None], n, 0) * .75 + .25 * r.random((n, n)); S = .45 + .75 * S * (.85 + .15 * np.sin(Y * 9)); im = np.clip(S[..., None] * np.array([.25, .155, .095]), 0, 1); p = f'{OUT}/ftex/{WER}_locke.jpg'; Image.fromarray((im * 255).astype('uint8')).save(p, quality=90); q = f'{OUT}/ftex/{WER}_locken.jpg'; norm_aus(np.repeat(a[None], n, 0), 2.2).save(q); return p, q
def spitze():
    n = 512; Y, X = np.mgrid[0:n, 0:n] / n; h = .5 + .5 * np.sin(X * 2 * np.pi * 64) * np.sin(Y * 2 * np.pi * 64); A = .90 + .05 * h
    for i in range(9):
        for j in range(10):
            cx, cy = (i + .5 + (.5 if j % 2 else 0)) / 9, (j + .5) / 10; dx = (X - cx + .5) % 1 - .5; dy = Y - cy; rr = np.hypot(dx, dy); an = np.arctan2(dy, dx); bl = np.abs(rr - .020 * (1 + .45 * np.cos(5 * an))) < .004; A = np.where(bl, 1.02, A); A = np.where(rr < .005, .78, A)
    p = f'{OUT}/ftex/{WER}_spitze.jpg'; Image.fromarray((np.clip(A[..., None] * [.70, .645, .55], 0, 1) * 255).astype('uint8')).save(p, quality=93); q = f'{OUT}/ftex/{WER}_spitzen.jpg'; norm_aus(A, 2.5).save(q, quality=92); return p, q

# ---------- Netze ----------
TEILE = []
def netz(name, P, F, M, uv=None, w=None, mo=None, glatt=True):
    me = bpy.data.meshes.new(name); me.from_pydata([tuple(p) for p in P], [], [tuple(f) for f in F]); me.update(); me.materials.append(MATS[M]); me.polygons.foreach_set('use_smooth', [glatt] * len(me.polygons))
    l = me.uv_layers.new(name='uv')
    if uv is not None:
        li = np.empty(len(me.loops), 'i'); me.loops.foreach_get('vertex_index', li); l.data.foreach_set('uv', np.asarray(uv, 'f')[li].ravel())
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); binde(o, w if w is not None else gewichte(np.asarray(P)), mo); return o
def binde(o, w, mo=None):
    w = np.where(w < .02, 0, w); top = np.argsort(-w, 1)[:, 4:]; np.put_along_axis(w, top, 0, 1); w /= np.maximum(w.sum(1, keepdims=True), 1e-9); o.vertex_groups.clear()
    for j, b in enumerate(bones):
        q = np.where(w[:, j] > 0)[0]
        if len(q):
            g = o.vertex_groups.new(name=b)
            for i in q: g.add([int(i)], float(w[i, j]), 'REPLACE')
    if mo:
        o.shape_key_add(name='Basis'); P = co(o.data)
        for n, D in mo.items():
            if np.abs(D).max() < 2e-4: continue
            k = o.shape_key_add(name=n); k.value = 0; k.data.foreach_set('co', (P + D).ravel())
    o.parent = rig; o.matrix_parent_inverse = Matrix()
    for m in list(o.modifiers): o.modifiers.remove(m)
    a = o.modifiers.new('rig', 'ARMATURE'); a.object = rig; TEILE.append(o)
def unterteilt(me, P, stufen=1):
    """Subdivision fuer beliebige Lagen derselben Topologie"""
    m = me.copy(); m.vertices.foreach_set('co', np.asarray(P).ravel()); o = bpy.data.objects.new('t', m); sc.collection.objects.link(o); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = stufen; s.show_viewport = stufen > 0; e = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); n = bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(o); return n
def ausschnitt(maske_f):
    """Neues Mesh nur aus den gewaehlten Flaechen des Koerpers, dazu Index der alten Punkte"""
    bm = bmesh.new(); bm.from_mesh(body.data); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm, geom=[f for f in bm.faces if not maske_f[f.index]], context='FACES_ONLY'); lay = bm.verts.layers.int.new('alt'); [v.__setitem__(lay, v.index) for v in bm.verts]
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); me = bpy.data.meshes.new('aus'); alt = np.array([v[lay] for v in bm.verts]); bm.to_mesh(me); bm.free(); return me, alt
FV = [tuple(p.vertices) for p in body.data.polygons]; FM = lambda m: np.array([all(m[i] for i in f) for f in FV])
halsz = J['neck_01'][2]; sch = lambda n: W[:, bones.index(n)]; handm = sum(sch(b) for b in bones if any(k in b for k in ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb'))) > .35
# Sichtbare Haut: Kopf, Hals, Haende
unterarm = (sch('lowerarm_l') + sch('lowerarm_r') > .5); hh = np.array([min(np.linalg.norm(p - J['hand_l']), np.linalg.norm(p - J['hand_r'])) for p in B]); zeig = haut & ((B[:, 2] > halsz - (.085 if FIG['frau'] else .02)) & (sch('upperarm_l') + sch('upperarm_r') < .3) & (np.abs(B[:, 0]) < .12) | handm | (unterarm & (hh < .05)))
me, alt = ausschnitt(FM(zeig)); basis = unterteilt(me, B[alt], 0); PB = co(basis); mo = {}
for n, D in MIMIK.items(): q = unterteilt(me, B[alt] + D[alt], 0); mo[n] = co(q) - PB; bpy.data.meshes.remove(q)
basis.materials.clear(); basis.materials.append(MATS['haut']); o = bpy.data.objects.new('koerper', basis); sc.collection.objects.link(o); basis.polygons.foreach_set('use_smooth', [True] * len(basis.polygons)); binde(o, gewichte(PB), mo)
kw = np.zeros((1, len(bones))); kw[0, bones.index('head')] = 1
for o_, M, mk in ((wimper, 'wimper', None), (braue, 'braue', None), (zahn, 'zahn', 'z')) + (((haar, 'haar', 'h'),) if haar else ()):
    P = co(o_.data)
    if mk == 'z': up = grp['helper-upper-teeth'] | grp['helper-lower-teeth']; m_ = morph(P, up) if up.any() else None
    else: m_ = morph(P) if mk is None else None
    if o_.data.shape_keys: o_.shape_key_clear()
    o_.data.materials.clear(); o_.data.materials.append(MATS[M]); o_.name = M; binde(o_, np.repeat(kw, len(P), 0), m_)
auge.data.materials.clear(); auge.data.materials.append(MATS['auge']); auge.data.polygons.foreach_set('use_smooth', [True] * len(auge.data.polygons)); auge.vertex_groups.clear(); [auge.modifiers.remove(m) for m in list(auge.modifiers)]
ea = np.asarray(Image.open(ab[0]).convert('RGBA')); bm = bmesh.new(); bm.from_mesh(auge.data); lay = bm.loops.layers.uv.active; weg = []
for f in bm.faces:
    u, v = np.mean([l[lay].uv for l in f.loops], 0); a = ea[int((1 - v % 1) * (ea.shape[0] - 1)), int(u % 1 * (ea.shape[1] - 1)), 3]
    if a < 128: weg.append(f)
print('HORNHAUT', len(weg), len(bm.faces)); bmesh.ops.delete(bm, geom=weg, context='FACES'); bm.to_mesh(auge.data); bm.free()
for s, n, c in ((1, 'auge_l', al), (-1, 'auge_r', ar)):
    o = auge.copy(); o.data = auge.data.copy(); o.name = n; sc.collection.objects.link(o); bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.x * s < 0], context='VERTS'); bm.to_mesh(o.data); bm.free(); o.data.transform(Matrix.Translation(-Vector(c))); o.parent = rig; o.parent_type = 'BONE'; o.parent_bone = 'head'; bpy.context.view_layer.update(); o.matrix_world = Matrix.Translation(Vector(c)); TEILE.append(o)
bpy.data.objects.remove(auge)

# ---------- Kleidung ----------
def baum(P, F): return BVHTree.FromPolygons([tuple(p) for p in P], [tuple(f) for f in F])
hautbvh = baum(B, [f for f, m in zip(FV, FM(haut)) if m]); taille = (J['spine_01'][2] * .55 + J['spine_02'][2] * .45) if FIG['frau'] else J['spine_01'][2] - .01
def gitter(nu, nv, ring=True):
    F = []
    for j in range(nv - 1):
        for i in range(nu if ring else nu - 1): a, b = j * nu + i, j * nu + (i + 1) % nu; F.append((a, b, b + nu, a + nu))
    return F
def oberteil(M, abst, aermel, z0, unter=None):
    """Haut von Rumpf und Armen abheben, glaetten, Aermel formen"""
    rum = haut & ~handm & (B[:, 2] > z0 - .05) & (B[:, 2] < halsz + (-.035 if FIG['frau'] else .01)) & ~(sch('head') + sch('neck_01') > (.45 if FIG['frau'] else .75)); me, alt = ausschnitt(FM(rum)); me = unterteilt(me, B[alt], 1); P = co(me); bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); nb = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]; rand = np.array([v.is_boundary for v in bm.verts]); bm.free()
    arm = np.zeros(len(P)); w = gewichte(P); arm = sum(w[:, bones.index(b)] for b in ('upperarm_l', 'lowerarm_l', 'upperarm_r', 'lowerarm_r', 'hand_l', 'hand_r')); Q = P.copy()
    for _ in range(14):   # Koerperformen glaetten (Schnuerleib)
        m = np.array([Q[n].mean(0) for n in nb]); Q = np.where(rand[:, None], Q, Q + (m - Q) * .5)
    P = Q * .75 + P * .25; me.vertices.foreach_set('co', P.ravel()); me.update(); N = np.array([v.normal for v in me.vertices]); P = P + N * abst; U = np.zeros((len(P), 2))
    for s in ('l', 'r'):
        a, e, h = J['upperarm_' + s], J['lowerarm_' + s], J['hand_' + s]; k = np.where((arm > .02) & (P[:, 0] * a[0] > 0))[0]; q = P[k]; l1, l2 = np.linalg.norm(e - a), np.linalg.norm(h - e); t1 = ((q - a) @ (e - a)) / l1 ** 2; t2 = ((q - e) @ (h - e)) / l2 ** 2; t = np.where(t1 < 1, t1 * l1, l1 + np.clip(t2, 0, 1.2) * l2) / (l1 + l2)
        ax = np.where((t1 < 1)[:, None], a + np.clip(t1, 0, 1)[:, None] * (e - a), e + np.clip(t2, 0, 1.2)[:, None] * (h - e)); r = q - ax; rl = np.maximum(np.linalg.norm(r, axis=1), 1e-5); r /= rl[:, None]; dirn = (e - a) / l1; u = np.cross(dirn, [0, 1, 0]); u /= np.linalg.norm(u); v = np.cross(dirn, u); an = np.arctan2(r @ v, r @ u)
        dick = aermel(t, an) * np.clip(arm[k] * 1.6, 0, 1); P[k] = q + r * dick[:, None]; U[k] = np.c_[an / (2 * np.pi) * 1.2, t * 2.2]
    k = arm < .5; U[k] = np.c_[np.arctan2(P[k, 0], -P[k, 1]) / (2 * np.pi) * 3, P[k, 2] * 3]; F = [tuple(p.vertices) for p in me.polygons]; o = netz('oberteil', P, F, M, U, w); return o, P, F
def rockbahn(z0, z1, prof, falt, nu=176, nv=26, a0=0., a1=2 * math.pi, M='kleid', PQ=None, name='rock'):
    ring = abs(a1 - a0 - 2 * math.pi) < 1e-6; C = PQ[np.abs(PQ[:, 2] - z0) < .02]; C = C[np.abs(C[:, 0]) < .25]; cx, cy = 0, C[:, 1].mean(); rx, ry = np.abs(C[:, 0]).max() + .004, np.abs(C[:, 1] - cy).max() + .004; P = []; U = []
    for j in range(nv):
        t = j / (nv - 1); z = z0 + (z1 - z0) * t
        for i in range(nu):
            a = a0 + (a1 - a0) * i / (nu if ring else nu - 1); f = falt(a, t); p = prof(t, a); P.append((cx + math.sin(a) * (rx + p + f), cy - math.cos(a) * (ry + p + f), z)); U.append((a / (2 * math.pi) * 5, t * 2.4))
    P = np.array(P); w = np.zeros((len(P), len(bones))); w[:, bones.index('pelvis')] = 1; oben = np.clip((P[:, 2] - z0 + .06) / .06, 0, 1); w[:, bones.index('spine_01')] = oben * .5; w[:, bones.index('pelvis')] -= oben * .5
    if not FIG['frau']:
        for s, k in (('l', 1), ('r', -1)): q = np.clip((z0 - P[:, 2]) / .5, 0, .55) * (np.clip(P[:, 0] * k / .08 + .5, 0, 1)); w[:, bones.index('thigh_' + s)] += q; w[:, bones.index('pelvis')] -= q
    return netz(name, P, gitter(nu, nv, ring), M, U, w)
def band(M, z, hoehe, PQ, dick=.006, name='band'):
    C = PQ[np.abs(PQ[:, 2] - z) < .025]; C = C[np.abs(C[:, 0]) < .25]; cy = C[:, 1].mean(); rx, ry = np.abs(C[:, 0]).max() + dick, np.abs(C[:, 1] - cy).max() + dick; P = []; U = []
    for j, (dz, dr) in enumerate(((-.5, -.004), (-.45, .002), (.45, .002), (.5, -.004))):
        for i in range(64): a = 2 * math.pi * i / 64; P.append((math.sin(a) * (rx + dr), cy - math.cos(a) * (ry + dr), z + dz * hoehe)); U.append((i / 64 * 4, j / 3 * .3))
    return netz(name, P, gitter(64, 4), M, U)
def strahl(p, r, d=9.): h = hautbvh.ray_cast(Vector(p), Vector(r), d); return np.array(h[0]) if h[0] else None
kopfbvh = baum(B, [f for f, m in zip(FV, FM(haut & (sch('head') + sch('neck_01') > .5) & (B[:, 2] > halsz - .01))) if m])
kc = (B[kopf & haut].min(0) + B[kopf & haut].max(0)) / 2; kc[2] = al[2] + .02; kc[1] += .012
def kopfpunkt(th, ph, ab):
    """Punkt ueber der Kopfhaut. th: Winkel von der Blickrichtung, ph: um die Blickachse (0 = oben)"""
    r = np.array([math.sin(th) * math.sin(ph), -math.cos(th), math.sin(th) * math.cos(ph)]); h = kopfbvh.ray_cast(Vector(kc + r * .4), Vector(-r), .4)[0]; l = np.linalg.norm(np.array(h) - kc) if h else .1; return kc + r * (min(l, .125) + ab)
if FIG['frau']:
    stoff('kleid', 'quatrefoil_jacquard_fabric', (.36, .22, .30), .52, .7); p, q = spitze(); mat('spitze', p, r=.85, normal=q); p, q = haartex(); mat('locke', p, r=.42, normal=q); stoff('schleife', 'quatrefoil_jacquard_fabric', (.55, .20, .22), .4, .3); mat('gold', farbe=(.6, .4, .14), r=.3, m=1)
    def schinken(t, an): b = np.exp(-((t - .20) / .17) ** 2) * .072 + .012 * np.clip(1 - t, 0, 1); f = 1 + .16 * np.sin(an * 9 + 6 * t) * np.exp(-((t - .02) / .10) ** 2) + .10 * np.sin(an * 7 - 9 * t) * np.exp(-((t - .40) / .10) ** 2); return b * f + .004
    ob, OP, OF = oberteil('kleid', .007, schinken, taille); prof = lambda t, a: .13 * (1 - math.exp(-t * 4.5)) + .17 * t + .012 * math.exp(-((t - .1) / .1) ** 2) * (1 + .6 * (-math.cos(a)) * -1) - .05 * max(0, math.cos(a)) * t
    falt = lambda a, t: (.0035 + .017 * t) * math.sin(a * 24 + 1.2 * math.sin(a * 3) + .5 * math.sin(t * 4)) + .012 * t * math.sin(a * 7 + 1) - .003
    rockbahn(taille + .004, .012, prof, falt, PQ=OP); band('kleid', taille, .055, OP, .007); b = band('schleife', taille, .034, OP, .0095, 'guertel')
    for z in (.17, .20, .23): # Blenden am Saum
        t = 1 - (z - .012) / (taille - .008); C = OP[np.abs(OP[:, 2] - taille) < .02]; C = C[np.abs(C[:, 0]) < .25]; cy = C[:, 1].mean(); rx, ry = np.abs(C[:, 0]).max() + .004, np.abs(C[:, 1] - cy).max() + .004; P = []; U = []
        for j, (dz, dr) in enumerate(((-.011, .001), (-.006, .009), (.006, .009), (.011, .001))):
            for i in range(176): a = 2 * math.pi * i / 176; q = prof(t, a) + falt(a, t) + dr; P.append((math.sin(a) * (rx + q), cy - math.cos(a) * (ry + q), z + dz)); U.append((i / 11, j * .1))
        w = np.zeros((len(P), len(bones))); w[:, bones.index('pelvis')] = 1; netz('blende', P, gitter(176, 4), 'schleife', U, w)
    # Pelerine
    obvh = baum(np.r_[OP, B], OF + [tuple(i + len(OP) for i in f) for f, m in zip(FV, FM(haut & ~handm & (B[:, 2] < halsz + .012) & (sch('head') < .2))) if m]); hc = (J['neck_01'] + J['head']) / 2; hc = np.array([0, J['neck_01'][1] - .004, halsz]); nu, nv = 128, 18
    for lage, (r1, dz) in enumerate(((.172, .026), (.122, .034))):
        P = []; U = []
        for j in range(nv):
            for i in range(nu):
                a = 2 * math.pi * i / nu; t = j / (nv - 1); r0 = .060 + .010 * abs(math.sin(a)); R = r1 * (1 + .10 * abs(math.sin(a)) + .04 * max(0, math.cos(a))); r = r0 + (R - r0) * t + (.006 * abs(math.sin(a * 22)) if j == nv - 1 else 0); x, y = math.sin(a) * r, hc[1] - math.cos(a) * r; h = obvh.ray_cast(Vector((x, y, halsz + .06)), Vector((0, 0, -1)), .6); P.append([x, y, h[0].z if h[0] else np.nan]); U.append((a / (2 * math.pi) * 6, t * 1.1))
        P = np.array(P); Z = P[:, 2].reshape(nv, nu)
        for j in range(nv):
            q = np.isnan(Z[j]) | (j > 0) & (Z[j] < Z[j - 1] - .035); Z[j] = np.where(q, Z[j - 1] - .022, Z[j]) if j else np.nan_to_num(Z[j], nan=halsz)
            Z[j] = np.minimum(Z[j], halsz + .012)
        for _ in range(8): K = (np.roll(Z, 1, 1) + np.roll(Z, -1, 1) + Z) / 3; K[1:-1] = (K[1:-1] * 3 + Z[:-2] + Z[2:]) / 5; Z = np.maximum(K, Z - .002)
        P[:, 2] = Z.ravel() + dz + .004 * np.sin(np.arange(nu * nv) % nu / nu * 2 * np.pi * 14) * (np.arange(nu * nv) // nu / nv); netz('pelerine', P, gitter(nu, nv), 'spitze', U)
    P = []; U = []  # Halskrause
    for j in range(5):
        for i in range(160): a = 2 * math.pi * i / 160; t = j / 4; r = .064 + .018 * t + .007 * t * math.sin(a * 26); P.append((math.sin(a) * r * .98, hc[1] - .002 - math.cos(a) * r * 1.02, halsz + .010 + .018 * t + .012 * (1 - t) - .012 * math.cos(a) + .003 * t * math.cos(a * 26))); U.append((i / 160 * 6, t * .25))
    netz('krause', P, gitter(160, 5), 'spitze', U)
    # Haar: Scheitel und Schlaefenlocken
    P = []; U = []; nu, nv = 90, 14
    for j in range(nv):
        for i in range(nu):
            ph = -1.72 + 3.44 * i / (nu - 1); t = j / (nv - 1); rand_ = .80 + .15 * abs(ph) - .05 * math.exp(-(ph / .12) ** 2); th = rand_ + t * .75; P.append(kopfpunkt(th, ph, .004 + .010 * math.sin(min(1, t * 2.2) * math.pi / 2) - .006 * math.exp(-(ph / .05) ** 2))); U.append((t * .9, ph * 1.4))
    netz('haar', P, gitter(nu, nv, False), 'locke', U, np.repeat(kw, len(P), 0))
    for s in (-1, 1):
        for k in range(4):
            c = kopfpunkt(1.10 + .115 * k, s * (1.40 + .03 * k), .012); L_ = .062 + .012 * (k == 1); nr = 9; nl = 46; P = []; U = []
            for j in range(nl):
                t = j / (nl - 1); an = t * 2 * math.pi * 3.2 + k; R = .0088 * (1 - .35 * t); m = c + np.array([s * .004 * t + R * math.cos(an) * .8, R * math.sin(an) * .8, .012 - t * L_]); rr = .0070 * (1 - .45 * t) * (math.sin(min(1, t * 6) * math.pi / 2))
                for i in range(nr): b_ = 2 * math.pi * i / nr; P.append(m + np.array([rr * math.cos(b_), rr * math.sin(b_), rr * .7 * math.sin(b_ + an)])); U.append((i / nr * .5, t * 2))
            netz('locke', P, gitter(nr, nl), 'locke', U, np.repeat(kw, len(P), 0))
    # Haube
    nu, nv = 120, 22; P = []; U = []
    rand_ = lambda ph: 1.16 + .12 * abs(math.sin(ph)) + .30 * max(0, -math.cos(ph)) ** 1.5; ende = lambda ph: 3.0 - 1.02 * max(0, -math.cos(ph)) ** .8
    for j in range(nv):
        for i in range(nu):
            ph = 2 * math.pi * i / nu; t = j / (nv - 1); th = rand_(ph) + (ende(ph) - rand_(ph)) * t; ob_ = max(0, math.cos(ph) * .7 + .45); ab_ = .016 + .040 * math.sin(math.pi * min(1, t * 1.15)) * ob_ + .010 * math.sin(math.pi * t) + .0035 * math.sin(ph * 30) * math.exp(-((t - .12) / .12) ** 2) + .003 * math.sin(ph * 17 + 6 * t); P.append(kopfpunkt(th, ph, ab_)); U.append((ph / (2 * math.pi) * 5, t * 2))
    P = np.array(P); K = P.reshape(nv, nu, 3)
    for _ in range(3): K[1:-1] = K[1:-1] * .5 + (K[:-2] + K[2:]) * .15 + (np.roll(K, 1, 1) + np.roll(K, -1, 1))[1:-1] * .1
    netz('haube', K.reshape(-1, 3), gitter(nu, nv), 'spitze', U, np.repeat(kw, nu * nv, 0))
    for lage in (0, 1):
        P = []; U = []; nu2 = 260
        for j in range(6):
            for i in range(nu2):
                ph = 2 * math.pi * i / nu2; t = j / 5; un = max(0, -math.cos(ph)); basis_ = kopfpunkt(rand_(ph) + .03, ph, .017 + .003 * lage); r = np.array([math.sin(ph), 0, math.cos(ph)]); l = (.040 - .012 * lage) * (1 - .55 * un); w_ = math.sin(ph * 34 + lage * 1.5) * .0065 * t ** .8; P.append(basis_ + r * (l * t * .62 + w_ * .6) + np.array([0, -1, 0]) * (l * t * .72 - .008 * lage) + np.array([math.cos(ph), 0, -math.sin(ph)]) * w_ * .5); U.append((ph / (2 * math.pi) * 9, t * .35))
        netz('ruesche', P, gitter(nu2, 6), 'spitze', U, np.repeat(kw, nu2 * 6, 0))
    kinn = B[kopf & haut & (B[:, 1] < al[1] + .03)]; kinn = kinn[np.argmin(kinn[:, 2])]
    for s in (-1, 1):   # Kinnbaender und Schleife
        P = []; U = []; st = kopfpunkt(1.62, s * 1.75, .012); en = kinn + np.array([0, .018, -.012])
        for j in range(16):
            t = j / 15; m = st + (en - st) * t; q = strahl(m + np.array([s * .15, -.05, -.06]) * (1 - t * .3), np.array([-s * .15, .05, .06]) / .17, .4); m = m + np.array([s, -.2, 0]) * .010 * math.sin(math.pi * t)
            for i in range(4): P.append(m + np.array([0, .011, .004]) * (i / 1.5 - 1)); U.append((i * .1, t * .5))
        netz('kinnband', P, gitter(4, 16, False), 'schleife', U, np.repeat(kw, len(P), 0)); P = []; U = []
        for j in range(20):
            t = j / 19; an = t * 2 * math.pi; m = en + np.array([s * (.004 + .020 * (1 - math.cos(an))), -.010 - .004 * math.sin(an / 2), -.004 + .013 * math.sin(an)])
            for i in range(4): P.append(m + np.array([0, .8, .2]) * (i / 3 - .5) * .022 * (.3 + .7 * math.sin(an / 2))); U.append((i * .1, t))
        for j in range(12):
            t = j / 11
            for i in range(4): P.append(en + np.array([s * (.006 + .022 * t + .004 * math.sin(6 * t)) + (i / 3 - .5) * .020, -.014 - .022 * t, -.006 - .075 * t])); U.append((i * .1, t))
        w = np.repeat(kw, len(P), 0); netz('schleife', P, gitter(4, 20, False) + [tuple(80 + x for x in f) for f in gitter(4, 12, False)], 'schleife', U, w)
else:
    stoff('rock', 'rough_linen', FIG['rock'], .82, .5); stoff('weste', 'quatrefoil_jacquard_fabric', FIG['weste'], .6, .5); stoff('hose', 'rough_linen', FIG['hose'], .85, .5); stoff('binde', 'rough_linen', (1.35, 1.27, 1.12), .85, .6); mat('schuh', farbe=(.02, .017, .015), r=.35); mat('knopf', farbe=(.45, .33, .14), r=.35, m=1); mat('hut', farbe=(.018, .017, .018), r=.38)
    arm_ = lambda t, an: .010 + .016 * np.exp(-((t - .06) / .10) ** 2) + .004 * np.sin(an * 3 + 14 * t) * np.exp(-((t - .5) / .12) ** 2) + .010 * np.clip((t - .86) / .1, 0, 1); ob, OP, OF = oberteil('rock', .014, arm_, taille); me = ob.data; me.materials.append(MATS['weste']); offen = lambda x, z: abs(x) < .012 + .085 * max(0, min(1, (z - taille - .10) / (halsz - taille - .10)))
    P = co(me)
    for v in me.vertices:
        x, y, z = v.co
        if y < J['spine_02'][1] and offen(x, z): v.co.y += .009
    for f in me.polygons:
        if f.center.y < J['spine_02'][1] and offen(f.center.x, f.center.z): f.material_index = 1
    rockbahn(taille + .01, J['calf_l'][2] + .06, lambda t, a: .03 + .075 * t + .02 * math.exp(-((t - .05) / .1) ** 2), lambda a, t: .010 * t * math.sin(a * 9 + .7), 120, 18, .30, 2 * math.pi - .30, 'rock', OP, 'schoss')
    bein = haut & (B[:, 2] < taille + .06) & (B[:, 2] > J['foot_l'][2] - .0) & (sch('hand_l') + sch('hand_r') + sch('lowerarm_l') + sch('lowerarm_r') < .05) & (np.abs(B[:, 0]) < .3); me, alt = ausschnitt(FM(bein)); P = B[alt]; me.vertices.foreach_set('co', P.ravel()); me.update(); N = np.array([v.normal for v in me.vertices]); ez = np.clip((.45 - P[:, 2]) / .35, 0, 1); P = P + N * (.012 + .016 * ez)[:, None]; netz('hose', P, [tuple(p.vertices) for p in me.polygons], 'hose', np.c_[np.arctan2(P[:, 0] - np.sign(P[:, 0]) * .1, -P[:, 1]) / 3, P[:, 2] * 2], W[alt].copy())
    for s_ in (-1, 1):  # Schuh: glatte Huelle um den Fuss
        q = B[haut & (B[:, 2] < J['foot_l'][2] + .06) & (B[:, 0] * s_ > 0)]; bm = bmesh.new(); [bm.verts.new(p) for p in q]; g = bmesh.ops.convex_hull(bm, input=bm.verts[:]); bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS'); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=.008); bmesh.ops.triangulate(bm, faces=bm.faces[:]); bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=1, use_grid_fill=True)
        for _ in range(4): bmesh.ops.smooth_vert(bm, verts=bm.verts[:], factor=.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        bm.normal_update(); [setattr(v, 'co', v.co + v.normal * .011) for v in bm.verts]
        for v in bm.verts: v.co.z = max(v.co.z, .003)
        bm.verts.index_update(); P = np.array([v.co for v in bm.verts]); netz('schuh', P, [tuple(v.index for v in f.verts) for f in bm.faces], 'schuh', P[:, :2] * 3, gewichte(P)); bm.free()
    hz = J['neck_01']; hr = [np.linalg.norm((strahl(hz + np.array([math.sin(a) * .3, -math.cos(a) * .3, .045]), np.array([-math.sin(a), math.cos(a), 0])) - hz - np.array([0, 0, .045]))[:2]) for a in np.linspace(0, 2 * math.pi, 64, endpoint=False)]
    def hals(name, M, z, pr, nu=64, a0=0, a1=2 * math.pi):
        P = []; U = []
        for j, (dz, dr) in enumerate(pr):
            for i in range(nu): a = a0 + (a1 - a0) * i / (nu if a1 - a0 > 6.28 else nu - 1); r = np.interp(a % (2 * math.pi), np.linspace(0, 2 * math.pi, 65), hr + [hr[0]]) + dr; P.append((hz[0] + math.sin(a) * r, hz[1] - math.cos(a) * r, z + dz - .028 * math.cos(a) + .01)); U.append((a, j * .15))
        return netz(name, P, gitter(nu, len(pr), a1 - a0 > 6.28), M, U)
    hals('binde', 'binde', halsz + .005, ((-.03, .010), (-.016, .014), (-.006, .008), (.004, .014), (.013, .008), (.022, .012), (.030, .007), (.033, .001))); hals('kragen', 'rock', halsz - .012, ((-.030, .040), (.0, .030), (.034, .024), (.062, .028), (.060, .034), (.030, .042), (-.012, .058)), 60, .62, 2 * math.pi - .62)
    # Halsbinde: Knoten, zwei Schlaufen, zwei kurze Enden
    kv = hz[1] - hr[0] - .021
    for kx, kz, dy, rx, ry, rz, nei in ((0, .010, -.006, .013, .010, .013, 0), (.030, .008, 0, .027, .009, .015, -.25), (-.030, .008, 0, .027, .009, .015, .25), (.014, -.024, .002, .012, .005, .032, .28), (-.014, -.024, .002, .012, .005, .032, -.28)):
        P = []; U = []; nu, nv = 20, 12
        for j in range(nv + 1):
            for i in range(nu): a = 2 * math.pi * i / nu; b = math.pi * j / nv; x, y, z = rx * math.sin(b) * math.cos(a), ry * math.sin(b) * math.sin(a) * (1 + .25 * math.sin(5 * a)), rz * math.cos(b); P.append((hz[0] + kx + x * math.cos(nei) - z * math.sin(nei), kv + dy + y, halsz - .014 + kz + x * math.sin(nei) + z * math.cos(nei))); U.append((a, b * .15))
        netz('binde', P, gitter(nu, nv + 1), 'binde', U)
    v = strahl(hz + np.array([0, -.4, .0]), np.array([0, 1, 0])); P = []; U = []
    for s in (-1, 1):
        n0 = len(P)
        for j in range(12):
            t = j / 11; an = t * math.pi
            for i in range(6): P.append(v + np.array([s * (.004 + .036 * math.sin(an * .9)), -.016 - .010 * math.sin(an), .012 + (i / 5 - .5) * .034 * (.35 + .65 * t) - .012 * t])); U.append((i * .1, t))
    netz('knoten', P, gitter(6, 12, False) + [tuple(72 + x for x in f) for f in gitter(6, 12, False)], 'binde', U)
    for s in (-1, 1):  # Revers und Knoepfe
        P = []; U = []
        for j in range(14):
            t = j / 13; z = halsz - .015 + (taille + .12 - halsz) * t; x0 = s * (.012 + .085 * max(0, min(1, (z - taille - .10) / (halsz - taille - .10)))); br = .052 * math.sin(math.pi * min(1, .25 + t * .8)) ** .8 * (1 - .25 * (t > .32) * (t < .40))
            for i in range(5): x = x0 + s * br * i / 4; h = hautbvh.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)), 1.); y = h[0].y if h[0] else -.1; P.append((x, y - .024 - .010 * math.sin(math.pi * i / 4), z)); U.append((i * .1, t))
        netz('revers', P, gitter(5, 14, False), 'rock', U)
        for k in range(4):
            z = taille + .03 + k * .062; x = s * .055; h = hautbvh.ray_cast(Vector((x, -.6, z)), Vector((0, 1, 0)), 1.); y = h[0].y if h[0] else -.1; P = []
            for j, (rr, dy) in enumerate(((.0095, 0), (.0095, .003), (.006, .006), (.0005, .0065))):
                for i in range(14): a = 2 * math.pi * i / 14; P.append((x + rr * math.cos(a), y - .021 - dy, z + rr * math.sin(a)))
            netz('knopf', P, gitter(14, 4), 'knopf', np.zeros((len(P), 2)))
    if FIG.get('brille'):   # Messinggestell, Glaeser bleiben unsichtbar
        mat('brille', farbe=(.45, .30, .12), r=.28, m=1); q = (al + ar) / 2; ex = al[0] + .001; y0 = q[1] - .026; ohr = al[0] + .040
        def draht(pts, rr, zu=False, n=8):
            pts = [np.array(p) for p in pts]; m = len(pts); P = []
            for i, p in enumerate(pts):
                t = pts[(i + 1) % m if zu else min(i + 1, m - 1)] - pts[i - 1 if zu else max(i - 1, 0)]; t = t / np.linalg.norm(t); u = np.cross(t, [0, 1, 0] if abs(t[1]) < .8 else [0, 0, 1]); u /= np.linalg.norm(u); v = np.cross(t, u); P += [p + rr * (math.cos(a) * u + math.sin(a) * v) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)]
            F = gitter(n, m) + ([((m - 1) * n + i, (m - 1) * n + (i + 1) % n, (i + 1) % n, i) for i in range(n)] if zu else []); netz('brille', P, F, 'brille', np.zeros((len(P), 2)), np.repeat(kw, len(P), 0))
        for k in (1, -1):
            draht([(k * ex + .0205 * math.cos(a), y0, q[2] - .004 + .0185 * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 40, endpoint=False)], .0011, True)
            draht([(k * (ex + .0205), y0, q[2] + .002), (k * (ex + .030), y0 + .008, q[2] + .003), (k * ohr, y0 + .045, q[2] + .003), (k * (ohr + .002), y0 + .095, q[2] - .002)], .0011)
        draht([(ex - .0205, y0, q[2]), (ex - .024, y0 - .002, q[2] + .004), (0, y0 - .004, q[2] + .007), (-ex + .024, y0 - .002, q[2] + .004), (-ex + .0205, y0, q[2])], .0011)
    if FIG.get('hut'):
        P = []; pr = ((.0, .0), (.030, -.004), (.034, -.001), (.002, .006), (0, .02), (-.006, .07), (.004, .145), (.008, .150), (-.09, .152))
        for dr, dz in pr:
            for i in range(48): a = 2 * math.pi * i / 48; P.append((math.sin(a) * (.082 + dr), kc[1] + .004 - math.cos(a) * (.103 + dr), kc[2] + .062 + dz + (.010 * math.sin(a) ** 2 * (dr > .02))))
        netz('hut', P, gitter(48, len(pr)), 'hut', np.zeros((len(P), 2)), np.repeat(kw, len(P), 0))
bpy.data.objects.remove(body)

# ---------- Haltungen als Animationen ----------
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE'); PB_ = rig.pose.bones; [setattr(b, 'rotation_mode', 'QUATERNION') for b in PB_]
def upd(): bpy.context.view_layer.update()
def ziele(b, r):
    """Knochen auf Richtung r drehen (kuerzester Weg)"""
    b = PB_[b]; upd(); y = b.matrix.to_3x3().col[1].normalized(); q = y.rotation_difference(Vector(r).normalized()); m = q.to_matrix().to_4x4() @ b.matrix.to_3x3().to_4x4(); m.translation = b.matrix.translation; b.matrix = m; upd()
def rolle(b, g): b = PB_[b]; b.rotation_quaternion = b.rotation_quaternion @ Quaternion((0, 1, 0), math.radians(g)); upd()
def finger(s, g, daumen=20):
    hv = PB_['hand_' + s]; upd()
    for f in ('index', 'middle', 'ring', 'pinky'):
        for k in (1, 2, 3):
            b = PB_[f'{f}_0{k}_{s}']; kn = [PB_[f'{q}_01_{s}'].head for q in ('index', 'pinky')]; quer = (kn[0] - kn[1]).normalized() * (1 if s == 'l' else -1); lo = b.matrix.to_3x3().inverted() @ quer; b.rotation_quaternion = b.rotation_quaternion @ Quaternion(lo, math.radians(g * (1.0 if k > 1 else .75))); upd()
def hand(s, richt, oben):
    ziele('hand_' + s, richt); b = PB_['hand_' + s]; upd(); y = b.matrix.to_3x3().col[1].normalized(); q = PB_[f'index_01_{s}'].head - PB_[f'pinky_01_{s}'].head; q = (q - y * q.dot(y)).normalized(); o = Vector(oben); o = (o - y * o.dot(y)).normalized(); w = math.atan2(q.cross(o).dot(y), q.dot(o)); z = PB_['lowerarm_' + s]
    b.rotation_quaternion = b.rotation_quaternion @ Quaternion((0, 1, 0), w); upd()
def null(): [setattr(b, 'rotation_quaternion', (1, 0, 0, 0)) for b in PB_]; upd()
def clip(name, f, bilder=(1,)):
    a = bpy.data.actions.new(name); rig.animation_data_create(); rig.animation_data.action = a
    for n in bilder:
        null(); f(n)
        for b in PB_: b.keyframe_insert('rotation_quaternion', frame=n)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 1, a); tr.mute = True; rig.animation_data.action = None
def falten(n=1):
    for s, k in (('l', 1), ('r', -1)): ziele('upperarm_' + s, (k * .16, -.06, -1)); ziele('lowerarm_' + s, (-k * .74, -.80, .02 if s == 'l' else .12)); hand(s, (-k * 1, -.30, -.12), (0, -.35, 1)); finger(s, 26)
def kerze(n=1):
    falten(); ziele('upperarm_r', (-.42, -.26, -1)); ziele('lowerarm_r', (-.30, -1, .26)); hand('r', (.05, -1, .10), (.15, 0, 1)); finger('r', 52)   # Kerze seitlich, das Gesicht bleibt frei
def lieg(n=1):   # Arme liegen unter der Decke
    for s, k in (('l', 1), ('r', -1)): ziele('upperarm_' + s, (k * .14, -.02, -1)); ziele('lowerarm_' + s, (k * .03, -.10, -1)); hand(s, (k * .02, -.05, -1), (0, -1, 0)); finger(s, 18)
def steh(n=1):
    for s, k in (('l', 1), ('r', -1)): ziele('upperarm_' + s, (k * .20, .06, -1)); ziele('lowerarm_' + s, (k * .06, -.26, -1)); hand(s, (k * .02, -.2, -1), (0, -1, 0)); finger(s, 20)
def zeig_(n=1): steh(); ziele('upperarm_r', (-.18, -.50, -1)); ziele('lowerarm_r', (.18, -1, -.22)); hand('r', (.1, -1, -.3), (.8, 0, .6)); finger('r', 12)
def laterne(n=1): steh(); ziele('upperarm_r', (-.35, -.45, -1)); ziele('lowerarm_r', (-.05, -1, .15)); hand('r', (0, -1, -.15), (1, 0, .3)); finger('r', 62)
def gehen(n, g=None):
    (g or steh)(); p = (n - 1) / 24 * 2 * math.pi
    for s, k in (('l', 0), ('r', math.pi)):
        a = math.sin(p + k); kn = max(0, math.sin(p + k + 1.9)) * .9 + .06; ziele('thigh_' + s, ((.04 if s == 'l' else -.04), -.42 * a, -1)); ziele('calf_' + s, ((.02 if s == 'l' else -.02), -.42 * a + kn, -1)); ziele('foot_' + s, (0, -1, -.45 - .3 * max(0, -a)))
        if g is None: ziele('upperarm_' + s, ((.2 if s == 'l' else -.2), .06 + .24 * a, -1))
if FIG['frau']: clip('falten', falten); clip('kerze', kerze); clip('lieg', lieg)
else: clip('steh', steh); clip('zeig', zeig_); clip('laterne', laterne); clip('geh', gehen, range(1, 26, 3)); clip('gehlaterne', lambda n: gehen(n, laterne), range(1, 26, 3))
null(); bpy.ops.object.mode_set(mode='OBJECT')
# gleiches Material, gleiche Art: zusammenfassen
def fasse(L, n):
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; bpy.context.view_layer.objects.active = L[0]
    if len(L) > 1: bpy.ops.object.join()
    L[0].name = n; return L[0]
kl = [o for o in TEILE if not o.data.shape_keys and o.parent_type != 'BONE' and o.name.split('.')[0] not in ('haar',) or o.name.startswith('haar') and FIG['frau']]
unten = [o for o in kl if o.name.split('.')[0] in ('rock', 'blende')]; kl = [o for o in kl if o not in unten]
fasse(kl, 'kleidung'); unten and fasse(unten, 'rockteil')
print('TRIS', {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in sc.objects if o.type == 'MESH'})
bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{WER}.blend')
bpy.ops.export_scene.gltf(filepath=f'{OUT}/{WER}.glb', export_format='GLB', export_image_format='AUTO', export_yup=True, export_animations=True, export_animation_mode='NLA_TRACKS', export_morph=True, export_morph_normal=True, export_skins=True, export_def_bones=False, export_force_sampling=True)
if BILD:
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 16; sc.cycles.use_denoising = True; sc.render.resolution_x = 420; sc.render.resolution_y = 560; sc.view_settings.view_transform = 'AgX'; w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.05, .055, .07, 1)
    for p, e, f in (((-.7, -1.2, 1.9), 28, (1, .72, .45)), ((1.4, -.8, 2.0), 14, (.6, .75, 1)), ((.3, 1.4, 2.1), 22, (.8, .85, 1))): l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = .5; l.color = f; o = bpy.data.objects.new('l', l); o.location = p; o.rotation_euler = (Vector((0, 0, 1.35)) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
    c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; g = al[2]
    def schuss(n, p, z, lens): c.location = p; c.data.lens = lens; c.rotation_euler = (Vector(z) - Vector(p)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = f'{OUT}/fbild_{WER}_{n}.png'; bpy.ops.render.render(write_still=True)
    nla = rig.animation_data.nla_tracks; [setattr(t, 'mute', t.name != ('kerze' if FIG['frau'] else 'zeig')) for t in nla]; sc.frame_set(1); schuss('ganz', (.9, -3.0, 1.35), (0, 0, .86), 50); upd(); h_ = rig.matrix_world @ PB_['hand_r'].head; schuss('hand', (h_.x + .05, h_.y - .55, h_.z + .18), h_ + Vector((0, -.08, 0)), 60); schuss('kopf', (-.16, -.75, g + .02), (0, 0, g - .03), 70)
    for o in sc.objects:
        if o.type == 'MESH' and o.data.shape_keys:
            for n, v in (('smile', .8), ('open', .45)): k = o.data.shape_keys.key_blocks.get(n); k and setattr(k, 'value', v)
    schuss('mimik', (.40, -.62, g), (0, 0, g - .02), 70)
print('FERTIG', WER)
