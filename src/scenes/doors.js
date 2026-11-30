import * as THREE from 'three';
export function makeDoor(parent,{id,label='开／关门',x,y=0,z,axis='z',width=1.6,height=2.65,swing=-Math.PI/2}){
 const pivot=new THREE.Group();pivot.position.set(x,y,z);pivot.rotation.y=axis==='x'?-Math.PI/2:0;parent.add(pivot);
 const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,height,.12),new THREE.MeshStandardMaterial({color:0x635744,roughness:.9}));mesh.position.set(width/2,height/2,0);mesh.userData={id,label,door:true};pivot.add(mesh);
 const handle=new THREE.Mesh(new THREE.BoxGeometry(.12,.08,.09),new THREE.MeshStandardMaterial({color:0x9c8e6a}));handle.position.set(width-.15,1.05,.1);handle.userData={id,label,door:true};pivot.add(handle);
 pivot.updateMatrixWorld(true);return {id,pivot,mesh,base:pivot.rotation.y,angle:0,target:0,swing,box:new THREE.Box3().setFromObject(mesh)};
}
export function toggleDoor(doors,id,player){const d=doors.find(d=>d.id===id);if(!d)return false;if(Math.hypot(player.x-d.pivot.position.x,player.z-d.pivot.position.z)<(d.clearance??1.6))return false;d.target=Math.abs(d.target)>.02?0:(d.swing??-Math.PI/2);d.openElapsed=0;return true;}
export function updateDoors(doors,dt,player){for(const d of doors){
 // Covers player, monster and scripted openings, including initially open doors.
 if(Math.abs(d.target)>.02){d.openElapsed=(d.openElapsed??0)+dt;if(d.openElapsed>=5){d.target=0;d.openElapsed=0;}}else d.openElapsed=0;
 const old=d.angle;d.angle=THREE.MathUtils.damp(d.angle,d.target,7,dt);d.pivot.rotation.y=d.base+d.angle;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);const body=new THREE.Box3(new THREE.Vector3(player.x-.28,player.y-1.6,player.z-.28),new THREE.Vector3(player.x+.28,player.y+.08,player.z+.28));if(d.box.intersectsBox(body)){d.angle=old;if(d.target!==0)d.target=old;d.pivot.rotation.y=d.base+old;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);}}}
