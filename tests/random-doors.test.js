import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {SurvivalSpace} from '../src/survival/space.js';
import {SurvivalState} from '../src/survival/state.js';
import {MONSTERS} from '../src/survival/monster-config.js';
import {SaveSystem} from '../src/core/save.js';
import {newProgress} from '../src/story/config.js';

function fixture(){
 const progress={...newProgress(),scene:'house',stage:'house_entered',checkpoint:'otherworld_opened',house:{phase2Started:true}};
 const state=new SurvivalState(progress,[]),portal={id:'room-door',door:'roomDoor',position:[0,1.65,0],radius:1};
 state.data.space.basementEncounterCompleted=true;state.data.space.randomSpaceEnabled=true;
 const g={world:{rooms:[{id:'entry'},{id:'bedroom'}],logic:{doorTriggers:[portal],safeLandings:[{id:'bed',room:'bedroom',position:[10,1.65,0],rotation:[0,0,0]}]},doors:[{id:'roomDoor',angle:1.5}]},camera:{position:new THREE.Vector3(0,1.65,0)},player:{eyeHeight:1.65,yaw:0,area:()=> 'entry',updateStance(){},orient(yaw){this.yaw=yaw;}},gate:{move:true,lock(){},unlock(){}},input:{keys:new Set()},setSaveDanger(){}};
 const commits=[],s={g,state,enabled:true,hidden:false,commit:r=>commits.push(r),enemies:{instances:new Map(),nav:{valid:()=>true},canSee:()=>true,attached:false}};
 const space=new SurvivalSpace(s);return {space,s,g,progress,portal,commits};
}
function random(value,fn){const original=Math.random;let calls=0;Math.random=()=>{calls++;return value;};try{fn(()=>calls);}finally{Math.random=original;}}

test('normal branch at .5 preserves position, physical door and connections; no rerolls while inside',()=>{
 const {space,g,commits}=fixture();let effects=0;g.visuals={teleport:()=>effects++};random(.5,calls=>{
  space.update(.016);for(let i=0;i<100;i++)space.update(.016);
  assert.equal(calls(),1);assert.equal(g.camera.position.x,0);assert.equal(g.world.doors[0].angle,1.5);assert.deepEqual(space.data.connections,[]);assert.deepEqual(commits,[]);
  g.camera.position.x=3;space.update(.016);g.camera.position.x=0;space.update(.016);assert.equal(calls(),2);
 });assert.equal(effects,0,'normal passage never shows transfer distortion');
});
test('teleport branch below .5 uses existing safe landing and transfer save event',()=>{
 const {space,g,commits}=fixture();let effects=0;g.visuals={teleport(){assert.equal(g.camera.position.x,10);effects++;}};random(.499,()=>space.update(.016));assert.equal(effects,1);
 assert.equal(g.camera.position.x,10);assert.equal(space.data.connections.length,1);assert.equal(space.data.connections[0].arrivalId,'bed');assert.deepEqual(commits,['room_transfer']);assert(space.cooldown>0);
});
test('overlapping doorway triggers resolve only once, including following frames',()=>{
 const {space,g,portal}=fixture();g.world.logic.doorTriggers.push({...portal,id:'overlap'});
 random(.9,calls=>{space.update(.016);space.update(.016);assert.equal(calls(),1);});
});

test('door physics displacement seeds crossings without rolling or creating a portal',()=>{
 const {space,g}=fixture();g.world.playerDoorPushed=true;random(0,calls=>{space.update(.016);assert.equal(calls(),0);space.update(.016);assert.equal(calls(),0);assert.equal(space.data.connections.length,0);g.camera.position.x=3;space.update(.016);g.camera.position.x=0;space.update(.016);assert(calls()>0);});
});
test('locked phase, hidden player, closed or disabled doors, cooldown and front door do not roll',()=>{
 for(const setup of [f=>f.space.data.basementEncounterCompleted=false,f=>f.s.hidden=true,f=>f.g.gate.move=false,f=>f.g.world.doors[0].angle=0,f=>f.portal.enabled=false,f=>f.space.cooldown=2,f=>f.portal.door='houseExit']){
  const f=fixture();setup(f);random(0,calls=>{f.space.update(.016);assert.equal(calls(),0);assert.equal(f.g.camera.position.x,0);});
 }
});
test('unsafe landing still blocks teleport and never creates a connection',()=>{
 const {space,s,g}=fixture();s.enemies.nav.valid=()=>false;random(0,()=>space.update(.016));assert.equal(g.camera.position.x,0);assert.equal(space.data.connections.length,0);
});
test('teleport preserves witnessed Walker pursuit, attached Hugger and stationary Keeper',()=>{
 const {space,s}=fixture();
 const walker={id:'walker',type:'walker',cfg:MONSTERS.walker,state:'Chase',position:new THREE.Vector3(0,0,3)};
 const hugger={id:'hugger',type:'hugger',cfg:MONSTERS.hugger,state:'Attached',position:new THREE.Vector3(),root:new THREE.Group()};
 const keeper={id:'keeper',type:'keeper',cfg:MONSTERS.keeper,position:new THREE.Vector3(30,0,0)};
 s.enemies.instances=new Map([['walker',walker],['hugger',hugger],['keeper',keeper]]);s.enemies.attached=true;
 random(0,()=>space.update(.016));const c=space.data.connections[0];
 assert.deepEqual(c.monsters,['walker']);assert.equal(walker.portalId,c.id);assert.deepEqual(walker.portalQueue,[c.id]);assert.equal(walker.aware,true);
 assert.equal(hugger.position.x,10);assert.equal(hugger.state,'Attached');assert.equal(keeper.position.x,30);
});
test('normal branch leaves monster pursuit and attachment unchanged',()=>{
 const {space,s}=fixture(),walker={portalId:'existing',portalQueue:['existing'],aware:true};s.enemies.instances.set('walker',walker);
 random(.9,()=>space.update(.016));assert.deepEqual(walker,{portalId:'existing',portalQueue:['existing'],aware:true});assert.equal(space.data.connections.length,0);
});
test('connections, visits and unlock survive save/load without rerolling either branch',()=>{
 for(const value of [0,.9]){
  const {space,progress}=fixture();random(value,()=>space.update(.016));const before=structuredClone(space.data),storage=new Map(),saves=new SaveSystem({getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)});
  assert(saves.save(progress,progress.checkpoint,{reason:'room_transfer'}));
  random(value, calls=>{const loaded=saves.load();assert.deepEqual(loaded.survival.space,before);new SurvivalState(loaded,[],()=>{throw Error('distribution rerolled');});assert.equal(calls(),0);});
 }
});
