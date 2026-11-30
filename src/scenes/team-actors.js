import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

export const TEAM_CAST=[
 {id:'lead',speaker:'团队负责人',asset:'/assets/models/female_character.glb',height:1.68,position:[9.3,-.65,15.1],phase:0},
 {id:'member',speaker:'团队成员',asset:'/assets/models/casual_male_character.glb',height:1.78,position:[8.4,-.65,15.5],phase:1.7}
];
const unitX=new THREE.Vector3(1,0,0),unitY=new THREE.Vector3(0,1,0),unitZ=new THREE.Vector3(0,0,1);
const smooth=(a,b,x)=>THREE.MathUtils.smoothstep(x,a,b);
function bone(name,x,y,z){const o=new THREE.Bone();o.name=name;o.position.set(x,y,z);return o;}

// The male asset is a single static T-pose. Build a small, blended runtime rig
// in its baked Y-up coordinate space; original GLB and UV/material data stay intact.
export function rigStaticCharacter(source){
 source.updateMatrixWorld(true);let original;source.traverse(o=>{if(o.isMesh)original=o;});
 if(!original)throw Error('人物模型没有网格');
 const geometry=original.geometry.clone().applyMatrix4(original.matrixWorld);geometry.computeBoundingBox();
 const box=geometry.boundingBox,height=box.max.y-box.min.y,cx=(box.max.x+box.min.x)/2;
 const root=bone('team_root',cx,box.min.y,0),spine=bone('team_spine',0,height*.58,0),head=bone('team_head',0,height*.30,0);root.add(spine);spine.add(head);
 const bones=[root,spine,head],parts={spine,head};
 for(const [side,sign]of[['left',1],['right',-1]]){const arm=bone('team_'+side+'_arm',sign*height*.115,height*.205,0),elbow=bone('team_'+side+'_elbow',sign*height*.19,0,0),hand=bone('team_'+side+'_hand',sign*height*.135,0,0);spine.add(arm);arm.add(elbow);elbow.add(hand);parts[side+'Arm']=arm;parts[side+'Elbow']=elbow;parts[side+'Hand']=hand;bones.push(arm,elbow,hand);}
 const p=geometry.attributes.position,indices=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){
  const x=(p.getX(i)-cx)/height,y=(p.getY(i)-box.min.y)/height,abs=Math.abs(x);
  const arm=smooth(.095,.16,abs)*smooth(.69,.75,y),elbow=smooth(.255,.325,abs),wrist=smooth(.405,.455,abs),upper=x>=0?3:6;
  const influences=arm>0?[[1,1-arm],[upper,arm*(1-elbow)],[upper+1,arm*elbow*(1-wrist)],[upper+2,arm*elbow*wrist]]:y>.84?[[1,1-smooth(.84,.93,y)],[2,smooth(.84,.93,y)]]:[[0,1-smooth(.48,.66,y)],[1,smooth(.48,.66,y)]];
  for(let j=0;j<influences.length;j++){indices[i*4+j]=influences[j][0];weights[i*4+j]=influences[j][1];}
 }
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
 const mesh=new THREE.SkinnedMesh(geometry,original.material);mesh.name='rigged male character';mesh.add(root);mesh.bind(new THREE.Skeleton(bones));mesh.userData.runtimeRig=true;
 const group=new THREE.Group();group.add(mesh);return {model:group,parts};
}
function femaleParts(model){const parts={};const names={spine:/^Spine2_/,head:/^Head_/,leftArm:/^LeftArm_/,rightArm:/^RightArm_/,leftElbow:/^LeftForeArm_/,rightElbow:/^RightForeArm_/,leftHand:/^LeftHand_/,rightHand:/^RightHand_/};model.traverse(o=>{if(o.isBone)for(const [key,pattern]of Object.entries(names))if(pattern.test(o.name))parts[key]=o;});return parts;}
function orientSegment(bone,child,direction){
 if(!bone||!child)return;bone.updateWorldMatrix(true,true);
 const from=child.getWorldPosition(new THREE.Vector3()).sub(bone.getWorldPosition(new THREE.Vector3())).normalize(),world=bone.getWorldQuaternion(new THREE.Quaternion()),parent=bone.parent.getWorldQuaternion(new THREE.Quaternion());
 const delta=new THREE.Quaternion().setFromUnitVectors(from,direction.clone().normalize());bone.quaternion.copy(parent.invert().multiply(delta.multiply(world)));bone.updateWorldMatrix(true,true);
}
function relaxArms(parts){for(const [side,sign]of[['left',1],['right',-1]]){orientSegment(parts[side+'Arm'],parts[side+'Elbow'],new THREE.Vector3(sign*.2,-1,.04));orientSegment(parts[side+'Elbow'],parts[side+'Hand'],new THREE.Vector3(sign*.07,-1,.2));}}
// The male T-pose keeps palms facing +Z after the arms drop. Roll each hand
// inward around the forearm so the palms face his body, not the camera.
function facePalmsInward(parts){
 for(const [side,sign]of[['left',1],['right',-1]]){
  const hand=parts[side+'Hand'];if(!hand?.parent)continue;
  const elbow=parts[side+'Elbow'];
  const axis=new THREE.Vector3();
  if(elbow){hand.getWorldPosition(axis).sub(elbow.getWorldPosition(new THREE.Vector3()));}
  if(axis.lengthSq()<1e-8)axis.set(0,-1,0);axis.normalize();
  hand.parent.updateWorldMatrix(true,false);
  const parent=hand.parent.getWorldQuaternion(new THREE.Quaternion());
  const localAxis=axis.applyQuaternion(parent.invert()).normalize();
  hand.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(localAxis,sign*Math.PI/2));
  hand.updateWorldMatrix(false,true);
 }
}
function deltaPose(actor,bone,axis,angle){if(!bone||!angle)return;bone.parent.updateWorldMatrix(true,false);const actorWorld=actor.root.getWorldQuaternion(new THREE.Quaternion()),parentWorld=bone.parent.getWorldQuaternion(new THREE.Quaternion());const localAxis=axis.clone().applyQuaternion(actorWorld).applyQuaternion(parentWorld.invert()).normalize();bone.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(localAxis,angle));bone.updateWorldMatrix(false,true);}
export function createTeamActor(gltf,config){
 const result=config.id==='member'?rigStaticCharacter(gltf.scene):{model:gltf.scene,parts:femaleParts(gltf.scene)},root=new THREE.Group(),visual=new THREE.Group();root.name='team '+config.id;root.userData.role=config.speaker;root.position.set(...config.position);root.add(visual);visual.add(result.model);
 result.model.updateMatrixWorld(true);result.model.traverse(o=>o.skeleton?.update());
 const box=new THREE.Box3().setFromObject(result.model),size=box.getSize(new THREE.Vector3()),scale=config.height/size.y;
 visual.scale.setScalar(scale);visual.position.set(-(box.min.x+box.max.x)*.5*scale,-box.min.y*scale,-(box.min.z+box.max.z)*.5*scale);
 // Pose while the actor has no scene yaw, so the targets use character-space axes.
 root.updateMatrixWorld(true);relaxArms(result.parts);if(config.id==='member')facePalmsInward(result.parts);root.updateMatrixWorld(true);
 const bases=new Map();for(const joint of Object.values(result.parts))bases.set(joint,joint.quaternion.clone());
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;o.userData.teamMember=config.id;}if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();o.computeBoundingSphere();}});
 return {config,root,visual,parts:result.parts,bases,speaking:0,yaw:0,collider:new THREE.Box3(new THREE.Vector3(config.position[0]-.29,config.position[1],config.position[2]-.29),new THREE.Vector3(config.position[0]+.29,config.position[1]+config.height,config.position[2]+.29))};
}
export async function loadTeamActors(){
 const loader=new GLTFLoader(),loaded=await Promise.allSettled(TEAM_CAST.map(c=>loader.loadAsync(c.asset)));
 const actors=[];try{for(let i=0;i<loaded.length;i++){if(loaded[i].status==='rejected')throw loaded[i].reason;actors.push(createTeamActor(loaded[i].value,TEAM_CAST[i]));}}catch(e){for(const result of loaded)if(result.status==='fulfilled')disposeObject(result.value.scene);for(const actor of actors)disposeObject(actor.root);throw e;}
 let speaker=null,time=0,disposed=false;
 return {actors,setSpeaker(value){speaker=value;},
 update(dt,player){if(disposed)return;time+=dt;for(const actor of actors){
 const c=actor.config,p=actor.parts,dx=player.x-actor.root.position.x,dz=player.z-actor.root.position.z,distance=Math.hypot(dx,dz),desired=Math.atan2(dx,dz),difference=Math.atan2(Math.sin(desired-actor.yaw),Math.cos(desired-actor.yaw));
 if(distance<9)actor.yaw+=difference*(1-Math.exp(-4*dt));actor.root.rotation.y=actor.yaw;
 actor.speaking=THREE.MathUtils.damp(actor.speaking,speaker===c.speaker?1:0,6,dt);for(const [joint,rest]of actor.bases)joint.quaternion.copy(rest);actor.root.updateMatrixWorld(true);
 const phase=time+c.phase,talk=actor.speaking;
 deltaPose(actor,p.spine,unitX,Math.sin(phase*1.7)*.009);deltaPose(actor,p.spine,unitZ,Math.sin(phase*.8)*.006);
 const headPosition=p.head?.getWorldPosition(new THREE.Vector3());const pitch=headPosition?THREE.MathUtils.clamp(Math.atan2(headPosition.y-player.y,Math.max(1,distance)),-.16,.16):0;
 deltaPose(actor,p.head,unitX,pitch+talk*Math.sin(phase*3.1)*.035);deltaPose(actor,p.head,unitY,THREE.MathUtils.clamp(difference,-.18,.18)*.4+Math.sin(phase*.7)*.008);
 deltaPose(actor,p.leftArm,unitX,talk*(.05+Math.sin(phase*2)*.035));deltaPose(actor,p.rightArm,unitX,talk*(-.04+Math.sin(phase*1.8)*.03));
 deltaPose(actor,p.leftElbow,unitX,-talk*(.14+Math.sin(phase*2.2)*.09));deltaPose(actor,p.rightElbow,unitX,-talk*(.10+Math.sin(phase*1.6+.8)*.07));
 deltaPose(actor,p.leftHand,unitZ,talk*Math.sin(phase*2.4)*.04);deltaPose(actor,p.rightHand,unitZ,talk*Math.sin(phase*2.1)*.04);
 }},
 faceImmediately(player){for(const actor of actors){actor.yaw=Math.atan2(player.x-actor.root.position.x,player.z-actor.root.position.z);actor.root.rotation.y=actor.yaw;actor.root.updateMatrixWorld(true);}},
 dispose(){if(disposed)return;disposed=true;for(const actor of actors){disposeObject(actor.root);actor.root.removeFromParent();}}
 };
}
function disposeObject(root){const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});skeletons.forEach(s=>s.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}
