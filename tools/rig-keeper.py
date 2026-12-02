"""Run in Blender after importing keeper.game.glb. Metres, Blender Z up/-Y forward."""
import bpy
import math
import os
from mathutils import Vector, Quaternion
from mathutils.kdtree import KDTree
from collections import defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
mesh = bpy.data.objects['Object_10']
if bpy.data.objects.get('KeeperRig'):
    raise RuntimeError('KeeperRig already exists; use the saved project to edit it.')
bpy.ops.object.select_all(action='DESELECT')
data = bpy.data.armatures.new('KeeperSkeleton')
rig = bpy.data.objects.new('KeeperRig', data)
bpy.context.collection.objects.link(rig)
rig.parent = bpy.data.objects['Body']
rig.show_in_front = True
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')

def bone(name, head, tail, parent=None):
    b = data.edit_bones.new(name)
    b.head, b.tail = head, tail
    if parent:
        b.parent = data.edit_bones[parent]
    return b

bone('Root', (0, 0, 0), (0, 0, .2))
bone('Pelvis', (0, .08, .9), (0, .08, 1.1), 'Root')
bone('Spine', (0, .08, 1.1), (0, .08, 1.45), 'Pelvis')
bone('Chest', (0, .08, 1.45), (0, .08, 1.85), 'Spine')
for side, s in [('Left', 1), ('Right', -1)]:
    bone(side+'Clavicle', (s*.06, .08, 1.7), (s*.245, .08, 1.68), 'Chest')
    bone(side+'Arm', (s*.245, .08, 1.68), (s*.33, .065, 1.36), side+'Clavicle')
    bone(side+'ForeArm', (s*.33, .065, 1.36), (s*.407, -.025, 1.01), side+'Arm')
    bone(side+'Hand', (s*.407, -.025, 1.01), (s*.416, -.125, .76), side+'ForeArm')
    bone(side+'Claw', (s*.416, -.125, .76), (s*.36, -.32, .15), side+'Hand')
    bone(side+'Thigh', (s*.13, .08, .95), (s*.14, .19, .55), 'Pelvis')
    bone(side+'Shin', (s*.14, .19, .55), (s*.14, .08, .12), side+'Thigh')
    bone(side+'Foot', (s*.14, .08, .12), (s*.14, -.12, .04), side+'Shin')
bpy.ops.object.mode_set(mode='OBJECT')

def smooth(lo, hi, v):
    t = max(0, min(1, (v-lo)/(hi-lo)))
    return t*t*(3-2*t)

# Classify disconnected anatomical regions below the armpits. Weld only in the
# classification graph: exported geometry, UV seams and materials stay untouched.
verts = mesh.data.vertices
parents = list(range(len(verts)))
tree = KDTree(len(verts))
for v in verts:
    tree.insert(v.co, v.index)
tree.balance()
def find(i):
    while parents[i] != i:
        parents[i] = parents[parents[i]]
        i = parents[i]
    return i
def union(i, j):
    a, b = find(i), find(j)
    if a != b:
        parents[a] = b
for edge in mesh.data.edges:
    i, j = edge.vertices
    if verts[i].co.z < 1.48 and verts[j].co.z < 1.48:
        union(i, j)
for v in verts:
    if v.co.z < 1.48:
        for _, j, _ in tree.find_range(v.co, .003):
            if verts[j].co.z < 1.48:
                union(v.index, j)
regions = defaultdict(list)
for v in verts:
    if v.co.z < 1.48:
        regions[find(v.index)].append(v.index)
labels = {}
for ids in regions.values():
    center_x = sum(verts[i].co.x for i in ids)/len(ids)
    for i in ids:
        labels[i] = abs(center_x) > .29

groups = {b.name: mesh.vertex_groups.new(name=b.name) for b in data.bones}
for v in mesh.data.vertices:
    x, y, z = v.co
    s = 'Left' if x >= 0 else 'Right'
    ax = abs(x)
    # Below the armpit there is an actual air gap. Above it, blend across the deltoid.
    arm = smooth(.17, .30, ax)
    if v.index in labels:
        blend = smooth(1.35, 1.48, z)
        arm = float(labels[v.index])*(1-blend)+arm*blend
    if z > 1.8:
        arm *= 1-smooth(1.8, 1.87, z)
    w = {}
    def add(name, value):
        if value > 1e-6:
            w[name] = w.get(name, 0)+value
    # Hand/blade ownership follows anatomy, never nearest-leg distance.
    elbow = smooth(1.29, 1.43, z)
    wrist = smooth(.96, 1.06, z)
    claw = 1-smooth(.73, .83, z)
    add(s+'Arm', arm*elbow)
    add(s+'ForeArm', arm*(1-elbow)*wrist)
    add(s+'Hand', arm*(1-elbow)*(1-wrist)*(1-claw))
    add(s+'Claw', arm*(1-elbow)*(1-wrist)*claw)
    body = 1-arm
    if z >= 1.05:
        chest = smooth(1.28, 1.53, z)
        pelvis = 1-smooth(1.05, 1.22, z)
        add('Chest', body*chest)
        add('Spine', body*(1-chest)*(1-pelvis))
        add('Pelvis', body*(1-chest)*pelvis)
    else:
        pelvis = smooth(.85, 1.04, z)
        knee = smooth(.47, .62, z)
        foot = 1-smooth(.10, .19, z)
        add('Pelvis', body*pelvis)
        add(s+'Thigh', body*(1-pelvis)*knee)
        add(s+'Shin', body*(1-pelvis)*(1-knee)*(1-foot))
        add(s+'Foot', body*(1-pelvis)*(1-knee)*foot)
    total = sum(w.values())
    for name, value in w.items():
        groups[name].add([v.index], value/total, 'REPLACE')
mod = mesh.modifiers.new('Keeper skeletal deformation', 'ARMATURE')
mod.object = rig
mod.use_deform_preserve_volume = False  # Match the game's glTF linear skinning.
mesh.parent = rig

scene = bpy.context.scene
scene.render.fps = 60
rig.animation_data_create()

def reset():
    for p in rig.pose.bones:
        p.rotation_mode = 'QUATERNION'
        p.rotation_quaternion = Quaternion()
        p.location = (0, 0, 0)
        p.scale = (1, 1, 1)

def aim(name, direction):
    p = rig.pose.bones[name]
    bpy.context.view_layer.update()
    current = p.matrix.to_quaternion()
    delta = (current @ Vector((0, 1, 0))).rotation_difference(Vector(direction).normalized())
    desired = (delta @ current).to_matrix().to_4x4()
    desired.translation = p.matrix.translation
    p.matrix = desired
    bpy.context.view_layer.update()

def key(frame):
    for p in rig.pose.bones:
        p.keyframe_insert('rotation_quaternion', frame=frame, group=p.name)
        p.keyframe_insert('location', frame=frame, group=p.name)
        p.keyframe_insert('scale', frame=frame, group=p.name)

def start(name):
    reset()
    action = bpy.data.actions.new(name)
    rig.animation_data.action = action
    return action

def stash(action, end):
    track = rig.animation_data.nla_tracks.new()
    track.name = action.name
    strip = track.strips.new(action.name, 1, action)
    strip.action_frame_start, strip.action_frame_end = 1, end
    track.mute = True
    rig.animation_data.action = None

idle = start('Idle')
for frame in range(1, 242, 4):
    reset()
    breath = math.sin((frame-1)/240*math.tau)
    rig.pose.bones['Chest'].scale = (1+.006*breath, 1+.003*breath, 1+.009*breath)
    key(frame)
reset(); key(241)
stash(idle, 241)

# Keep the refined animation authoring in one reusable source.
refine = os.path.join(ROOT, 'tools/refine-keeper-motion.py')
exec(compile(open(refine, encoding='utf-8').read(), refine, 'exec'), {'__file__': refine})
attack = bpy.data.actions['Attack']
reset()
rig.animation_data.action = attack
scene.frame_start, scene.frame_end = 1, 208
scene.frame_set(1)
os.makedirs(os.path.join(ROOT, 'assets/keeper'), exist_ok=True)
project = os.path.join(ROOT, 'assets/keeper/keeper-rig.blend')
bpy.ops.wm.save_as_mainfile(filepath=project)
print('SAVED', project, 'bones', len(data.bones), 'vertices', len(mesh.data.vertices))
