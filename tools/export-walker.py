import bpy,os
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
root=bpy.data.objects['FC_Walker']
rig=next(o for o in root.children_recursive if o.type=='ARMATURE')
rig.animation_data.action=bpy.data.actions['Walker_Idle']
bpy.context.scene.frame_start,bpy.context.scene.frame_end=1,241
bpy.context.scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
for obj in [root]+list(root.children_recursive):obj.hide_set(False);obj.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT,'assets/walker/walker-rig.blend'))
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models/monsters-optimized/walker.animated.glb'),use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,export_force_sampling=True,export_skins=True,export_def_bones=True,export_yup=True)
print('Walker saved and exported')
