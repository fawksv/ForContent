"""Author Hugger's wait, run, attachment and dismount clips on its existing skin."""
import bpy,os,math
from mathutils import Vector,Quaternion
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
root=bpy.data.objects['FC_Hugger']
rig=next(o for o in root.children_recursive if o.type=='ARMATURE')
rig.data.pose_position='POSE'
rig.animation_data_create();rig.animation_data.action=None
for tr in list(rig.animation_data.nla_tracks):rig.animation_data.nla_tracks.remove(tr)
for action in list(bpy.data.actions):bpy.data.actions.remove(action)
mesh=next(o for o in root.children_recursive if o.type=='MESH')
# Keep the long hem off the floor while the hidden legs bend and stride.
# Four cloth controls preserve the dress silhouette without splitting it into legs.
cloth_names=['SkirtLeft','SkirtRight','SkirtFront','SkirtBack']
if not rig.data.bones.get('SkirtLeft'):
    bpy.context.view_layer.objects.active=rig;rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    parent=next(b for b in rig.data.edit_bones if b.parent is None)
    for name in cloth_names:
        b=rig.data.edit_bones.new(name);b.head=(-.053,-.12,.53);b.tail=(-.053,-.12,.28);b.parent=parent
    bpy.ops.object.mode_set(mode='OBJECT')
if not mesh.get('hugger_skirt_rigged'):
    from mathutils.kdtree import KDTree
    groups={name:mesh.vertex_groups.new(name=name) for name in cloth_names}
    for v in mesh.data.vertices:
        if v.co.z>.62:continue
        old=[(mesh.vertex_groups[g.group].name,g.weight) for g in v.groups]
        if sum(w for n,w in old if 'Arm' in n or 'Hand' in n)>.12:continue
        t=max(0,min(1,(v.co.z-.25)/.37));amount=1-t*t*(3-2*t)
        x,y=v.co.x+.053,v.co.y+.12
        shares=[(max(0,x)+.035)**2,(max(0,-x)+.035)**2,(max(0,-y)+.035)**2,(max(0,y)+.035)**2];total=sum(shares)
        weights=[(n,w*(1-amount)) for n,w in old]+[(n,amount*w/total) for n,w in zip(cloth_names,shares)]
        weights=sorted(weights,key=lambda pair:pair[1],reverse=True)[:4];total=sum(w for _,w in weights)
        for g in list(v.groups):mesh.vertex_groups[g.group].remove([v.index])
        for n,w in weights:mesh.vertex_groups[n].add([v.index],w/total,'REPLACE')
    mesh['hugger_skirt_rigged']=True
bones={p.name.rsplit('_',1)[0]:p for p in rig.pose.bones}
rest={name:p.bone.matrix_local.copy() for name,p in bones.items()}
ankles={side:rest[side+'Foot'].translation.copy() for side in ['Left','Right']}
scene=bpy.context.scene;scene.render.fps=60

def reset():
    for p in rig.pose.bones:
        p.rotation_mode='QUATERNION';p.rotation_quaternion=Quaternion();p.location=(0,0,0);p.scale=(1,1,1)
    bpy.context.view_layer.update()
def orient(name,q):
    p=bones[name];m=q.to_matrix().to_4x4();m.translation=p.matrix.translation;p.matrix=m
    bpy.context.view_layer.update()
def rotate(name,axis,angle):orient(name,Quaternion(axis,angle)@bones[name].matrix.to_quaternion())
def aim(name,direction):
    q=bones[name].matrix.to_quaternion();orient(name,(q@Vector((0,1,0))).rotation_difference(Vector(direction).normalized())@q)
def hips(offset):
    p=bones['Hips'];m=p.matrix.copy();m.translation+=Vector(offset);p.matrix=m;bpy.context.view_layer.update()
def cloth(phase,weight=1):
    for name,shift in [('SkirtLeft',0),('SkirtRight',math.pi),('SkirtFront',math.pi/2),('SkirtBack',-math.pi/2)]:
        rotate(name,(1,0,0),.045*math.sin(phase+shift)*weight)
        p=bones[name];m=p.matrix.copy();m.translation+=Vector((0,.045*math.cos(phase+shift)*weight,(.025+.004*math.sin(2*phase))*weight));p.matrix=m
        bpy.context.view_layer.update()
def leg(side,target,pitch=0):
    upper,lower=side+'UpLeg',side+'Leg';origin=bones[upper].matrix.translation.copy()
    l1=(rest[lower].translation-rest[upper].translation).length;l2=(rest[side+'Foot'].translation-rest[lower].translation).length
    delta=target-origin;distance=min(delta.length,(l1+l2)*.998);direction=delta.normalized()
    pole=Vector((.06 if side=='Left' else -.06,-1,0));pole=(pole-direction*pole.dot(direction)).normalized()
    along=(l1*l1-l2*l2+distance*distance)/(2*distance);knee=origin+direction*along+pole*math.sqrt(max(0,l1*l1-along*along))
    aim(upper,knee-origin);aim(lower,target-bones[lower].matrix.translation)
    orient(side+'Foot',Quaternion((1,0,0),pitch)@rest[side+'Foot'].to_quaternion())
def wait_arms(phase):
    # Palms stay close while opposite short strokes and wrist rolls read as rubbing.
    rub=math.sin(phase*9);envelope=.30+.70*(.5-.5*math.cos(phase*2))
    center=bones['Spine'].matrix.translation+Vector((0,-.135,-.055))
    for side,sign in [('Left',1),('Right',-1)]:
        wrist=center+Vector((sign*(.090+.012*rub*envelope),sign*.008*math.sin(phase*9+.6)*envelope,sign*.012*rub*envelope))
        upper,lower=side+'Arm',side+'ForeArm';origin=bones[upper].matrix.translation.copy()
        l1=(rest[lower].translation-rest[upper].translation).length;l2=(rest[side+'Hand'].translation-rest[lower].translation).length
        delta=wrist-origin;distance=min(delta.length,(l1+l2)*.998);direction=delta.normalized()
        pole=Vector((sign*.8,.1,-.8));pole=(pole-direction*pole.dot(direction)).normalized()
        along=(l1*l1-l2*l2+distance*distance)/(2*distance);elbow=origin+direction*along+pole*math.sqrt(max(0,l1*l1-along*along))
        aim(upper,elbow-origin);aim(lower,wrist-bones[lower].matrix.translation)
        aim(side+'Hand',(-sign,.02,.04+sign*.05*rub*envelope))
        rotate(side+'Hand',(1,0,0),sign*(.24+.10*math.sin(phase*9+.8)*envelope))
def attach_arms():
    for side,sign in [('Left',1),('Right',-1)]:
        aim(side+'Arm',(sign*.30,-.42,.06));aim(side+'ForeArm',(-sign*.12,-.38,.12))
def run_arms(phase):
    for side,sign,offset in [('Left',1,0),('Right',-1,math.pi)]:
        wave=math.cos(phase+offset)
        aim(side+'Arm',(sign*.18,.65*wave,-.75));aim(side+'ForeArm',(sign*.06,-.90,-.05+.25*wave))
        rotate(side+'Hand',(1,0,0),.08*math.sin(phase+offset-.3))
def key(frame):
    for p in rig.pose.bones:
        for prop in ['rotation_quaternion','location','scale']:p.keyframe_insert(prop,frame=frame,group=p.name)
def start(name):
    reset();action=bpy.data.actions.new('Hugger_'+name);rig.animation_data.action=action;return action
def finish(action,end):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:k.interpolation='LINEAR'
    tr=rig.animation_data.nla_tracks.new();tr.name=action.name;strip=tr.strips.new(action.name,1,action);strip.action_frame_start,strip.action_frame_end=1,end;tr.mute=True;rig.animation_data.action=None

wait=start('Wait')
for frame in range(1,361):
    reset();phase=(frame-1)/360*math.tau
    rotate('Spine02',(1,0,0),.016*math.sin(phase*2))
    rotate('Spine01',(0,0,1),.055*math.sin(phase))
    rotate('Spine',(0,1,0),.014*math.sin(phase-.3))
    rotate('neck',(0,0,1),.09*math.sin(phase+.3))
    rotate('Head',(0,0,1),.23*math.sin(phase))
    rotate('Head',(1,0,0),.025*math.sin(2*phase))
    bones['Spine'].scale=(1+.009*math.sin(2*phase),1,1+.012*math.sin(2*phase))
    wait_arms(phase)
    for side in ['Left','Right']:leg(side,ankles[side])
    key(frame)
finish(wait,361)

run=start('Run');frames=36;stride=.52;stance=.40
for frame in range(1,frames+2):
    reset();phase=(frame-1)/frames*math.tau
    hips((.018*math.cos(phase),0,-.12+.012*math.cos(2*phase)))
    rotate('Hips',(0,0,1),.06*math.cos(phase))
    rotate('Spine02',(1,0,0),.12+.025*math.sin(2*phase))
    rotate('Spine01',(0,0,1),-.09*math.cos(phase-.2))
    rotate('Spine',(0,1,0),.025*math.sin(phase))
    rotate('neck',(0,0,1),.035*math.cos(phase-.4))
    rotate('Head',(1,0,0),-.035*math.sin(2*phase-.25))
    run_arms(phase)
    cloth(phase)
    for side,offset in [('Left',0),('Right',.5)]:
        u=((frame-1)/frames+offset)%1;target=ankles[side].copy()
        if u<stance:target.y+=-stride/2+stride*u/stance;pitch=0
        else:
            swing=(u-stance)/(1-stance);target.y+=stride/2-stride*(.5-.5*math.cos(math.pi*swing));target.z+=.10*math.sin(math.pi*swing)**1.3;pitch=-.12*math.sin(math.pi*swing)
        leg(side,target,pitch)
    key(frame)
finish(run,frames+1)

attached=start('Attached')
for frame in range(1,122):
    reset();phase=(frame-1)/120*math.tau
    attach_arms();rotate('Head',(1,0,0),.006*math.sin(phase))
    key(frame)
finish(attached,121)

def sample(keys,frame):
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if frame<=b:
            t=max(0,min(1,(frame-a)/(b-a)));t=t*t*(3-2*t);return [x+(y-x)*t for x,y in zip(va,vb)]
    return keys[-1][1]
drop=start('Drop')
# Root descent is handled by the game, so collision/navigation stays on the floor.
keys=[(1,[0,-.02,.08,1]),(8,[.015,-.05,.12,.60]),(20,[0,.04,.015,.20]),(27,[.10,.10,0,0]),(34,[.06,.06,0,0]),(43,[.08,.09,0,0])]
for frame in range(1,44):
    reset();compress,lean,lift,hug=sample(keys,frame)
    hips((0,0,-compress));rotate('Spine02',(1,0,0),lean)
    cloth((frame-1)/42*math.pi,.25*math.sin((frame-1)/42*math.pi))
    for side,sign in [('Left',1),('Right',-1)]:
        aim(side+'Arm',Vector((sign*.30,-.42,.06)).lerp(Vector((sign*.24,-.30,-.95)),1-hug))
        aim(side+'ForeArm',Vector((-sign*.12,-.38,.12)).lerp(Vector((sign*.08,-.45,-.85)),1-hug))
        target=ankles[side].copy();target.z+=lift;leg(side,target)
    key(frame)
finish(drop,43)

rig.animation_data.action=wait;scene.frame_start,scene.frame_end=1,361;scene.frame_set(1)
out=os.path.join(ROOT,'assets/hugger');os.makedirs(out,exist_ok=True)
for name in ['Cube','Camera','Light']:
    obj=bpy.data.objects.get(name)
    if obj:obj.hide_set(True)
bpy.ops.file.pack_all();bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'hugger-rig.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in [root]+list(root.children_recursive):obj.hide_set(False);obj.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models/monsters-optimized/hugger.animated.glb'),use_selection=True,export_animations=True,export_animation_mode='ACTIONS',export_frame_range=False,export_force_sampling=True,export_skins=True,export_def_bones=True,export_yup=True)
print('HUGGER_ANIMATION_OK: Wait, Run, Attached, Drop')
