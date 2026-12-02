import * as THREE from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {loadModel} from '../core/model-cache.js';
import {loadTeamActors,createTeamActor,poseTeamSupport,TEAM_CAST} from '../scenes/team-actors.js';
import {ENDINGS,ESCAPE_DIALOGUE} from './escape-config.js';
import {MONSTERS} from '../survival/monster-config.js';
import {attachHands} from '../player/viewmodel/hands.js';
import {GRIP_PRESETS} from '../player/viewmodel/grips.js';
import {ESCAPE_PULLBACK,escapeWhiteOut} from './ending-fade.js';
import {ESCAPE_FALL,escapeStage} from './escape-stage.js';
const ease=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
const v=a=>new THREE.Vector3(...a);
function aimBone(bone,child,target){if(!bone||!child)return;bone.updateWorldMatrix(true,true);const origin=bone.getWorldPosition(new THREE.Vector3()),from=child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize(),to=target.clone().sub(origin).normalize(),world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());bone.quaternion.copy(parent.invert().multiply(new THREE.Quaternion().setFromUnitVectors(from,to).multiply(world)));bone.updateWorldMatrix(false,true);}
// A single terminal owner: combat, input, autosave and recording stay blocked.
export class EndingPresentation {
 constructor(g){this.g=g;this.serial=0;this.active=false;}
 async start(kind,{preview=false,source=null}={}){
  const g=this.g;if(this.active||(!preview&&kind==='escape'&&!g.survival.escape.restored))return false;
  this.clear();const generation=++this.serial;this.active=true;this.kind=kind;this.preview=preview;this.source=source;this.time=0;this.ready=false;this.shown=false;
  if(preview)g.previewMode=true;
  if(!g.dead)g.beginDeath();g.setSaveDanger('ending',true);g.paused=false;g.setCameraMode(false);g.cameraRig.set(false,{instant:true});g.deathPresentation.clear();g.ui.hide();g.viewmodels.suspend('ending');
  for(const id of ['hud','combat-hud','house-objective','healing-status'])document.getElementById(id).hidden=true;
  this.fade=document.querySelector('#fade');this.fade.style.opacity=1;
  this.root=new THREE.Group();this.root.name='ending '+kind;this.root.userData.ignoreRay=true;g.world.scene.add(this.root);
  try{if(kind==='escape')await this.prepareEscape();else await this.prepareLost();if(generation!==this.serial)return false;this.ready=true;g.audio.sync(g);return true;}catch(error){if(generation!==this.serial)return false;this.error=String(error.message);g.ui.show('<h2>过场资源加载失败</h2><p>游戏存档已保留。</p><button id="ending-menu">返回主菜单</button>');g.ui.on('ending-menu',()=>g.menu());return false;}
 }
 async prepareEscape(){const g=this.g;this.team=await loadTeamActors({endingRig:true});if(!this.active){this.team.dispose();return;}for(const actor of this.team.actors)this.root.add(actor.root);
  const gltf=await new GLTFLoader().loadAsync(TEAM_CAST[1].asset);if(!this.active)return;
  this.jack=createTeamActor(gltf,{...TEAM_CAST[1],id:'member',speaker:'Jack',endingRig:true,position:[10.95,0,10.7]});this.jack.root.name='Jack (ending only)';this.root.add(this.jack.root);this.jack.root.visible=false;
  this.exitGround=this.escapeGround(10.95,15.25);
  this.team.actors[0].root.position.set(9.95,this.escapeGround(9.95,16.2),16.2);this.team.actors[1].root.position.set(11.95,this.escapeGround(11.95,16.2),16.2);
  this.lightState=[];g.world.scene.traverse(o=>{if(o.isHemisphereLight||o.isDirectionalLight){this.lightState.push({o,intensity:o.intensity,color:o.color.clone(),ground:o.groundColor?.clone()});o.intensity=o.isHemisphereLight?.32:.16;o.color.set(0x899cb6);if(o.groundColor)o.groundColor.set(0x141820);}});
  this.background=g.world.scene.background;this.fog=g.world.scene.fog;g.world.scene.background=new THREE.Color(0x182331);g.world.scene.fog=new THREE.Fog(0x182331,50,180);
  this.fill=new THREE.DirectionalLight(0x96a6bc,.12);this.fill.position.set(-20,8,40);this.root.add(this.fill);this.line=-1;
  this.faceLights=this.team.actors.map(()=>{const light=new THREE.SpotLight(0xffe8d7,2.8,3.2,.75,1,2);light.castShadow=false;this.root.add(light,light.target);return light;});
  this.caption=document.createElement('div');this.caption.id='ending-subtitle';this.caption.setAttribute('role','status');this.caption.setAttribute('aria-live','polite');this.caption.hidden=true;document.body.append(this.caption);
  // Use the existing van's bounds, not a replacement vehicle or rebuilt street.
  const van=g.world.root.getObjectByName('Ban');if(!van)throw Error('街区车辆模型缺失');const bounds=new THREE.Box3().setFromObject(van),vanCenter=bounds.getCenter(new THREE.Vector3());
  this.departure=[v([10.95,0,15.25]),v([10.95,0,23]),v([bounds.max.x+1,0,23]),v([vanCenter.x,0,bounds.min.z-.65])];this.departureLength=this.departure.slice(1).reduce((n,p,i)=>n+p.distanceTo(this.departure[i]),0);
  g.world.frontDoor.target=g.world.frontDoor.swing;g.world.frontDoor.holdOpen=60;
 }
 escapeGround(x,z){const ray=new THREE.Raycaster(new THREE.Vector3(x,2,z),new THREE.Vector3(0,-1,0),0,5);return ray.intersectObject(this.g.world.root,true).find(h=>h.point.y<.2&&h.face?.normal.clone().transformDirection(h.object.matrixWorld).y>.8)?.point.y??-.65;}
 async prepareLost(){const g=this.g,nav=g.survival.enemies.nav;
  // Stage only on a validated floor with clearance for both the monster and camera.
  const candidates=g.world.logic.safeLandings.filter(p=>{const floor=v(p.position).add(new THREE.Vector3(0,-1.65,0));return nav.valid(floor,1.25,true)&&[-.65,0,.65].every(z=>[-.35,0,.35].every(x=>{const ray=new THREE.Raycaster(floor.clone().add(new THREE.Vector3(x,.1,z)),new THREE.Vector3(0,1,0),0,2.55);return !ray.intersectObject(g.world.root,true).some(h=>g.player.visible(h.object)&&h.distance>.2);}));});
  if(!candidates.length)throw Error('没有足够净空的隐藏结局演出点');
  candidates.sort((a,b)=>v(a.position).distanceToSquared(g.camera.position)-v(b.position).distanceToSquared(g.camera.position));this.stage=v(candidates[0].position).add(new THREE.Vector3(0,-1.65,0));
  const gltf=await loadModel(MONSTERS.walker.model);if(!this.active)return;
  this.walker=new THREE.Group();const mesh=clone(gltf.scene),box=new THREE.Box3().setFromObject(mesh);mesh.scale.setScalar(1.9/box.getSize(new THREE.Vector3()).y);box.setFromObject(mesh);const center=box.getCenter(new THREE.Vector3());mesh.position.set(-center.x,-box.min.y,-center.z);this.walker.add(mesh);this.walker.position.copy(this.stage).add(new THREE.Vector3(0,0,-.65));this.root.add(this.walker);
  this.armBones=[];mesh.traverse(o=>{if(o.isBone&&/RightArm|LeftArm|ForeArm/.test(o.name))this.armBones.push({o,q:o.quaternion.clone()});});
  this.hands=new THREE.Group();this.hands.userData.ignoreRay=true;g.camera.add(this.hands);
  for(const side of ['left','right']){const handRoot=new THREE.Group();this.hands.add(handRoot);const preset=structuredClone(GRIP_PRESETS.knife);preset.hand.side=side;preset.anchor.position=[0,0,0];preset.anchor.rotation=[0,0,0];preset.hand.position=[side==='left'?-.18:.18,-.15,-.4];preset.hand.rotation=[Math.PI*.7,0,side==='left'?-.1:.1];preset.hand.wrist=[0,0,0];await attachHands(handRoot,'knife',preset);}
  this.gripArms=['Left','Right'].map(side=>{const find=part=>{let result;mesh.traverse(o=>{if(o.isBone&&o.name.includes(side+part+'_'))result=o;});return result;};return {upper:find('Arm'),fore:find('ForeArm'),hand:find('Hand')};});
  this.portal=new THREE.Group();this.portal.position.copy(this.stage).add(new THREE.Vector3(0,1.3,.52));this.root.add(this.portal);
  const disc=new THREE.Mesh(new THREE.CircleGeometry(.72,64),new THREE.MeshBasicMaterial({color:0x000000,side:THREE.DoubleSide}));this.portal.add(disc);
  for(let i=0;i<5;i++){const ring=new THREE.Mesh(new THREE.TorusGeometry(.73+i*.025,.008,6,96),new THREE.MeshBasicMaterial({color:i%2?0x242031:0x565065,transparent:true,opacity:.55,depthWrite:false}));ring.rotation.z=i*.5;this.portal.add(ring);}this.portal.visible=false;
  const light=new THREE.PointLight(0x9c8ca9,9,6);light.position.copy(this.stage).add(new THREE.Vector3(.5,2,.3));this.root.add(light);
  this.hiddenEnemies=[];for(const e of g.survival.enemies.instances.values()){this.hiddenEnemies.push([e.root,e.root.visible]);e.root.visible=false;}
 }
 update(dt){if(!this.active||!this.ready||this.shown)return;this.time+=dt;const t=this.time;if(this.kind==='escape')this.escape(t,dt);else this.lost(t,dt);}
 escape(t,dt){const g=this.g,c=g.camera,j=this.jack,actors=this.team.actors;
  this.fade.style.backgroundColor=t>=ESCAPE_PULLBACK.start?'#fff':'#000';
  this.fade.style.opacity=t<.65?1-ease(t/.65):escapeWhiteOut(t);
  const stage=escapeStage(t);
  if(t<27){
   c.position.set(10.95,this.escapeGround(10.95,stage.z)+stage.height,stage.z);
   for(const [i,actor]of actors.entries()){const x=10.95+(i?1:-1)*(1-.4*stage.near),z=16.2-.35*stage.near;actor.root.position.set(x,this.escapeGround(x,z)-stage.support*.26,z);}
  }
  else{const a=ease((t-27)/18),distance=THREE.MathUtils.clamp((t-27)/22,0,1)*this.departureLength;let left=distance,point=this.departure[0].clone(),direction=new THREE.Vector3(0,0,1);for(let i=1;i<this.departure.length;i++){const from=this.departure[i-1],to=this.departure[i],length=from.distanceTo(to);if(left<=length){point.lerpVectors(from,to,left/length);direction.copy(to).sub(from).normalize();break;}left-=length;point.copy(to);}
   const yaw=Math.atan2(direction.x,direction.z),right=new THREE.Vector3(direction.z,0,-direction.x);j.root.visible=true;j.root.position.copy(point);j.root.rotation.y=yaw;
   actors[0].root.position.copy(point).addScaledVector(right,-.65).addScaledVector(direction,.8);actors[1].root.position.copy(point).addScaledVector(right,.65).addScaledVector(direction,.5);for(const actor of [j,...actors]){actor.yaw=yaw;actor.root.rotation.y=yaw;const ray=new THREE.Raycaster(actor.root.position.clone().add(new THREE.Vector3(0,2,0)),new THREE.Vector3(0,-1,0),0,5),hit=ray.intersectObject(g.world.root,true).find(h=>h.point.y<.1&&h.face?.normal.clone().transformDirection(h.object.matrixWorld).y>.8);actor.root.position.y=hit?hit.point.y+.012:-1;}
   c.position.set(10.95+16*a,this.exitGround+1.65+23*a,15.25-22*a);c.lookAt(point.clone().add(new THREE.Vector3(0,.8,0)));j.root.rotation.z=Math.sin(t*7)*.025;
   for(const actor of [j,...actors]){const stride=Math.sin(t*7+(actor===j?0:1));for(const side of ['left','right']){const arm=actor.parts[side+'Arm'];if(arm){arm.quaternion.copy(actor.bases.get(arm));arm.rotation.x+=stride*(side==='left'?.3:-.3);}}}
  }
  this.team.update(dt,c.position);
  if(t<27){
   this.team.faceImmediately(c.position);for(const actor of actors)poseTeamSupport(actor,stage.support,c.position);
   this.root.updateWorldMatrix(true,true);const faces=actors.map(actor=>actor.parts.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.07,0))),center=faces[0].clone().lerp(faces[1],.5);
   if(t<4)c.lookAt(10.95,this.exitGround+1.3,22);
   else if(t<5.4){const ground=new THREE.Vector3(10.95,this.exitGround+.05,16.2),contact=ESCAPE_FALL.start+ESCAPE_FALL.duration;if(t<contact)c.lookAt(new THREE.Vector3(10.95,this.exitGround+1.3,22).lerp(ground,ease((t-ESCAPE_FALL.start)/ESCAPE_FALL.duration)));else c.lookAt(ground.lerp(center,ease((t-contact-.12)/(5.4-contact-.12))));}
   else if(t<8)c.lookAt(center);
   else if(t<24)c.lookAt(faces[0].clone().lerp(faces[1],stage.look));
   else{c.lookAt(center);const startPitch=c.rotation.x,startYaw=Math.atan2(c.position.x-center.x,c.position.z-center.z),yaw=startYaw<0?startYaw+Math.PI*2:startYaw;c.rotation.set(THREE.MathUtils.lerp(startPitch,.02,ease((t-24)/.5)),yaw+(Math.PI*2-yaw)*stage.turn/Math.PI,0,'YXZ');}
   c.rotation.z+=stage.roll;
   c.rotation.x+=stage.impactPitch;
  }
  this.root.updateWorldMatrix(true,true);for(const [i,light]of this.faceLights.entries()){
   const actor=actors[i],face=actor.parts.head.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0,.06,0)),toward=c.position.clone().sub(face);toward.y=0;if(toward.lengthSq()<.01)toward.set(0,0,-1);toward.normalize();
   light.position.copy(face).addScaledVector(toward,.9);light.position.y+=.25;light.target.position.copy(face);light.intensity=2.8*(1-ease((t-24)/3));
  }
  if(t>=27)for(const actor of [j,...actors]){actor.yaw=j.root.rotation.y;actor.root.rotation.y=j.root.rotation.y;const stride=t>49?0:Math.sin((t-27)*6+(actor===j?0:1));for(const [side,sign]of [['left',1],['right',-1]]){const leg=actor.parts[side+'Leg'],knee=actor.parts[side+'Knee'],arm=actor.parts[side+'Arm'];for(const joint of [leg,knee,arm])if(joint)joint.quaternion.copy(actor.bases.get(joint));if(leg)leg.rotation.x+=sign*stride*.38;if(knee)knee.rotation.x+=Math.max(0,-sign*stride)*.45;if(arm)arm.rotation.x-=sign*stride*.3;}actor.parts.spine.quaternion.copy(actor.bases.get(actor.parts.spine));actor.parts.spine.rotation.x+=.06;}
  const index=ESCAPE_DIALOGUE.findLastIndex(line=>t>=line.at),line=ESCAPE_DIALOGUE[index],speaking=line&&t<line.at+line.duration;
  if(index!==this.line){this.line=index;this.caption.textContent=line?line.speaker+'：'+line.text:'';}
  this.team.setSpeaker(speaking?line.speaker:null);this.caption.hidden=!speaking;
  if(t>=ESCAPE_PULLBACK.start+ESCAPE_PULLBACK.duration+ESCAPE_PULLBACK.titleDelay)this.finish();
 }
 lost(t){const g=this.g,c=g.camera,p=this.stage;this.fade.style.opacity=t<.55?1-ease(t/.55):t>8?ease((t-8)/1.2):0;
  const takeover=this.source?.startsWith('keeper');const rise=ease((t-1.6)/1.7),throwing=ease((t-6.6)/1.4),struggle=t>3.3&&t<5.1?Math.sin(t*25)*.025:0;
  this.walker.position.copy(p).add(new THREE.Vector3(0,0,-.65-(1-ease(t/1.6))*(takeover?1.1:.25)));this.walker.rotation.y=0;
  for(const {o,q}of this.armBones){o.quaternion.copy(q);o.rotation.x-=rise*1.05;}
  c.position.copy(p).add(new THREE.Vector3(struggle,1.4+rise*.65-throwing*.35,.12+throwing*.7));
  for(const [i,arm]of this.gripArms.entries()){const sign=i?1:-1,neck=c.position.clone().add(new THREE.Vector3(sign*.09,-.21,-.02)),elbow=p.clone().add(new THREE.Vector3(sign*.38,1.15+rise*.45,-.15));aimBone(arm.upper,arm.fore,elbow);aimBone(arm.fore,arm.hand,neck);}
  const target=p.clone().add(new THREE.Vector3(0,1.55,-.65));if(t>5.1){const a=ease((t-5.1)/1.2);target.lerp(p.clone().add(new THREE.Vector3(0,1.3,1.5)),a);}c.lookAt(target);c.rotation.z+=struggle*1.8;
  this.portal.visible=t>4.6;this.portal.scale.setScalar(ease((t-4.6)/1.2));this.portal.rotation.z=t*.5;
  this.hands.visible=t>1.6&&t<7.6;this.hands.position.y=.1+rise*.06;this.hands.rotation.z=struggle*2;this.hands.rotation.x=Math.sin(t*24)*.06*(t>3.3&&t<5.1?1:0);
  if(t>=9.3)this.finish();
 }
 finish(){if(this.caption)this.caption.hidden=true;this.shown=true;this.fade.style.opacity=1;const g=this.g,e=ENDINGS[this.kind];g.releasePointer();g.ui.show(`<h2>${e.title}</h2><p>${e.text}</p><button id="ending-menu">${this.preview?'结束预览 · 返回主菜单':'回到主菜单'}</button>`,this.kind==='escape'?'ending-white':'');g.ui.on('ending-menu',()=>this.preview?g.menu():g.endRun());}
 clear(){this.caption?.remove();this.caption=null;this.faceLights=null;this.fade?.style.removeProperty('background-color');this.serial++;this.active=false;this.ready=false;this.team?.dispose();this.team=null;this.hands?.removeFromParent();this.hands=null;this.root?.removeFromParent();this.root=null;if(this.lightState)for(const {o,intensity,color,ground}of this.lightState){o.intensity=intensity;o.color.copy(color);if(ground)o.groundColor.copy(ground);}if(this.lightState&&this.g.world){this.g.world.scene.background=this.background;this.g.world.scene.fog=this.fog;}this.lightState=null;for(const [root,visible]of this.hiddenEnemies||[])root.visible=visible;this.hiddenEnemies=[];this.g.viewmodels?.resume('ending');}
}
