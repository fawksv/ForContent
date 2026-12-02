import bpy
root=bpy.data.objects['FC_Hugger'];rig=next(o for o in root.children_recursive if o.type=='ARMATURE');mesh=next(o for o in root.children_recursive if o.type=='MESH')
for action,frames in [('Hugger_Wait',[1,91,181]),('Hugger_Run',[1,10,19,28]),('Hugger_Drop',[1,20,27,43])]:
    rig.animation_data.action=bpy.data.actions[action]
    for frame in frames:
        bpy.context.scene.frame_set(frame);obj=mesh.evaluated_get(bpy.context.evaluated_depsgraph_get());data=obj.to_mesh()
        print('GEOMETRY',action,frame,'minZ',round(min(v.co.z for v in data.vertices),4),'maxZ',round(max(v.co.z for v in data.vertices),4))
        obj.to_mesh_clear()
