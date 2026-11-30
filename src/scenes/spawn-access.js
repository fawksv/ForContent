import * as THREE from 'three';
import {CONFIG} from '../config.js';
import {validateSpawnPoints,ITEMS} from '../survival/config.js';
// Flood actual walkable collision, excluding movable door leaves (doors can open).
// Coordinates here are navigation samples, never item spawn coordinates.
export function auditSpawnAccess(world,points){
 const normalized=validateSpawnPoints(points),step=.2,start=world.spawn,queue=[[start[0],start[2],start[1]-CONFIG.eyeHeight]],seen=new Set(),reachable=new Map();
 let index=0;const sampleKey=(x,z,h)=>`${Math.round((x-start[0])/step)},${Math.round((z-start[2])/step)},${Math.round(h*10)}`;seen.add(sampleKey(...queue[0]));
 while(index<queue.length&&queue.length<60000){const [x,z,h]=queue[index++];for(const p of normalized)if(!reachable.has(p.id)&&Math.hypot(p.position[0]-x,p.position[1]-(h+CONFIG.eyeHeight),p.position[2]-z)<CONFIG.interactionDistance-.15){const origin=new THREE.Vector3(x,h+CONFIG.eyeHeight,z),target=new THREE.Vector3(...p.position).add(new THREE.Vector3(0,.08,0)),delta=target.clone().sub(origin),ray=new THREE.Raycaster(origin,delta.clone().normalize(),0,Math.max(0,delta.length()-.12));const occluded=ray.intersectObjects(world.root.children,true).some(hit=>{for(let o=hit.object;o;o=o.parent)if(!o.visible||o.userData.ignoreRay||o.userData.noCollision)return false;return true;});if(!occluded)reachable.set(p.id,{position:origin.toArray(),distance:delta.length(),beforeBasement:Math.abs(h)<.3});}
 for(const [dx,dz]of[[step,0],[-step,0],[0,step],[0,-step]]){const nx=x+dx,nz=z+dz;if(nx< -18.5||nx>18.5||nz< -11||nz>12.6)continue;const nh=world.groundHeight(nx,nz,h);if(nh===null||world.blocked(nx,nz,nh,CONFIG.radius))continue;const key=sampleKey(nx,nz,nh);if(seen.has(key))continue;seen.add(key);queue.push([nx,nz,nh]);}}
 const errors=[];for(const p of normalized){const downward=new THREE.Raycaster(new THREE.Vector3(...p.position).add(new THREE.Vector3(0,.03,0)),new THREE.Vector3(0,-1,0),0,.22);const supported=downward.intersectObjects(world.root.children,true).some(hit=>{for(let o=hit.object;o;o=o.parent)if(!o.visible||o.userData.noCollision)return false;return true;});if(!supported)errors.push(p.id+': 点位必须落在可见表面上');if(!world.rooms.some(r=>r.id===p.room))errors.push(`${p.id}: 房间不存在`);if(!reachable.has(p.id))errors.push(`${p.id}: 没有可达拾取位置`);if(p.guarantee==='melee'&&!reachable.get(p.id)?.beforeBasement)errors.push(`${p.id}: 近战保底不在首次地下室遭遇前可达区域`);}
 const isMelee=item=>ITEMS[item]?.category==='weapon'&&item!=='pistol';
 const melee=normalized.some(p=>reachable.get(p.id)?.beforeBasement&&p.guarantee==='melee'&&p.weights.some(c=>isMelee(c.item)));
 const groups=new Map();
 for(const p of normalized){if(!p.uniqueSet)continue;const list=groups.get(p.uniqueSet);if(list)list.push(p);else groups.set(p.uniqueSet,[p]);}
 const uniqueMelee=[...groups.values()].some(members=>{const items=[...new Set(members.flatMap(p=>p.allowedTypes.filter(Boolean)))];return items.some(isMelee)&&members.filter(p=>reachable.get(p.id)?.beforeBasement).length>items.filter(item=>!isMelee(item)).length;});
 if(!melee&&!uniqueMelee)errors.push('必须配置至少一个遭遇前可达的近战保底点');
 return {samples:queue.length,reachable:Object.fromEntries(reachable),errors};
}
