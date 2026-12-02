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
export function rigStaticCharacter(source,fullBody=false){
 source.updateMatrixWorld(true);let original;source.traverse(o=>{if(o.isMesh)original=o;});
 if(!original)throw Error('人物模型没有网格');
 const geometry=original.geometry.clone().applyMatrix4(original.matrixWorld);geometry.computeBoundingBox();
 const box=geometry.boundingBox,height=box.max.y-box.min.y,cx=(box.max.x+box.min.x)/2;
 const root=bone('team_root',cx,box.min.y,0),spine=bone('team_spine',0,height*.58,0),head=bone('team_head',0,height*.30,0);root.add(spine);spine.add(head);
 const bones=[root,spine,head],parts={spine,head};
 for(const [side,sign]of[['left',1],['right',-1]]){const arm=bone('team_'+side+'_arm',sign*height*.115,height*.205,0),elbow=bone('team_'+side+'_elbow',sign*height*.19,0,0),hand=bone('team_'+side+'_hand',sign*height*.105,0,0);spine.add(arm);arm.add(elbow);elbow.add(hand);parts[side+'Arm']=arm;parts[side+'Elbow']=elbow;parts[side+'Hand']=hand;bones.push(arm,elbow,hand);}
 // Finger landmarks measured on the source T-pose, as fractions of its height.
 const digits=[['Index',.442,.791,.043],['Middle',.453,.778,.048],['Ring',.447,.765,.042],['Little',.434,.754,.033],['Thumb',.411,.804,.046]],fingers={};
 for(const [side,sign]of[['left',1],['right',-1]]){
  fingers[side]=digits.map(([name,x,y,length])=>{
   const chain=[];let parent=parts[side+'Hand'];
   for(let j=0;j<3;j++){
    const node=bone(`team_${side}_${name}_${j+1}`,sign*height*(j?length/3:x-.410),height*(j?(name==='Thumb'?length*.16:0):y-.785),0);
    parent.add(node);parent=node;chain.push(bones.length);bones.push(node);parts[side+name+(j+1)]=node;
   }
   return {name,x,y,length,chain};
  });
 }
 const legs={};if(fullBody)for(const [side,sign]of [['left',1],['right',-1]]){const hip=bone('ending_'+side+'_hip',sign*height*.055,height*.49,0),knee=bone('ending_'+side+'_knee',0,-height*.245,0),foot=bone('ending_'+side+'_foot',0,-height*.22,0);root.add(hip);hip.add(knee);knee.add(foot);legs[side]=[bones.length,bones.length+1,bones.length+2];bones.push(hip,knee,foot);parts[side+'Leg']=hip;parts[side+'Knee']=knee;parts[side+'Foot']=foot;}
 const p=geometry.attributes.position,indices=new Uint16Array(p.count*4),weights=new Float32Array(p.count*4);
 for(let i=0;i<p.count;i++){
  const x=(p.getX(i)-cx)/height,y=(p.getY(i)-box.min.y)/height,abs=Math.abs(x);
  const arm=smooth(.095,.16,abs)*smooth(.69,.75,y),elbow=smooth(.255,.325,abs),wrist=smooth(.385,.420,abs),upper=x>=0?3:6;
  let influences=arm>0?[[1,1-arm],[upper,arm*(1-elbow)],[upper+1,arm*elbow*(1-wrist)],[upper+2,arm*elbow*wrist]]:y>.84?[[1,1-smooth(.84,.93,y)],[2,smooth(.84,.93,y)]]:[[0,1-smooth(.48,.66,y)],[1,smooth(.48,.66,y)]];
  if(abs>.415&&y>.735&&y<.85){
   // Blend across the finger webs, including duplicated UV seam vertices.
   // A hard nearest-finger split tears the low-poly palm when fingers curl.
   const nearby=fingers[x>=0?'left':'right'].map(f=>({f,w:Math.exp(-Math.pow((y-f.y)/.009,2))}));
   const total=nearby.reduce((sum,{w})=>sum+w,0),combined=new Map();
   const add=(index,w)=>combined.set(index,(combined.get(index)||0)+w);
   for(const {f,w}of nearby){
    const start=f.name==='Thumb'?.416:f.x,amount=smooth(start-.004,start+.010,abs),share=w/total;
    const t=THREE.MathUtils.clamp((abs-start)/f.length,0,1),middle=smooth(.23,.50,t),tip=smooth(.62,.86,t);
    add(upper+2,share*(1-amount));add(f.chain[0],share*amount*(1-middle));add(f.chain[1],share*amount*middle*(1-tip));add(f.chain[2],share*amount*middle*tip);
   }
   influences=[...combined].sort((a,b)=>b[1]-a[1]).slice(0,4);
   const sum=influences.reduce((value,pair)=>value+pair[1],0);for(const pair of influences)pair[1]/=sum;
  }
  if(fullBody&&y<.49){const leg=legs[x>=0?'left':'right'],amount=1-smooth(.39,.49,y),knee=1-smooth(.20,.29,y);influences=[[0,1-amount],[leg[0],amount*(1-knee)],[leg[1],amount*knee]];}
  for(let j=0;j<influences.length;j++){indices[i*4+j]=influences[j][0];weights[i*4+j]=influences[j][1];}
 }
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(indices,4));geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
 const mesh=new THREE.SkinnedMesh(geometry,original.material);mesh.name='rigged male character';mesh.add(root);mesh.bind(new THREE.Skeleton(bones));mesh.userData.runtimeRig=true;
 const group=new THREE.Group();group.add(mesh);return {model:group,parts};
}
function femaleParts(model){const parts={};const names={spine:/^Spine2_/,head:/^Head_/,leftArm:/^LeftArm_/,rightArm:/^RightArm_/,leftElbow:/^LeftForeArm_/,rightElbow:/^RightForeArm_/,leftHand:/^LeftHand_/,rightHand:/^RightHand_/,leftLeg:/^LeftUpLeg_/,rightLeg:/^RightUpLeg_/,leftKnee:/^LeftLeg_/,rightKnee:/^RightLeg_/};model.traverse(o=>{if(o.isBone)for(const [key,pattern]of Object.entries(names))if(pattern.test(o.name))parts[key]=o;});return parts;}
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
export function poseTeamSupport(actor,weight,target){
 if(weight<=0)return;const p=actor.parts;
 deltaPose(actor,p.spine,unitX,.58*weight);deltaPose(actor,p.head,unitX,-.18*weight);
 for(const [side,sign]of [['left',1],['right',-1]]){
  deltaPose(actor,p[side+'Leg'],unitX,-.34*weight);deltaPose(actor,p[side+'Knee'],unitX,.65*weight);
  const hand=target.clone().add(new THREE.Vector3(sign*.16,-.20,.13));
  const shoulder=p[side+'Arm'];if(!shoulder)continue;
  actor.root.updateWorldMatrix(true,true);const elbow=shoulder.getWorldPosition(new THREE.Vector3()).lerp(hand,.55);elbow.y-=.12;
  // Blend from the standing arm pose into a two-handed supporting reach.
  for(const [bone,child,to]of [[shoulder,p[side+'Elbow'],elbow],[p[side+'Elbow'],p[side+'Hand'],hand]]){
   if(!bone||!child)continue;actor.root.updateWorldMatrix(true,true);const before=bone.quaternion.clone(),origin=bone.getWorldPosition(new THREE.Vector3());orientSegment(bone,child,to.clone().sub(origin));const reached=bone.quaternion.clone();bone.quaternion.copy(before).slerp(reached,weight);
  }
 }
}
function relaxFingers(parts){
 for(const [side,sign]of[['left',1],['right',-1]])for(const [digit,scale]of[['Index',.85],['Middle',1],['Ring',1.1],['Little',1.2],['Thumb',.5]])for(let j=1;j<=3;j++){
  const joint=parts[side+digit+j];if(!joint)continue;
  joint.quaternion.setFromAxisAngle(unitY,-sign*[.18,.28,.20][j-1]*scale);
  if(digit==='Thumb'&&j===1)joint.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(unitZ,-sign*.12));
 }
}
export function createTeamActor(gltf,config){
 const result=config.id==='member'?rigStaticCharacter(gltf.scene,config.endingRig):{model:gltf.scene,parts:femaleParts(gltf.scene)},root=new THREE.Group(),visual=new THREE.Group();root.name='team '+config.id;root.userData.role=config.speaker;root.position.set(...config.position);root.add(visual);visual.add(result.model);
 result.model.updateMatrixWorld(true);result.model.traverse(o=>o.skeleton?.update());
 const box=new THREE.Box3().setFromObject(result.model),size=box.getSize(new THREE.Vector3()),scale=config.height/size.y;
 visual.scale.setScalar(scale);visual.position.set(-(box.min.x+box.max.x)*.5*scale,-box.min.y*scale,-(box.min.z+box.max.z)*.5*scale);
 // Pose while the actor has no scene yaw, so the targets use character-space axes.
 root.updateMatrixWorld(true);relaxArms(result.parts);if(config.id==='member'){facePalmsInward(result.parts);relaxFingers(result.parts);}root.updateMatrixWorld(true);
 const bases=new Map();for(const joint of Object.values(result.parts))bases.set(joint,joint.quaternion.clone());
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;o.userData.teamMember=config.id;}if(o.isSkinnedMesh){o.skeleton.update();o.computeBoundingBox();o.computeBoundingSphere();}});
 return {config,root,visual,parts:result.parts,bases,speaking:0,yaw:0,collider:new THREE.Box3(new THREE.Vector3(config.position[0]-.29,config.position[1],config.position[2]-.29),new THREE.Vector3(config.position[0]+.29,config.position[1]+config.height,config.position[2]+.29))};
}
export async function loadTeamActors({endingRig=false}={}){
 const loader=new GLTFLoader(),loaded=await Promise.allSettled(TEAM_CAST.map(c=>loader.loadAsync(c.asset)));
 const actors=[];try{for(let i=0;i<loaded.length;i++){if(loaded[i].status==='rejected')throw loaded[i].reason;actors.push(createTeamActor(loaded[i].value,{...TEAM_CAST[i],endingRig}));}}catch(e){for(const result of loaded)if(result.status==='fulfilled')disposeObject(result.value.scene);for(const actor of actors)disposeObject(actor.root);throw e;}
 let speaker=null,time=0,disposed=false;
 return {actors,setSpeaker(value){if(value!==speaker){const actor=actors.find(a=>a.config.speaker===value);if(actor){actor.talkTime=0;actor.line=(actor.line||0)+1;}}speaker=value;},
 update(dt,player){if(disposed)return;time+=dt;for(const actor of actors){
 const c=actor.config,p=actor.parts,dx=player.x-actor.root.position.x,dz=player.z-actor.root.position.z,distance=Math.hypot(dx,dz),desired=Math.atan2(dx,dz),difference=Math.atan2(Math.sin(desired-actor.yaw),Math.cos(desired-actor.yaw));
 if(distance<9)actor.yaw+=difference*(1-Math.exp(-4*dt));actor.root.rotation.y=actor.yaw;
 actor.speaking=THREE.MathUtils.damp(actor.speaking,speaker===c.speaker?1:0,6,dt);for(const [joint,rest]of actor.bases)joint.quaternion.copy(rest);actor.root.updateMatrixWorld(true);
 if(speaker===c.speaker)actor.talkTime=(actor.talkTime||0)+dt;
 const phase=time+c.phase,talk=actor.speaking,phrase=((actor.talkTime||0)+c.phase*.15)%5.8;
 const gesture=smooth(0,.65,phrase)*(1-smooth(3.6,5.6,phrase));
 const beat=Math.sin(phase*3.2)*.07+Math.sin(phase*1.7+.8)*.035;
 deltaPose(actor,p.spine,unitX,Math.sin(phase*1.7)*.009+talk*gesture*.018);deltaPose(actor,p.spine,unitZ,Math.sin(phase*.8)*.006+talk*gesture*Math.sin(phase*.9)*.022);
 const headPosition=p.head?.getWorldPosition(new THREE.Vector3());const pitch=headPosition?THREE.MathUtils.clamp(Math.atan2(headPosition.y-player.y,Math.max(1,distance)),-.16,.16):0;
 const listening=speaker&&speaker!==c.speaker?1-talk:0;
 deltaPose(actor,p.head,unitX,pitch+talk*gesture*Math.sin(phase*2.8)*.045+listening*Math.sin(phase*1.4)*.018);deltaPose(actor,p.head,unitY,THREE.MathUtils.clamp(difference,-.18,.18)*.4+Math.sin(phase*.7)*.008);
 const dominant=(actor.line||0)%2===0?'left':'right';
 for(const [side,sign]of[['left',1],['right',-1]]){
  const weight=talk*gesture*(side===dominant?1:.43+.12*Math.sin(phase*.7));
  deltaPose(actor,p[side+'Arm'],unitX,-weight*(.27+beat));
  deltaPose(actor,p[side+'Arm'],unitZ,sign*weight*.15);
  deltaPose(actor,p[side+'Elbow'],unitX,-weight*(.83+beat*1.4));
  deltaPose(actor,p[side+'Hand'],unitZ,-sign*weight*(.20+beat*.4));
  deltaPose(actor,p[side+'Hand'],unitX,weight*.09);
 }
 }},
 faceImmediately(player){for(const actor of actors){actor.yaw=Math.atan2(player.x-actor.root.position.x,player.z-actor.root.position.z);actor.root.rotation.y=actor.yaw;actor.root.updateMatrixWorld(true);}},
 dispose(){if(disposed)return;disposed=true;for(const actor of actors){disposeObject(actor.root);actor.root.removeFromParent();}}
 };
}
function disposeObject(root){const geometries=new Set(),materials=new Set(),textures=new Set(),skeletons=new Set();root.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.skeleton)skeletons.add(o.skeleton);for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){materials.add(m);for(const value of Object.values(m))if(value?.isTexture)textures.add(value);}});skeletons.forEach(s=>s.dispose());geometries.forEach(g=>g.dispose());textures.forEach(t=>t.dispose());materials.forEach(m=>m.dispose());}
