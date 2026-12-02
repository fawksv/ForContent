"""Inspect Hugger in a separate background Blender, with no interactive UI changes."""
import bpy,os,json
from mathutils import Vector
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models/monsters-optimized/hugger.game.glb'),disable_bone_shape=True)
root=bpy.data.objects['FC_Hugger']
rig=next(o for o in root.children_recursive if o.type=='ARMATURE')
mesh=next(o for o in root.children_recursive if o.type=='MESH')
report={'objects':[{'name':o.name,'type':o.type,'matrix':[list(row) for row in o.matrix_world]} for o in [root]+list(root.children_recursive)],'bones':[{'name':b.name,'head':list(rig.matrix_world@b.head_local),'tail':list(rig.matrix_world@b.tail_local),'parent':b.parent.name if b.parent else None} for b in rig.data.bones],'actions':[{'name':a.name,'range':list(a.frame_range)} for a in bpy.data.actions]}
out=os.path.join(ROOT,'assets/hugger');os.makedirs(out,exist_ok=True)
with open(os.path.join(out,'inspection.json'),'w',encoding='utf-8') as f:json.dump(report,f,indent=2)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'hugger-rig.blend'))
print('HUGGER_INSPECTION_OK',len(rig.data.bones),len(mesh.data.vertices))
