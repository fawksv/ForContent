import * as THREE from 'three';
import {auditSpawnAccess} from './spawn-access.js';
// Recognize source furniture names, then inspect actual top triangles and reach.
// Used when authoring the level; runtime reads the resulting validated points.
export function discoverSupplySurfaces(world){
 const points=[],surfaces=[],ray=new THREE.Raycaster(),down=new THREE.Vector3(0,-1,0);
 for(const mesh of world.components.filter(o=>/^(Mesa|Caja).*_(Madera1|Cuar|Carton)/i.test(o.name))){
  const box=new THREE.Box3().setFromObject(mesh),size=box.getSize(new THREE.Vector3());if(size.x<.25||size.z<.25)continue;
  const center=box.getCenter(new THREE.Vector3());let point=null;
  for(const [fx,fz]of [[.5,.5],[.25,.25],[.75,.25],[.25,.75],[.75,.75]]){
   const x=box.min.x+size.x*fx,z=box.min.z+size.z*fz;ray.set(new THREE.Vector3(x,box.max.y+.05,z),down);ray.far=size.y+.1;const hit=ray.intersectObject(mesh,false).find(h=>h.face.normal.clone().transformDirection(mesh.matrixWorld).y>.8);if(!hit)continue;const y=hit.point.y+.015;
   const room=[...world.rooms].filter(r=>y>r.floor+.3&&y<r.floor+1.7&&Math.abs(x-r.x)<r.w/2+.1&&Math.abs(z-r.z)<r.d/2+.1).sort((a,b)=>Math.hypot(x-a.x,z-a.z)-Math.hypot(x-b.x,z-b.z))[0];if(!room)continue;
   if([...world.spawnPoints,...points].some(p=>Math.hypot(p.position[0]-x,p.position[2]-z)<.45&&Math.abs(p.position[1]-y)<.5))continue;
   for(let a=0;a<16;a++){const angle=a*Math.PI/8,px=x+Math.cos(angle)*.95,pz=z+Math.sin(angle)*.95,h=world.groundHeight(px,pz,room.floor);if(h===null||world.blocked(px,pz,h,.24))continue;const eye=new THREE.Vector3(px,h+1.65,pz),delta=hit.point.clone().sub(eye);if(delta.length()>2)continue;ray.set(eye,delta.clone().normalize());ray.far=delta.length()-.08;if(ray.intersectObject(world.root,true).some(h=>!h.object.userData.noCollision&&h.object.visible))continue;point={id:'surface:'+mesh.name,room:room.id,type:'random',pool:'supplies',allowedTypes:['ammo','medkit',null],weights:[{item:'ammo',weight:4},{item:'medkit',weight:3},{item:null,weight:1}],position:[x,y,z],rotation:[0,0,0],surface:mesh.name};break;}
   if(point)break;
  }
  surfaces.push({name:mesh.name,accepted:!!point,center:center.toArray()});if(point)points.push(point);
 }
 const audit=auditSpawnAccess(world,[...world.spawnPoints,...points]);return {points:points.filter(p=>!audit.errors.some(e=>e.startsWith(p.id+':'))),surfaces,errors:audit.errors};
}
