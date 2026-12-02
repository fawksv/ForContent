"""Refine Walker's upper-body motion and author left/right encounter turn clips."""
import bpy,math,os
from mathutils import Vector,Quaternion
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
source=open(os.path.join(ROOT,'tools/animate-walker.py'),encoding='utf-8').read()
# Reuse rig-space pose/IK helpers without changing the already repaired skin weights.
exec(source[source.index('ROOT ='):source.index('def repair_tendrils')]+source[source.index('def reset('):source.index("idle=start('Idle')")])
rig.animation_data.action=None
names={'Walker_Idle','Walker_Walk','Walker_Run','Walker_Attack','Walker_TurnLeft','Walker_TurnRight'}
for track in list(rig.animation_data.nla_tracks):
    if track.name in names:rig.animation_data.nla_tracks.remove(track)
for name in names:
    if bpy.data.actions.get(name):bpy.data.actions.remove(bpy.data.actions[name])

def chest_breath(value):
    bones['Spine2'].scale=(1+.006*value,1+.003*value,1+.009*value)

idle=start('Idle')
for frame in range(1,242):
    reset();phase=(frame-1)/240*math.tau
    rotate('Spine',(1,0,0),.030*math.sin(phase))
    rotate('Spine1',(0,1,0),.012*math.sin(phase-.3))
    rotate('Spine2',(0,0,1),.018*math.sin(phase))
    rotate('Neck',(1,0,0),-.012*math.sin(phase-.2))
    rotate('Head',(0,0,1),-.012*math.sin(phase-.2))
    chest_breath(math.sin(phase))
    relaxed_arms(math.pi/2+.13*math.sin(phase-.25))
    for side in ['Left','Right']:leg(side,ankles[side])
    key(frame)
finish(idle,241)

for name,frames,stride,lift,stance,drop in [('Walk',72,.78,.105,.62,.08),('Run',42,1.20,.20,.42,.19)]:
    action=start(name);running=name=='Run'
    for frame in range(1,frames+2):
        reset();phase=(frame-1)/frames*math.tau
        hips((.032*math.cos(phase),.010*math.sin(2*phase),-drop+.018*math.cos(2*phase)))
        rotate('Hips',(0,0,1),(.07 if running else .055)*math.cos(phase))
        rotate('Hips',(0,1,0),.028*math.sin(phase))
        rotate('Spine',(1,0,0),(.12 if running else .045)+(.035 if running else .022)*math.sin(2*phase-.2))
        rotate('Spine',(0,1,0),.040*math.sin(phase-.15))
        rotate('Spine1',(0,0,1),-(.14 if running else .11)*math.cos(phase-.12))
        rotate('Spine1',(1,0,0),(.045 if running else .015)+.018*math.sin(2*phase-.45))
        rotate('Spine2',(0,0,1),-(.12 if running else .070)*math.cos(phase-.32))
        rotate('Spine2',(0,1,0),-.030*math.sin(phase-.3))
        rotate('Neck',(0,0,1),(.065 if running else .035)*math.cos(phase-.4))
        rotate('Head',(0,0,1),(.070 if running else .040)*math.cos(phase-.55))
        rotate('Head',(1,0,0),-.025*math.sin(2*phase-.5))
        chest_breath(.6*math.sin(2*phase-.2))
        for side,sign,shift in [('Left',1,0),('Right',-1,math.pi)]:
            rotate(side+'Shoulder',(0,1,0),sign*.035*math.sin(phase+shift-.2))
            rotate(side+'Shoulder',(1,0,0),.025*math.sin(phase+shift-.4))
        relaxed_arms(phase-.10,running)
        for side,offset in [('Left',0),('Right',.5)]:
            u=((frame-1)/frames+offset)%1;target=ankles[side].copy()
            if u<stance:
                target.y+=-stride/2+stride*u/stance;pitch=.025*math.sin(math.pi*u/stance)
            else:
                swing=(u-stance)/(1-stance)
                target.y+=stride/2-stride*(.5-.5*math.cos(math.pi*swing))
                target.z+=lift*math.sin(math.pi*swing)**1.3;pitch=-.17*math.sin(math.pi*swing)
            leg(side,target,pitch)
        key(frame)
    finish(action,frames+1)

def sample(keys,frame):
    for (a,va),(b,vb) in zip(keys,keys[1:]):
        if frame<=b:
            t=max(0,min(1,(frame-a)/(b-a)));t=t*t*(3-2*t)
            return [x+(y-x)*t for x,y in zip(va,vb)]
    return keys[-1][1]

attack=start('Attack')
body=[(1,[0,0,0,0]),(15,[-.16,-.055,-.015,.015]),(24,[-.24,-.065,-.020,.025]),(29,[.18,.13,.04,.035]),(35,[.28,.18,.05,.030]),(49,[.11,.065,.015,.012]),(68,[-.015,-.012,0,0]),(78,[0,0,0,0])]
# Reuse the existing recognizable claw trajectories, then add distributed effort.
old_poses=[
 (1,None),
 (15,{'Right':((-.45,.15,-.05),(-.15,-.20,.95)),'Left':((.20,-.6,-.6),(.15,-.8,-.15))}),
 (24,{'Right':((-.55,.1,.25),(-.1,-.3,.95)),'Left':((.2,-.65,-.45),(.1,-.85,.2))}),
 (29,{'Right':((-.1,-.95,.1),(.55,-.8,-.3)),'Left':((.3,-.7,-.4),(-.15,-.85,-.2))}),
 (35,{'Right':((.35,-.8,-.3),(.5,-.5,-.7)),'Left':((.05,-.9,.05),(-.35,-.8,-.35))}),
 (49,{'Right':((-.1,-.55,-.7),(-.1,-.35,-.9)),'Left':((.15,-.5,-.75),(.1,-.4,-.9))}),
 (68,None),(78,None)]
reset();relaxed_arms(math.pi/2)
arm_keys={}
for side in ['Left','Right']:
    for index,part in enumerate(['Arm','ForeArm']):
        name=side+part;q=bones[name].matrix.to_quaternion();neutral=q@Vector((0,1,0))
        arm_keys[name]=[(f,list(Vector(p[side][index]).normalized() if p else neutral)) for f,p in old_poses]
for frame in range(1,79):
    reset();twist,pitch,forward,drop=sample(body,frame)
    hips((twist*.025,-forward,-drop))
    rotate('Hips',(0,0,1),twist*.12)
    rotate('Spine',(1,0,0),pitch*.65)
    rotate('Spine1',(0,0,1),twist*.55)
    rotate('Spine1',(1,0,0),pitch*.35)
    rotate('Spine2',(0,0,1),twist*.45)
    rotate('Neck',(0,0,1),-twist*.18)
    rotate('Head',(0,0,1),-twist*.23)
    for name,keys in arm_keys.items():aim(name,sample(keys,frame))
    rotate('RightHand',(1,0,0),.07*math.sin((frame-1)/77*math.pi))
    for side in ['Left','Right']:leg(side,ankles[side])
    key(frame)
finish(attack,78)

root_bone=next(n for n,p in bones.items() if p.parent is None)
def smooth(a,b,t):
    t=max(0,min(1,(t-a)/(b-a)));return t*t*(3-2*t)
for name,sign in [('TurnRight',1),('TurnLeft',-1)]:
    action=start(name)
    for frame in range(1,110):
        reset();t=(frame-1)/108;u=min(t*3,2.999999);stage=int(u);step=u-stage
        ease=smooth(.12,.88,step)
        heading=[0,.42,.90][stage]+([.42,.90,1][stage]-[0,.42,.90][stage])*ease
        energy=math.sin(math.pi*t)
        hips((sign*.028*math.sin(3*math.pi*t),0,-.065*energy))
        rotate('Hips',(0,1,0),sign*.025*math.sin(3*math.pi*t))
        rotate('Spine',(1,0,0),.055*energy)
        rotate('Spine1',(0,0,1),sign*.11*math.sin(math.pi*t+.15)*energy)
        rotate('Spine2',(0,0,1),sign*.13*math.sin(math.pi*t+.45)*energy)
        rotate('Neck',(0,0,1),sign*.15*math.sin(math.pi*min(1,t*1.5))*energy)
        rotate('Head',(0,0,1),sign*.23*math.sin(math.pi*min(1,t*1.7))*energy)
        relaxed_arms(math.pi/2+.22*math.sin(math.pi*t))
        leading='Right' if sign>0 else 'Left'
        for side in ['Left','Right']:
            target=ankles[side].copy()
            if (stage in [0,2] and side==leading) or (stage==1 and side!=leading):target.z+=.075*math.sin(math.pi*ease)
            leg(side,target)
        # Preview yaw is baked; game strips this channel and uses angle-aware foot IK.
        rotate(root_bone,(0,0,1),sign*math.pi*heading)
        key(frame)
    finish(action,109)
rig.animation_data.action=idle
scene.frame_start,scene.frame_end=1,241
scene.frame_set(1)
print('Walker refined: breathing, shoulder/hip counter-motion, weighted claw attack, two turn clips')
