import * as THREE from 'three';
import {SPACE} from './monster-config.js';
import {CLOSET_SLAM,planClosetGrab,sampleClosetGrab} from './closet-grab.js';
// The imported wardrobes have separate front leaves, outside the named cabinet mesh.
const CLOSET_LEAVES={Closet002_Madera2_0:['p019_Madera2_0','p020_Madera2_0'],Closet003_Madera2_0:['p052_Madera2_0','p053_Madera2_0']};
// Contracts for the next milestone. No random room selection or monster AI runs here.
export function connectionPath(connections,from,to){
 const queue=[{room:from,path:[]}],seen=new Set([from]);
 while(queue.length){const {room,path}=queue.shift();if(room===to)return path;for(const c of connections){const next=c.from===room?c.to:c.to===room?c.from:null;if(next&&!seen.has(next)){seen.add(next);queue.push({room:next,path:[...path,{door:c.door,from:room,to:next}]});}}}return null;
}
export class RecoverableThreat {
 constructor({onStagger=()=>{},onKnockdown=()=>{},onRecover=()=>{}}={}){this.mode='active';this.remaining=0;this.onStagger=onStagger;this.onKnockdown=onKnockdown;this.onRecover=onRecover;}
 receiveHit({stagger=0,knockdown=0}={}){const seconds=knockdown>0?knockdown:stagger;if(!Number.isFinite(seconds)||seconds<=0)return;this.mode=knockdown>0?'down':'stagger';this.remaining=Math.max(this.remaining,seconds);(this.mode==='down'?this.onKnockdown:this.onStagger)(seconds);}
 update(dt){if(this.mode==='active')return;this.remaining=Math.max(0,this.remaining-Math.max(0,dt));if(!this.remaining){this.mode='active';this.onRecover();}}
 get canAct(){return this.mode==='active';}
 snapshot(){return {mode:this.mode,remaining:this.remaining};}
 restore(value){if(!['active','stagger','down'].includes(value?.mode)||!Number.isFinite(value.remaining)||value.remaining<0)throw Error('怪物恢复状态无效');this.mode=value.mode;this.remaining=value.remaining;}
}
export class SurvivalSpace {
 constructor(system){this.system=system;this.cooldown=0;this.inside=new Set();this.transition=null;this.promptUntil=0;}
 get data(){return this.system.state?.data.space;}
 clear(){this.cancelGrab(false);this.transition=null;this.inside.clear();this.cooldown=0;const g=this.system.g;g.viewmodels?.resume('closet');for(const key of ['closet','hiding-transition','closet-grab'])g.gate?.unlock(key);}
 beginGrab(walker,spot){
  const s=this.system,g=s.g;if(this.grab||this.transition||g.paused||g.dead||this.data.closet?.id!==spot.id)return false;
  this.setDoor(spot,1);const plan=planClosetGrab(g,spot,walker,s.enemies.nav);if(!plan){this.setDoor(spot,0);return false;}
  const yaw=Math.atan2(plan.outside.x-plan.actor.x,plan.outside.z-plan.actor.z);
  this.grab={walker,spot,plan,time:0,inside:g.camera.position.clone(),startYaw:g.player.yaw,yaw,origin:walker.position.clone()};
  walker.state='ClosetGrab';walker.path=[];walker.pendingPath=false;s.enemies.nav.jobs=s.enemies.nav.jobs.filter(j=>j.enemy!==walker);walker.hidingId=null;walker.attackHit=true;
  g.input.keys.clear();g.gate.lock('closet-grab');g.setSaveDanger('hiding',true);g.viewmodels.suspend('closet-grab');return true;
 }
 updateGrab(dt){
  const grab=this.grab;if(!grab)return;const s=this.system,g=s.g;if(g.dead){this.cancelGrab(true);return;}
  grab.time+=dt;
  if(!grab.slamDamageApplied&&grab.time>=CLOSET_SLAM.time){
   s.damageClosetSlam(grab);
   // Death owns the camera and clears the grab; never sample a later rise pose.
   if(g.dead||this.grab!==grab)return;
  }
  const pose=sampleClosetGrab(grab.plan,grab.inside,grab.time,g.settings.value.reducedEffects),{walker,spot}=grab;
  const yawBlend=Math.min(1,grab.time/.8),yawDelta=Math.atan2(Math.sin(grab.yaw-grab.startYaw),Math.cos(grab.yaw-grab.startYaw));
  g.camera.position.copy(pose.position);g.camera.rotation.set(pose.pitch,grab.startYaw+yawDelta*yawBlend,pose.roll,'YXZ');
  this.setDoor(spot,Math.min(1,grab.time/.65));walker.state='ClosetGrab';walker.position.lerpVectors(grab.origin,grab.plan.actor,Math.min(1,grab.time/.8));walker.yaw=Math.atan2(g.camera.position.x-walker.position.x,g.camera.position.z-walker.position.z);
  walker.grabPose={phase:pose.phase,time:grab.time};s.enemies.render(walker,dt,0);
  g.viewmodels.grabHandsPose(pose.phase,grab.time);
  if(pose.done){this.cancelGrab(true);walker.grace=SPACE.monsterGrace;walker.lastSeen=g.camera.position.clone().add(new THREE.Vector3(0,-g.player.eyeHeight,0));walker.aware=true;walker.lost=0;walker.seesPlayer=false;walker.sightClock=0;walker.destination=null;s.enemies.change(walker,'Chase');}
 }
 cancelGrab(restore=false){
  const grab=this.grab;if(!grab)return;this.grab=null;const s=this.system,g=s.g;
  delete grab.walker.grabPose;g.viewmodels.grabHandsPose(null);if(restore){g.camera.position.copy(grab.plan.landing).add(new THREE.Vector3(0,g.player.eyeHeight,0));g.player.orient(grab.yaw,0);g.player.sync();}
  if(this.data)this.data.closet=null;s.hidden=false;this.transition=null;this.setDoor(grab.spot,0);this.inside.clear();this.cooldown=SPACE.cooldown;g.input.keys.clear();
  for(const key of ['closet','hiding-transition','closet-grab'])g.gate.unlock(key);g.viewmodels.resume('closet');g.viewmodels.resume('closet-grab');g.saveSafety?.set('hiding',false);
 }
 completeBasementEncounter(){if(!this.system.enabled||this.data.basementEncounterCompleted)return false;this.data.basementEncounterCompleted=true;this.data.randomSpaceEnabled=true;this.system.escape?.refresh();this.system.refresh?.();this.system.commit('basement_encounter_complete');window.dispatchEvent(new CustomEvent('otherworld:random-space-unlocked'));return true;}
 connect(value){if(!this.system.enabled||!this.data.basementEncounterCompleted)return false;const {from,to,door}=value,w=this.system.g.world;if(!w.rooms.some(r=>r.id===from)||!w.rooms.some(r=>r.id===to)||typeof door!=='string'||!door)return false;const id=globalThis.crypto?.randomUUID?.()||'connection:'+Date.now()+':'+this.data.connections.length;const c={...value,id,createdAt:Date.now(),active:true,monsters:[]};this.data.connections=this.data.connections.filter((old,index,list)=>old.active&&old.monsters?.length||index>=list.length-127);this.data.connections.push(c);return c;}
 pursuitPath(from,to){return this.system.enabled?connectionPath(this.data.connections,from,to):null;}
 reportSight(room,position){if(!this.system.enabled||!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite))return false;this.data.lastSeen={room,position:[...position]};return true;}
 update(dt){const s=this.system,g=s.g;this.cooldown=Math.max(0,this.cooldown-dt);this.promptUntil=Math.max(0,this.promptUntil-dt);
 if(this.transition){const t=this.transition;t.time+=dt;const alpha=Math.min(1,t.time/.8),ease=alpha*alpha*(3-2*alpha);g.camera.position.lerpVectors(t.from,t.to,ease);this.setDoor(t.spot,Math.sin(Math.PI*alpha));if(alpha>=1){this.transition=null;if(t.enter){g.gate.unlock('hiding-transition');g.gate.lock('closet');g.player.orient(t.spot.rotation[1],0);}else{this.data.closet=null;this.setDoor(t.spot,0);s.setHidden(false);g.gate.unlock('hiding-transition');g.gate.unlock('closet');g.viewmodels.resume('closet');g.setSaveDanger('hiding',false);s.commit('closet_exit');}}return;}
 if(this.system.escape?.restored||!this.data.basementEncounterCompleted||this.cooldown||s.hidden||!g.gate.move)return;
 let crossing=null;
 const here=new Set();for(const portal of g.world.logic.doorTriggers){if(portal.door==='houseExit'||portal.enabled===false)continue;const p=portal.position,feet=g.camera.position.y-g.player.eyeHeight,near=Math.hypot(g.camera.position.x-p[0],g.camera.position.z-p[2])<portal.radius&&Math.abs(feet-(p[1]-1.65))<.6;if(!near)continue;here.add(portal.id);const door=g.world.doors.find(d=>d.id===portal.door);if(!this.inside.has(portal.id)&&door&&Math.abs(door.angle)>.8)crossing??=portal;}
 this.inside=here;
 // Physics displacement is never a player crossing. Consume after seeding triggers.
 if(g.world.playerDoorPushed){g.world.playerDoorPushed=false;return;}
 // Resolve each valid doorway crossing once, including overlapping triggers.
 // The normal branch leaves physical movement and door interaction untouched.
 if(crossing&&Math.random()<.5)this.transfer(crossing);
 }
 transfer(portal){const s=this.system,g=s.g;if(s.escape?.restored||this.cooldown||s.hidden||!this.data.basementEncounterCompleted)return false;
 const visits=this.data.visits??={},source=g.player.area(g.world),possible=g.world.logic.safeLandings.filter(p=>p.room!==source&&p.player!==false&&this.safeArrival(p));if(!possible.length)return false;
 const min=Math.min(...possible.map(p=>visits[p.room]||0)),least=possible.filter(p=>(visits[p.room]||0)===min),point=least[Math.floor(Math.random()*least.length)],witness=s.enemies.instances.get('walker'),knows=witness&&witness.state!=='Stagger'&&s.enemies.canSee(witness),sourcePosition=[g.camera.position.x,g.camera.position.y+1.65-g.player.eyeHeight,g.camera.position.z];
 g.setSaveDanger('teleport',true);g.gate.lock('teleport');try{const c=this.connect({from:source,to:point.room,door:portal.door,sourcePosition,arrival:[...point.position],arrivalId:point.id,monsterArrivals:g.world.logic.safeLandings.filter(p=>p.room===point.room&&p.monster!==false).map(p=>p.id)});if(!c)return false;
 g.player.updateStance(10,false);g.camera.position.fromArray(point.position);g.player.orient(point.rotation[1],0);g.input.keys.clear();visits[point.room]=(visits[point.room]||0)+1;this.cooldown=SPACE.cooldown;this.inside.clear();
 if(!knows)c.active=false;if(knows){g.setSaveDanger('chased',true);witness.aware=true;witness.portalQueue??=[];witness.portalQueue.push(c.id);witness.portalId=witness.portalQueue[0];c.monsters.push(witness.id);}
 if(s.enemies.attached){const hugger=s.enemies.instances.get('hugger');hugger.attachYaw=g.player.yaw+Math.PI;hugger.position.copy(g.camera.position).add(new THREE.Vector3(0,-g.player.eyeHeight,0));hugger.root.position.copy(hugger.position);}
 g.visuals?.teleport();s.commit('room_transfer');return c;
 }finally{g.gate.unlock('teleport');g.setSaveDanger('teleport',false);}}
 safeArrival(point){const s=this.system,p=new THREE.Vector3(...point.position),feet=p.clone().add(new THREE.Vector3(0,-1.65,0));return s.enemies.nav.valid(feet,.3)&&[...s.enemies.instances.values()].every(e=>e.type==='hugger'||e.position.distanceTo(feet)>Math.max(SPACE.arrivalSeparation,e.cfg.range+1));}
 monsterArrival(c,e){const s=this.system,g=s.g,candidates=g.world.logic.safeLandings.filter(p=>c.monsterArrivals.includes(p.id));for(const point of candidates){const p=new THREE.Vector3(...point.position).add(new THREE.Vector3(0,-1.65,0));if(p.distanceTo(g.camera.position)>SPACE.arrivalSeparation&&s.enemies.nav.valid(p,e.cfg.radius)&&[...s.enemies.instances.values()].every(other=>other===e||other.position.distanceTo(p)>1))return p;}return null;}
 bindClosets(){const g=this.system.g;for(const spot of g.world.logic.closets){const names=[spot.component,...(spot.interactionComponents||CLOSET_LEAVES[spot.component]||[])];for(const object of g.world.components.filter(o=>names.includes(o.name)))object.userData={...object.userData,id:'closet:'+spot.id,hidingSpot:spot.id,label:'进入衣柜躲藏'};}}
 setDoor(spot,amount){const door=this.system.g.world.hidingDoors?.get(spot.id);if(door)door.rotation.y=Math.abs(amount)>.001?amount*(spot.swing??-Math.PI/2):this.data.closet?.id===spot.id?(spot.peekAngle??.025):0;}
 enterCloset(id){const s=this.system,g=s.g,spot=g.world.logic.closets.find(p=>p.id===id);if(!s.enabled||!spot||!g.gate.act||s.healing||s.cooldown||s.reloadTime||this.transition)return false;
 if(s.enemies.attached){if(!this.promptUntil){g.ui.speak('怎么突然这么挤 我根本进不去。。。',4);this.promptUntil=5;}return false;}
 if(!spot.inside||!spot.exit||!spot.inspect||!g.world.hidingDoors?.has(spot.id))return false;
 if(g.camera.position.distanceTo(new THREE.Vector3(...spot.position))>spot.radius)return false;if(!g.isSafePose(new THREE.Vector3(...spot.exit),'house_entered'))return false;
 s.enemies.witnessedCloset(spot);const witnesses=[...s.enemies.instances.values()].filter(e=>e.hidingId===id).map(e=>e.id);this.data.closet={id,witnesses,discovered:witnesses.length>0};g.setSaveDanger('hiding',true);g.setCameraMode(false);g.viewmodels.suspend('closet');g.player.updateStance(10,false);s.setHidden(true);g.input.keys.clear();g.gate.lock('hiding-transition');this.transition={spot,time:0,from:g.camera.position.clone(),to:new THREE.Vector3(...spot.inside),enter:true};return this.data.closet;}
 exitCloset(forced=false){const s=this.system,g=s.g,closet=this.data?.closet;if(!s.enabled||!closet||this.transition||this.grab)return false;const spot=g.world.logic.closets.find(p=>p.id===closet.id);if(!spot||!g.isSafePose(new THREE.Vector3(...spot.exit),'house_entered'))return false;g.gate.lock('hiding-transition');g.gate.unlock('closet');this.transition={spot,time:0,from:g.camera.position.clone(),to:new THREE.Vector3(...spot.exit),enter:false};if(forced)closet.discovered=true;return true;}
 look(dx,dy,sensitivity){if(this.grab||this.system.g.paused)return;const g=this.system.g,spot=g.world.logic.closets.find(p=>p.id===this.data.closet?.id);if(!spot)return;g.player.look(dx,dy,sensitivity);g.player.orient(spot.rotation[1]+THREE.MathUtils.clamp(THREE.MathUtils.euclideanModulo(g.player.yaw-spot.rotation[1]+Math.PI,2*Math.PI)-Math.PI,-.55,.55),THREE.MathUtils.clamp(g.player.pitch,-.4,.4));}
 discoverCloset(monsterId){if(!this.system.enabled||!this.data.closet)return false;this.data.closet.discovered=true;if(!this.data.closet.witnesses.includes(monsterId))this.data.closet.witnesses.push(monsterId);return true;}
}
