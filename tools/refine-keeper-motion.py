"""Refine the saved Keeper rig: weighted slash, small recoverable step, bent flinch."""
import bpy
import math
from mathutils import Vector, Quaternion

rig=bpy.data.objects['KeeperRig']
scene=bpy.context.scene
scene.render.fps=60
rest={p.name:p.bone.matrix_local.copy() for p in rig.pose.bones}
ankles={side:rest[side+'Foot'].translation.copy() for side in ['Left','Right']}
rig.animation_data.action=None
for track in list(rig.animation_data.nla_tracks):
    if track.name in ['Attack','Stagger']:
        rig.animation_data.nla_tracks.remove(track)
for name in ['Attack','Stagger']:
    if bpy.data.actions.get(name):
        bpy.data.actions.remove(bpy.data.actions[name])

def reset():
    for p in rig.pose.bones:
        p.rotation_mode='QUATERNION'
        p.rotation_quaternion=Quaternion()
        p.location=(0,0,0)
        p.scale=(1,1,1)
    bpy.context.view_layer.update()

def orient(name,q):
    p=rig.pose.bones[name]
    m=q.to_matrix().to_4x4()
    m.translation=p.matrix.translation
    p.matrix=m
    bpy.context.view_layer.update()

def aim(name,direction):
    p=rig.pose.bones[name]
    q=p.matrix.to_quaternion()
    delta=(q@Vector((0,1,0))).rotation_difference(Vector(direction).normalized())
    orient(name,delta@q)

def leg(side,target,pitch=0):
    upper,lower=side+'Thigh',side+'Shin'
    origin=rig.pose.bones[upper].matrix.translation.copy()
    l1=(rest[lower].translation-rest[upper].translation).length
    l2=(rest[side+'Foot'].translation-rest[lower].translation).length
    delta=target-origin
    distance=min(delta.length,(l1+l2)*.998)
    direction=delta.normalized()
    pole=Vector((.08 if side=='Left' else -.08,1,0))
    pole=(pole-direction*pole.dot(direction)).normalized()
    along=(l1*l1-l2*l2+distance*distance)/(2*distance)
    knee=origin+direction*along+pole*math.sqrt(max(0,l1*l1-along*along))
    aim(upper,knee-origin)
    aim(lower,target-rig.pose.bones[lower].matrix.translation)
    orient(side+'Foot',Quaternion((1,0,0),pitch)@rest[side+'Foot'].to_quaternion())

def key(frame):
    for p in rig.pose.bones:
        for prop in ['rotation_quaternion','location','scale']:
            p.keyframe_insert(prop,frame=frame,group=p.name)

def finish(action,end):
    for layer in action.layers:
        for strip in layer.strips:
            for bag in strip.channelbags:
                for fc in bag.fcurves:
                    for k in fc.keyframe_points:
                        k.interpolation='LINEAR'
    track=rig.animation_data.nla_tracks.new()
    track.name=action.name
    strip=track.strips.new(action.name,1,action)
    strip.action_frame_start,strip.action_frame_end=1,end
    track.mute=True
    rig.animation_data.action=None

def sample(keys,frame):
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if frame<=b:
            t=max(0,min(1,(frame-a)/(b-a)))
            t=t*t*(3-2*t)
            return [x+(y-x)*t for x,y in zip(va,vb)]
    return keys[-1][1]

# Columns: pelvis forward/down/side, lumbar pitch, chest pitch/twist, step/lift.
body=[
 (1,[0,0,0,0,0,0,0,0]),
 (31,[-.025,.012,-.008,-.04,-.03,-.04,0,0]),
 (55,[-.005,.018,-.006,-.065,-.045,-.07,.045,.040]),
 (67,[.020,.022,.005,-.035,-.020,-.08,.135,.025]),
 (75,[.055,.028,.012,.080,.100,.070,.180,0]),
 (84,[.070,.030,.015,.120,.120,.120,.180,0]),
 (104,[.045,.018,.008,.040,.025,.045,.180,0]),
 (132,[.015,.012,-.004,-.025,-.025,-.025,.080,.045]),
 (163,[0,0,0,.015,.010,.010,0,0]),
 (190,[0,0,0,-.006,-.004,-.004,0,0]),
 (208,[0,0,0,0,0,0,0,0])
]
arm_poses=[
 (1,None),
 (31,{'Left':((.65,-.30,-.25),(.38,-.65,.3)),'Right':((-.5,-.2,-.25),(-.5,-.6,.35))}),
 (67,{'Left':((.8,.15,.25),(.25,-.3,.9)),'Right':((-.75,.15,.18),(-.3,-.25,.9))}),
 (75,{'Left':((.25,-.8,.2),(-.45,-.85,-.35)),'Right':((-.5,-.65,.25),(.2,-.9,-.15))}),
 (84,{'Left':((-.25,-.8,-.1),(-.45,-.6,-.6)),'Right':((.2,-.8,-.12),(.45,-.65,-.6))}),
 (104,{'Left':((.1,-.75,-.3),(.25,-.4,-.8)),'Right':((-.1,-.75,-.3),(-.25,-.4,-.8))}),
 (163,None),(208,None)
]
arm_keys={}
for side in ['Left','Right']:
    for index,part in enumerate(['Arm','ForeArm']):
        name=side+part
        neutral=rig.data.bones[name].tail_local-rig.data.bones[name].head_local
        arm_keys[name]=[(f,list(Vector(p[side][index]).normalized() if p else neutral.normalized())) for f,p in arm_poses]

attack=bpy.data.actions.new('Attack')
rig.animation_data.action=attack
for frame in range(1,209):
    reset()
    forward,drop,side,pitch,chest,twist,step,lift=sample(body,frame)
    pelvis=rig.pose.bones['Pelvis']
    m=pelvis.matrix.copy();m.translation+=Vector((side,-forward,-drop));pelvis.matrix=m
    rig.pose.bones['Spine'].rotation_quaternion=Quaternion((1,0,0),pitch)
    rig.pose.bones['Chest'].rotation_quaternion=Quaternion((1,0,0),chest)@Quaternion((0,0,1),twist)
    bpy.context.view_layer.update()
    for name,keys in arm_keys.items():
        aim(name,sample(keys,frame))
    for side in ['Left','Right']:
        target=ankles[side].copy()
        if side=='Left':
            target.y-=step;target.z+=lift
        leg(side,target,-lift*.9 if side=='Left' else 0)
    key(frame)
finish(attack,208)

# Flinch folds through the waist, while the arms remain in world-space gravity.
hit=bpy.data.actions.new('Stagger')
rig.animation_data.action=hit
fold=[(1,[0,0]),(7,[.30,0]),(19,[1,.025]),(29,[1.06,-.015]),(47,[.98,.008]),(73,[1,0])]
for frame in range(1,74):
    reset()
    weight,sway=sample(fold,frame)
    p=rig.pose.bones['Pelvis'];m=p.matrix.copy();m.translation+=Vector((0,.035*weight,-.025*weight));p.matrix=m
    rig.pose.bones['Spine'].rotation_quaternion=Quaternion((1,0,0),.40*weight)
    rig.pose.bones['Chest'].rotation_quaternion=Quaternion((1,0,0),.29*weight)
    bpy.context.view_layer.update()
    for side,sign in [('Left',1),('Right',-1)]:
        for name,direction in [(side+'Arm',(sign*.08,.04+sway,-1)),(side+'ForeArm',(sign*.035,-.33+sway,-1))]:
            neutral=rig.data.bones[name].tail_local-rig.data.bones[name].head_local
            aim(name,neutral.normalized().lerp(Vector(direction).normalized(),min(1,weight)))
        leg(side,ankles[side])
    key(frame)
finish(hit,73)
rig.animation_data.action=attack
scene.frame_start,scene.frame_end=1,208
scene.frame_set(1)
print('Keeper refined: torso follow-through, 18 cm left step and return; forward fold with hanging arms')
