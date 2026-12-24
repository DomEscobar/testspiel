import bpy,sys,math
from mathutils import Matrix
src,out,H,rz,ratio=sys.argv[1],sys.argv[2],float(sys.argv[3]),float(sys.argv[4]),float(sys.argv[5])
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=src)
me=[o for o in bpy.data.objects if o.type=='MESH'][0]
bpy.ops.object.select_all(action='DESELECT');me.select_set(True);bpy.context.view_layer.objects.active=me
bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.transform_apply()
for o in list(bpy.data.objects):
    if o!=me:bpy.data.objects.remove(o)
me.data.transform(Matrix.Rotation(math.radians(rz),4,'Z'))
xs,ys,zs=zip(*[v.co for v in me.data.vertices]);h=max(zs)-min(zs);k=H/h
me.data.transform(Matrix.Scale(k,4)@Matrix.Translation((-(max(xs)+min(xs))/2,-(max(ys)+min(ys))/2,-min(zs))))
if ratio<1:
    m=me.modifiers.new('d','DECIMATE');m.ratio=ratio;bpy.ops.object.modifier_apply(modifier='d')
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',export_yup=True);print('OK',out,me.dimensions[:],len(me.data.polygons))
