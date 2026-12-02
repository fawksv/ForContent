import * as THREE from 'three';
import {CONFIG} from '../config.js';
import {ViewMotion} from './view-motion.js';
import {hurtView} from './hurt-feedback.js';
export class Player {
 constructor(camera){this.camera=camera;this.yaw=0;this.pitch=0;this.ray=new THREE.Raycaster();this.viewMotion=new ViewMotion();camera.rotation.order='YXZ';}
 get eyeHeight(){return this.height??CONFIG.eyeHeight;}
 toggleCrouch(){this.crouchRequested=!this.crouchRequested;return this.crouchRequested;}
 updateStance(dt,crouched=this.crouchRequested){this.crouchRequested=!!crouched;this.crouched=!!crouched;const old=this.eyeHeight;this.height=THREE.MathUtils.damp(old,crouched?CONFIG.crouchEyeHeight:CONFIG.eyeHeight,12,dt);if(Math.abs(this.height-(crouched?CONFIG.crouchEyeHeight:CONFIG.eyeHeight))<.001)this.height=crouched?CONFIG.crouchEyeHeight:CONFIG.eyeHeight;this.camera.position.y+=this.height-old;}
 reset(spawn){this.height=CONFIG.eyeHeight;this.crouched=false;this.crouchRequested=false;this.stepDistance=0;this.hurtTime=0;this.hurtScale=0;this.camera.position.set(...spawn);this.viewMotion.reset(this.camera.position,this.eyeHeight);this.orient(0,0);}
 orient(yaw,pitch=0){this.yaw=yaw;this.pitch=pitch;this.camera.rotation.set(pitch,yaw,0);}
 sync(){this.pitch=this.camera.rotation.x;this.yaw=this.camera.rotation.y;this.viewMotion.reset(this.camera.position,this.eyeHeight);}
 withView(draw,enabled=true){
  if(!enabled||this.applyingView)return draw();
  const y=this.camera.position.y,rotation=this.camera.quaternion.clone();this.applyingView=true;this.camera.position.y+=this.viewMotion.offset;
  if(this.hurtTime>0){const hurt=hurtView(this.hurtTime,this.hurtScale??1);this.camera.rotateZ(hurt.roll);this.camera.rotateX(hurt.pitch);this.camera.position.y+=hurt.height;}
  this.camera.updateMatrixWorld(true);
  try{return draw();}finally{this.camera.position.y=y;this.camera.quaternion.copy(rotation);this.camera.updateMatrixWorld(true);this.applyingView=false;}
 }
 look(dx,dy,sensitivity){this.orient(this.yaw-dx*.002*sensitivity,THREE.MathUtils.clamp(this.pitch-dy*.002*sensitivity,-1.35,1.35));}
 blocked(x,z,walls,feet=0){return walls.some(b=>b.blocksBody?b.blocksBody(x,z,feet,CONFIG.radius):b.max.y>feet+.15&&b.min.y<feet+1.8&&x+CONFIG.radius>b.min.x&&x-CONFIG.radius<b.max.x&&z+CONFIG.radius>b.min.z&&z-CONFIG.radius<b.max.z);}
 update(dt,world,keys,speedMultiplier=1){
 const x=Number(keys.has('KeyD'))-Number(keys.has('KeyA')),z=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));const v=new THREE.Vector3(x,0,z);
 if(v.lengthSq())v.normalize().applyAxisAngle(new THREE.Vector3(0,1,0),this.yaw).multiplyScalar(CONFIG.speed*(this.crouched?CONFIG.crouchSpeed:speedMultiplier)*dt);
 const before=this.camera.position.clone();
 const p=this.camera.position,n=Math.max(1,Math.ceil(v.length()/.06)),walls=world.getColliders?.()||world.walls;
 const move=(nx,nz)=>{const feet=p.y-this.eyeHeight;const h=world.groundHeight?world.groundHeight(nx,nz,feet):feet;if(h!==null&&!world.blocked?.(nx,nz,h,CONFIG.radius)&&!this.blocked(nx,nz,walls,h)){p.set(nx,h+this.eyeHeight,nz);}};
 for(let i=0;i<n;i++){move(p.x+v.x/n,p.z);move(p.x,p.z+v.z/n);}
 const travelled=Math.hypot(p.x-before.x,p.z-before.z);this.viewMotion.update(dt,p,this.eyeHeight,travelled,{crouched:this.crouched,running:speedMultiplier>1.1});const interval=speedMultiplier>1.1?1.25:1.05,prev=this.stepDistance||0;this.stepDistance=prev+travelled;if(this.crouched||travelled<.001)return null;const plant=interval*.75;let at=Math.floor(prev/interval)*interval+plant;if(at<=prev)at+=interval;if(at<=this.stepDistance)return speedMultiplier>1.1?'run':'walk';return null;
 } target(world){return this.withView(()=>this.targetAtView(world));}
 targetAtView(world){this.camera.updateMatrixWorld();world.scene.updateMatrixWorld();this.ray.far=world.maxInteractionDistance||CONFIG.interactionDistance;this.ray.setFromCamera(new THREE.Vector2(),this.camera);const hits=this.ray.intersectObjects(world.scene.children,true).filter(h=>h.distance<=(world.maxInteractionDistance||CONFIG.interactionDistance)&&!h.object.userData.ignoreRay&&this.visible(h.object));const hit=hits[0];if(!hit)return null;let object=hit.object;while(object&&!object.userData.id)object=object.parent;return object&&hit.distance<=(world.getInteractionRange?.(object.userData.id)??CONFIG.interactionDistance)?object:null;}
 visible(object){for(let o=object;o;o=o.parent)if(!o.visible||o.userData.ignoreRay)return false;return true;}
 area(world){const p=this.camera.position;return world.rooms.find(r=>(r.floor===undefined||Math.abs(p.y-this.eyeHeight-r.floor)<.3)&&Math.abs(p.x-r.x)<r.w/2&&Math.abs(p.z-r.z)<r.d/2)?.id||'entry';}
 lookingAt(position){const a=new THREE.Vector3();this.camera.getWorldDirection(a);return a.dot(position.clone().sub(this.camera.position).normalize())>.9&&position.distanceTo(this.camera.position)<10;}
}

