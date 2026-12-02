"""Author in-place clips on Walker's existing weighted Mixamo skeleton in Blender."""
import bpy
import math
import os
from mathutils import Vector, Quaternion

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
root = bpy.data.objects['FC_Walker']
rig = next(o for o in root.children_recursive if o.type == 'ARMATURE')
scene = bpy.context.scene
scene.render.fps = 60
rig.animation_data_create()
bones = {b.name.split(':')[-1].rsplit('_',1)[0]: b for b in rig.pose.bones}
rest = {n: p.bone.matrix_local.copy() for n,p in bones.items()}
ankles = {s: rest[s+'Foot'].translation.copy() for s in ['Left','Right']}
rig.show_in_front = True

def repair_tendrils():
    # The source assigns the hanging centre vines alternately to left/right thigh.
    # Attach them to the pelvis, with a continuous blend towards the actual legs.
    mesh = next(o for o in root.children_recursive if o.type == 'MESH')
    hip = mesh.vertex_groups[bones['Hips'].name]
    def smooth(lo,hi,v):
        t=max(0,min(1,(v-lo)/(hi-lo)))
        return t*t*(3-2*t)
    count = 0
    for v in mesh.data.vertices:
        # Inner hip vines were also spuriously assigned to forearms in the source.
        blend=(1-smooth(.28,.33,abs(v.co.x)))*(1-smooth(1.02,1.12,v.co.z))
        moved=0
        for g in list(v.groups):
            name=mesh.vertex_groups[g.group].name
            if any(part in name for part in ['Arm_','ForeArm_','Hand','Shoulder']):
                value=g.weight*blend
                mesh.vertex_groups[g.group].add([v.index],g.weight-value,'REPLACE')
                moved+=value
        if moved:
            thigh=mesh.vertex_groups[bones[('Left' if v.co.x>0 else 'Right')+'UpLeg'].name]
            thigh.add([v.index],moved*.9,'ADD')
            hip.add([v.index],moved*.1,'ADD')
        lower_leg=sum(g.weight for g in v.groups if any(part in mesh.vertex_groups[g.group].name for part in ['Foot','Toe','Leg_']) and 'UpLeg' not in mesh.vertex_groups[g.group].name)
        if v.co.z < .25 or v.co.z > .96 or abs(v.co.x) > .14 or lower_leg > .3:
            continue
        t = max(0,min(1,(abs(v.co.x)-.085)/.055))
        weight = 1-t*t*(3-2*t)
        old = [(g.group,g.weight) for g in v.groups]
        for index,value in old:
            mesh.vertex_groups[index].add([v.index],value*(1-weight),'REPLACE')
        previous = next((value for index,value in old if index == hip.index),0)
        hip.add([v.index],weight+previous*(1-weight),'REPLACE')
        count += 1
    print('Repaired centre tendril vertices',count)

repair_tendrils()

def reset():
    for p in rig.pose.bones:
        p.rotation_mode = 'QUATERNION'
        p.rotation_quaternion = Quaternion()
        p.location = (0,0,0)
        p.scale = (1,1,1)
    bpy.context.view_layer.update()

def orient(name, quaternion):
    p = bones[name]
    mat = quaternion.to_matrix().to_4x4()
    mat.translation = p.matrix.translation
    p.matrix = mat
    bpy.context.view_layer.update()

def rotate(name, axis, angle):
    orient(name, Quaternion(axis,angle) @ bones[name].matrix.to_quaternion())

def aim(name, direction):
    p = bones[name]
    q = p.matrix.to_quaternion()
    delta = (q @ Vector((0,1,0))).rotation_difference(Vector(direction).normalized())
    orient(name, delta @ q)

def hips(offset):
    p = bones['Hips']
    mat = p.matrix.copy()
    mat.translation += Vector(offset)
    p.matrix = mat
    bpy.context.view_layer.update()

def leg(side, target, pitch=0):
    upper, lower = side+'UpLeg', side+'Leg'
    origin = bones[upper].matrix.translation.copy()
    l1 = (rest[lower].translation-rest[upper].translation).length
    l2 = (rest[side+'Foot'].translation-rest[lower].translation).length
    delta = Vector(target)-origin
    dist = min(delta.length, (l1+l2)*.998)
    direction = delta.normalized()
    pole = Vector((.08 if side=='Left' else -.08, -1, 0))
    pole = (pole-direction*pole.dot(direction)).normalized()
    along = (l1*l1-l2*l2+dist*dist)/(2*dist)
    knee = origin+direction*along+pole*math.sqrt(max(0,l1*l1-along*along))
    aim(upper, knee-origin)
    aim(lower, Vector(target)-bones[lower].matrix.translation)
    orient(side+'Foot', Quaternion((1,0,0),pitch) @ rest[side+'Foot'].to_quaternion())

def cover_head(side, weight):
    sign = 1 if side == 'Left' else -1
    head = bones['Head'].matrix.translation + bones['Head'].matrix.to_quaternion() @ Vector((0,.09,0))
    wrist = head + Vector((sign*.17,-.025,-.14))
    upper, lower = side+'Arm', side+'ForeArm'
    origin = bones[upper].matrix.translation.copy()
    target = bones[side+'Hand'].matrix.translation.lerp(wrist,weight)
    l1 = (rest[lower].translation-rest[upper].translation).length
    l2 = (rest[side+'Hand'].translation-rest[lower].translation).length
    delta = target-origin
    dist = min(delta.length,(l1+l2)*.998)
    direction = delta.normalized()
    pole = Vector((sign*.8,.15,-.6))
    pole = (pole-direction*pole.dot(direction)).normalized()
    along = (l1*l1-l2*l2+dist*dist)/(2*dist)
    elbow = origin+direction*along+pole*math.sqrt(max(0,l1*l1-along*along))
    aim(upper,elbow-origin)
    aim(lower,target-bones[lower].matrix.translation)
    # Palm and successive claw joints wrap over the crown rather than piercing it.
    if weight > .05:
        for name,direction in [(side+'Hand',(-sign*.55,.15,.82)),(side+'HandIndex1',(-sign*.10,.5,.85)),(side+'HandIndex2',(0,.95,.05)),(side+'HandIndex3',(sign*.1,.5,-.75))]:
            before = bones[name].matrix.to_quaternion()
            aim(name,direction)
            desired = bones[name].matrix.to_quaternion()
            orient(name,before.slerp(desired,weight))

def relaxed_arms(phase=0, run=False):
    for side, sign, shift in [('Left',1,0),('Right',-1,math.pi)]:
        wave = math.cos(phase+shift)
        amount = .55 if run else .30
        aim(side+'Arm',(sign*.20, amount*wave-.05, -.95))
        aim(side+'ForeArm',(sign*.09, amount*.45*wave-(.45 if run else .22), -.90))
        rotate(side+'Hand',(1,0,0), .06*math.sin(phase+shift-.5))

def key(frame):
    for p in rig.pose.bones:
        for prop in ['rotation_quaternion','location','scale']:
            p.keyframe_insert(prop, frame=frame, group=p.name)

def start(name):
    reset()
    action = bpy.data.actions.new('Walker_'+name)
    rig.animation_data.action = action
    return action

def finish(action,end):
    # Samples are already authored at 30/60 Hz; linear interpolation avoids overshoot.
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation = 'LINEAR'
    track = rig.animation_data.nla_tracks.new()
    track.name = action.name
    strip = track.strips.new(action.name,1,action)
    strip.action_frame_start,strip.action_frame_end=1,end
    track.mute=True
    rig.animation_data.action=None

idle=start('Idle')
for frame in range(1,242,2):
    reset()
    phase=(frame-1)/240*math.tau
    rotate('Spine',(1,0,0),.018*math.sin(phase))
    rotate('Spine2',(0,0,1),.012*math.sin(phase))
    relaxed_arms(math.pi/2+.08*math.sin(phase))
    for side in ['Left','Right']:leg(side,ankles[side])
    key(frame)
finish(idle,241)

for name,frames,stride,lift,stance,drop in [('Walk',72,.78,.105,.62,.075),('Run',42,1.20,.20,.42,.19)]:
    action=start(name)
    for frame in range(1,frames+2):
        reset()
        phase=(frame-1)/frames*math.tau
        hips((.022*math.cos(phase),0,-drop+.013*math.cos(2*phase)))
        rotate('Hips',(0,0,1),.035*math.cos(phase))
        rotate('Spine',(1,0,0),.10 if name=='Run' else .025)
        rotate('Spine1',(0,0,1),-.065*math.cos(phase))
        rotate('Spine2',(0,1,0),-.022*math.cos(phase))
        rotate('Head',(0,0,1),.025*math.cos(phase-.25))
        relaxed_arms(phase, name=='Run')
        for side,offset in [('Left',0),('Right',.5)]:
            u=((frame-1)/frames+offset)%1
            target=ankles[side].copy()
            if u<stance:
                target.y+=-stride/2+stride*u/stance
                pitch=.025*math.sin(math.pi*u/stance)
            else:
                swing=(u-stance)/(1-stance)
                target.y+=stride/2-stride*(.5-.5*math.cos(math.pi*swing))
                target.z+=lift*math.sin(math.pi*swing)**1.3
                pitch=-.17*math.sin(math.pi*swing)
            leg(side,target,pitch)
        key(frame)
    finish(action,frames+1)

attack=start('Attack')
# Combat: .38 s windup, .18 s active claw sweep, .72 s recovery.
poses=[
 (1,0,0,None),
 (15,-.09,.015,{'Right':((-.45,.15,-.05),(-.15,-.20,.95)), 'Left':((.20,-.6,-.6),(.15,-.8,-.15))}),
 (24,-.15,.025,{'Right':((-.55,.1,.25),(-.1,-.3,.95)), 'Left':((.2,-.65,-.45),(.1,-.85,.2))}),
 (29,.12,.02,{'Right':((-.1,-.95,.1),(.55,-.8,-.3)), 'Left':((.3,-.7,-.4),(-.15,-.85,-.2))}),
 (35,.18,.015,{'Right':((.35,-.8,-.3),(.5,-.5,-.7)), 'Left':((.05,-.9,.05),(-.35,-.8,-.35))}),
 (49,.08,.01,{'Right':((-.1,-.55,-.7),(-.1,-.35,-.9)), 'Left':((.15,-.5,-.75),(.1,-.4,-.9))}),
 (68,0,0,None),(78,0,0,None)
]
for frame,twist,drop,directions in poses:
    reset()
    hips((0,0,-drop))
    rotate('Spine1',(0,0,1),twist*.55)
    rotate('Spine2',(0,0,1),twist*.45)
    rotate('Head',(0,0,1),-twist*.3)
    relaxed_arms(math.pi/2)
    if directions:
        for side,(upper,fore) in directions.items():
            aim(side+'Arm',upper)
            aim(side+'ForeArm',fore)
    for side in ['Left','Right']:leg(side,ankles[side])
    key(frame)
finish(attack,78)

hit=start('Stagger')
for frame,weight in [(1,0),(7,.3),(17,1),(27,1),(45,.98),(61,1)]:
    reset()
    hips((0,0,-.04*weight))
    rotate('Spine',(1,0,0),.28*weight)
    rotate('Spine1',(1,0,0),.35*weight)
    rotate('Spine2',(1,0,0),.15*weight)
    rotate('Head',(1,0,0),.08*weight)
    relaxed_arms(math.pi/2)
    for side in ['Left','Right']:
        cover_head(side,weight)
        leg(side,ankles[side])
    key(frame)
finish(hit,61)
refine=os.path.join(ROOT,'tools/refine-walker-motion.py')
exec(compile(open(refine,encoding='utf-8').read(),refine,'exec'),{'__file__':refine})
idle=bpy.data.actions['Walker_Idle']
rig.animation_data.action=idle
scene.frame_start,scene.frame_end=1,241
scene.frame_set(1)
out=os.path.join(ROOT,'assets/walker')
os.makedirs(out,exist_ok=True)
# Save only Walker to its own editable project, preserving Keeper's saved project.
keeper=bpy.data.objects.get('FC_Keeper')
if keeper:
    for o in list(keeper.children_recursive)+[keeper]:
        bpy.data.objects.remove(o,do_unlink=True)
for action in list(bpy.data.actions):
    if not action.name.startswith('Walker_') and action.users == 0:
        bpy.data.actions.remove(action)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'walker-rig.blend'))
bpy.ops.object.select_all(action='DESELECT')
for obj in [root]+list(root.children_recursive):
    obj.hide_set(False)
    obj.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=os.path.join(ROOT,'public/assets/models/monsters-optimized/walker.animated.glb'),
    use_selection=True,export_animations=True,export_animation_mode='ACTIONS',
    export_frame_range=False,export_force_sampling=True,export_skins=True,
    export_def_bones=True,export_yup=True)
print('Walker authored and exported:',[a.name for a in bpy.data.actions if a.name.startswith('Walker_')])
