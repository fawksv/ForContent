import * as THREE from 'three';

const up=new THREE.Vector3(0,1,0);
const ease=t=>THREE.MathUtils.smoothstep(t,.12,.88);
export function walkerTurnHeading(progress){
 const phase=Math.min(2.999999,THREE.MathUtils.clamp(progress,0,1)*3),stage=Math.floor(phase),t=ease(phase-stage);
 return THREE.MathUtils.lerp([0,.42,.90][stage],[.42,.90,1][stage],t);
}
export function beginWalkerTurn(e,angle){
 e.visual.updateWorldMatrix(true,true);
 const bones=[];e.visual.traverse(o=>{if(o.isBone)bones.push(o);});
 const find=name=>bones.find(b=>b.name.includes(name+'_'));
 const origin=e.root.getWorldPosition(new THREE.Vector3()),legs=[];
 for(const side of ['Left','Right']){
  const upper=find(side+'UpLeg'),lower=find(side+'Leg'),foot=find(side+'Foot');
  if(!upper||!lower||!foot)continue;
  const a=upper.getWorldPosition(new THREE.Vector3()),b=lower.getWorldPosition(new THREE.Vector3()),c=foot.getWorldPosition(new THREE.Vector3());
  legs.push({side,upper,lower,foot,origin:c,rotation:foot.getWorldQuaternion(new THREE.Quaternion()),l1:a.distanceTo(b),l2:b.distanceTo(c)});
 }
 e.turnPose={progress:0,angle,origin,legs,leading:angle>=0?'Right':'Left'};
}
function aim(node,child,target){
 node.updateWorldMatrix(true,true);
 const origin=node.getWorldPosition(new THREE.Vector3()),current=child.getWorldPosition(new THREE.Vector3()).sub(origin).normalize();
 const desired=target.clone().sub(origin).normalize();
 const q=new THREE.Quaternion().setFromUnitVectors(current,desired).multiply(node.getWorldQuaternion(new THREE.Quaternion()));
 node.quaternion.copy(node.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(q));
 node.updateWorldMatrix(false,true);
}
export function applyWalkerTurn(e){
 const pose=e.turnPose;if(!pose)return;
 const phase=Math.min(2.999999,THREE.MathUtils.clamp(pose.progress,0,1)*3),stage=Math.floor(phase),t=ease(phase-stage);
 e.visual.updateWorldMatrix(true,true);
 for(const leg of pose.legs){
  const leading=leg.side===pose.leading;
  const from=leading?[0,.5,.5][stage]:[0,0,1][stage],to=leading?[.5,.5,1][stage]:[0,1,1][stage];
  const rotate=f=>leg.origin.clone().sub(pose.origin).applyAxisAngle(up,pose.angle*f).add(pose.origin);
  const target=rotate(from).lerp(rotate(to),t),swing=from!==to;
  if(swing)target.y+=Math.sin(Math.PI*t)*.075*Math.min(1,Math.abs(pose.angle)/1.2);
  const hip=leg.upper.getWorldPosition(new THREE.Vector3()),delta=target.clone().sub(hip),distance=Math.min(delta.length(),(leg.l1+leg.l2)*.998),direction=delta.normalize();
  const pole=new THREE.Vector3(leg.side==='Left'?.08:-.08,0,1).transformDirection(e.root.matrixWorld);
  pole.addScaledVector(direction,-pole.dot(direction)).normalize();
  const along=(leg.l1*leg.l1-leg.l2*leg.l2+distance*distance)/(2*distance);
  const knee=hip.clone().addScaledVector(direction,along).addScaledVector(pole,Math.sqrt(Math.max(0,leg.l1*leg.l1-along*along)));
  aim(leg.upper,leg.lower,knee);aim(leg.lower,leg.foot,target);
  const rotation=new THREE.Quaternion().setFromAxisAngle(up,pose.angle*THREE.MathUtils.lerp(from,to,t)).multiply(leg.rotation);
  leg.foot.quaternion.copy(leg.foot.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(rotation));
  leg.foot.updateWorldMatrix(false,true);
 }
}
