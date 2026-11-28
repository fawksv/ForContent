import * as THREE from 'three';
import {CONFIG} from '../config.js';
export class Player {
 constructor(camera){this.camera=camera;this.yaw=0;this.pitch=0;this.ray=new THREE.Raycaster();camera.rotation.order='YXZ';}
 reset(spawn){this.camera.position.set(...spawn);this.orient(0,0);}
 orient(yaw,pitch=0){this.yaw=yaw;this.pitch=pitch;this.camera.rotation.set(pitch,yaw,0);}
 sync(){this.pitch=this.camera.rotation.x;this.yaw=this.camera.rotation.y;}
 look(dx,dy,sensitivity){this.orient(this.yaw-dx*.002*sensitivity,THREE.MathUtils.clamp(this.pitch-dy*.002*sensitivity,-1.35,1.35));}
 blocked(x,z,walls,feet=0){return walls.some(b=>b.max.y>feet+.15&&b.min.y<feet+1.8&&x+CONFIG.radius>b.min.x&&x-CONFIG.radius<b.max.x&&z+CONFIG.radius>b.min.z&&z-CONFIG.radius<b.max.z);}
 update(dt,world,keys){
 const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));const v=new THREE.Vector3(x,0,z);
 if(v.lengthSq())v.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),this.yaw).multiplyScalar(CONFIG.speed*dt);
 const p=this.camera.position,n=Math.max(1,Math.ceil(v.length()/.06)),walls=world.getColliders?.()||world.walls;
 const move=(nx,nz)=>{const feet=p.y-CONFIG.eyeHeight;const h=world.groundHeight?world.groundHeight(nx,nz,feet):feet;if(h!==null&&!this.blocked(nx,nz,walls,h)){p.set(nx,h+CONFIG.eyeHeight,nz);}};
 for(let i=0;i<n;i++){move(p.x+v.x/n,p.z);move(p.x,p.z+v.z/n);}
 } target(world){this.camera.updateMatrixWorld();world.scene.updateMatrixWorld();this.ray.setFromCamera(new THREE.Vector2(),this.camera);const hits=this.ray.intersectObjects(world.scene.children,true).filter(h=>h.distance<=CONFIG.interactionDistance&&!h.object.userData.ignoreRay);const object=hits[0]?.object;return object?.userData.id?object:null;}
 area(world){const p=this.camera.position;return world.rooms.find(r=>(r.floor===undefined||Math.abs(p.y-CONFIG.eyeHeight-r.floor)<.3)&&Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2)?.id||'entry';}
 lookingAt(position){const a=new THREE.Vector3();this.camera.getWorldDirection(a);return a.dot(position.clone().sub(this.camera.position).normalize())>.9&&position.distanceTo(this.camera.position)<10;}
}

