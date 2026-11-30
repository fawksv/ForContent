import {HOUSE_ROOMS} from '../story/house-config.js';
import {vector3} from '../survival/config.js';
export const LOGIC_KINDS=['doorTriggers','safeLandings','monsterSpawns','patrolPoints','closets','huggerWaitingPoints','keeperGuardPoints'];
export function defaultHouseLogic(){return {version:1,rooms:structuredClone(HOUSE_ROOMS),...Object.fromEntries(LOGIC_KINDS.map(k=>[k,[]]))};}
export function validateHouseLogic(value){
 value=structuredClone(value);value.huggerWaitingPoints??=[];value.keeperGuardPoints??=[];
 if(value?.version!==1||!Array.isArray(value.rooms)||!value.rooms.length)throw Error('房间配置版本或房间列表无效');const ids=new Set();
 for(const r of value.rooms){if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||!['x','z','floor','w','d'].every(k=>Number.isFinite(r[k]))||r.w<=0||r.d<=0)throw Error('房间 ID 必须唯一，区域尺寸必须有效');ids.add(r.id);}
 for(const kind of LOGIC_KINDS){if(!Array.isArray(value[kind]))throw Error('缺少配置分类：'+kind);const points=new Set();for(const p of value[kind]){if(!p||typeof p.id!=='string'||!p.id||points.has(p.id)||!ids.has(p.room)||!vector3(p.position)||!vector3(p.rotation)||!Number.isFinite(p.radius)||p.radius<=0)throw Error(kind+' 点位 ID、房间、变换或半径无效');points.add(p.id);if(kind==='doorTriggers'&&(typeof p.door!=='string'||!ids.has(p.targetRoom)))throw Error('房门触发必须引用 door 与有效 targetRoom');}}
 return structuredClone(value);
}
export function applyHouseLogic(world,value){const logic=validateHouseLogic(value);world.logic=logic;world.rooms=logic.rooms;world.safeLandings=logic.safeLandings.map(p=>({id:p.id,room:p.room,position:[p.position[0],p.position[1]-1.65,p.position[2]]}));return logic;}
