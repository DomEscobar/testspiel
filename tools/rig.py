# Riggt die KI-generierten Figuren: Skelett aus vermessenen Gelenkpunkten, Gewichte via Voxel-Proxy + Bone Heat.
import bpy,sys,math
from mathutils import Vector,Matrix
src,name,out,H=sys.argv[1],sys.argv[2],sys.argv[3],float(sys.argv[4])
P=lambda px:(px-250)/500*1.08
def J(fy,sz,sx): return Vector((P(sx),P(fy),-P(sz)))   # front-px, hoehe-px, seiten-px
R={
'monster':dict(hips=(250,222,212),spine=(250,180,214),chest=(250,135,214),neck=(250,98,238),head=(250,74,266),headtop=(250,22,290),jaw=(250,76,284),jawtip=(250,97,318),
  clav=(232,104,222),arm=(196,112,216),fore=(161,196,226),hand=(147,266,248),fing=(146,297,254),fingtip=(158,340,262),
  leg=(223,240,214),shin=(209,340,252),foot=(203,452,196),toe=(203,474,270)),
'hazmat':dict(hips=(250,245,262),spine=(250,205,262),chest=(250,155,262),neck=(250,104,262),head=(250,92,264),headtop=(250,20,270),
  clav=(230,120,258),arm=(203,126,256),fore=(146,178,262),hand=(110,212,280),fing=(92,238,292),fingtip=(80,262,300),
  leg=(222,272,262),shin=(212,358,272),foot=(206,442,252),toe=(204,472,304)),
'mould':dict(hips=(250,270,232),spine=(250,222,236),chest=(250,165,230),neck=(250,122,242),head=(250,104,250),headtop=(250,20,276),
  clav=(222,128,226),arm=(178,138,222),fore=(140,214,232),hand=(118,284,268),fing=(116,308,278),fingtip=(128,348,286),
  leg=(216,292,226),shin=(205,374,250),foot=(196,446,206),toe=(194,470,276)),
}[name]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
me=[o for o in bpy.data.objects if o.type=='MESH'][0]
bpy.ops.object.select_all(action='DESELECT');me.select_set(True);bpy.context.view_layer.objects.active=me
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in list(bpy.data.objects):
    if o!=me: bpy.data.objects.remove(o)
# Naehte verschweissen (UVs liegen auf Loops)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=0.0002);bpy.ops.object.mode_set(mode='OBJECT')
# in Meter, Fuesse auf 0, Blick -Y (glTF +Z)
M=Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Scale(H,4)@Matrix.Translation((0,0,.5))
me.data.transform(M);me.name=name
j={k:M@J(*v) for k,v in R.items()}
def side(k,s):
    v=j[k].copy();v.x=abs(v.x)*s;return v
arm=bpy.data.armatures.new(name+'Rig');ao=bpy.data.objects.new(name+'Rig',arm);bpy.context.scene.collection.objects.link(ao)
bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=ao;ao.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
def B(n,a,b,p=None):
    e=arm.edit_bones.new(n);e.head=a;e.tail=b;e.roll=0
    if p:e.parent=arm.edit_bones[p]
B('hips',j['hips'],j['spine']);B('spine',j['spine'],j['chest'],'hips');B('chest',j['chest'],j['neck'],'spine')
B('neck',j['neck'],j['head'],'chest');B('head',j['head'],j['headtop'],'neck')
if 'jaw' in j:B('jaw',j['jaw'],j['jawtip'],'head')
for s,t in((1,'L'),(-1,'R')):   # Blick -Y: linke Hand = +X
    S=lambda k:side(k,s)
    B('clav'+t,S('clav'),S('arm'),'chest');B('arm'+t,S('arm'),S('fore'),'clav'+t);B('fore'+t,S('fore'),S('hand'),'arm'+t)
    B('hand'+t,S('hand'),S('fing'),'fore'+t);B('fing'+t,S('fing'),S('fingtip'),'hand'+t)
    B('leg'+t,S('leg'),S('shin'),'hips');B('shin'+t,S('shin'),S('foot'),'leg'+t);B('foot'+t,S('foot'),S('toe'),'shin'+t)
bpy.ops.object.mode_set(mode='OBJECT')
jawb=arm.bones.get('jaw')
if jawb:jawb.use_deform=False
# Proxy
for vox in (.009,.013,.018,.025):
    px=me.copy();px.data=me.data.copy();px.name='proxy';bpy.context.scene.collection.objects.link(px)
    px.vertex_groups.clear();px.parent=None
    md=px.modifiers.new('r','REMESH');md.mode='VOXEL';md.voxel_size=H*vox
    bpy.ops.object.select_all(action='DESELECT');px.select_set(True);bpy.context.view_layer.objects.active=px;bpy.ops.object.modifier_apply(modifier='r')
    # nur die groesste zusammenhaengende Insel behalten
    import bmesh
    bm=bmesh.new();bm.from_mesh(px.data);bm.verts.ensure_lookup_table();seen=set();best=[]
    for v0 in bm.verts:
        if v0.index in seen:continue
        st=[v0];seen.add(v0.index);comp=[]
        while st:
            v=st.pop();comp.append(v)
            for e in v.link_edges:
                w=e.other_vert(v)
                if w.index not in seen:seen.add(w.index);st.append(w)
        if len(comp)>len(best):best=comp
    keep=set(best);bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in keep],context='VERTS');bm.to_mesh(px.data);bm.free()
    ao.select_set(True);bpy.context.view_layer.objects.active=ao
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    wv=sum(1 for v in px.data.vertices if len(v.groups));print(name,'proxy',vox,len(px.data.vertices),'weighted',wv)
    if wv>len(px.data.vertices)*.95:break
    bpy.data.objects.remove(px)
# uebertragen
import numpy as np
from mathutils.kdtree import KDTree
kd=KDTree(len(px.data.vertices))
good=[v for v in px.data.vertices if len(v.groups)]
for v in good:kd.insert(v.co,v.index)
kd.balance()
gn=[g.name for g in px.vertex_groups]
for b in arm.bones:
    if b.name not in me.vertex_groups:me.vertex_groups.new(name=b.name)
jw=j.get('jaw');jt=j.get('jawtip')
for v in me.data.vertices:
    acc={}
    for co,i,d in kd.find_n(v.co,4):
        w=1/(d+1e-4)
        for g in px.data.vertices[i].groups:acc[gn[g.group]]=acc.get(gn[g.group],0)+w*g.weight
    if jw is not None:
        f=max(0,min(1,(jw.y-v.co.y)/(H*.03)));
        lineZ=jw.z+(jt.z-jw.z)*.35
        z=max(0,min(1,(lineZ-v.co.z)/(H*.012)+.3)) if v.co.z>jt.z-H*.02 else 0
        jwgt=f*z*(1 if abs(v.co.x)<H*.06 else 0)
        if jwgt>0:
            acc={k:a*(1-jwgt) for k,a in acc.items()};acc['jaw']=sum(acc.values())/(1-jwgt)*jwgt if jwgt<1 else 1
    if name=='hazmat' and v.co.y>H*.075 and H*.45<v.co.z<H*.86 : acc={'chest':1}   # Rucksack starr
    top=sorted(acc.items(),key=lambda t:-t[1])[:4];s=sum(a for _,a in top)
    for k,a in top:
        if a/s>.01:me.vertex_groups[k].add([v.index],a/s,'REPLACE')
if jawb:jawb.use_deform=True
bpy.data.objects.remove(px)
me.parent=ao;m=me.modifiers.new('Armature','ARMATURE');m.object=ao
for p in me.data.polygons:p.use_smooth=True
if len(sys.argv)>5:
    # Testpose rendern
    bpy.context.view_layer.objects.active=ao;bpy.ops.object.mode_set(mode='POSE')
    def rot(b,ax,deg):
        pb=ao.pose.bones[b];wm=pb.matrix.copy();h=wm.to_translation()
        pb.matrix=Matrix.Translation(h)@Matrix.Rotation(math.radians(deg),4,ax)@Matrix.Translation(-h)@wm;bpy.context.view_layer.update()
    rot('armL','X',-70);rot('foreL','X',-40);rot('armR','Y',-25);rot('foreR','X',-80);rot('legL','X',-50);rot('shinL','X',60);rot('head','Z',30)
    if jawb:rot('jaw','X',25)
    rot('fingR','X',40)
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=6;sc.cycles.use_denoising=False;sc.render.threads_mode='FIXED';sc.render.threads=1
    w=bpy.data.worlds.new('w');sc.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1);sc.view_settings.view_transform='Standard'
    sc.render.resolution_x=600;sc.render.resolution_y=600;cam=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);sc.camera=co;cam.type='ORTHO';cam.ortho_scale=H*1.15
    co.location=(5,-7,H*.5);co.rotation_euler=(math.pi/2,0,math.radians(35.5));sc.render.filepath=sys.argv[5];bpy.ops.render.render(write_still=True)
else:
    bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_animations=False,export_yup=True)
