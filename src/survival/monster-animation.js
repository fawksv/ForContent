import * as THREE from 'three';
import {applyWalkerTurn} from './walker-turn.js';

export const ANIM_ROLES = ['idle', 'patrol', 'chase', 'attack', 'hit', 'death'];

const ROLE_PATTERNS = {
 idle: /idle|wait|stand|breath/i,
 patrol: /walk|patrol|search/i,
 chase: /run|chase|sprint/i,
 attack: /attack|windup|strike|slash|swipe/i,
 hit: /hit|hurt|stagger|impact|react|flinch/i,
 death: /death|die|dead/i
};

const LOCOMOTION = new Set(['Patrol', 'Search', 'Approach', 'InspectRoom', 'InspectHidingSpot', 'PortalTraversal']);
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

function lockRootMotion(clip, inPlace = false) {
 for (const track of clip.tracks) {
  if (!/(rootJoint|Hips).*\.position$/.test(track.name)) continue;
  if (inPlace && /Hips/.test(track.name)) continue;
  for (let i = 0; i < track.values.length; i += 3) {
   track.values[i] = track.values[0];
   track.values[i + 2] = track.values[2];
  }
 }
 return clip;
}

export function attachMonsterAnimation(e, gltf, visual) {
 if (e.type === 'walker') {
  const bones=[];visual.traverse(o=>{if(o.isBone)bones.push(o);});
  e.attackRest=bones.map(node=>({node,quaternion:node.quaternion.clone()}));
  e.attackArms=['Left','Right'].map(side=>({side:side==='Left'?1:-1,
   upper:bones.find(b=>b.name.includes(side+'Arm')),
   fore:bones.find(b=>b.name.includes(side+'ForeArm')),
   hand:bones.find(b=>b.name.includes(side+'Hand')&&!b.name.includes('Index'))}));
 }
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
  const clip=lockRootMotion(source.clone(),e.cfg?.inPlaceAnimations);
  // The encounter steers an arbitrary angle; root yaw is applied by its footwork.
  if(role.startsWith('turn'))clip.tracks=clip.tracks.filter(t=>!/rootJoint.*\.quaternion$/.test(t.name));
  const action = e.mixer.clipAction(clip);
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

function updateAuthoredAnimation(e, dt, speed, clock, moving) {
 const role = e.turnPose?(e.turnPose.angle>=0?'turnRight':'turnLeft'):logicalRole(e.state, moving), anim = e.anim;
 const action = anim?.actions?.[role];
 // An attack is one authored windup/swipe/recovery, sampled from combat time.
 // A flinch plays once and holds its last tense pose until gameplay releases it.
 if (anim && (anim.role !== role || (e.state === 'AttackWindup' && anim.authoredState !== 'AttackWindup' && anim.authoredState !== 'Attack'))) {
  const prev = anim.actions[anim.role];
  const gaitChange = ['patrol','chase'].includes(anim.role) && ['patrol','chase'].includes(role);
  const phase = gaitChange && prev ? (prev.time/prev.getClip().duration)%1 : 0;
  const fade = anim.role === 'hit' ? .30 : .12;
  for (const other of Object.values(anim.actions)) if (other !== action) other.fadeOut(fade);
  anim.role = role;
  if (action) {
   action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);
   const once = role === 'attack' || role === 'hit' || role === 'death' || role.startsWith('turn');
   action.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
   action.clampWhenFinished = once;
   action.fadeIn(fade).play();
   if (gaitChange) action.time = phase*action.getClip().duration;
  }
 }
 if (action && (role === 'patrol' || role === 'chase')) {
  const authoredSpeed = role === 'chase' ? e.cfg.chaseSpeed : e.cfg.speed;
  action.setEffectiveTimeScale(THREE.MathUtils.clamp(speed/(authoredSpeed || 1),.15,2));
 }
 if (action && role === 'attack') {
  const {windup,active,recovery} = e.cfg;
  const total = windup+active+recovery;
  const elapsed = e.state === 'AttackWindup' ? windup-e.timer : e.state === 'Attack' ? windup+active-e.timer : total-e.timer;
  action.paused = true;
  action.time = THREE.MathUtils.clamp(elapsed/total,0,1)*action.getClip().duration;
 }
 if(action&&e.turnPose){action.paused=true;action.time=THREE.MathUtils.clamp(e.turnPose.progress,0,1)*action.getClip().duration;}
 if (anim) anim.authoredState = e.state;
 e.mixer?.update(dt);
 if(e.grabPose)applyGrabArms(e);
 if(e.turnPose)applyWalkerTurn(e);
 if (e.visual) {
  e.visual.rotation.set(0,0,0);
  e.visual.position.y = action ? 0 : Math.sin(clock*1.5)*.006;
 }
}

function applyGrabArms(e){
 const phase=e.grabPose.phase,holding=['grab','slam','throw'].includes(phase),weight=holding?1:phase==='open'?.5:0;
 if(!weight)return;
 for(const chain of e.attackArms||[]){
  for(const [node,child,direction]of [[chain.upper,chain.fore,new THREE.Vector3(chain.side*.15,.08,1)],[chain.fore,chain.hand,new THREE.Vector3(-chain.side*.1,.18,1)]]){
   if(!node||!child)continue;e.visual.updateWorldMatrix(true,true);const origin=node.getWorldPosition(new THREE.Vector3()),current=child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize(),target=direction.transformDirection(e.visual.matrixWorld),world=node.getWorldQuaternion(new THREE.Quaternion()),desired=node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(new THREE.Quaternion().setFromUnitVectors(current,target).multiply(world));node.quaternion.slerp(desired,weight);
  }
 }
}

function updateHuggerAnimation(e,dt,speed,moving){
 const anim=e.anim;
 const role=e.dismount?'drop':e.state==='Attached'?'attached':(moving&&['Flee','Relocate','Approach'].includes(e.state))?'chase':'idle';
 const action=anim?.actions?.[role];
 if(anim&&anim.role!==role){
  const fade=role==='drop'?.08:.15;
  for(const other of Object.values(anim.actions))if(other!==action)other.fadeOut(fade);
  anim.role=role;
  if(action){action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1);action.setLoop(role==='drop'?THREE.LoopOnce:THREE.LoopRepeat,Infinity);action.clampWhenFinished=role==='drop';action.fadeIn(fade).play();}
 }
 if(action&&role==='chase')action.setEffectiveTimeScale(THREE.MathUtils.clamp(speed/(e.cfg.authoredRunSpeed||e.cfg.speed),.15,2.3));
 if(action&&e.dismount){action.paused=true;action.time=THREE.MathUtils.clamp(e.dismount.time/e.dismount.duration,0,1)*action.getClip().duration;}
 e.mixer?.update(dt);
 if(e.visual){e.visual.rotation.set(0,0,0);e.visual.position.y=0;}
}

export function updateMonsterAnimation(e, dt, speed, clock, moving) {
 if(e.type==='hugger'&&e.cfg.authoredHugger){updateHuggerAnimation(e,dt,speed,moving);return;}
 if (e.type === 'keeper' || (e.type === 'walker' && e.anim?.actions?.patrol && e.anim?.actions?.attack)) {
  updateAuthoredAnimation(e,dt,speed,clock,moving);
  return;
 }
 // Remove last frame's additive pose before sampling the skeletal animation.
 if (e.attackPose) {
  for (const {node,quaternion} of e.attackPose) node.quaternion.copy(quaternion);
  e.attackPose = null;
 }
 const role = logicalRole(e.state, moving);
 setAnimRole(e, role);
 const chase = e.anim?.actions?.chase;
 if (chase) chase.timeScale = role === 'chase' && moving ? Math.min(1.6, Math.max(.35, speed / 2)) : 1;
 e.mixer?.update(dt);
 if (!e.visual) return;
 const action = e.anim?.actions?.[role];
 const playing = !!(action && action.enabled && action.getEffectiveWeight() > .05);
 if (playing && !(e.type==='walker'&&ATTACK.has(e.state))) {
  e.visual.position.y = THREE.MathUtils.damp(e.visual.position.y, 0, 12, dt);
  e.visual.rotation.x = THREE.MathUtils.damp(e.visual.rotation.x, 0, 12, dt);
  e.visual.rotation.z = THREE.MathUtils.damp(e.visual.rotation.z, 0, 12, dt);
  return;
 }
 if (moving) e.gait = (e.gait || 0) + Math.min(12, Math.max(6, speed * 3)) * dt;
 e.visual.position.y = moving ? Math.sin(e.gait || 0) * .025 : Math.sin(clock * 1.5) * .006;
 e.visual.rotation.z = e.state === 'Stagger' ? .15 : 0;
 if (e.type === 'walker') {
  // Aim the actual arm chains in model space: local rotation axes differ between rigs.
  const smooth = t => {t = THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
  e.visual.rotation.x = ATTACK.has(e.state)?0:THREE.MathUtils.damp(e.visual.rotation.x,0,16,dt);
  e.visual.rotation.y = THREE.MathUtils.damp(e.visual.rotation.y,0,16,dt);
  if (ATTACK.has(e.state)) {
   const {windup,active,recovery}=e.cfg;
   const elapsed=e.state==='AttackWindup'?windup-e.timer:e.state==='Attack'?windup+active-e.timer:windup+active+recovery-e.timer;
   const weight=smooth(elapsed/windup)*smooth((windup+active+recovery-elapsed)/(.55*recovery));
   e.visual.rotation.y=.06*weight*Math.sin(elapsed*10);
   e.visual.rotation.z=.025*weight*Math.sin(elapsed*10+.6);
   // Fully replace locomotion/rest pose during the attack, including any stale gait bend.
   const rest=e.attackRest|| (e.bones||[]).map(b=>({node:b.node,quaternion:b.base}));
   e.attackPose=rest.map(({node})=>({node,quaternion:node.quaternion.clone()}));
   for(const {node,quaternion} of rest)node.quaternion.copy(quaternion);
   const aim=(node,child,direction)=>{
    e.visual.updateWorldMatrix(true,true);
    const before=node.quaternion.clone(),origin=node.getWorldPosition(new THREE.Vector3());
    const current=child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
    const target=direction.normalize().transformDirection(e.visual.matrixWorld);
    const rotation=new THREE.Quaternion().setFromUnitVectors(current,target).multiply(node.getWorldQuaternion(new THREE.Quaternion()));
    const local=node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation);
    if(!e.attackPose.some(p=>p.node===node))e.attackPose.push({node,quaternion:before});
    node.quaternion.slerp(local,weight);
   };
   for (const chain of e.attackArms || []) {
    if(!chain.upper||!chain.fore||!chain.hand)continue;
    const sweep=Math.sin((elapsed-windup)*10+chain.side*.95);
    const height=Math.sin(elapsed*13+chain.side*1.2);
    aim(chain.upper,chain.fore,new THREE.Vector3(chain.side*.20+sweep*.55,.18+height*.19,.85));
    aim(chain.fore,chain.hand,new THREE.Vector3(sweep*.80,.12+height*.22,1));
   }
   return;
  }
 } else e.visual.rotation.x = e.state === 'AttackWindup' ? -.18 : e.state === 'Attack' ? .3 : 0;
 if (e.mixer && e.anim?.actions?.chase) return;
 for (const bone of e.bones || []) {
  const left = /Left/.test(bone.node.name), arm = /Arm/.test(bone.node.name);
  const swing = moving ? Math.sin(e.gait || 0) * (left ? 1 : -1) * .35 : 0;
  const attack = ['AttackWindup', 'Attack'].includes(e.state) ? (e.state === 'Attack' ? -1.2 : -.7) : 0;
  bone.node.quaternion.copy(bone.base).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(arm ? attack + swing : swing, 0, 0)));
 }
}
