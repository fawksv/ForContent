import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {loadModel} from '../../core/model-cache.js';
import {GRIP_PRESETS} from './grips.js';

export const HANDS_MODEL='vr_hands.glb';

const FINGERS=['Thumb','Index','Middle','Ring','Pinky'];

// Right fingers extend along local -Y. Positive local X flexes toward the palm.
export const WEAPON_HANDS=Object.fromEntries(Object.entries(GRIP_PRESETS).map(([id,p])=>[id,p.hand]));
export function needsHands(id){return !!GRIP_PRESETS[id];}
export async function attachHands(root,id,preset=GRIP_PRESETS[id]){
 const cfg=preset?.hand;if(!cfg||root.userData.handsAttached)return;
 const gltf=await loadModel(HANDS_MODEL);
 const anchor=new THREE.Group();anchor.name='GripAnchor';anchor.position.fromArray(preset.anchor.position);anchor.rotation.fromArray(preset.anchor.rotation);root.add(anchor);
 const wrapper=new THREE.Group();wrapper.name='ViewmodelHands';anchor.add(wrapper);
 const model=SkeletonUtils.clone(gltf.scene);wrapper.add(model);
 const materials=new Map();
 model.traverse(node=>{
  if(!node.isSkinnedMesh)return;node.frustumCulled=false;
  const adapt=source=>{if(materials.has(source))return materials.get(source);const mat=source.clone();mat.color.set('#bd9d89');mat.roughness=.82;mat.metalness=0;mat.emissive?.setHex(0);mat.emissiveIntensity=0;mat.envMapIntensity=.3;mat.flatShading=false;materials.set(source,mat);return mat;};
  node.material=Array.isArray(node.material)?node.material.map(adapt):adapt(node.material);
  if(!node.geometry.attributes.normal)node.geometry.computeVertexNormals();
 });
 const hide=model.getObjectByName(cfg.side==='right'?'J_Left':'J_Right');if(hide)hide.scale.setScalar(0);
 const prefix=cfg.side==='left'?'J_Left_Hand':'J_Right_Hand',missing=[];
 for(const finger of FINGERS)for(let joint=1;joint<=3;joint++){
  const bone=model.getObjectByName(prefix+finger+joint),angles=cfg.fingers[finger.toLowerCase()][joint-1];
  if(!bone){missing.push(prefix+finger+joint);continue;}
  bone.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...angles)));
 }
 model.scale.multiplyScalar(cfg.scale);wrapper.updateMatrixWorld(true);
 const wrist=model.getObjectByName(prefix);
 if(!wrist)throw Error('手模型缺少手腕骨骼 '+prefix);
 const rotation=new THREE.Euler(...cfg.rotation),q=new THREE.Quaternion().setFromEuler(rotation).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...cfg.wrist)));
 rotation.setFromQuaternion(q);alignWrist(wrapper,wrist,cfg.position,rotation.toArray().slice(0,3));
 // The supplied asset stops at the wrist. A simple cloth sleeve covers that
 // cut without fabricating a second skin rig or changing the source GLB.
 const cuff=new THREE.Group();cuff.name='WristSleeve';cuff.position.fromArray(cfg.position);cuff.quaternion.copy(q);cuff.scale.setScalar(cfg.scale);anchor.add(cuff);
 const sleeve=new THREE.Mesh(new THREE.CylinderGeometry(.031,.046,.3,12,1,true),new THREE.MeshStandardMaterial({color:0x20282a,roughness:.96,metalness:0}));sleeve.position.y=.15;cuff.add(sleeve);
 root.userData.handsAttached=true;root.userData.missingFingerBones=missing;root.userData.handMaterials=[...materials.values(),sleeve.material];root.userData.handGeometries=[sleeve.geometry];
}
export function alignWrist(wrapper,wrist,position,rotation){
 wrapper.updateMatrixWorld(true);
 wrist.updateMatrixWorld(true);
 const wristInWrapper=new THREE.Matrix4().copy(wrapper.matrixWorld).invert().multiply(wrist.matrixWorld);
 const target=new THREE.Matrix4().compose(
  new THREE.Vector3(...position),
  new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
  new THREE.Vector3().setFromMatrixScale(wristInWrapper)
 );
 const next=target.multiply(wristInWrapper.invert());
 next.decompose(wrapper.position,wrapper.quaternion,wrapper.scale);
 wrapper.updateMatrixWorld(true);
}


