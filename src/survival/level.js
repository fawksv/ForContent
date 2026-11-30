import * as THREE from 'three';
import {HouseNavigation} from './navigation.js';
// Points are authored in the shared level JSON, never regenerated per room visit.
export function auditThreatPoints(world){
 const nav=new HouseNavigation(world),errors=[];
 for(const kind of ['monsterSpawns','patrolPoints','huggerWaitingPoints','keeperGuardPoints','safeLandings'])for(const point of world.logic[kind]||[]){const p=new THREE.Vector3(...point.position);p.y-=1.65;if(!nav.valid(p,.26,false))errors.push(kind+':'+point.id+' 地面或碰撞无效');const room=world.rooms.find(r=>r.id===point.room);if(!room||Math.abs(p.y-room.floor)>.4||Math.abs(p.x-room.x)>room.w/2||Math.abs(p.z-room.z)>room.d/2)errors.push(point.id+' 房间归属无效');}
 for(const point of world.logic.keeperGuardPoints||[])if(!world.spawnPoints.some(s=>s.id===point.itemId&&s.item==='ritual'))errors.push(point.id+' 未绑定测试任务道具');
 if(!world.logic.monsterSpawns.some(p=>!p.types||p.types.includes('walker')))errors.push('缺少 Walker 合法出生点');
 if(world.logic.huggerWaitingPoints.length<2)errors.push('Hugger 至少需要两个合法等待角落');
 for(const item of world.spawnPoints.filter(p=>p.item==='ritual'))if(!world.logic.keeperGuardPoints.some(p=>p.itemId===item.id))errors.push(item.id+' 缺少 Keeper 守护点');
 for(const spot of world.logic.closets){const component=world.components.find(o=>o.name===spot.component);if(!component||!['inside','exit','inspect'].every(k=>Array.isArray(spot[k])&&spot[k].length===3&&spot[k].every(Number.isFinite))){errors.push(spot.id+' 缺少衣柜节点或观察/退出/检查点');continue;}const bounds=new THREE.Box3().setFromObject(component);if(!bounds.containsPoint(new THREE.Vector3(...spot.inside)))errors.push(spot.id+' 柜内视角不在柜体内部');for(const key of ['exit','inspect']){const feet=new THREE.Vector3(...spot[key]);feet.y-=1.65;if(!nav.valid(feet,.24,false))errors.push(spot.id+' '+key+' 不在合法地面');}}
 return errors;
}
