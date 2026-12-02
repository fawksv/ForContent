"""Refine only Walker_Run in the existing rig; preserve all other actions and mesh weights."""
import bpy, os, math
from mathutils import Vector, Quaternion
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
source=open(os.path.join(ROOT,'tools/animate-walker.py'),encoding='utf-8').read()
exec(source[source.index('ROOT ='):source.index('def repair_tendrils')]+source[source.index('def reset('):source.index("idle=start('Idle')")])
rig.animation_data.action=None
for track in list(rig.animation_data.nla_tracks):
    if track.name=='Walker_Run':rig.animation_data.nla_tracks.remove(track)
if bpy.data.actions.get('Walker_Run'):bpy.data.actions.remove(bpy.data.actions['Walker_Run'])
refine=open(os.path.join(ROOT,'tools/refine-walker-motion.py'),encoding='utf-8').read()
gait=refine[refine.index('def chest_breath'):refine.index("idle=start('Idle')",refine.index('def chest_breath'))]+refine[refine.index('for name,frames,stride'):refine.index('def sample(')]
# A taller pelvis and low heel recovery remove the former squat/high-knee silhouette.
# Keep gait cycle duration and all gameplay movement speeds unchanged.
gait=gait.replace("[('Walk',72,.78,.105,.62,.08),('Run',42,1.20,.20,.42,.19)]","[('Run',42,1.24,.115,.42,.055)]")
gait=gait.replace('(.12 if running else .045)','(.085 if running else .045)')
exec(gait)
print('FC24 changed only Walker_Run: pelvis drop .19 -> .055; foot lift .20 -> .115')
exec(compile(open(os.path.join(ROOT,'tools/export-walker.py'),encoding='utf-8').read(),os.path.join(ROOT,'tools/export-walker.py'),'exec'))
