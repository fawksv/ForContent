import {COMBAT} from './monster-config.js';
export const ITEMS=Object.freeze({
 medkit:{name:'急救包',category:'supply',model:'first_aid_kit_box.glb',size:.3,heal:40},
 pistol:{name:'手枪',category:'weapon',model:'9mm_pistol.glb',size:.26,damage:25,range:24,cooldown:.35,get stagger(){return COMBAT.short;},knockdown:0,magazine:12,reload:1.6,rotation:[Math.PI/2,0,0]},
 crowbar:{name:'撬棍',category:'weapon',model:'rusty_crowbar.glb',size:.65,damage:30,range:1.9,cooldown:.8,get stagger(){return COMBAT.crowbar;},knockdown:0,rotation:[0,0,0]},
 knife:{name:'菜刀',category:'weapon',model:'kitchen_knife.glb',size:.33,damage:20,range:1.9,cooldown:.45,get stagger(){return COMBAT.short;},knockdown:0,rotation:[1.5707963267948966,0,0]},
 ammo:{name:'手枪弹药',category:'supply',model:'ammo_boxes.glb',size:.18,rounds:10},
 seal_disc:{name:'古旧金属圆盘',category:'quest',size:.3},
 seal_stone:{name:'石质三角碎片',category:'quest',size:.32},
 seal_wood:{name:'烧焦木牌',category:'quest',size:.42},
 ritual:{name:'任务道具（测试占位）',category:'quest',size:.2}
});
export const SURVIVAL=Object.freeze({maxHealth:100,slots:9,ammoStack:10,healSeconds:2,damageGrace:.7,maxStamina:100,sprintSeconds:6,regenDelay:1,regenSeconds:8,sprintMultiplier:1.65,staminaPhases:['PHASE_2_OTHERWORLD'],lowHealth:{threshold:30,visual:true,opacity:.3,heartbeat:true,beatSeconds:.85},reserve:0});
export const ITEM_POOLS=Object.freeze({medical:[{item:'medkit',weight:3},{item:'ammo',weight:1}],melee:[{item:'crowbar',weight:1},{item:'knife',weight:1}],supplies:[{item:'ammo',weight:3},{item:'medkit',weight:2}],firearm:[{item:'pistol',weight:1}],quest:[{item:'ritual',weight:1}],weapons:[{item:'pistol',weight:1},{item:'knife',weight:1},{item:'crowbar',weight:1}]});
// Authored visible table surfaces; randomization never changes coordinates.
export const DEFAULT_SPAWN_POINTS=[
 {id:'basement-weapon',room:'basement_storage',type:'random',pool:'weapons',uniqueSet:'weapons',allowedTypes:['pistol','knife','crowbar'],position:[15.11,-2.75,3.75],rotation:[0,0,0],surface:'Mesa_Trabajo_Metal2_0'},
 {id:'living-weapon',guarantee:'melee',room:'living',type:'random',pool:'weapons',uniqueSet:'weapons',allowedTypes:['pistol','knife','crowbar'],position:[14.1,.6,8.42],rotation:[0,0,0],surface:'Mesa.003_Madera1_0'},
 {id:'dining-weapon',room:'dining',type:'random',pool:'weapons',uniqueSet:'weapons',allowedTypes:['pistol','knife','crowbar'],position:[-5.43,.76,2.88],rotation:[0,0,0],surface:'Mesa.014_Madera1_0'},
 {id:'test-quest',room:'living',type:'story',item:'ritual',pool:'quest',allowedTypes:['ritual'],position:[13.6,.6,8.7],rotation:[0,0,0],surface:'Mesa.003_Madera1_0'},
 {id:'entry-aid',room:'ground_hall',type:'random',pool:'medical',allowedTypes:['medkit','ammo'],position:[8.1,.91,7.9],rotation:[0,0,0],surface:'Mesa.002_Madera1_0'},
 {id:'hall-supply',room:'ground_hall',type:'random',pool:'supplies',allowedTypes:['ammo','medkit'],position:[7.25,.91,7.9],rotation:[0,0,0],surface:'Mesa.002_Madera1_0'},
 {id:'kitchen-supply',room:'kitchen',type:'random',pool:'supplies',allowedTypes:['ammo','medkit'],position:[5.2,1.18,-1.4],rotation:[0,0,0],surface:'Mesa.013_Cuar2.001_0'}
];
export const vector3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
export function validateSpawnPoints(points,pools=ITEM_POOLS){
 if(!Array.isArray(points))throw Error('生成点必须是数组');const ids=new Set();
 return points.map(value=>{const p=structuredClone(value);if(!p||typeof p.id!=='string'||!p.id||ids.has(p.id)||typeof p.room!=='string'||!p.room||!['fixed','random','story'].includes(p.type)||!vector3(p.position))throw Error('生成点 ID、房间、类型或位置无效');ids.add(p.id);
 p.rotation??=[0,0,0];if(!vector3(p.rotation))throw Error('生成点朝向无效');
 if(p.uniqueSet!=null&&(typeof p.uniqueSet!=='string'||!p.uniqueSet))throw Error('唯一物资组无效');
 const candidates=p.weights||(p.pool?pools[p.pool]:p.type==='random'?p.candidates?.map(item=>({item,weight:1})):[{item:p.item,weight:1}]);
 if(!Array.isArray(candidates)||!candidates.length||candidates.some(c=>!c||c.item!==null&&!Object.hasOwn(ITEMS,c.item)||!Number.isFinite(c.weight)||c.weight<=0))throw Error('候选物资及权重无效');
 p.allowedTypes??=[...new Set(candidates.map(c=>c.item))];if(!Array.isArray(p.allowedTypes)||!p.allowedTypes.length||p.allowedTypes.some(i=>i!==null&&!Object.hasOwn(ITEMS,i)))throw Error('允许物资类型无效');
 p.weights=candidates.filter(c=>p.allowedTypes.includes(c.item));if(!p.weights.length)throw Error('候选池与允许类型没有交集');
 if(p.type==='story'){if(!ITEMS[p.item]||!p.allowedTypes.includes(p.item))throw Error('关键道具必须指定保证生成的 item');p.weights=[{item:p.item,weight:1}];}
 return p;});
}
export function initializeDistribution(points,random=Math.random){
 const normalized=validateSpawnPoints(points),result={},roll=()=>Math.max(0,Math.min(.999999999,random()));
 for(const p of normalized){const choices=p.guarantee==='melee'&&p.type==='random'&&p.weights.length>1?p.weights.filter(c=>ITEMS[c.item]?.category==='weapon'&&c.item!=='pistol'):p.weights;if(!choices.length)throw Error('近战保底点无合法近战候选');const total=choices.reduce((n,c)=>n+c.weight,0);let n=roll()*total,item=choices.at(-1).item;for(const c of choices){n-=c.weight;if(n<0){item=c.item;break;}}result[p.id]={...p,item,status:'available',instanceId:null,remaining:item==='ammo'?ITEMS.ammo.rounds:0,replacements:0};}
 const groups=new Map();
 for(const p of normalized){if(!p.uniqueSet)continue;const list=groups.get(p.uniqueSet);if(list)list.push(p);else groups.set(p.uniqueSet,[p]);}
 for(const members of groups.values()){
  const items=[];
  for(const p of members)for(const item of p.allowedTypes)if(item&&!items.includes(item))items.push(item);
  if(items.length!==members.length)throw Error('唯一物资组的点数必须等于互斥物品数');
  const used=new Set(),free=[];
  for(const p of members){
   const narrowed=[...new Set(p.weights.map(c=>c.item).filter(item=>item&&items.includes(item)))];
   if(narrowed.length===1){if(used.has(narrowed[0]))throw Error('唯一物资组存在重复指定');used.add(narrowed[0]);result[p.id].item=narrowed[0];result[p.id].remaining=narrowed[0]==='ammo'?ITEMS.ammo.rounds:0;}
   else free.push(p);
  }
  const remaining=items.filter(item=>!used.has(item));
  if(remaining.length!==free.length)throw Error('唯一物资组无法分配互斥物品');
  for(let i=remaining.length-1;i>0;i--){const j=Math.floor(roll()*(i+1));[remaining[i],remaining[j]]=[remaining[j],remaining[i]];}
  const assign=(index,left)=>{if(index===free.length)return [];const p=free[index];for(const item of left)if(p.allowedTypes.includes(item)&&(p.guarantee!=='melee'||p.type!=='random'||['knife','crowbar'].includes(item))){const rest=assign(index+1,left.filter(v=>v!==item));if(rest)return [item,...rest];}return null;};const selected=assign(0,remaining);if(!selected)throw Error('唯一物资组无法满足近战保底');free.forEach((p,i)=>{result[p.id].item=selected[i];result[p.id].remaining=selected[i]==='ammo'?ITEMS.ammo.rounds:0;});
 }
 return result;
}
