"""Export the editable Keeper project through Blender's glTF exporter."""
import bpy
import os
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rig = bpy.data.objects['KeeperRig']
rig.animation_data.action = bpy.data.actions['Attack']
bpy.context.scene.frame_start, bpy.context.scene.frame_end = 1, 208
bpy.context.scene.frame_set(1)
bpy.ops.object.select_all(action='DESELECT')
root = bpy.data.objects['FC_Keeper']
def select_tree(obj):
    obj.hide_set(False)
    obj.select_set(True)
    for child in obj.children:
        select_tree(child)
select_tree(root)
bpy.context.view_layer.objects.active = rig
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(ROOT, 'assets/keeper/keeper-rig.blend'))
bpy.ops.export_scene.gltf(
    filepath=os.path.join(ROOT, 'public/assets/models/monsters-optimized/keeper.animated.glb'),
    use_selection=True, export_animations=True, export_animation_mode='ACTIONS',
    export_frame_range=False, export_force_sampling=True,
    export_skins=True, export_def_bones=True, export_yup=True,
)
print('Keeper exported with Idle, Attack and Stagger')
