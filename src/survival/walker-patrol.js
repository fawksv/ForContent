import * as THREE from 'three';
export const ROOM_INSPECTION={interval:22,cooldown:55,observe:2.2,timeout:18};
const up=new THREE.Vector3(0,1,0);
export function clearRoomInspection(e){e.roomInspection=null;e.nextInspection=ROOM_INSPECTION.interval;}
export function inspectRoom(manager,e,dt){
 const nav=manager.nav,world=manager.g.world;
 e.nextInspection=Math.max(0,(e.nextInspection??8)-dt);
 e.checkedDoors??=new Map();
 if(!e.roomInspection&&!e.nextInspection){
  const candidates=[];
  for(const door of world.doors){if(door.id==='houseExit'||manager.clock-(e.checkedDoors.get(door.id)??-Infinity)<ROOM_INSPECTION.cooldown||Math.abs(door.pivot.position.y-e.position.y)>.35)continue;
   const width=door.mesh.geometry.parameters.width,center=new THREE.Vector3(width/2,0,0).applyAxisAngle(up,door.base).add(door.pivot.position),normal=new THREE.Vector3(0,0,1).applyAxisAngle(up,door.base);
   const sides=[-1,1].map(sign=>center.clone().addScaledVector(normal,sign*1.15)).filter(p=>nav.valid(p,e.cfg.radius,false)).sort((a,b)=>a.distanceToSquared(e.position)-b.distanceToSquared(e.position));
   const outside=sides[0];if(!outside||outside.distanceTo(e.position)>7)continue;
   const inside=center.clone().addScaledVector(normal,-Math.sign(outside.clone().sub(center).dot(normal))*.85);
   if(!nav.valid(inside,e.cfg.radius,false))continue;candidates.push({door,outside,inside,phase:'approach',time:0});
  }
  candidates.sort((a,b)=>a.outside.distanceToSquared(e.position)-b.outside.distanceToSquared(e.position));
  e.roomInspection=candidates[0]||null;if(e.roomInspection)nav.cancel(e);e.nextInspection=ROOM_INSPECTION.interval;
 }
 const task=e.roomInspection;if(!task)return false;
 task.time+=dt;
 if(task.time>ROOM_INSPECTION.timeout){e.checkedDoors.set(task.door.id,manager.clock);clearRoomInspection(e);return false;}
 manager.change(e,'InspectRoom');
 const door=task.door;
 if(task.phase==='approach'){if(nav.move(e,task.outside,e.cfg.speed,dt)){task.phase='enter';e.path=[];e.destination=null;}return true;}
 door.target=door.swing??-Math.PI/2;door.holdOpen=1;
 if(task.phase==='enter'){if(nav.move(e,task.inside,e.cfg.speed,dt)){task.phase='observe';task.observe=0;}return true;}
 if(task.phase==='observe'){task.observe+=dt;e.yaw=Math.atan2(task.inside.x-task.outside.x,task.inside.z-task.outside.z)+Math.sin(task.observe*2)*.35;if(task.observe>=ROOM_INSPECTION.observe){task.phase='leave';e.path=[];e.destination=null;}return true;}
 if(nav.move(e,task.outside,e.cfg.speed,dt)){door.holdOpen=0;door.target=0;door.openElapsed=0;e.checkedDoors.set(door.id,manager.clock);clearRoomInspection(e);e.yaw+=Math.PI;e.path=[];e.destination=null;}
 return true;
}
export function patrolTarget(e,points){
 if(!points.length)return null;
 if(!e.patrol){e.patrolIndex=(e.patrolIndex??-1)+1;e.patrol=points[e.patrolIndex%points.length];}
 return e.patrol;
}
