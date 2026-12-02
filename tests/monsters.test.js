import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MonsterManager} from '../src/survival/monsters.js';
import {MONSTERS,COMBAT,hitControl} from '../src/survival/monster-config.js';
import {HouseNavigation} from '../src/survival/navigation.js';
import {SurvivalState,validSurvival} from '../src/survival/state.js';
import {DEFAULT_SPAWN_POINTS} from '../src/survival/config.js';
test('observed attached Hugger lingers for one second and resets on reattachment',()=>{
 const manager=new MonsterManager({g:{world:{logic:{huggerWaitingPoints:[]}}}}),p=new THREE.Vector3();
 const e={cfg:MONSTERS.hugger,position:new THREE.Vector3(),state:'Attached',attachYaw:0};let seen=false,cues=0;
 manager.observed=()=>seen;manager.cue=()=>cues++;
 manager.hugger(e,p,'entry',2);assert.equal(e.state,'Attached');assert.equal(e.repelElapsed,undefined);
 seen=true;manager.hugger(e,p,'entry',.016);assert.equal(e.state,'Attached');assert.equal(e.repelElapsed,0);
 seen=false;manager.hugger(e,p,'entry',.99);assert.equal(e.state,'Attached');assert.equal(cues,0);
 manager.hugger(e,p,'entry',.011);assert.equal(e.state,'Flee');assert.equal(cues,1);
 manager.change(e,'Attached');manager.hugger(e,p,'entry',2);assert.equal(e.state,'Attached');assert.equal(e.repelElapsed,null);
});
test('FC-23 weapon durations and separate Walker / Keeper backstab awareness rules',()=>{
 for(const type of ['walker','keeper']){for(const [weapon,seconds]of [['pistol',2],['knife',2],['crowbar',4]])assert.equal(hitControl(type,'Idle',0,weapon,false,false).seconds,seconds);assert.equal(hitControl(type,'Idle',0,'knife',true,false).seconds,6);assert.equal(hitControl(type,'Stagger',0,'knife',true,false),null);assert.equal(hitControl(type,'Idle',1,'crowbar',true,false),null);}
 assert.equal(hitControl('walker','Chase',0,'knife',true,true).seconds,2);assert.equal(hitControl('keeper','Idle',0,'knife',true,true).seconds,6);assert.equal(COMBAT.immunity,1);for(const weapon of ['knife','crowbar','pistol'])assert.equal(hitControl('hugger','Attached',0,weapon,true,false),null);
});
test('repeated weapon hits cannot refresh an actual monster stagger timer',()=>{
 const g={camera:{position:new THREE.Vector3(0,1.65,-1)},player:{eyeHeight:1.65},world:{}},manager=new MonsterManager({g});manager.cue=()=>{};const e={type:'walker',position:new THREE.Vector3(),yaw:0,state:'Idle',immunity:0,aware:false};assert(manager.receiveHit(e,{weapon:'knife'}));assert.equal(e.timer,6);e.timer=3.2;assert.equal(manager.receiveHit(e,{weapon:'crowbar'}),false);assert.equal(e.timer,3.2);e.state='Patrol';e.immunity=1;assert.equal(manager.receiveHit(e,{weapon:'pistol'}),false);
});
test('attack is one 30 HP hit, respects range and wall; crouching does not evade it',()=>{
 let damage=0,clear=true;const g={camera:{position:new THREE.Vector3(0,1.05,.8)},player:{eyeHeight:1.05}},manager=new MonsterManager({g,damage:n=>damage+=n});manager.visibleLine=()=>clear;manager.cue=()=>{};const make=()=>({id:'walker',cfg:MONSTERS.walker,type:'walker',position:new THREE.Vector3(),yaw:0,state:'Attack',timer:.1,grace:0,attackHit:false});let e=make();manager.attack(e,.02);manager.attack(e,.02);assert.equal(damage,30);clear=false;manager.attack(make(),.02);assert.equal(damage,30);clear=true;g.camera.position.z=3;manager.attack(make(),.02);assert.equal(damage,30);
});
test('collision sampled navigation routes around a wall and follows supported steps',()=>{
 const world={groundHeight:(x,z,h)=>x<0||x>5||z<0||z>5?null:0,blocked:(x,z,h,r)=>x+r>2&&x-r<2.5&&z-r<3.5,getColliders:()=>[]},nav=new HouseNavigation(world),start=new THREE.Vector3(.8,0,1),end=new THREE.Vector3(4,0,1),path=nav.path(start,end);assert(path.length>1);let prev=start;for(const p of path){assert(nav.segment(prev,p,.24,false));prev=p;}assert(path.some(p=>p.z>3.5));const enemy={position:start.clone(),cfg:{radius:.24}};for(let i=0;i<400;i++){nav.tick();nav.move(enemy,end,2,.025);}assert(enemy.position.distanceTo(end)<.5);
});
test('legacy stage-two distribution and inventory survive threat migration and guaranteed melee',()=>{
 const progress={},s=new SurvivalState(progress,DEFAULT_SPAWN_POINTS,()=>.9);assert(['knife','crowbar'].includes(s.data.spawns['living-weapon'].item));s.pickup('test-quest');s.damage(15);delete s.data.threats;const distribution=JSON.stringify(s.data.spawns),restored=new SurvivalState(progress,[],()=>{throw Error('reroll');});assert.equal(JSON.stringify(restored.data.spawns),distribution);assert.equal(restored.data.health,85);assert.equal(restored.data.threats.encounterTriggered,false);assert(validSurvival(restored.data));
});
test('Walker searches last confirmed sight and gunshot position, never the unseen live player',()=>{
 const live=new THREE.Vector3(30,1.65,0),last=new THREE.Vector3(4,0,0),targets=[],g={camera:{position:live},world:{logic:{patrolPoints:[]}}},manager=new MonsterManager({g,hidden:false});manager.nav={move:(e,p)=>{targets.push(p.clone());return false;}};manager.visibleLine=()=>true;const e={cfg:MONSTERS.walker,position:new THREE.Vector3(),state:'Chase',lost:2.95,lastSeen:last.clone(),sightClock:1,seesPlayer:false,yaw:0,timer:0,path:[last],aware:true};manager.walker(e,live,'living',.1);assert.equal(e.state,'Search');assert(targets.at(-1).equals(last));manager.sounds.emit('gunshot',new THREE.Vector3(6,0,0),'living');manager.walker(e,live,'living',.1);assert.equal(e.state,'Alert');assert(e.lastSeen.equals(new THREE.Vector3(6,0,0)));assert(!e.lastSeen.equals(live));
});

 test('wardrobe front leaves share the hiding interaction without tagging unrelated furniture',async()=>{
 const {SurvivalSpace}=await import('../src/survival/space.js');
 const names=['Closet002_Madera2_0','p019_Madera2_0','p020_Madera2_0','p018_Madera2_0'];
 const components=names.map(name=>({name,userData:{editorKey:name}}));
 const space=new SurvivalSpace({g:{world:{components,logic:{closets:[{id:'hall',component:names[0]}]}}}});
 space.bindClosets();
 for(const object of components.slice(0,3)){assert.equal(object.userData.hidingSpot,'hall');assert.equal(object.userData.editorKey,object.name);}
 assert.equal(components[3].userData.id,undefined);
 });
