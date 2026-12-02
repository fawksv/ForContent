import {fleeHugger} from './hugger-flee.js';
import * as THREE from 'three';
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js';
import {loadModel} from '../core/model-cache.js';
import {MONSTERS,COMBAT,SOUND,SPACE,hitControl} from './monster-config.js';
import {HouseNavigation} from './navigation.js';
import {attachMonsterAnimation,updateMonsterAnimation} from './monster-animation.js';
import {beginWalkerTurn,walkerTurnHeading} from './walker-turn.js';
import {inspectRoom,clearRoomInspection,patrolTarget} from './walker-patrol.js';
const v=a=>new THREE.Vector3(...a);
export class GameSoundEvents {
 constructor(){this.events=[];}
 emit(kind,position,room){this.events.push({kind,position:position.clone(),room,radius:SOUND[kind]??4});if(this.events.length>32)this.events.shift();}
 clear(){this.events.length=0;}
}
export class MonsterManager {
 constructor(system){this.s=system;this.g=system.g;this.instances=new Map();this.sounds=new GameSoundEvents();this.clock=0;this.footstep=0;this.serial=0;}
 enter(){this.dispose();this.nav=new HouseNavigation(this.g.world);const data=this.s.state.data;
 data.threats??={version:1,instances:{},encounterTriggered:false};this.data=data.threats;this.activeReady=false;this.clock=0;
 this.encounterLamp=new THREE.PointLight(0xf0d5a4,0,5,2);this.g.world.scene.add(this.encounterLamp);this.g.viewmodels.prepareWorldLight();
 const logic=this.g.world.logic;for(const [type,id]of [['walker','walker'],['hugger','hugger']]){const candidates=(type==='hugger'?logic.huggerWaitingPoints:logic.monsterSpawns).filter(p=>!p.types||p.types.includes(type));const savedPoint=this.data.instances[id]?.pointId;const point=candidates.find(p=>p.id===savedPoint)||candidates[type==='hugger'?Math.floor(Math.random()*candidates.length):0];if(point)this.create(type,id,point);}
 for(const [id,guard]of this.s.escape?.guards||[])this.create('keeper','keeper:'+id,guard,id);
 for(const [id,item]of Object.entries(data.spawns))if(item.item==='ritual'&&!data.escape){const point=logic.keeperGuardPoints.find(p=>p.itemId===id);if(point){let guard=point;if(item.position&&item.surface!==point.surface){const origin=v(item.position),options=[];for(let a=0;a<16;a++){const angle=a*Math.PI/8,x=origin.x+Math.cos(angle)*.9,z=origin.z+Math.sin(angle)*.9,room=this.g.world.rooms.find(r=>r.id===item.room),h=this.g.world.groundHeight(x,z,room?.floor||0);if(h!==null&&this.nav.valid(new THREE.Vector3(x,h,z),.26,false))options.push([x,h+1.65,z]);}if(options.length)guard={...point,room:item.room,position:options[0]};}this.create('keeper','keeper:'+id,guard,id);}}
 }
 create(type,id,point,itemId=null){if(this.instances.has(id))return this.instances.get(id);const saved=this.data.instances[id],cfg=MONSTERS[type],e={id,type,cfg,pointId:point.id,room:point.room,itemId,position:v(point.position).add(new THREE.Vector3(0,-1.65,0)),yaw:point.rotation[1],state:type==='hugger'?'Waiting':'Idle',timer:0,immunity:0,path:[],lastSeen:null,lost:0,aware:false,grace:0};
 if(saved&&saved.type===type&&Array.isArray(saved.position)&&saved.position.length===3&&saved.position.every(Number.isFinite)){const p=v(saved.position);if(this.nav.valid(p,cfg.radius,false)){e.position.copy(p);e.yaw=Number.isFinite(saved.yaw)?saved.yaw:e.yaw;e.displayYaw=e.yaw;e.room=saved.room;}e.pointId=saved.pointId||e.pointId;if(type==='keeper')e.position.copy(v(point.position).add(new THREE.Vector3(0,-1.65,0)));e.immunity=Math.max(0,Number(saved.immunity)||0);if(saved.state==='Stagger'&&saved.timer>0){e.state='Stagger';e.timer=Math.min(7,saved.timer);}if(type==='hugger')e.timer=Math.max(0,Number(saved.timer)||0);}
 e.guard=e.position.clone();e.guardYaw=e.yaw;e.root=new THREE.Group();e.root.name='enemy:'+id;e.root.visible=false;e.root.position.copy(e.position);this.g.world.scene.add(e.root);
 // A cheap ray target remains independent of mesh detail and night-vision visibility.
 const proxy=new THREE.Mesh(new THREE.CylinderGeometry(cfg.radius,cfg.radius,cfg.height,8),new THREE.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));proxy.position.y=cfg.height/2;e.root.add(proxy);e.proxy=proxy;
 e.receiveHit=payload=>this.receiveHit(e,payload);e.canSee=p=>type==='walker'&&this.canSee(e,p);e.snapshot=()=>this.snapshot(e);
 this.instances.set(id,e);this.s.monsters.set(e.root,e);const generation=this.serial;
 loadModel(cfg.model).then(gltf=>{if(generation!==this.serial||!e.root.parent)return;const visual=skeletonClone(gltf.scene),box=new THREE.Box3().setFromObject(visual),size=box.getSize(new THREE.Vector3());visual.scale.setScalar(cfg.height/size.y);box.setFromObject(visual);const center=box.getCenter(new THREE.Vector3());visual.position.set(-center.x,-box.min.y,-center.z);e.visual=new THREE.Group();e.visual.add(visual);e.root.add(e.visual);visual.traverse(o=>{o.castShadow=false;o.receiveShadow=true;if(o.isMesh)o.raycast=()=>{};});
 attachMonsterAnimation(e,gltf,visual);
 e.bones=[];visual.traverse(o=>{if(o.isBone&&/(LeftArm|RightArm|UpLeg|ForeArm)/.test(o.name))e.bones.push({node:o,base:o.quaternion.clone()});});if(type==='hugger')e.hugArms=['Left','Right'].map(side=>({upper:visual.getObjectByName(side+'Arm_'+(side==='Left'?'10':'14')),fore:visual.getObjectByName(side+'ForeArm_'+(side==='Left'?'9':'13')),hand:visual.getObjectByName(side+'Hand_'+(side==='Left'?'8':'12'))}));const face=visual.getObjectByName('headfront_17')||visual.getObjectByName('Head_18');e.visual.updateWorldMatrix(true,true);if(face){e.faceAnchor=e.visual.worldToLocal(face.getWorldPosition(new THREE.Vector3()));e.faceAnchor.y+=e.cfg.faceEyeOffset||0;}e.assetLoaded=true;
 this.warmAssets();},error=>{e.assetError=String(error.message);});if(!Number.isFinite(e.displayYaw))e.displayYaw=e.yaw;return e;
 }
 async warmAssets(){
  if(this.warming||this.warmed||![...this.instances.values()].every(e=>e.assetLoaded))return;
  const g=this.g,generation=this.serial,start=performance.now();this.warming=true;g.gate.lock('monster-warmup');
  const status=document.createElement('div');status.id='monster-loading';status.setAttribute('role','status');status.textContent='正在准备场景…';document.body.append(status);this.warmupStatus=status;
  const roots=[...this.instances.values()],visible=roots.map(e=>e.root.visible),renderer=g.renderer;
  try{
   for(const e of roots){e.root.visible=true;for(const action of Object.values(e.anim?.actions||{})){action.enabled=true;action.reset().setEffectiveWeight(1).play();e.mixer.update(0);action.stop();}e.anim.role=null;this.render(e,0,0);}
   await renderer.compileAsync(g.world.scene,g.camera);
   if(generation!==this.serial)return;
   // Upload skin textures/vertex buffers offscreen before the encounter is playable.
   const target=new THREE.WebGLRenderTarget(32,32),previous=renderer.getRenderTarget();
   try{renderer.setRenderTarget(target);renderer.render(g.world.scene,g.camera);for(const e of roots){const camera=g.camera.clone();camera.position.copy(e.position).add(new THREE.Vector3(0,1.4,3));camera.lookAt(e.position.clone().add(new THREE.Vector3(0,1,0)));renderer.render(g.world.scene,camera);}}finally{renderer.setRenderTarget(previous);target.dispose();}
   this.warmed=true;this.warmupStats={ms:Math.round(performance.now()-start),programs:renderer.info.programs.length};
  }catch(error){this.warmupStats={error:String(error.message)};}
  finally{status.remove();roots.forEach((e,i)=>e.root.visible=visible[i]);if(generation===this.serial){this.warming=false;g.gate.unlock('monster-warmup');}}
 }
 dispose(){this.warmupStatus?.remove();this.warming=false;this.warmed=false;this.g.gate?.unlock('monster-warmup');this.encounterLamp?.removeFromParent();this.encounterLamp?.dispose();for(const door of this.g.world?.doors||[])door.bodies=[];this.encounterCleanup?.();this.encounterCleanup=null;this.serial++;for(const e of this.instances.values()){this.s.monsters.delete(e.root);e.mixer?.stopAllAction();e.mixer?.uncacheRoot(e.mixer.getRoot());e.root.removeFromParent();e.proxy.geometry.dispose();e.proxy.material.dispose();}this.instances.clear();this.sounds.clear();this.data=null;for(const reason of ['debug_threats','chased','attacked','attached','hiding'])this.g.saveSafety?.set(reason,false);}
 snapshot(e){return {type:e.type,pointId:e.pointId,itemId:e.itemId,room:e.room,position:e.position.toArray(),yaw:e.yaw,state:e.state,timer:e.timer,immunity:e.immunity};}
 capture(){if(!this.data)return;this.data.instances=Object.fromEntries([...this.instances].map(([id,e])=>[id,this.snapshot(e)]));}
 get attached(){return this.instances.get('hugger')?.state==='Attached';}
 sound(kind){this.sounds.emit(kind,this.g.camera.position.clone().add(new THREE.Vector3(0,-this.g.player.eyeHeight,0)),this.g.player.area(this.g.world));}
 cue(e,event){window.dispatchEvent(new CustomEvent('monster:sound',{detail:{id:e.id,type:e.type,event,position:e.position.toArray()}}));if(e.position.distanceTo(this.g.camera.position)<12)this.g.audio.playViewmodel(event==='step'?'swing':event==='hit'?'monster-stagger':'monster-down');}
 visibleLine(a,b){const direction=b.clone().sub(a),distance=direction.length();if(distance<.01)return true;const ray=new THREE.Raycaster(a,direction.normalize(),.02,distance-.06);const targets=[this.g.world.root,...this.g.world.doors.map(d=>d.mesh),...(this.g.world.hidingDoors?.values()||[])].filter(Boolean);return !ray.intersectObjects(targets,true).some(h=>h.object.isMesh&&this.g.player.visible(h.object)&&(!h.object.userData.noCollision||this.g.world.doors.some(d=>d.mesh===h.object)||h.object.userData.hidingSpot));}
 canSee(e,position=this.g.camera.position){if(e.position.distanceTo(position)>e.cfg.sight)return false;const eye=e.position.clone().add(new THREE.Vector3(0,e.cfg.height*.8,0)),direction=position.clone().sub(eye);direction.y=0;const forward=new THREE.Vector3(Math.sin(e.yaw),0,Math.cos(e.yaw));return forward.dot(direction.normalize())>=Math.cos((e.cfg.fov??Math.PI*2)/2)&&this.visibleLine(eye,position);}
 facePosition(e){const anchor=e.faceAnchor?.clone()||new THREE.Vector3(0,e.cfg.height*e.cfg.faceRatio,0);return anchor.applyAxisAngle(new THREE.Vector3(0,1,0),e.yaw).add(e.position).add(new THREE.Vector3(0,e.mountLift||0,0));}
 observed(e){if(this.g.cameraView||(this.g.cameraRig?.amount||0)>.01||this.s.hidden)return false;const target=e.state==='Attached'?this.facePosition(e):e.position.clone().add(new THREE.Vector3(0,e.cfg.height*.65,0)),delta=target.clone().sub(this.g.camera.position),forward=new THREE.Vector3();this.g.camera.getWorldDirection(forward);return delta.length()<10&&forward.dot(delta.normalize())>e.cfg.observeDot&&this.visibleLine(this.g.camera.position,target);}
 receiveHit(e,payload){const delta=this.g.camera.position.clone().sub(e.position);delta.y=0;const behind=new THREE.Vector3(Math.sin(e.yaw),0,Math.cos(e.yaw)).dot(delta.normalize())<COMBAT.backstabDot,result=hitControl(e.type,e.state,e.immunity,payload.weapon,behind,e.aware);if(!result)return false;e.state='Stagger';e.timer=result.seconds;e.path=[];e.attackHit=false;this.cue(e,'hit');return result;}
 change(e,state,timer=0){if(e.type==='walker'&&e.state!==state&&['Chase','Search','InspectRoom','InspectHidingSpot','PortalTraversal','Stagger'].includes(state))this.nav.cancel(e);if(e.type==='hugger'&&state==='Flee'&&e.state!=='Flee'){e.fleeTravel=0;e.fleeTarget=null;e.fleeRetry=0;e.path=[];e.destination=null;e.pendingPath=false;this.nav.jobs=this.nav.jobs.filter(job=>job.enemy!==e);}if(e.type==='hugger'&&e.cfg.authoredHugger&&e.state==='Attached'&&state==='Flee')e.dismount={time:0,duration:e.cfg.dropDuration,lift:e.mountLift||0};e.state=state;e.timer=timer;e.attackHit=false;if(state==='Attached'){e.repelElapsed=null;delete e.dismount;}}
 attack(e,dt){if(e.state==='AttackWindup'&&e.timer<=0){this.change(e,'Attack',e.cfg.active);this.cue(e,'attack');}
 if(e.state==='Attack'&&!e.attackHit){const p=this.g.camera.position.clone().add(new THREE.Vector3(0,-this.g.player.eyeHeight,0)),delta=p.clone().sub(e.position),forward=new THREE.Vector3(Math.sin(e.yaw),0,Math.cos(e.yaw));if(!e.grace&&Math.abs(delta.y)<.65&&delta.length()<=e.cfg.range&&(e.type!=='keeper'||forward.dot(delta.normalize())>=e.cfg.attackDot)&&this.visibleLine(e.position.clone().add(new THREE.Vector3(0,1,0)),p.clone().add(new THREE.Vector3(0,1.1,0)))){e.attackHit=true;this.s.damage(e.cfg.damage,e.id);}}
 if(e.state==='Attack'&&e.timer<=0)this.change(e,'AttackRecovery',e.cfg.recovery);else if(e.state==='AttackRecovery'&&e.timer<=0)this.change(e,e.type==='keeper'?'Idle':'Search');
 }
 update(dt){if(!this.data)return;const bodies=[...this.instances.values()].filter(e=>e.root.visible&&e.state!=='Attached').map(e=>({position:e.position,radius:e.cfg.radius}));for(const door of this.g.world.doors||[])door.bodies=bodies;this.clock+=dt;this.nav.tick();const g=this.g,p=g.camera.position.clone().add(new THREE.Vector3(0,-g.player.eyeHeight,0)),room=g.player.area(g.world),space=this.s.state.data.space;
 // CP07 must be written before any hostile instance is allowed to act.
 const ready=g.lastSave?.checkpointId==='CP07'||g.state.saveMeta?.checkpointId==='CP07'||this.data.encounterTriggered;
 if(!ready)return;this.activeReady=true;
 // Only the basement weapon pickup starts the authored encounter.
 
 for(const e of this.instances.values()){if(!e.assetLoaded){e.root.visible=false;if(e.assetError&&!e.errorReported){e.errorReported=true;g.ui.speak('怪物模型加载失败：'+e.type,5);}continue;}if(!this.data.encounterTriggered){e.root.visible=false;continue;}e.root.visible=true;e.timer=Math.max(0,e.timer-dt);e.immunity=Math.max(0,e.immunity-dt);e.grace=Math.max(0,e.grace-dt);const before=e.position.clone();
 if(e.state==='Stagger'){if(e.timer<=0){e.immunity=COMBAT.immunity;this.change(e,e.type==='keeper'?'Idle':'Search');}this.render(e,dt,0);continue;}
 if(e.type==='keeper'){if(e.state==='Idle')this.change(e,'AttackWindup',e.cfg.windup);this.attack(e,dt);}
 else if(e.type==='walker')this.walker(e,p,room,dt);
 else this.hugger(e,p,room,dt);
 e.room=this.roomAt(e.position)||e.room;this.render(e,dt,before.distanceTo(e.position)/dt);
 }
 this.sounds.clear();this.s.space.update(dt);
 const all=[...this.instances.values()];g.saveSafety.set('chased',all.some(e=>e.type==='walker'&&['Chase','Alert','InspectHidingSpot','PortalTraversal','Search'].includes(e.state)&&e.aware));g.saveSafety.set('attacked',all.some(e=>e.type!=='hugger'&&['AttackWindup','Attack','AttackRecovery'].includes(e.state)&&e.position.distanceTo(p)<4));g.saveSafety.set('attached',this.attached);g.saveSafety.set('hiding',this.s.hidden);g.flushSave();
 }
 beginEncounter(){
 const g=this.g,e=this.instances.get('walker');if(!e?.assetLoaded||this.data.encounterTriggered||g.timeline.running||!g.gate.act)return false;
 const origin=g.camera.position.clone(),rotation=g.camera.quaternion.clone(),cameraBefore=g.cameraView,recorded=g.recordingTime,eye=e.position.clone().add(new THREE.Vector3(0,1.4,0));
 const focus=g.camera.clone();focus.lookAt(eye);const look=focus.quaternion.clone(),close=eye.clone().add(origin.clone().sub(eye).normalize().multiplyScalar(2.2));
 const startYaw=e.yaw,endYaw=Math.atan2(origin.x-e.position.x,origin.z-e.position.z);const yawDelta=Math.atan2(Math.sin(endYaw-startYaw),Math.cos(endYaw-startYaw));
 const lamp=this.encounterLamp;lamp.position.copy(e.position).add(new THREE.Vector3(0,2.4,0));g.world.scene.add(lamp);e.root.visible=true;e.displayYaw=e.yaw;e.root.rotation.y=e.yaw;g.setCameraMode(false);
 this.change(e,'Idle');
 const smooth=t=>t*t*(3-2*t),cleanup=()=>{delete e.turnPose;lamp.intensity=0;};
 // Survival AI is paused during story sequences; keep the authored body moving.
 const animate=(duration,update,start)=>{let last=0;return {duration,start:()=>{last=0;start?.();},update:t=>{update(t);this.render(e,Math.max(0,t-last)*duration,0);last=t;}};};
 this.encounterCleanup=()=>{cleanup();g.camera.position.copy(origin);g.camera.quaternion.copy(rotation);g.player.sync();};
 g.story.sequence([
 animate(1.4,t=>{g.camera.quaternion.slerpQuaternions(rotation,look,smooth(t));lamp.intensity=g.settings.value.reducedEffects?.5:(Math.sin(t*28)>0?2:.15);}),
 animate(1.4,t=>{g.camera.position.lerpVectors(origin,close,smooth(t));lamp.intensity=1.4;}),
 {...animate(1.8,t=>{e.turnPose.progress=t;e.yaw=startYaw+yawDelta*walkerTurnHeading(t);lamp.intensity=1.4;},()=>beginWalkerTurn(e,yawDelta)),end:()=>{e.yaw=endYaw;e.displayYaw=endYaw;e.root.rotation.y=endYaw;delete e.turnPose;}},
 animate(1.3,t=>g.camera.position.lerpVectors(close,origin,smooth(t)))
 ],()=>{cleanup();this.encounterCleanup=null;g.camera.position.copy(origin);g.camera.quaternion.copy(look);g.player.sync();e.lastSeen=origin.clone().add(new THREE.Vector3(0,-g.player.eyeHeight,0));e.aware=true;e.grace=2;this.change(e,'Chase');this.data.encounterTriggered=true;g.setSaveDanger('chased',true);this.s.space.completeBasementEncounter();g.houseStory.apply();g.setCameraMode(cameraBefore);g.recordingTime=recorded;});return true;
 }
 roomAt(p){return this.g.world.rooms.find(r=>Math.abs(p.y-r.floor)<.4&&Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2)?.id;}
 walker(e,p,room,dt){e.sightClock=(e.sightClock||0)-dt;if(e.sightClock<=0){e.seesPlayer=!this.s.hidden&&this.canSee(e);e.sightClock=.12;}const seen=!this.s.hidden&&e.seesPlayer,eye=e.position.clone().add(new THREE.Vector3(0,1.5,0));
 if(seen){if(e.roomInspection){clearRoomInspection(e);e.path=[];e.destination=null;}e.lastSeen=p.clone();e.lastRoom=room;e.lost=0;e.aware=true;}else e.lost+=dt;
 if(e.hidingId){const spot=this.g.world.logic.closets.find(c=>c.id===e.hidingId);if(spot&&this.s.state.data.space.closet?.id===e.hidingId){this.change(e,'InspectHidingSpot');if(this.nav.move(e,v(spot.inspect).add(new THREE.Vector3(0,-1.65,0)),e.cfg.chaseSpeed,dt)&&!this.s.space.transition&&this.s.space.beginGrab(e,spot)){e.hidingId=null;}return;}e.hidingId=null;}
 if(e.portalId){const c=this.s.state.data.space.connections.find(c=>c.id===e.portalId);if(c){this.change(e,'PortalTraversal');if(this.nav.move(e,v(c.sourcePosition).add(new THREE.Vector3(0,-1.65,0)),e.cfg.chaseSpeed,dt)){const arrival=this.s.space.monsterArrival(c,e);if(arrival){e.position.copy(arrival);e.trail=[];e.retreat=null;e.stuck=0;this.nav.jobs=this.nav.jobs.filter(j=>j.enemy!==e);e.pendingPath=false;e.destination=null;e.lastSeen=v(c.arrival).add(new THREE.Vector3(0,-1.65,0));e.room=c.to;e.grace=SPACE.monsterGrace;e.path=[];c.active=false;e.portalQueue?.shift();e.portalId=e.portalQueue?.[0]||null;e.lost=e.cfg.lostSeconds;this.change(e,'Search',e.cfg.searchSeconds);}}return;}e.portalId=null;}
 if(['AttackWindup','Attack','AttackRecovery'].includes(e.state)){this.attack(e,dt);return;}
 if(seen&&e.position.distanceTo(p)<e.cfg.range&&!e.grace){e.yaw=Math.atan2(p.x-e.position.x,p.z-e.position.z);this.change(e,'AttackWindup',e.cfg.windup);return;}
 if(seen){this.change(e,'Chase');this.nav.move(e,e.lastSeen,e.cfg.chaseSpeed,dt);return;}
 if(e.state==='Chase'&&e.lost<e.cfg.lostSeconds){if(e.lastSeen)this.nav.move(e,e.lastSeen,e.cfg.chaseSpeed,dt);return;}
 const heard=this.sounds.events.filter(sound=>(SOUND.crossRoom||sound.room===e.room)&&(SOUND.crossSpace||Math.abs(sound.position.y-e.position.y)<.8)&&e.position.distanceTo(sound.position)<sound.radius*(this.visibleLine(eye,sound.position.clone().add(new THREE.Vector3(0,1,0)))?1:SOUND.occludedMultiplier)).at(-1);
 if(heard){clearRoomInspection(e);e.lastSeen=heard.position.clone();e.lastRoom=heard.room;this.change(e,'Alert',.4);}
 if(e.state==='Alert'&&e.timer>0)return;
 if(e.lastSeen){if(e.state!=='Search')this.change(e,'Search',e.cfg.searchSeconds);const arrived=this.nav.move(e,e.lastSeen,e.cfg.speed,dt);if((arrived||!e.path.length)&&e.timer<=0){e.lastSeen=null;e.aware=false;e.path=[];this.change(e,'Patrol');}return;}
 if(inspectRoom(this,e,dt))return;
 const target=patrolTarget(e,this.g.world.logic.patrolPoints);if(!target){this.change(e,'Idle');return;}this.change(e,'Patrol');if(this.nav.move(e,v(target.position).add(new THREE.Vector3(0,-1.65,0)),e.cfg.speed,dt))e.patrol=null;
 }
 hugger(e,p,room,dt){const points=this.g.world.logic.huggerWaitingPoints;
 if(e.dismount){e.dismount.time+=dt;if(e.dismount.time<e.dismount.duration)return;e.mountLift=0;delete e.dismount;}
 if(e.state==='Attached'){e.position.copy(p).add(new THREE.Vector3(-Math.sin(e.attachYaw)*e.cfg.attachDistance,0,-Math.cos(e.attachYaw)*e.cfg.attachDistance));e.yaw=e.attachYaw;
 // Once seen, linger on the shoulder for one second before releasing.
 if(e.repelElapsed==null){if(this.observed(e))e.repelElapsed=0;}
 else {e.repelElapsed+=dt;if(e.repelElapsed>=1){this.change(e,'Flee',e.cfg.waitSeconds);this.cue(e,'flee');}}return;}
 if(this.observed(e)&&!['Flee','Relocate'].includes(e.state)){this.change(e,'Flee',e.cfg.waitSeconds);this.cue(e,'flee');}
 if(['Flee','Relocate'].includes(e.state)){fleeHugger(this,e,dt);return;}
 if(e.timer>0)return;
 if(e.position.distanceTo(p)<e.cfg.sight&&this.visibleLine(e.position.clone().add(new THREE.Vector3(0,.8,0)),this.g.camera.position)){this.change(e,'Approach');if(this.nav.move(e,p,e.cfg.speed,dt)&&e.position.distanceTo(p)<e.cfg.range&&!this.s.hidden){e.attachYaw=this.g.player.yaw+Math.PI;this.change(e,'Attached');this.cue(e,'attach');}}
 }
 applyHugPose(e,dt,moving){
 if(e.type!=='hugger'||!e.hugArms)return;const cfg=e.cfg;e.hugPoseWeight=THREE.MathUtils.damp(e.hugPoseWeight||0,e.state==='Attached'?1:0,cfg.hugPoseSpeed,dt);
 if(!moving&&!cfg.authoredHugger)for(const chain of e.hugArms)for(const node of [chain.upper,chain.fore]){const rest=e.bones.find(b=>b.node===node);if(rest)node.quaternion.copy(rest.base);}
 if(e.hugPoseWeight<.001)return;
 const aim=(node,child,direction)=>{if(!node||!child)return;e.visual.updateWorldMatrix(true,true);const before=node.quaternion.clone(),origin=node.getWorldPosition(new THREE.Vector3()),current=child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize(),target=direction.clone().transformDirection(e.visual.matrixWorld),rotation=new THREE.Quaternion().setFromUnitVectors(current,target).multiply(node.getWorldQuaternion(new THREE.Quaternion())),local=node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation);node.quaternion.copy(before).slerp(local,e.hugPoseWeight);};
 for(const chain of e.hugArms){if(!chain.upper||!chain.fore||!chain.hand)continue;e.visual.updateWorldMatrix(true,true);const shoulder=e.visual.worldToLocal(chain.upper.getWorldPosition(new THREE.Vector3())),side=Math.sign(shoulder.x)||1;aim(chain.upper,chain.fore,new THREE.Vector3(side*cfg.hugUpperOut,cfg.hugUpperUp,cfg.hugUpperForward));aim(chain.fore,chain.hand,new THREE.Vector3(-side*cfg.hugForeIn,cfg.hugForeUp,cfg.hugForeForward));}
 }
 render(e,dt,speed){const lift=e.type==='hugger'&&e.state==='Attached'?Math.max(0,this.g.player.eyeHeight-(e.faceAnchor?.y??e.cfg.height*e.cfg.faceRatio)):0;if(e.dismount){const u=Math.min(1,e.dismount.time/e.cfg.dropAirTime);e.mountLift=Math.max(0,e.dismount.lift*(1-u*u)+.48*u*(1-u));}else e.mountLift=THREE.MathUtils.damp(e.mountLift||0,lift,e.cfg.attachLiftSpeed||18,dt);e.root.position.copy(e.position);e.root.position.y+=e.mountLift;if(!Number.isFinite(e.displayYaw))e.displayYaw=e.yaw;const turn=Math.atan2(Math.sin(e.yaw-e.displayYaw),Math.cos(e.yaw-e.displayYaw));e.displayYaw+=this.g.timeline?.running?turn:THREE.MathUtils.damp(0,turn,e.cfg.turnLambda??8,dt);e.root.rotation.y=e.displayYaw;if(!e.visual)return;e.visual.visible=!(e.type==='hugger'&&(this.g.cameraView||(this.g.cameraRig?.amount||0)>.01));e.animSpeed=THREE.MathUtils.damp(e.animSpeed||0,e.state==='Attached'?0:speed,10,dt);const play=e.animSpeed,moving=play>.05&&e.state!=='Attached';updateMonsterAnimation(e,dt,play,this.clock,moving);
 this.applyHugPose(e,dt,moving);
 if(moving){e.stepClock=(e.stepClock||0)+dt;if(e.stepClock>.6){e.stepClock=0;if(e.type==='walker')this.cue(e,'step');}}
 }
 witnessedCloset(spot){for(const e of this.instances.values())if(e.type==='walker'&&this.canSee(e)){e.hidingId=spot.id;e.aware=true;}}
 debug(){return [...this.instances.values()].map(e=>({id:e.id,type:e.type,state:e.state,position:e.position.toArray(),timer:e.timer,immunity:e.immunity,path:e.path?.map(p=>p.toArray()),lastSeen:e.lastSeen?.toArray(),assetError:e.assetError,assetLoaded:e.assetLoaded,animRole:e.anim?.role,animMode:e.anim?.catalog?.mode,animMissing:e.anim?.missing,animClips:e.anim?.catalog?.clips}));}
}
