import * as THREE from 'three';
import {attachHands} from './hands.js';
import {sampleClip} from './animator.js';

// Split only disconnected magazine shells; retain the source UVs and materials.
function extractMagazine(weapon,model){
 weapon.updateWorldMatrix(true,true);const magazine=new THREE.Group();magazine.name='ReloadMagazine';const owned=[];
 model.traverse(mesh=>{
  if(!mesh.isMesh||!mesh.geometry.index)return;
  const geometry=mesh.geometry,position=geometry.attributes.position,index=geometry.index;
  const parent=Array.from({length:position.count},(_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;},join=(a,b)=>{parent[find(a)]=find(b);};
  const points=new Map();for(let i=0;i<position.count;i++){const key=[position.getX(i),position.getY(i),position.getZ(i)].map(v=>v.toFixed(5)).join(',');if(points.has(key))join(i,points.get(key));else points.set(key,i);}
  for(let i=0;i<index.count;i+=3){join(index.getX(i),index.getX(i+1));join(index.getX(i),index.getX(i+2));}
  const transform=new THREE.Matrix4().copy(weapon.matrixWorld).invert().multiply(mesh.matrixWorld),groups=new Map(),point=new THREE.Vector3();
  for(let i=0;i<position.count;i++){const id=find(i);if(!groups.has(id))groups.set(id,new THREE.Box3());groups.get(id).expandByPoint(point.fromBufferAttribute(position,i).applyMatrix4(transform));}
  const selected=new Set();for(const [id,box]of groups){const size=box.getSize(new THREE.Vector3());if((size.y>.1&&size.x<.03&&box.min.y<-.08)||(box.max.y<-.085&&size.y<.015&&size.x>.025))selected.add(id);}
  if(!selected.size)return;const kept=[],removed=[];for(let i=0;i<index.count;i+=3){const target=selected.has(find(index.getX(i)))?removed:kept;target.push(index.getX(i),index.getX(i+1),index.getX(i+2));}
  const body=geometry.clone().setIndex(kept),part=geometry.clone().setIndex(removed);part.applyMatrix4(transform);body.computeBoundingSphere();part.computeBoundingSphere();mesh.geometry=body;owned.push(body,part);magazine.add(new THREE.Mesh(part,mesh.material));
 });weapon.add(magazine);return {magazine,owned};
}
const pose=(t,p,r=[0,0,0])=>({t,p,r});
const handTrack={duration:1,keys:[
 pose(0,[.15,-.38,-.2],[1.57,0,-.3]),pose(.17,[0,-.115,-.17],[1.57,0,0]),
 pose(.22,[0,-.115,-.17],[1.57,0,0]),pose(.40,[0,-.355,-.17],[1.57,0,0]),
 pose(.49,[0,-.355,-.17],[1.57,0,0]),pose(.63,[0,-.115,-.17],[1.57,0,0]),
 pose(.69,[0,-.11,-.17],[1.57,0,0]),pose(.79,[.04,-.15,-.19],[1.57,0,-.2]),pose(1,[.22,-.4,-.22],[1.57,0,-.4])
]};
const magazineTrack={duration:1,keys:[pose(0,[0,0,0]),pose(.22,[0,0,0]),pose(.4,[0,-.24,0]),pose(.49,[0,-.24,0]),pose(.63,[0,0,0]),pose(1,[0,0,0])]};
function fitThumb(support){
 // Thumb axes differ from the four fingers: fit its pad to the magazine side.
 support.updateWorldMatrix(true,true);
 const target=support.localToWorld(new THREE.Vector3(-.025,.057,-.017)),tip=support.getObjectByName('J_Left_HandThumb3');
 const joints=[2,1].map(i=>support.getObjectByName('J_Left_HandThumb'+i));
 for(let pass=0;pass<24;pass++)for(const joint of joints){
  support.updateWorldMatrix(true,true);const origin=joint.getWorldPosition(new THREE.Vector3());
  const from=tip.getWorldPosition(new THREE.Vector3()).sub(origin).normalize(),to=target.clone().sub(origin).normalize();
  const delta=new THREE.Quaternion(),parent=joint.parent.getWorldQuaternion(new THREE.Quaternion());
  delta.slerp(new THREE.Quaternion().setFromUnitVectors(from,to),.4);
  joint.quaternion.premultiply(parent.clone().invert().multiply(delta).multiply(parent));
 }
 support.updateWorldMatrix(true,true);
}
export async function preparePistolReload(root,weapon,model){
 const {magazine,owned}=extractMagazine(weapon,model),support=new THREE.Group();support.name='ReloadSupport';weapon.add(support);
 const fingers=Object.fromEntries(['thumb','index','middle','ring','pinky'].map(name=>[name,name==='thumb'?[[.6,0,0],[1,0,0],[.7,0,0]]:[[-.65,0,0],[-.9,0,0],[-.6,0,0]]]));
 await attachHands(support,'pistol',{anchor:{position:[0,0,0],rotation:[0,0,0]},hand:{side:'left',position:[0,0,0],rotation:[0,0,0],wrist:[0,0,0],scale:.9,fingers}});
 fitThumb(support);
 support.getObjectByName('WristSleeve').rotation.z+=Math.PI;
 root.userData.handMaterials.push(...support.userData.handMaterials);root.userData.handGeometries.push(...owned,...support.userData.handGeometries);
 root.userData.reloadRig={magazine,support};updatePistolReload(root,null);
}
export function updatePistolReload(root,time){
 const rig=root?.userData.reloadRig;if(!rig)return;const active=time!==null;
 rig.support.visible=active&&time>.03&&time<.97;
 const magazine=sampleClip(magazineTrack,active?time:0);rig.magazine.position.fromArray(magazine.p);rig.magazine.visible=!active||time<.4||time>=.49;
 if(active){const hand=sampleClip(handTrack,time);rig.support.position.fromArray(hand.p);rig.support.rotation.fromArray(hand.r);}
}

