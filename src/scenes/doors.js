import * as THREE from 'three';
import {CONFIG} from '../config.js';
const localPoint=new THREE.Vector3(),worldScale=new THREE.Vector3();
// Circle against the actual rotated leaf, rather than its inflated world AABB.
export function doorBlocks(d,x,z,feet,r=.24,height=1.8){
 if(d.box.max.y<=feet+.15||d.box.min.y>=feet+height)return false;
 const bounds=d.mesh.geometry?.boundingBox;
 if(!bounds){d.mesh.geometry?.computeBoundingBox();}
 const b=d.mesh.geometry?.boundingBox;if(!b)return false;
 const p=d.mesh.worldToLocal(localPoint.set(x,feet,z)),scale=d.mesh.getWorldScale(worldScale);
 const dx=(p.x-THREE.MathUtils.clamp(p.x,b.min.x,b.max.x))*scale.x,dz=(p.z-THREE.MathUtils.clamp(p.z,b.min.z,b.max.z))*scale.z;
 return dx*dx+dz*dz<r*r;
}
export function makeDoor(parent,{id,label='开／关门',x,y=0,z,axis='z',width=1.6,height=2.65,swing=-Math.PI/2}){
 const pivot=new THREE.Group();pivot.position.set(x,y,z);pivot.rotation.y=axis==='x'?-Math.PI/2:0;parent.add(pivot);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,.12),new THREE.MeshStandardMaterial({color:0x635744,roughness:.9}));mesh.position.set(width/2,height/2,0);mesh.userData={id,label,door:true};pivot.add(mesh);
 const handle=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.09),new THREE.MeshStandardMaterial({color:0x9c8e6a}));handle.position.set(width-.15,1.05,.1);handle.userData={id,label,door:true};pivot.add(handle);
 pivot.updateMatrixWorld(true);const d={id,pivot,mesh,base:pivot.rotation.y,angle:0,target:0,swing,box:new THREE.Box3().setFromObject(mesh)};
 d.box.door=d;d.box.blocksBody=(x,z,feet,r)=>doorBlocks(d,x,z,feet,r);return d;
}
export function toggleDoor(doors,id,player){const d=doors.find(d=>d.id===id);if(!d)return false;if(Math.hypot(player.x-d.pivot.position.x,player.z-d.pivot.position.z)<(d.clearance??1.6))return false;d.target=Math.abs(d.target)>.02?0:(d.swing??-Math.PI/2);d.openElapsed=0;return true;}
// Check the entire displacement, including ground, furniture and other leaves.
export function safeDoorPush(world,doors,door,from,to,radius){
 const length=from.distanceTo(to),steps=Math.max(1,Math.ceil(length/.025));let h=from.y;
 for(let i=1;i<=steps;i++){const p=from.clone().lerp(to,i/steps),ground=world.groundHeight(p.x,p.z,h);
  if(ground===null||Math.abs(ground-h)>.28||world.blocked(p.x,p.z,ground,radius)||doors.some(d=>d!==door&&doorBlocks(d,p.x,p.z,ground,radius)))return false;
  h=ground;
 }
 to.y=h;return true;
}
function pushFromLeaf(d,body,world,doors){
 const from=new THREE.Vector3(body.position.x,body.position.y,body.position.z),p=d.mesh.worldToLocal(from.clone()),bounds=d.mesh.geometry.boundingBox,scale=d.mesh.getWorldScale(new THREE.Vector3()),r=body.radius+.012;
 const candidates=[['z',bounds.min.z-r/scale.z],['z',bounds.max.z+r/scale.z],['x',bounds.min.x-r/scale.x],['x',bounds.max.x+r/scale.x]].map(([axis,value])=>{const q=p.clone();q[axis]=value;const to=d.mesh.localToWorld(q);to.y=from.y;return to;}).sort((a,b)=>a.distanceToSquared(from)-b.distanceToSquared(from));
 for(const to of candidates){if(to.distanceTo(from)>.42||doorBlocks(d,to.x,to.z,to.y,body.radius)||!safeDoorPush(world,doors,d,from,to,body.radius))continue;
  body.position.copy(to);return true;
 }return false;
}
export function updateDoors(doors,dt,player,world=null,options={}){for(const d of doors){
 const playerBody={position:new THREE.Vector3(player.x,player.y-(options.eyeHeight??CONFIG.eyeHeight),player.z),radius:CONFIG.radius};
 const bodies=[playerBody,...(d.bodies||[])];
 const collides=b=>d.box.blocksBody?doorBlocks(d,b.position.x,b.position.z,b.position.y,b.radius):d.box.max.y>b.position.y+.15&&d.box.min.y<b.position.y+1.8&&b.position.x+b.radius>d.box.min.x&&b.position.x-b.radius<d.box.max.x&&b.position.z+b.radius>d.box.min.z&&b.position.z-b.radius<d.box.max.z;
 // Covers player, monster and scripted openings, including initially open doors.
 if(Math.abs(d.target)>.02){d.openElapsed=(d.openElapsed??0)+dt;if(d.holdOpen>0)d.openElapsed=0;if(d.openElapsed>=5){d.target=0;d.openElapsed=0;}}else d.openElapsed=0;
 d.holdOpen=Math.max(0,(d.holdOpen||0)-dt);
 const old=d.angle,next=THREE.MathUtils.damp(old,d.target,7,dt),steps=Math.max(1,Math.ceil(Math.abs(next-old)/.025));
 // Sweep in small angular steps so a slow frame cannot swing through a body.
 let safe=old;
 for(let i=1;i<=steps;i++){
  d.angle=THREE.MathUtils.lerp(old,next,i/steps);d.pivot.rotation.y=d.base+d.angle;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);
  const blockers=bodies.filter(collides);
  if(blockers.length){
   // Monsters hold the leaf; only a free player may be gently displaced.
   if(blockers.some(b=>b!==playerBody)||!world||options.canPush===false||!pushFromLeaf(d,playerBody,world,doors))break;
   player.set(playerBody.position.x,playerBody.position.y+(options.eyeHeight??CONFIG.eyeHeight),playerBody.position.z);world.playerDoorPushed=true;
  }
  safe=d.angle;
 }
 d.angle=safe;d.pivot.rotation.y=d.base+safe;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);
}}
