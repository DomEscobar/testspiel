"""Kleine Requisiten, komplett in Blender per Skript modelliert -> props.glb"""
import bpy,sys,math,random
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
random.seed(3);MA={}
def mat(n,c,r=.6,m=0,e=None,es=1):
    if n in MA:return MA[n]
    x=bpy.data.materials.new(n);x.use_nodes=True;b=x.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m
    if e:b.inputs['Emission Color'].default_value=(*e,1);b.inputs['Emission Strength'].default_value=es
    MA[n]=x;return x
STEEL=mat('steel',(.34,.35,.33),.42,.85);DARK=mat('dark',(.045,.045,.045),.55,.3);RUST=mat('rust',(.22,.1,.05),.85,.2);COPPER=mat('copper',(.7,.32,.16),.3,1)
CREAM=mat('cream',(.75,.68,.52),.6);RED=mat('red',(.5,.05,.03),.45);GLASS=mat('fuseglass',(1,.45,.12),.1,0,(1,.32,.05),2.4);PINK=mat('pink',(.62,.2,.22),.42);LABEL=mat('label',(.82,.75,.58),.7)
GREEN=mat('lampgreen',(.1,.9,.3),.4,0,(.1,1,.3),3);REDL=mat('lampred',(1,.1,.05),.4,0,(1,.08,.03),3);LIQ=mat('liquid',(.5,.95,.25),.15,0,(.35,.9,.1),1.2);CONC=mat('concgrey',(.3,.3,.28),.9)
def fin(o,m,bev=0,seg=2,smooth=True):
    o.data.materials.append(m);bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    if bev:
        b=o.modifiers.new('b','BEVEL');b.width=bev;b.segments=seg;b.limit_method='ANGLE';bpy.ops.object.modifier_apply(modifier='b')
    if smooth:bpy.ops.object.shade_smooth_by_angle(angle=math.radians(38))
    return o
def box(s,l,m,bev=.004,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=l,rotation=rot);o=bpy.context.object;o.scale=s;return fin(o,m,bev)
def cyl(r,h,l,m,rot=(0,0,0),v=20,bev=.002,r2=None):
    if r2 is None:bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,location=l,rotation=rot,vertices=v)
    else:bpy.ops.mesh.primitive_cone_add(radius1=r,radius2=r2,depth=h,location=l,rotation=rot,vertices=v)
    return fin(bpy.context.object,m,bev)
def sph(r,l,s,m):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=l,segments=20,ring_count=12);o=bpy.context.object;o.scale=s;return fin(o,m)
def tor(R,r,l,m,rot=(0,0,0)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=l,rotation=rot,major_segments=24,minor_segments=8);return fin(bpy.context.object,m)
def join(n,parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:p.select_set(True)
    bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();o=bpy.context.object;o.name=n;o.data.name=n
    bpy.context.scene.cursor.location=(0,0,0);bpy.ops.object.origin_set(type='ORIGIN_CURSOR');return o
H=math.pi/2
# Sicherung: Keramikhuelse, Glaskolben, Kupferkappen
join('fuse',[cyl(.05,.2,(0,0,0),GLASS,v=18),cyl(.058,.07,(0,0,.12),COPPER,v=18),cyl(.058,.07,(0,0,-.12),COPPER,v=18),cyl(.03,.05,(0,0,.18),STEEL),cyl(.03,.05,(0,0,-.18),STEEL),tor(.056,.008,(0,0,.075),DARK),tor(.056,.008,(0,0,-.075),DARK)])
# Furzkissen
join('cushion',[sph(.13,(0,0,.045),(1,1,.36),PINK),cyl(.028,.1,(0,-.15,.045),PINK,(H,0,0),12,.002,.04),tor(.03,.007,(0,-.2,.045),PINK,(H,0,0)),tor(.128,.006,(0,0,.045),PINK)])
# Bohnendose
join('can',[cyl(.052,.13,(0,0,.065),RED,v=22),cyl(.0525,.05,(0,0,.065),LABEL,v=22),tor(.051,.004,(0,0,.13),STEEL),tor(.051,.004,(0,0,.002),STEEL),cyl(.047,.004,(0,0,.129),STEEL,v=22),box((.02,.035,.004),(0,.01,.134),STEEL,.001)])
# Kohletabletten
join('pills',[cyl(.04,.1,(0,0,.05),DARK,v=20,bev=.006),cyl(.041,.05,(0,0,.048),LABEL,v=20),cyl(.036,.03,(0,0,.115),CREAM,v=20,bev=.003)])
# Adrenalin
join('syringe',[cyl(.018,.13,(0,0,.1),LIQ,v=14),cyl(.02,.02,(0,0,.17),STEEL,v=14),cyl(.02,.02,(0,0,.035),STEEL,v=14),cyl(.006,.05,(0,0,.2),STEEL,v=8),cyl(.017,.006,(0,0,.225),STEEL,v=14),cyl(.0025,.06,(0,0,-.005),STEEL,v=6,bev=0)])
# Fass
join('barrel',[cyl(.3,.88,(0,0,.44),RUST,v=28,bev=.012)]+[tor(.302,.014,(0,0,z),RUST) for z in(.03,.3,.59,.86)]+[cyl(.03,.02,(.17,0,.885),DARK)])
# Schaltkasten am Aufzug (Front = -Y, Wand hinter +Y)
pt=[box((.62,.14,.92),(0,0,0),STEEL,.012),box((.54,.03,.84),(0,-.065,0),DARK,.006),box((.5,.02,.12),(0,-.085,.33),LABEL,.004)]
for i in range(5):
    x=-.2+i*.1;pt+=[box((.07,.03,.34),(x,-.085,.04),STEEL,.006),cyl(.034,.03,(x,-.1,.17),COPPER,(H,0,0)),cyl(.034,.03,(x,-.1,-.09),COPPER,(H,0,0))]
pt+=[box((.36,.02,.05),(0,-.085,-.28),RED,.004),cyl(.05,.4,(-.2,0,.64),STEEL),cyl(.035,.4,(.2,0,.64),STEEL)]
join('panel',pt)
for i in range(5):cyl(.022,.02,(-.2+i*.1,-.092,.255),REDL,(H,0,0)).name=f'x{i}'
join('panelLamps',[bpy.data.objects[f'x{i}'] for i in range(5)])
# Aufzugrahmen: Oeffnung 1.8 x 2.25, Front -Y, plus Kabine
join('liftframe',[box((.24,.36,2.6),(-1.02,0,1.3),STEEL,.02),box((.24,.36,2.6),(1.02,0,1.3),STEEL,.02),box((2.28,.36,.4),(0,0,2.45),STEEL,.02),box((.9,.04,.2),(0,-.19,2.45),DARK,.006),box((1.8,.36,.03),(0,0,.015),DARK,.004)]+[cyl(.035,.03,(-.3+i*.2,-.2,2.45),REDL if i<3 else GREEN,(H,0,0)) for i in range(4)])
d=[box((.9,.06,2.24),(0,0,1.12),STEEL,.008)]+[box((.8,.02,.6),(0,-.035,z),STEEL,.012) for z in(.45,1.12,1.79)]+[box((.03,.08,2.24),(.435,-.01,1.12),DARK,.003)]
join('liftdoor',d)
join('cage',[box((1.9,2.0,.04),(0,1.0,.02),DARK,.004),box((1.9,2.0,.05),(0,1.0,2.45),STEEL,.004),box((.05,2.0,2.4),(-.95,1.0,1.2),STEEL,.004),box((.05,2.0,2.4),(.95,1.0,1.2),STEEL,.004),box((1.9,.05,2.4),(0,2.0,1.2),STEEL,.004),cyl(.025,1.7,(-.88,1.0,1.0),COPPER,(H,0,0)),cyl(.025,1.7,(.88,1.0,1.0),COPPER,(H,0,0)),cyl(.025,1.7,(0,1.92,1.0),COPPER,(0,H,0))])
# Rohre & Lueftung (Decke)
join('pipes',[cyl(.09,4,(-.2,0,0),RUST,(H,0,0),12,0),cyl(.055,4,(.02,0,.05),STEEL,(H,0,0),10,0),cyl(.04,4,(.16,0,-.02),COPPER,(H,0,0),8,0)]+[tor(.1,.02,(-.2,y,0),DARK,(H,0,0)) for y in(-1.4,.2,1.5)])
# Lampenrahmen 1.2 x .6
join('lampframe',[box((1.22,.05,.05),(0,.3,0),CREAM,.004),box((1.22,.05,.05),(0,-.3,0),CREAM,.004),box((.05,.6,.05),(.6,0,0),CREAM,.004),box((.05,.6,.05),(-.6,0,0),CREAM,.004)])
# Karton
join('carton',[box((.5,.4,.36),(0,0,.18),mat('card',(.38,.25,.13),.9),.006),box((.5,.06,.004),(0,0,.362),LABEL,.001),box((.24,.4,.01),(-.33,0,.33),mat('card',(0,0,0)),.002,(0,.6,0))])
for o in bpy.data.objects:print(o.name,len(o.data.polygons),[round(x,2) for x in o.dimensions])
bpy.ops.export_scene.gltf(filepath=sys.argv[1],export_format='GLB',export_yup=True,export_texcoords=False)
