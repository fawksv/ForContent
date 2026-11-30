import * as THREE from 'three';

export const ANIM_ROLES = ['idle', 'patrol', 'chase', 'attack', 'hit', 'death'];

const ROLE_PATTERNS = {
 idle: /idle|wait|stand|breath/i,
 patrol: /walk|patrol|search/i,
 chase: /run|chase|sprint/i,
 attack: /attack|windup|strike|slash|swipe/i,
 hit: /hit|hurt|stagger|impact|react|flinch/i,
 death: /death|die|dead/i
};

const LOCOMOTION = new Set(['Patrol', 'Search', 'Approach', 'InspectHidingSpot', 'PortalTraversal']);
const ATTACK = new Set(['AttackWindup', 'Attack', 'AttackRecovery']);

export function roleFromClipName(name) {
 for (const role of ANIM_ROLES) if (ROLE_PATTERNS[role].test(name || '')) return role;
 return null;
}

export function inspectMonsterRig(gltf, visual = gltf?.scene) {
 let skinnedMesh = false, skeleton = false, bones = 0;
 visual?.traverse(o => {
  if (o.isSkinnedMesh) {
   skinnedMesh = true;
   if (o.skeleton?.bones) { skeleton = true; bones = Math.max(bones, o.skeleton.bones.length); }
  }
 });
 const clips = (gltf?.animations || []).map(c => ({ name: c.name, duration: c.duration, tracks: c.tracks.length }));
 const mode = clips.length ? 'skeletal' : (skinnedMesh || skeleton) ? 'procedural-skinned' : 'procedural-static';
 return { skinnedMesh, skeleton, bones, clips, mode };
}

export function logicalRole(state, moving) {
 if (state === 'Stagger') return 'hit';
 if (ATTACK.has(state)) return 'attack';
 if (state === 'Dead' || state === 'Death') return 'death';
 if (state === 'Chase' || state === 'Flee' || (state === 'Relocate' && moving)) return 'chase';
 if (moving && LOCOMOTION.has(state)) return 'patrol';
 return 'idle';
}

export function missingRoles(actions) {
 return ANIM_ROLES.filter(role => !actions?.[role]);
}

function lockRootMotion(clip) {
 for (const track of clip.tracks) {
  if (!/(rootJoint|Hips).*\.position$/.test(track.name)) continue;
  for (let i = 0; i < track.values.length; i += 3) {
   track.values[i] = track.values[0];
   track.values[i + 2] = track.values[2];
  }
 }
 return clip;
}

export function attachMonsterAnimation(e, gltf, visual) {
 const catalog = inspectMonsterRig(gltf, visual);
 const fade = e.cfg?.animFade ?? 0;
 e.anim = { catalog, mixer: null, actions: {}, role: null, fade, missing: [...ANIM_ROLES] };
 if (!gltf?.animations?.length) return e.anim;
 e.mixer = new THREE.AnimationMixer(visual);
 e.anim.mixer = e.mixer;
 const aliases = e.cfg?.clips || {};
 const assigned = {};
 for (const source of gltf.animations) {
  const mapped = Object.entries(aliases).find(([, name]) => name === source.name)?.[0];
  const role = mapped || roleFromClipName(source.name);
  if (!role || assigned[role]) continue;
  const action = e.mixer.clipAction(lockRootMotion(source.clone()));
  action.enabled = false;
  action.setEffectiveWeight(0);
  assigned[role] = action;
 }
 e.anim.actions = assigned;
 e.anim.missing = missingRoles(assigned);
 e.run = assigned.chase || null;
 return e.anim;
}

export function setAnimRole(e, role) {
 if (!e.anim || e.anim.role === role) return;
 const actions = e.anim.actions;
 const next = actions[role];
 const prev = actions[e.anim.role];
 e.anim.role = role;
 if (next && next === prev) return;
 const fade = e.anim.fade ?? e.cfg?.animFade ?? 0;
 if (next) {
  next.enabled = true;
  if (fade > 0) {
   next.reset().setEffectiveWeight(1).play();
   if (prev?.isRunning()) prev.crossFadeTo(next, fade, false);
   else next.fadeIn(fade);
  } else if (!next.isRunning()) {
   next.reset().setEffectiveWeight(1).play();
   if (prev) { prev.setEffectiveWeight(0); prev.enabled = false; }
  }
 } else if (prev) {
  if (fade > 0 && prev.isRunning()) prev.fadeOut(fade);
  else { prev.setEffectiveWeight(0); prev.enabled = false; }
 }
}

export function updateMonsterAnimation(e, dt, speed, clock, moving) {
 const role = logicalRole(e.state, moving);
 setAnimRole(e, role);
 const chase = e.anim?.actions?.chase;
 if (chase) chase.timeScale = role === 'chase' && moving ? Math.min(1.6, Math.max(.35, speed / 2)) : 1;
 e.mixer?.update(dt);
 if (!e.visual) return;
 const action = e.anim?.actions?.[role];
 const playing = !!(action && action.enabled && action.getEffectiveWeight() > .05);
 if (playing) {
  e.visual.position.y = THREE.MathUtils.damp(e.visual.position.y, 0, 12, dt);
  e.visual.rotation.x = THREE.MathUtils.damp(e.visual.rotation.x, 0, 12, dt);
  e.visual.rotation.z = THREE.MathUtils.damp(e.visual.rotation.z, 0, 12, dt);
  return;
 }
 if (moving) e.gait = (e.gait || 0) + Math.min(12, Math.max(6, speed * 3)) * dt;
 e.visual.position.y = moving ? Math.sin(e.gait || 0) * .025 : Math.sin(clock * 1.5) * .006;
 e.visual.rotation.z = e.state === 'Stagger' ? .15 : 0;
 e.visual.rotation.x = e.state === 'AttackWindup' ? -.18 : e.state === 'Attack' ? .3 : 0;
 if (e.mixer && e.anim?.actions?.chase) return;
 for (const bone of e.bones || []) {
  const left = /Left/.test(bone.node.name), arm = /Arm/.test(bone.node.name);
  const swing = moving ? Math.sin(e.gait || 0) * (left ? 1 : -1) * .35 : 0;
  const attack = ['AttackWindup', 'Attack'].includes(e.state) ? (e.state === 'Attack' ? -1.2 : -.7) : 0;
  bone.node.quaternion.copy(bone.base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(arm ? attack + swing : swing, 0, 0)));
 }
}
