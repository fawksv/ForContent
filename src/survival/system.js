import {EscapeSystem} from './escape.js';
import {makeOffering} from './offering-models.js';
import {itemImage} from '../ui/item-images.js';
import {MonsterManager} from './monsters.js';
import * as THREE from 'three';
import {ITEMS,SURVIVAL,DEFAULT_SPAWN_POINTS} from './config.js';
import {loadModel,preloadModels} from '../core/model-cache.js';
import {SurvivalState} from './state.js';
import {SurvivalSpace} from './space.js';
import {auditSpawnAccess} from '../scenes/spawn-access.js';
import {weaponIcon} from '../ui/weapon-icons.js';
import {HealthPresentation} from '../ui/health-presentation.js';
import {CLOSET_SLAM} from './closet-grab.js';
export class SurvivalSystem {
 constructor(g){this.g=g;this.space=new SurvivalSpace(this);this.escape=new EscapeSystem(this);this.enemies=new MonsterManager(this);this.monsters=new Map();this.cooldown=0;this.grace=0;this.reloadTime=0;this.models=new Map();this.hidden=false;this.healing=null;this.movementMultiplier=1;this.taskPage=0;this.heartbeatClock=0;this.sprintExhausted=false;}
 get held(){return this.g.viewmodels?.weaponRoot||null;}
 get enabled(){return !!this.g.houseStory.phase2&&!this.g.dead;}
 enter(){const g=this.g;this.clear();if(!this.enabled)return;if(!g.state.survival){const audit=g.world.spawnAudit??=auditSpawnAccess(g.world,g.world.spawnPoints||DEFAULT_SPAWN_POINTS);if(audit.errors.length)throw Error('物资点配置无效：'+audit.errors.join('；'));}this.state=new SurvivalState(g.state,g.world.spawnPoints||DEFAULT_SPAWN_POINTS);this.world=g.world;this.taskPage=0;this.inventorySignature=null;const closet=this.state.data.space.closet;if(closet){this.hidden=true;g.gate.lock('closet');}this.escape.enter();this.preload();this.refresh();this.enemies.enter();this.space.bindClosets();this.g.interaction.highlight.bind(this.g.world);this.hud();if(this.state.expandedForLegacy)this.commit('supply_surface_expansion');}
 clear(){this.escape.clear();this.enemies.dispose();this.space.clear?.();this.cancelHeal();this.g.viewmodels?.cancelAction();if(this.g.saveSafety){this.g.saveSafety.set('combat',false);this.g.saveSafety.set('healing',false);}this.movementMultiplier=1;this.sprintExhausted=false;document.body.classList.remove('low-health');this.reloadTime=0;this.cooldown=0;this.grace=0;this.hidden=false;for(const o of this.models.values())this.disposeModel(o);this.models.clear();this.monsters.clear();this.state=null;this.healthPresentation=null;this.inventorySignature=null;this.g.gate?.unlock('closet');}
 disposeModel(root){if(!root)return;root.userData.disposed=true;root.removeFromParent();if(root.userData.fromCache)return;root.traverse(o=>{o.geometry?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){for(const value of Object.values(m))if(value?.isTexture)value.dispose();m.dispose();}});}
 preload(){this.g.viewmodels?.preload?.();const files=Object.values(ITEMS).map(item=>item.model).filter(Boolean);preloadModels(files).then(()=>{if(this.state&&this.enabled)this.refresh();},()=>{});}
 mountItem(root,item,source){const cfg=ITEMS[item];if(root.userData.disposed||root.userData.loaded||!cfg)return;const model=source.clone(true);if(cfg.rotation)model.rotation.set(...cfg.rotation);const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());model.scale.setScalar(cfg.size/Math.max(size.x,size.y,size.z));const b=new THREE.Box3().setFromObject(model),center=b.getCenter(new THREE.Vector3());model.position.set(-center.x,-b.min.y,-center.z);model.traverse(o=>{if(!o.material)return;const list=Array.isArray(o.material)?o.material:[o.material];const next=list.map(m=>{const copy=m.clone();if('metalness' in copy)copy.metalness=Math.min(copy.metalness??0,.28);if('roughness' in copy)copy.roughness=Math.max(copy.roughness??.5,.42);return copy;});o.material=Array.isArray(o.material)?next:next[0];});root.add(model);root.userData.loaded=true;root.userData.fromCache=true;this.highlightPending=true;}
 makeModel(item){if(item.startsWith('seal_'))return makeOffering(item);const cfg=ITEMS[item],root=new THREE.Group();
 if(!cfg.model){const box=new THREE.Mesh(new THREE.BoxGeometry(cfg.size,cfg.size*.6,cfg.size*.4),new THREE.MeshStandardMaterial({color:item==='medkit'?0xf2eee1:0x899982,emissive:0x293125,emissiveIntensity:.7}));box.position.y=cfg.size*.3;root.add(box);root.userData.loaded=true;return root;}
 const mount=gltf=>{if(!root.userData.disposed)this.mountItem(root,item,gltf.scene);};
 loadModel(cfg.model).then(mount,e=>{root.userData.assetError=String(e.message);});return root;}
 refresh(){
 if(!this.state||!this.enabled)return;const g=this.g,d=this.state.data;
 for(const [id,point]of Object.entries(d.spawns)){let model=this.models.get(id);if(point.status!=='available'||!point.item){if(model)model.visible=false;continue;}
 if(model&&model.userData.item!==point.item){this.disposeModel(model);this.models.delete(id);model=null;}
 if(!model){model=this.makeModel(point.item);model.userData={id:'supply:'+id,spawnId:id,item:point.item,loaded:!ITEMS[point.item].model,label:'拾取'+ITEMS[point.item].name};g.world.scene.add(model);this.models.set(id,model);}
 model.position.set(...point.position);model.rotation.set(...(point.rotation||[0,0,0]));model.visible=!point.item.startsWith('seal_')||d.space.basementEncounterCompleted;}
 if(d.weapon)this.g.viewmodels?.weaponChanged(d.weapon.id,d.weapon.instanceId);this.hud();}
 pickup(id){if(this.state?.data.spawns[id]?.item?.startsWith('seal_')&&!this.state.data.space.basementEncounterCompleted)return false;if(!this.enabled||!this.g.gate.act||this.reloadTime||this.healing||this.g.viewmodels?.busy)return false;const ok=this.state.pickup(id);if(ok){if(id==='basement-weapon')this.state.data.basementWeaponCollected=true;this.refresh();this.commit('supply_pickup');if(id==='basement-weapon')this.enemies.beginEncounter();}else this.g.ui.speak('补给已达携带上限。',2);return ok;}
 tryHeal(){
 const g=this.g;if(!g.session||g.paused||g.dead||g.menuVisible||g.input?.capture)return false;
 if(g.gate&&!g.gate.act&&!g.gate.reasons.has('backpack'))return false;
 if(!this.enabled||!this.state){g.ui.speak('这个用不了',3);return false;}
 const id=this.state.medkits[0];
 if(!id||!this.state.canHeal(id)){g.ui.speak('这个用不了',3);return false;}
 if(this.healing||this.reloadTime||!g.viewmodels.canStart())return false;
 return this.use(id);
}
use(id){
 const g=this.g;if(!this.enabled||g.paused||g.dead||(g.gate&&!g.gate.act&&!g.gate.reasons.has('backpack'))||this.healing||this.reloadTime||!this.state.canHeal(id)||!g.viewmodels.canStart())return false;
 g.setCameraMode(false);const started=g.viewmodels.heal({duration:SURVIVAL.healSeconds,onComplete:()=>{if(this.healing?.id!==id||!this.enabled)return;this.cancelHeal();if(this.state.use(id))this.commit('medkit_used');this.hud();},onCancel:()=>this.cancelHeal()});if(!started)return false;
 this.healing={id,elapsed:0};g.setSaveDanger('healing',true);g.closeBackpack();this.hud();return true;
 }
 cancelHeal(){if(!this.healing)return false;this.g.viewmodels?.cancelHeal();this.healing=null;const el=document.querySelector('#healing-status');if(el)el.hidden=true;if(this.g.saveSafety)this.g.saveSafety.set('healing',false);return true;}
 commit(reason){this.state.sync();this.g.save(undefined,{reason});}
 damage(amount,source=null){
 const g=this.g;if(!this.enabled||!this.state||g.paused||this.grace||g.timeline.running||[...g.gate.reasons].some(r=>!['backpack','reading','closet'].includes(r)))return false;
 if(!Number.isFinite(amount)||amount<=0||this.hidden&&!this.state.data.space.closet?.discovered)return false;
 return this.applyDamage(amount,source);
 }
 damageClosetSlam(grab){
 const g=this.g;if(!this.enabled||!this.state||g.paused||g.dead||!grab||this.space.grab!==grab||grab.slamDamageApplied||grab.time<CLOSET_SLAM.time)return false;
 // A committed cinematic impact bypasses ordinary attack grace/control locks.
 // Consume the marker before dispatching events or entering a death ending.
 grab.slamDamageApplied=true;
 return this.applyDamage(CLOSET_SLAM.damage,grab.walker.id,{cameraShake:false});
 }
 applyDamage(amount,source,{cameraShake=true}={}){
 const g=this.g;
 // Establish danger before closing UI or cancelling treatment can release a queued save.
 this.grace=SURVIVAL.damageGrace;g.setSaveDanger('combat',true);if(g.gate.reasons.has('closet'))this.space.exitCloset();const interrupted=this.cancelHeal();
 if(g.gate.reasons.has('reading'))g.interaction.cancelInspection('damage');
 if(g.gate.reasons.has('backpack'))g.closeBackpack();
 this.state.damage(amount);this.hud();if(interrupted)g.ui.speak('治疗被打断。',2);
 window.dispatchEvent(new CustomEvent('survival:damage',{detail:{amount,source,health:this.state.data.health,cameraShake}}));
 if(this.state.data.health===0)g.showDeathEnding(source);else g.save(undefined,{reason:'player_hurt'});return true;
 }
 reload(){
 const g=this.g;if(!this.enabled||!g.gate.act||this.reloadTime||this.cooldown||this.healing||!g.viewmodels.canStart())return false;const w=this.state.data.weapon;if(w?.id!=='pistol'||!this.state.data.ammo||w.loaded>=ITEMS.pistol.magazine)return false;
 if(!g.viewmodels.reload({duration:ITEMS.pistol.reload,onComplete:()=>{if(!this.enabled||this.state.data.weapon!==w)return;this.reloadTime=0;this.state.reload();this.commit('weapon_reload');this.releaseCombat();this.hud();},onCancel:()=>{this.reloadTime=0;this.releaseCombat();}}))return false;
 this.reloadTime=ITEMS.pistol.reload;g.setSaveDanger('combat',true);this.hud();return true;
 }
 releaseCombat(){if(!this.cooldown&&!this.grace&&!this.reloadTime&&!this.g.viewmodels.gameplayBusy)this.g.setSaveDanger('combat',false);}
 attack(){
 const g=this.g;if(!this.enabled||!g.gate.act||g.paused||this.hidden||this.cooldown||this.reloadTime||this.healing||!g.viewmodels.canStart())return false;const w=this.state.data.weapon;if(!w)return false;const cfg=ITEMS[w.id];
 if(w.id==='pistol'&&w.loaded<=0){g.ui.speak('弹匣已空，请换弹。',2);g.viewmodels.empty();return false;}
 if(!g.viewmodels.attack(w.id,{duration:cfg.cooldown,onHit:()=>this.resolveAttack(w),onComplete:()=>{this.cooldown=0;this.releaseCombat();},onCancel:()=>{this.cooldown=0;this.releaseCombat();}}))return false;
 this.cooldown=cfg.cooldown;g.setSaveDanger('combat',true);return true;
 }
 resolveAttack(w){
 const g=this.g;if(!this.enabled||this.state.data.weapon!==w)return;const cfg=ITEMS[w.id];if(w.id==='pistol'){if(w.loaded<=0)return;w.loaded--;this.enemies.sound('gunshot');}
 g.camera.updateMatrixWorld();g.world.scene.updateMatrixWorld(true);const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(),g.camera);ray.far=cfg.range;const hits=ray.intersectObjects(g.world.scene.children,true).filter(h=>g.player.visible(h.object)&&!this.ignored(h.object));let target=null;for(let o=hits[0]?.object;o;o=o.parent)if(this.monsters.has(o)){target=this.monsters.get(o);break;}
 const payload={damage:cfg.damage,stagger:cfg.stagger,knockdown:cfg.knockdown,recoverable:true,instanceId:w.instanceId,weapon:w.id,source:'player'};const effect=target?.receiveHit(payload);if(effect)g.viewmodels.emit(cfg.knockdown>0?'monster-down':'monster-stagger',{instanceId:w.instanceId});
 if(hits[0])g.viewmodels.impact(!!target,hits[0].point.toArray());
 window.dispatchEvent(new CustomEvent('survival:attack',{detail:{...payload,hit:!!target,environmentHit:!!hits[0]&&!target}}));this.state.sync();this.hud();g.save(undefined,{reason:'weapon_attack'});
 }
 ignored(o){for(;o;o=o.parent)if(o.userData.ignoreRay)return true;return false;}
 registerMonster(object,adapter){adapter.id??=object.uuid;if(typeof adapter.receiveHit!=='function')throw Error('怪物必须提供 receiveHit({damage,stagger,weapon,source})');if(this.g.state.monsters?.[adapter.id]&&adapter.restore)adapter.restore(this.g.state.monsters[adapter.id]);this.monsters.set(object,adapter);return()=>this.monsters.delete(object);}
 captureThreats(){if(!this.state)return;this.enemies.capture();const saved={...(this.g.state.monsters||{})};for(const adapter of this.monsters.values())if(adapter.snapshot)saved[adapter.id]=adapter.snapshot();this.g.state.monsters=saved;}
 // Shared extension boundary for space, AI, closets and ritual systems.
 setDanger(reason,active){if(this.enabled)this.g.setSaveDanger(reason,active);}
 setHidden(value){if(!this.enabled)return false;this.hidden=!!value;window.dispatchEvent(new CustomEvent('survival:hidden',{detail:{hidden:this.hidden}}));return true;}
 async teleport(transfer){if(!this.enabled||!this.state.data.space.basementEncounterCompleted||this.g.gate.reasons.size||this.healing||this.reloadTime||this.cooldown||this.grace)return false;const g=this.g;g.setSaveDanger('teleport',true);g.gate.lock('teleport');g.input.keys.clear();try{await transfer();if(!g.isSafePose())throw Error('传送落点不安全');this.state.sync();g.save(undefined,{reason:'room_transfer'});return true;}finally{g.gate.unlock('teleport');g.setSaveDanger('teleport',false);}}
 consumeQuest(id){if(!this.enabled||!this.state.consumeQuest(id))return false;this.hud();this.commit('quest_consumed');return true;}
 ritualItems(){return this.enabled?this.state.data.inventory.filter(id=>this.state.data.spawns[id].item==='ritual'):[];}
 update(dt){
 if(!this.enabled||!this.state){this.movementMultiplier=1;return;}const g=this.g;
 if(this.space.grab){if(!g.paused&&!g.gate.reasons.has('settings')){this.space.updateGrab(dt);this.hud(dt);}this.movementMultiplier=1;return;}
 // A backpack locks player controls, not the world, threat clock, or treatment.
 if(g.paused||g.timeline.running||[...g.gate.reasons].some(r=>!['backpack','closet','hiding-transition'].includes(r))){this.movementMultiplier=1;return;}
 const cfg=SURVIVAL,d=this.state.data,wasBusy=this.cooldown>0||this.grace>0||this.reloadTime>0;
 this.cooldown=Math.max(0,this.cooldown-dt);this.grace=Math.max(0,this.grace-dt);
 const move=g.gate.move&&(Number(g.input.keys.has('KeyW'))!==Number(g.input.keys.has('KeyS'))||Number(g.input.keys.has('KeyA'))!==Number(g.input.keys.has('KeyD'))),wants=g.input.keys.has(g.settings.value.sprint);
 if(!wants)this.sprintExhausted=false;
 const staminaEnabled=cfg.staminaPhases.includes(g.state.house?.phase);
 const sprint=!!(!g.player.crouched&&!this.enemies.attached&&staminaEnabled&&move&&wants&&!this.healing&&!this.sprintExhausted&&d.stamina>0);
 const fraction=sprint?Math.min(1,d.stamina/(dt*cfg.maxStamina/cfg.sprintSeconds||1)):0;
 this.movementMultiplier=1+(sprint?(cfg.sprintMultiplier-1)*fraction:0);
 if(staminaEnabled)this.state.updateStamina(dt,sprint);
 if(sprint&&d.stamina===0)this.sprintExhausted=true;
 if(this.reloadTime)this.reloadTime=Math.max(.0001,ITEMS.pistol.reload-(g.viewmodels.animator.action?.time||0));
 if(this.healing)this.healing.elapsed=Math.min(SURVIVAL.healSeconds,g.viewmodels.state==='Heal'?(g.viewmodels.animator.action?.time||0):0);
 if(wasBusy&&!this.cooldown&&!this.grace&&!this.reloadTime)this.releaseCombat();
 const low=d.health<=cfg.lowHealth.threshold;this.heartbeatClock+=dt;
 if(low&&cfg.lowHealth.heartbeat&&this.heartbeatClock>=cfg.lowHealth.beatSeconds){this.heartbeatClock=0;g.audio.playHeartbeat?.(1-d.health/cfg.lowHealth.threshold);window.dispatchEvent(new CustomEvent('survival:heartbeat',{detail:{health:d.health}}));}
 if(this.highlightPending){this.highlightPending=false;this.g.interaction.highlight.bind(this.g.world);}this.enemies.update(dt);if(!this.enemies.data?.encounterTriggered&&(this.state.data.basementWeaponCollected||this.state.data.spawns['basement-weapon']?.status==='picked'||this.state.data.spawns['basement-weapon']?.replacements>0))this.enemies.beginEncounter();this.hud(dt);
 }
 hud(dt=0){
 if(!this.state||!this.enabled)return;const d=this.state.data,g=this.g,meter=document.querySelector('.health-display');if(!this.healthPresentation){this.healthPresentation=new HealthPresentation();this.healthPresentation.reset(d.health);}const health=this.healthPresentation.update(d.health,dt);meter.setAttribute('aria-valuenow',d.health);meter.dataset.tone=health.tone;meter.querySelector('i').style.width=d.health+'%';meter.querySelector('.health-chip').style.width=health.chip+'%';
 const stamina=document.querySelector('#stamina-display');stamina.setAttribute('aria-valuenow',d.stamina.toFixed(1));stamina.querySelector('i').style.width=d.stamina+'%';stamina.classList.toggle('full',d.stamina>=SURVIVAL.maxStamina);
 document.body.classList.toggle('low-health',d.health<=SURVIVAL.lowHealth.threshold&&SURVIVAL.lowHealth.visual);document.body.style.setProperty('--low-health-opacity',g.settings.value.reducedEffects?SURVIVAL.lowHealth.opacity*.5:SURVIVAL.lowHealth.opacity);
 const status=document.querySelector('#healing-status');status.hidden=!this.healing&&!this.reloadTime;if(!status.hidden){const amount=this.healing?this.healing.elapsed/SURVIVAL.healSeconds:1-this.reloadTime/ITEMS.pistol.reload;status.style.setProperty('--progress',amount*360+'deg');status.querySelector('span').textContent=this.healing?Math.max(0,SURVIVAL.healSeconds-this.healing.elapsed).toFixed(1)+'s':'';status.querySelector('progress').value=amount;}
 const w=d.weapon;document.querySelector('.ammo').textContent=w?.id==='pistol'?`${w.loaded}/${d.ammo}`:'×/×';
 const icon=document.querySelector('.weapon-circle');if(icon.dataset.weapon!==(w?.id||'')){icon.innerHTML=weaponIcon(w?.id);icon.dataset.weapon=w?.id||'';}icon.setAttribute('aria-label',w?ITEMS[w.id].name:'未装备武器');
 const signature=JSON.stringify([d.slots,d.health,!!this.healing]);if(this.inventorySignature===signature)return;this.inventorySignature=signature;
 document.querySelectorAll('#supply-grid .backpack-slot').forEach((slot,i)=>{slot.replaceChildren();const entry=d.slots[i];slot.onclick=null;slot.setAttribute('aria-label',entry?ITEMS[entry.item].name:'空格');if(!entry){delete slot.dataset.item;return;}slot.dataset.item=entry.item;const image=document.createElement('img');image.alt='';slot.append(image);itemImage(entry.item,this).then(url=>{if(image.isConnected)image.src=url;}).catch(()=>{image.alt=ITEMS[entry.item].name;});if(entry.item==='ammo'){const count=document.createElement('small');count.textContent=entry.count;slot.append(count);}if(entry.item==='medkit')slot.onclick=()=>this.use(entry.id);});
 }
}
