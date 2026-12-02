import * as THREE from 'three';
import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
import {clone as skeletonClone} from 'three/addons/utils/SkeletonUtils.js';
import {ViewmodelAnimator} from './animator.js';
import {loadModel} from '../../core/model-cache.js';
import {VIEWMODELS,COMMON_CLIPS,VIEWMODEL_SETTINGS as SETTINGS} from './config.js';
import {HANDS_MODEL,needsHands,attachHands} from './hands.js';
import {GRIP_PRESETS,setGrip} from './grips.js';
import {preparePistolReload,updatePistolReload} from './pistol-reload.js';

export class ViewmodelSystem {
 constructor(game){
  this.g=game;this.scene=new THREE.Scene();const room=new RoomEnvironment(),pmrem=new THREE.PMREMGenerator(game.renderer);this.scene.environment=pmrem.fromScene(room,.04).texture;room.dispose();pmrem.dispose();this.camera=new THREE.PerspectiveCamera(SETTINGS.fov,1,SETTINGS.near,SETTINGS.far);
  this.fill=new THREE.HemisphereLight(0xdde8f3,0x454b36,.65);this.key=new THREE.DirectionalLight(0xfff5dd,.85);this.ambient=new THREE.AmbientLight(0xffffff,0);this.key.position.set(-1,2,2);this.scene.add(this.fill,this.key,this.key.target,this.ambient);
  this.lightColor=new THREE.Color();this.lightDirection=new THREE.Vector3();this.lightTarget=new THREE.Vector3();this.lightRotation=new THREE.Quaternion();
  this.motion=new THREE.Group();this.scene.add(this.motion);this.animator=new ViewmodelAnimator();this.assets=new Map();this.mixers=new Map();this.external=new Map();this.blocks=new Set();
  this.currentId=null;this.desiredId=null;this.clock=0;this.bobPhase=0;this.serial=0;this.dead=false;this.wall=0;this.walk=0;this.run=0;this.look=new THREE.Vector2();this.sway=new THREE.Vector2();this.hitStop=0;this.shake=0;this.flashTime=0;
  this.ray=new THREE.Raycaster();this.baseP=new THREE.Vector3();this.baseR=new THREE.Vector3();
  this.flash=new THREE.Mesh(new THREE.ConeGeometry(.025,.07,6),new THREE.MeshBasicMaterial({color:0xffe0a0,transparent:true,opacity:.85,depthTest:false}));this.flash.rotation.x=-Math.PI/2;this.flash.visible=false;this.scene.add(this.flash);
  this.worldFlash=new THREE.PointLight(0xffcf83,0,3,1.7);
  this.registerExternal('phone',{element:document.querySelector('#held-phone')});
 }
 get state(){return this.animator.state;}
 get busy(){return this.animator.busy;}
 get gameplayBusy(){return ['Attack','Reload','Heal'].includes(this.state)&&this.busy;}
 get current(){return this.currentId?this.assets.get(this.currentId):null;}
 get weaponRoot(){return ['pistol','knife','crowbar'].includes(this.currentId)?this.motion:null;}
 register(id,config){if(this.assets.has(id))throw Error('持有物已加载，不能覆盖配置');VIEWMODELS[id]=config;}
 registerMixer(id,mixer,actions={}){this.mixers.set(id,{mixer,actions});return()=>this.mixers.delete(id);}
 attach(id,node,socket){const root=this.prepare(id),parent=socket?root.getObjectByName(socket):root;if(!parent)throw Error('持有物挂点不存在');parent.add(node);return()=>node.removeFromParent();}
 playMixerAction(id,name,{fade=.15}={}){const entry=this.mixers.get(id),clip=entry?.actions[name];if(!clip)return false;entry.mixer.clipAction(clip).reset().fadeIn(fade).play();return true;}
 registerExternal(id,adapter){this.external.set(id,adapter);return()=>this.external.delete(id);}
 externalPose(id,styles){const entry=this.external.get(id);if(!entry)return;entry.styles={...styles};for(const [key,value]of Object.entries(styles))entry.element.style[key]=value;}
 claimExternal(id){if(!this.external.has(id))return false;this.cancelAction();this.removeCurrent();this.currentId=id;this.desiredId=id;this.animator.play('Equip',COMMON_CLIPS.Equip);return true;}
 releaseExternal(id){if(this.currentId===id){this.cancelAction();this.currentId=null;this.desiredId=null;}}
 onLook(dx,dy){this.look.x=THREE.MathUtils.clamp(this.look.x+dx*SETTINGS.swayScale,-.12,.12);this.look.y=THREE.MathUtils.clamp(this.look.y+dy*SETTINGS.swayScale,-.1,.1);}
 emit(event,detail={}){window.dispatchEvent(new CustomEvent('viewmodel:'+event,{detail:{item:this.currentId,...detail}}));this.g.audio.playViewmodel?.(event,detail);}
 resize(width,height){this.camera.aspect=width/height;this.camera.updateProjectionMatrix();}
 syncLighting(world,camera){
  // Reproduce world fill/key lighting in camera space. The studio environment
  // is only a weak reflection fallback in rooms without an environment map.
  if(this.lightingWorld!==world||this.lightCount!==world.children.length){this.lightingWorld=world;this.lightCount=world.children.length;this.worldLights=world.children.filter(o=>o.isLight);}
  const hemi=this.worldLights.find(o=>o.isHemisphereLight&&o.visible),sun=this.worldLights.find(o=>o.isDirectionalLight&&o.visible);
  this.fill.intensity=hemi?.intensity||0;if(hemi){this.fill.color.copy(hemi.color);this.fill.groundColor.copy(hemi.groundColor);}
  this.key.intensity=sun?.intensity||0;if(sun){this.key.color.copy(sun.color);sun.getWorldPosition(this.lightDirection);sun.target.getWorldPosition(this.lightTarget);camera.getWorldQuaternion(this.lightRotation).invert();this.key.position.copy(this.lightDirection.sub(this.lightTarget).applyQuaternion(this.lightRotation).normalize());}
  this.ambient.color.setRGB(0,0,0);let energy=0;for(const light of this.worldLights)if(light.isAmbientLight&&light.visible){this.ambient.color.add(this.lightColor.copy(light.color).multiplyScalar(light.intensity));energy+=light.intensity;}
  this.ambient.intensity=energy;if(energy)this.ambient.color.multiplyScalar(1/energy);
  this.scene.environmentIntensity=world.environment?(world.environmentIntensity??1):.08;
 }
 preload(){loadModel(HANDS_MODEL);for(const id of ['pistol','knife','crowbar','medkit'])if(VIEWMODELS[id]?.model)this.prepare(id);}
 prepare(id){
  if(this.assets.has(id))return this.assets.get(id);const cfg=VIEWMODELS[id];if(!cfg)throw Error('未知持有物：'+id);
  const root=new THREE.Group();root.userData.item=id;root.userData.ignoreRay=true;this.assets.set(id,root);
  const grip=GRIP_PRESETS[id];if(grip)root.position.fromArray(grip.pivot).negate();
  const weapon=new THREE.Group();weapon.name='HeldModel';if(grip){weapon.position.fromArray(grip.weapon.position);weapon.rotation.fromArray(grip.weapon.rotation);weapon.scale.setScalar(grip.weapon.scale);}root.add(weapon);
  if(cfg.external&&!this.previewId){root.userData.loaded=true;return root;}
  const finishHands=async(model)=>{if(needsHands(id))await attachHands(root,id,grip);if(id==='pistol'&&model)await preparePistolReload(root,weapon,model);if(this.assets.get(id)!==root){root.removeFromParent();root.userData.handMaterials?.forEach(m=>m.dispose());root.userData.handGeometries?.forEach(m=>m.dispose());return false;}return true;};
  if(cfg.procedural){this.buildProcedural(weapon,cfg.procedural);finishHands().then(ok=>{if(ok)root.userData.loaded=true;},e=>{root.userData.assetError=String(e.message);root.userData.loaded=true;});return root;}
  const mount=gltf=>{
   if(this.assets.get(id)!==root||root.userData.loaded)return;
   const model=gltf.scene.clone(true);if(cfg.modelRotation)model.rotation.set(...cfg.modelRotation);let box=new THREE.Box3().setFromObject(model),size=box.getSize(new THREE.Vector3());model.scale.multiplyScalar(cfg.size/Math.max(size.x,size.y,size.z));box.setFromObject(model);model.position.sub(box.getCenter(new THREE.Vector3()));
   weapon.add(model);
   const finish=()=>{
    if(root.userData.loaded)return;
    root.userData.loaded=true;root.userData.fromCache=true;root.userData.animations=gltf.animations.map(a=>a.name);
    root.userData.parts=[];model.traverse(node=>{if(/slide|magazine|bolt|trigger/i.test(node.name))root.userData.parts.push(node.name);});
    if(gltf.animations.length)this.registerMixer(id,new THREE.AnimationMixer(model),Object.fromEntries(gltf.animations.map(clip=>[clip.name,clip])));
   };
   if(needsHands(id)){finishHands(model).then(ok=>{if(ok)finish();},error=>{root.userData.assetError=String(error.message);finish();});return;}
   finish();
  };
  loadModel(cfg.model).then(mount,error=>{root.userData.assetError=String(error.message);});return root;
 }
 buildProcedural(root,kind){
  const dark=new THREE.MeshStandardMaterial({color:0x252c2b,roughness:.55}),metal=new THREE.MeshStandardMaterial({color:0x62706b,metalness:.5,roughness:.35});
  if(kind==='camera'){const body=new THREE.Mesh(new THREE.BoxGeometry(.2,.11,.12),dark),lens=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,.09,20),metal);lens.rotation.x=Math.PI/2;lens.position.z=-.08;const screen=new THREE.Mesh(new THREE.BoxGeometry(.12,.075,.008),new THREE.MeshBasicMaterial({color:0x7a9062}));screen.position.set(-.06,.01,.067);root.add(body,lens,screen);}
  else{const body=new THREE.Mesh(new THREE.CylinderGeometry(.028,.024,.22,16),dark);body.rotation.x=Math.PI/2;const cap=new THREE.Mesh(new THREE.CylinderGeometry(.04,.03,.05,16),metal);cap.rotation.x=Math.PI/2;cap.position.z=-.12;root.add(body,cap);}
 }
 removeCurrent(){this.current?.removeFromParent();}
 display(id){this.removeCurrent();this.currentId=id;if(!id)return;const cfg=VIEWMODELS[id],root=this.prepare(id);root.position.fromArray(GRIP_PRESETS[id]?.pivot||[0,0,0]).negate();root.rotation.set(0,0,0);root.scale.setScalar(cfg.scale??1);this.motion.add(root);this.camera.fov=GRIP_PRESETS[id]?.view.fov||cfg.observeFov||SETTINGS.fov;this.camera.updateProjectionMatrix();}
 async applyGrip(id,preset){setGrip(id,preset);const old=this.assets.get(id);this.assets.delete(id);old?.removeFromParent();old?.userData.handMaterials?.forEach(m=>m.dispose());old?.userData.handGeometries?.forEach(m=>m.dispose());this.mixers.delete(id);const root=this.prepare(id);if(this.currentId===id)this.display(id);return root;}
 switchTo(id){
  this.desiredId=id;if(id===this.currentId||this.busy)return;
  if(this.currentId){this.animator.play('Unequip',COMMON_CLIPS.Unequip,{onComplete:()=>{this.display(this.desiredId);if(this.currentId)this.equip();else this.animator.state='Holstered';}});}
  else{this.display(id);if(id)this.equip();}
 }
 weaponChanged(id,instance){if(this.weaponInstance===instance)return;this.weaponInstance=instance;this.emit('pickup',{instance});if(this.currentId===id&&!this.busy){this.desiredId=id;this.animator.play('Unequip',COMMON_CLIPS.Unequip,{onComplete:()=>{this.display(id);this.equip();}});}else if(this.choose()===id)this.switchTo(id);}
 equip(){this.emit('equip');this.animator.play('Equip',COMMON_CLIPS.Equip,{onComplete:()=>{if(this.desiredId!==this.currentId)this.switchTo(this.desiredId);}});}
 choose(){
  if(import.meta.env.DEV&&this.previewId)return this.previewId;
  const g=this.g;if(this.dead||!g.session||g.menuVisible)return null;
  for(const [id,entry]of this.external)if(entry.element&&!entry.element.hidden)return id;
  if(this.blocks.size||g.interaction.inspection.active||g.gate.reasons.has('reading')||g.gate.reasons.has('closet')||g.timeline.running)return null;
  if(this.state==='Heal'&&this.busy)return 'medkit';
  const weapon=g.houseStory.phase2?g.state?.survival?.weapon?.id||null:null;
  if(weapon)return weapon;
  if(g.cameraView)return 'camera';
  return null;
 }
 canStart(){return !this.dead&&!this.busy&&!this.blocks.size&&!this.g.interaction.inspection.active&&![...this.external.values()].some(a=>a.element&&!a.element.hidden);}
 attack(id,{duration,onHit,onComplete,onCancel}={}){
  if(!this.canStart()||this.currentId!==id)return false;const options=VIEWMODELS[id]?.clips.Attack;if(!options)return false;const variant=0,clip={...options[0],duration:duration||options[0].duration};
  if(id!=='pistol')this.emit('swing',{variant});return this.animator.play('Attack',clip,{onMarker:event=>{if(event!=='attack')return;this.emit('attack-phase',{variant,time:this.animator.action?.time});if(id==='pistol')this.muzzle();onHit?.();},onComplete:()=>{onComplete?.();this.switchTo(this.choose());},onCancel});
 }
 empty(){if(!this.canStart())return false;this.emit('empty');return this.animator.play('Attack',{duration:.14,keys:[{t:0,p:[0,0,0],r:[0,0,0]},{t:.2,p:[0,0,.008],r:[-.025,0,0]},{t:1,p:[0,0,0],r:[0,0,0]}]});}
 reload({duration,onComplete,onCancel}={}){
  if(!this.canStart()||this.currentId!=='pistol')return false;const clip={...VIEWMODELS.pistol.clips.Reload,duration:duration||VIEWMODELS.pistol.clips.Reload.duration};this.emit('reload');
  return this.animator.play('Reload',clip,{onMarker:event=>{if(event!=='reload-complete')this.emit(event);},onComplete:()=>{onComplete?.();this.switchTo(this.choose());},onCancel});
 }
 heal({duration=COMMON_CLIPS.Heal.duration,onComplete,onCancel}={}){
  if(!this.canStart())return false;const old=this.currentId;this.desiredId='medkit';const clip={...COMMON_CLIPS.Heal,duration};let swapped=!old;
  if(swapped)this.display('medkit');this.emit('heal',{item:'medkit'});
  return this.animator.play('Heal',clip,{onComplete:()=>{this.display(null);onComplete?.();this.switchTo(this.choose());},onMarker:()=>{},onCancel})&&!!(this.healSwap={old,swapped,at:COMMON_CLIPS.Heal.swapAt});
 }
 cancelAction(){updatePistolReload(this.assets.get('pistol'),null);this.animator.cancel();this.healSwap=null;this.hitStop=0;this.serial++;}
 cancelHeal(){if(this.state!=='Heal')return false;this.cancelAction();this.display(null);return true;}
 suspend(reason){this.blocks.add(reason);this.cancelAction();this.display(null);this.animator.state='Holstered';}
 resume(reason){this.blocks.delete(reason);}
 die(){this.cancelAction();this.dead=true;this.desiredId=null;this.flash.visible=false;this.flashTime=0;this.worldFlash.intensity=0;this.animator.play('Death',COMMON_CLIPS.Death,{onComplete:()=>{this.display(null);this.animator.state='Holstered';}});}
 reset(){this.cancelAction();this.display(null);this.weaponInstance=null;this.desiredId=null;this.dead=false;this.blocks.clear();this.look.set(0,0);this.sway.set(0,0);this.wall=this.walk=this.run=this.bobPhase=0;this.motion.position.set(0,0,0);this.motion.rotation.set(0,0,0);this.flash.visible=false;this.flashTime=0;this.worldFlash.removeFromParent();this.worldFlash.intensity=0;}
 prepareWorldLight(){if(this.worldFlash.parent!==this.g.world.scene)this.g.world.scene.add(this.worldFlash);}
 grabHandsPose(phase,time=0){
  if(!phase){this.grabHands?.removeFromParent();this.grabHands=null;return;}
  if(!this.grabHands){const source=this.assets.get('pistol')?.getObjectByName('GripAnchor');if(!source)return;this.grabHands=new THREE.Group();this.grabHands.add(skeletonClone(source));this.scene.add(this.grabHands);}
  const rise=phase==='rise',weight=['grab','slam','throw','rise'].includes(phase)?1:0;this.grabHands.visible=!!weight;
  this.grabHands.position.set(.16,-.27+(rise?.05:0),-.43);this.grabHands.rotation.set(rise?-.6:-.25,0,Math.sin(time*9)*.04);
 }
 muzzle(){this.flashTime=.055;this.flash.visible=true;this.emit('shoot');this.prepareWorldLight();this.worldFlash.position.copy(this.g.camera.position);this.worldFlash.intensity=4;}
 impact(monster,position){this.emit(monster?'hit-monster':'hit-environment',{position});if(this.currentId==='crowbar'){this.hitStop=SETTINGS.hitStop;this.shake=1;}this.emit('impact',{monster});}
 wallAmount(){const g=this.g;if(!g.world||!this.currentId||this.external.has(this.currentId))return 0;g.camera.updateMatrixWorld();g.world.scene.updateMatrixWorld(true);this.ray.setFromCamera(new THREE.Vector2(),g.camera);this.ray.far=SETTINGS.wallFar;const hit=this.ray.intersectObjects(g.world.scene.children,true).find(h=>g.player.visible(h.object)&&!h.object.userData.ignoreRay&&!(h.normal&&Math.abs(h.normal.y)>.7));return hit?1-THREE.MathUtils.smoothstep(hit.distance,SETTINGS.wallNear,SETTINGS.wallFar):0;}
 update(dt){
  const g=this.g;if(!g.session||g.menuVisible)return;if(g.paused||document.hidden||g.gate.reasons.has('settings'))return;dt=Math.max(0,dt);this.clock+=dt;
  if(!this.dead){const desired=this.choose();if(this.external.has(desired)&&!this.previewId){if(this.currentId!==desired)this.claimExternal(desired);}else if(this.external.has(this.currentId)&&!this.previewId){this.releaseExternal(this.currentId);this.switchTo(desired);}else this.switchTo(desired);}
  const stopped=Math.min(dt,this.hitStop);this.hitStop-=stopped;this.animator.update(dt-stopped);
  if(this.healSwap&&this.state==='Heal'&&this.animator.action){const swap=this.healSwap;if(!swap.swapped&&this.animator.action.time>=swap.at){this.display('medkit');swap.swapped=true;}}
  if(this.flashTime>0){this.flashTime=Math.max(0,this.flashTime-dt);this.flash.visible=this.flashTime>0;this.worldFlash.intensity=this.flashTime>0?4:0;}
  const blend=1-Math.exp(-SETTINGS.poseSpeed*dt),moving=g.gate.move&&(g.input.keys.has('KeyW')!==g.input.keys.has('KeyS')||g.input.keys.has('KeyA')!==g.input.keys.has('KeyD')),running=moving&&g.survival.movementMultiplier>1.05;
  this.walk=THREE.MathUtils.lerp(this.walk,(moving||this.previewMotion==='Walk'||this.previewMotion==='Sprint')?1:0,blend);this.run=THREE.MathUtils.lerp(this.run,(running||this.previewMotion==='Sprint')?1:0,blend);this.wall=THREE.MathUtils.lerp(this.wall,this.wallAmount(),blend);
  this.sway.lerp(this.look,blend);this.look.multiplyScalar(Math.exp(-SETTINGS.swayDecay*dt));this.shake*=Math.exp(-25*dt);
  if(!this.busy)this.animator.state=!this.currentId?'Holstered':this.previewMotion||(running?'Sprint':moving?'Walk':'Idle');
  const cfg=VIEWMODELS[this.currentId];if(!cfg)return;const grip=GRIP_PRESETS[this.currentId],view=grip?.view||cfg;const pose=this.animator.sample(),time=this.clock,breath=Math.sin(time*1.8)*(cfg.idle||0),bob=(cfg.walk||0)*this.walk+(cfg.sprint||0)*this.run;
  const p=pose.p.slice(),r=pose.r.slice();if(this.state==='Heal'&&this.healSwap&&!this.healSwap.swapped){const t=Math.min(1,this.animator.action.time/this.healSwap.at);p[1]=-t*.55;r[2]=t*.45;}
  if(grip&&this.state==='Attack'&&this.animator.action){const weight=Math.sin(Math.PI*this.animator.action.time/this.animator.action.clip.duration);for(let i=0;i<3;i++){p[i]+=grip.animation.position[i]*weight;r[i]+=grip.animation.rotation[i]*weight;}}
  this.bobPhase=(this.bobPhase+dt*(5+this.run*3))%(Math.PI*2);
  const phase=this.bobPhase,x=Math.sin(phase)*bob,y=Math.abs(Math.cos(phase))*bob;
  const drop=cfg.sprintDrop??.03,tilt=cfg.sprintTilt??.12,wallDrop=cfg.wallDrop??.55;
  const pivot=new THREE.Vector3(...(grip?.pivot||[0,0,0])).applyEuler(new THREE.Euler(...view.rotation));
  this.motion.position.set(view.position[0]+pivot.x+p[0]+x-this.sway.x*.15,view.position[1]+pivot.y+p[1]+breath-y-this.run*drop-this.wall*wallDrop,view.position[2]+pivot.z+p[2]+this.wall*.12);
  this.motion.rotation.set(view.rotation[0]+r[0]+this.sway.y+this.run*tilt+this.wall*.7,view.rotation[1]+r[1]+this.sway.x,view.rotation[2]+r[2]+Math.sin(phase)*bob*.8+this.shake*Math.sin(time*80)*SETTINGS.shake);
  if(this.current)this.current.visible=(!(this.currentId==='camera'&&g.cameraRig.amount>=.98)||!!this.previewId)&&(!this.external.has(this.currentId)||!!this.previewId);
  if(this.currentId==='pistol'){const offset=new THREE.Vector3(...cfg.muzzle).applyEuler(this.motion.rotation);this.flash.position.copy(this.motion.position).add(offset);}
  const external=this.external.get(this.currentId);if(external?.styles?.transform&&external.element)external.element.style.transform=external.styles.transform+` translate(${(-this.sway.x*12).toFixed(2)}px,${(breath*300).toFixed(2)}px)`;
  const mixer=this.mixers.get(this.currentId);mixer?.mixer.update(dt-stopped);
  updatePistolReload(this.assets.get('pistol'),this.currentId==='pistol'&&this.state==='Reload'&&this.animator.action?this.animator.action.time/this.animator.action.clip.duration:null);
 }
 render(renderer){if(!this.currentId&&!this.flash.visible&&!this.grabHands?.visible)return;const auto=renderer.autoClear;renderer.autoClear=false;try{renderer.clearDepth();renderer.render(this.scene,this.camera);}finally{renderer.autoClear=auto;}}
 renderWorld(render){const camera=this.g.camera,rotation=camera.quaternion.clone();try{if(this.shake&&!this.g.settings.value.reducedEffects){const amount=this.shake*SETTINGS.shake;camera.rotateX(Math.sin(this.clock*80)*amount);camera.rotateY(Math.cos(this.clock*95)*amount*.5);}render();}finally{camera.quaternion.copy(rotation);camera.updateMatrixWorld();}}
}





