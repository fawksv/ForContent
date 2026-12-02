import {validEscape} from './escape.js';
import {ITEMS,SURVIVAL,initializeDistribution,vector3} from './config.js';
const whole=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
export function migrateSurvival(input){
 const d=structuredClone(input);if(d?.version!==1)return d;
 d.version=2;d.stamina=SURVIVAL.maxStamina;d.regenWait=0;d.ammo=Math.min(Math.max(0,SURVIVAL.slots-d.inventory.length)*SURVIVAL.ammoStack,d.weapon?.reserve||0);d.instances={};d.space={basementEncounterCompleted:false,connections:[],lastSeen:null,closet:null};
 for(const [id,s]of Object.entries(d.spawns)){s.rotation??=[0,0,0];s.replacements=0;s.remaining=s.item==='ammo'&&s.status==='available'?(s.remaining??ITEMS.ammo.rounds):0;if(ITEMS[s.item]?.category==='weapon'){const instance={instanceId:'weapon:'+id,id:s.item,loaded:s.loaded??ITEMS[s.item].magazine??0};d.instances[instance.instanceId]=instance;s.instanceId=s.status==='available'?instance.instanceId:null;}}
 if((input.weapon?.reserve||0)>d.ammo){const origin=d.spawns[input.weapon.source];if(origin){const id='legacy-ammo:'+input.weapon.source;d.spawns[id]={...origin,id,item:'ammo',status:'available',instanceId:null,remaining:input.weapon.reserve-d.ammo,replacements:0};}}
 if(d.weapon){const old=d.weapon,instance=d.instances['weapon:'+old.source];if(instance){instance.loaded=old.loaded;d.weapon=instance;}else d.weapon=null;}
 return d;
}
export function validSurvival(input){
 if(input?.version===1&&(!input.spawns||typeof input.spawns!=='object'||!Array.isArray(input.inventory)||Object.values(input.spawns).some(s=>!s||typeof s!=='object')))return false;
 const d=input?.version===1?migrateSurvival(input):input;
 if(!d||d.version!==2||!Number.isFinite(d.health)||d.health<=0||d.health>SURVIVAL.maxHealth||!Number.isFinite(d.stamina)||d.stamina<0||d.stamina>SURVIVAL.maxStamina||!Number.isFinite(d.regenWait)||d.regenWait<0||d.regenWait>SURVIVAL.regenDelay||!whole(d.ammo,Number.MAX_SAFE_INTEGER)||!d.spawns||typeof d.spawns!=='object'||Array.isArray(d.spawns)||!d.instances||typeof d.instances!=='object'||Array.isArray(d.instances)||!Array.isArray(d.inventory)||new Set(d.inventory).size!==d.inventory.length)return false;
 const locations=new Set();
 for(const [id,s]of Object.entries(d.spawns)){if(s?.id!==id||!['available','picked','consumed'].includes(s.status)||s.item!==null&&!ITEMS[s.item]||!vector3(s.position)||!vector3(s.rotation)||!whole(s.remaining)||!whole(s.replacements))return false;if(s.status==='available'&&ITEMS[s.item]?.category==='weapon'){if(!d.instances[s.instanceId]||d.instances[s.instanceId].id!==s.item||locations.has(s.instanceId))return false;locations.add(s.instanceId);}}
 for(const [id,w]of Object.entries(d.instances))if(w?.instanceId!==id||ITEMS[w.id]?.category!=='weapon'||!whole(w.loaded,ITEMS[w.id].magazine||0))return false;
 if(d.inventory.some(id=>typeof id!=='string'||!d.spawns[id]||d.spawns[id].status!=='picked'||!['supply','quest'].includes(ITEMS[d.spawns[id].item]?.category)||d.spawns[id].item==='ammo'))return false;
 if(d.weapon){const w=d.weapon;if(!d.instances[w.instanceId]||locations.has(w.instanceId)||d.instances[w.instanceId].loaded!==w.loaded||d.instances[w.instanceId].id!==w.id)return false;locations.add(w.instanceId);}
 if(locations.size!==Object.keys(d.instances).length)return false;
 // Preserve over-capacity legacy medkits, but never allow new pickups until below the new limit.
 if(d.slots!==undefined){if(!Array.isArray(d.slots)||d.slots.length>512)return false;const ids=d.slots.filter(s=>s?.item!=='ammo').map(s=>s?.id);if(ids.length!==d.inventory.length||new Set(ids).size!==ids.length||ids.some(id=>!d.inventory.includes(id)))return false;let rounds=0;for(const slot of d.slots){if(slot?.item==='ammo'){if(!whole(slot.count,10)||slot.count===0)return false;rounds+=slot.count;}else if(!slot||d.spawns[slot.id]?.item!==slot.item)return false;}if(rounds!==d.ammo)return false;}
 if(d.threats!==undefined){const t=d.threats;if(t?.version!==1||typeof t.encounterTriggered!=='boolean'||!t.instances||typeof t.instances!=='object'||Array.isArray(t.instances))return false;for(const [id,e]of Object.entries(t.instances)){if(!['walker','hugger','keeper'].includes(e?.type)||!vector3(e.position)||!Number.isFinite(e.yaw)||!Number.isFinite(e.timer)||e.timer<0||!Number.isFinite(e.immunity)||e.immunity<0||typeof e.room!=='string'||typeof e.pointId!=='string'||typeof e.state!=='string')return false;if(e.type!=='keeper'&&id!==e.type)return false;}}
 if(d.basementWeaponCollected!==undefined&&typeof d.basementWeaponCollected!=='boolean')return false;
 if(d.escape!==undefined&&!validEscape(d.escape,d.spawns))return false;
 const space=d.space;if(!space||typeof space.basementEncounterCompleted!=='boolean'||!Array.isArray(space.connections)||space.connections.some(c=>!c||typeof c.from!=='string'||typeof c.to!=='string'||typeof c.door!=='string')||space.lastSeen!==null&&(!vector3(space.lastSeen?.position)||typeof space.lastSeen.room!=='string')||space.closet!==null&&(typeof space.closet?.id!=='string'||typeof space.closet?.discovered!=='boolean'||!Array.isArray(space.closet?.witnesses)))return false;
 return true;
}
export class SurvivalState {
 constructor(progress,points,random){this.progress=progress;const old=progress.survival;this.isNew=!old;progress.survival=old?migrateSurvival(old):{version:2,spawns:initializeDistribution(points,random),inventory:[],weapon:null,instances:{},health:SURVIVAL.maxHealth,stamina:SURVIVAL.maxStamina,regenWait:0,ammo:0,space:{basementEncounterCompleted:false,connections:[],lastSeen:null,closet:null}};this.data=progress.survival;this.expandedForLegacy=false;if(old&&!this.data.surfaceExpansion){const added=points.filter(p=>p.id.startsWith('surface:')&&!this.data.spawns[p.id]);Object.assign(this.data.spawns,initializeDistribution(added,random));this.expandedForLegacy=added.length>0;}this.data.surfaceExpansion=1;if(!this.data.slots){this.data.slots=this.data.inventory.map(id=>({id,item:this.data.spawns[id].item}));for(let n=this.data.ammo;n>0;n-=10)this.data.slots.push({item:'ammo',count:Math.min(n,10)});}this.data.space.randomSpaceEnabled??=this.data.space.basementEncounterCompleted;this.data.space.visits??={};this.data.threats??={version:1,instances:{},encounterTriggered:this.data.space.basementEncounterCompleted};this.data.space.closet=null;
 if(!old){const quest=this.data.spawns['test-quest'],choices=Object.values(this.data.spawns).filter(p=>p.id.startsWith('surface:'));if(quest&&choices.length){const chosen=choices[Math.floor((random||Math.random)()*choices.length)];quest.position=[...chosen.position];quest.room=chosen.room;quest.surface=chosen.surface;chosen.item=null;}}
 if(!old)for(const s of Object.values(this.data.spawns))if(ITEMS[s.item]?.category==='weapon'){const w={instanceId:'weapon:'+s.id,id:s.item,loaded:ITEMS[s.item].magazine||0};this.data.instances[w.instanceId]=w;s.instanceId=w.instanceId;}
 // Repair the former floating workbench point without rerolling or restoring consumed items.
 const basement=this.data.spawns['basement-weapon'];
 if(basement?.surface==='Mesa_Trabajo_Metal2_0'&&basement.position?.every((v,i)=>v===[15.11,-1.75,3.75][i]))basement.position=[15.11,-2.75,3.75];
 const living=this.data.spawns['living-weapon'];
 if(living?.surface==='Mesa.003_Madera1_0'&&living.position?.every((v,i)=>v===[14.1,.6,8.7][i]))living.position=[14.1,.6,8.42];
 if(this.data.weapon)this.data.weapon=this.data.instances[this.data.weapon.instanceId];this.sync();}
 sync(){const d=this.data;this.progress.playerState={health:d.health,stamina:d.stamina,weapon:d.weapon?.id||null,ammo:{loaded:d.weapon?.id==='pistol'?d.weapon.loaded:0,reserve:d.ammo}};this.progress.inventory={pickedUp:Object.keys(d.spawns).filter(k=>d.spawns[k].status!=='available'),backpack:[...d.inventory],ammo:d.ammo};}
 get medkits(){return this.data.inventory.filter(id=>this.data.spawns[id].item==='medkit');}
 get quests(){return this.data.inventory.filter(id=>ITEMS[this.data.spawns[id].item]?.category==='quest');}
 get supplySlots(){return this.data.slots.length;}
 pickup(id){const d=this.data,s=d.spawns[id];if(!s||s.status!=='available'||!s.item)return false;const cfg=ITEMS[s.item];
 if(cfg.category==='weapon'){const incoming=d.instances[s.instanceId],old=d.weapon;if(!incoming)return false;d.weapon=incoming;s.instanceId=old?.instanceId||null;if(old){s.item=old.id;s.replacements++;s.status='available';}else s.status='picked';}
 else if(s.item==='ammo'){if(d.slots.length>SURVIVAL.slots)return false;const room=d.slots.filter(v=>v.item==='ammo').reduce((n,v)=>n+10-v.count,0)+Math.max(0,SURVIVAL.slots-d.slots.length)*10;const n=Math.min(s.remaining,room);if(n<=0)return false;let left=n;for(const slot of d.slots){if(slot.item!=='ammo')continue;const add=Math.min(10-slot.count,left);slot.count+=add;left-=add;}while(left>0){const count=Math.min(10,left);d.slots.push({item:'ammo',count});left-=count;}d.ammo+=n;s.remaining-=n;if(!s.remaining)s.status='consumed';}
 else {if(this.supplySlots>=SURVIVAL.slots)return false;d.slots.push({id,item:s.item});d.inventory.push(id);s.status='picked';}
 this.sync();return true;
 }
 canHeal(id){return this.data.inventory.includes(id)&&this.data.spawns[id]?.item==='medkit'&&this.data.health<SURVIVAL.maxHealth;}
 use(id){if(!this.canHeal(id))return false;const d=this.data;d.health=Math.min(SURVIVAL.maxHealth,d.health+ITEMS.medkit.heal);d.inventory.splice(d.inventory.indexOf(id),1);d.slots=d.slots.filter(slot=>slot.id!==id);d.spawns[id].status='consumed';this.sync();return true;}
 consumeQuest(id){const d=this.data;if(!d.inventory.includes(id)||ITEMS[d.spawns[id]?.item]?.category!=='quest')return false;d.inventory.splice(d.inventory.indexOf(id),1);d.slots=d.slots.filter(slot=>slot.id!==id);d.spawns[id].status='consumed';this.sync();return true;}
 damage(amount){if(!Number.isFinite(amount)||amount<=0)return false;this.data.health=Math.max(0,this.data.health-amount);this.sync();return true;}
 reload(){const d=this.data,w=d.weapon;if(w?.id!=='pistol')return false;const n=Math.min(ITEMS.pistol.magazine-w.loaded,d.ammo);if(n<=0)return false;w.loaded+=n;d.ammo-=n;let left=n;for(const slot of d.slots){if(slot.item!=='ammo')continue;const used=Math.min(slot.count,left);slot.count-=used;left-=used;}d.slots=d.slots.filter(slot=>slot.item!=='ammo'||slot.count>0);this.sync();return true;}
 updateStamina(dt,sprinting){const d=this.data;dt=Math.max(0,dt);if(sprinting&&d.stamina>0){d.stamina=Math.max(0,d.stamina-dt*SURVIVAL.maxStamina/SURVIVAL.sprintSeconds);if(d.stamina<1e-8)d.stamina=0;d.regenWait=SURVIVAL.regenDelay;}else{const recovering=Math.max(0,dt-d.regenWait);d.regenWait=Math.max(0,d.regenWait-dt);d.stamina=Math.min(SURVIVAL.maxStamina,d.stamina+recovering*SURVIVAL.maxStamina/SURVIVAL.regenSeconds);}this.progress.playerState.stamina=d.stamina;
}
}
