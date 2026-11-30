import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ControlGate} from '../src/core/control.js';
import {newProgress} from '../src/story/config.js';
import {SaveSystem} from '../src/core/save.js';
import {ItemInspectionSystem} from '../src/interaction/item-inspection-system.js';
import {normalizeInspectionConfig,LIVE_WORLD_POLICY} from '../src/interaction/inspection-config.js';
const advance=system=>{for(let i=0;i<40;i++)system.update(1/60);};
function fixture(options={}){
 const scene=new THREE.Scene(),model=new THREE.Mesh(new THREE.BoxGeometry(.21,.3,.01),new THREE.MeshStandardMaterial());model.position.set(.5,.8,-2);scene.add(model);
 const sounds=[],events=[],game={camera:new THREE.PerspectiveCamera(60,16/9,.05,100),state:newProgress(),session:true,paused:false,menuVisible:false,recording:false,gate:new ControlGate(),timeline:{running:false},input:{keys:new Set()},releasePointer(){},audio:{playInspection:event=>sounds.push(event)}};game.gate.mode='free';
 const config={id:'record',name:'原文',type:'document',model,text:'原文正文',...options},world={scene,assetStatus:'ready',inspectionItems:[config]};game.world=world;
 const system=new ItemInspectionSystem(game,{onEnd:reason=>{events.push(reason);game.gate.unlock('reading');}});system.bindWorld(world);return {system,game,world,model,sounds,events,config};
}
test('discovery, first/repeat inspect, reading/completion and exit are separate, once-only records',()=>{
 const counts={discover:0,first:0,repeat:0,read:0,complete:0,exit:0};
 const f=fixture({isStoryClue:true,onDiscover:()=>counts.discover++,onFirstInspect:()=>counts.first++,onRepeatInspect:()=>counts.repeat++,onRead:()=>counts.read++,onReadComplete:()=>counts.complete++,onExit:()=>counts.exit++}),s=f.system;
 s.discover('record');s.discover('record');assert.equal(counts.discover,1);
 for(let i=0;i<2;i++){
  assert.ok(s.begin('record'));assert.equal(f.game.gate.move,false);advance(s);assert.ok(s.enterReading());assert.equal(s.mode,'reading');assert.ok(s.escape());assert.equal(s.mode,'inspect');assert.ok(s.active);assert.ok(s.escape());advance(s);assert.equal(s.active,null);assert.equal(f.game.gate.move,true);
 }
 assert.deepEqual(counts,{discover:1,first:1,repeat:1,read:2,complete:1,exit:2});
 assert.deepEqual(f.game.state.inspectionRecords.record,{discovered:true,inspected:true,inspectCount:2,readCount:2,readComplete:true,exitCount:2});
 assert.deepEqual(f.game.state.readInfo,[]);assert.deepEqual(f.game.state.storyEvents,[]);assert.equal(f.sounds.filter(x=>x==='clueFound').length,1);
});
test('inspection progress survives saves and does not replay first-inspection callbacks',()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},saves=new SaveSystem(storage);let first=0;
 const f=fixture({onFirstInspect:()=>first++});f.game.state.checkpoint='phone_done';f.game.state.stage='phone_done';f.system.begin('record');advance(f.system);f.system.close();advance(f.system);assert.ok(saves.save(f.game.state,'phone_done'));
 f.game.state=saves.load();assert.equal(f.game.state.inspectionRecords.record.inspectCount,1);f.system.begin('record');advance(f.system);assert.equal(first,1);f.system.cancel();
});
test('paused/story/phone/camera/asset states reject inspection without moving props or writing records',()=>{
 const f=fixture(),position=f.model.position.clone();
 for(const flag of ['paused','menuVisible','recording']){f.game[flag]=true;assert.equal(f.system.begin('record'),false);f.game[flag]=false;}
 f.game.timeline.running=true;assert.equal(f.system.begin('record'),false);f.game.timeline.running=false;
 f.game.gate.lock('phone');assert.equal(f.system.begin('record'),false);f.game.gate.unlock('phone');
 f.world.assetStatus='loading';assert.equal(f.system.begin('record'),false);f.world.assetStatus='ready';
 f.system.items.get('record').canInspect=()=>false;assert.equal(f.system.begin('record'),false);
 assert.deepEqual(f.model.position,position);assert.deepEqual(f.game.state.inspectionRecords,{});
});
test('forced scene cancellation restores parent/order/material and does not complete unfinished reading',()=>{
 const f=fixture(),parent=f.model.parent,index=parent.children.indexOf(f.model),material=f.model.material,position=f.model.position.clone();
 f.system.begin('record');advance(f.system);f.system.enterReading();assert.notEqual(f.model.parent,parent);assert.equal(f.model.material,material);assert.equal(material.depthTest,true);
 f.system.cancel('story_sequence');assert.equal(f.model.parent,parent);assert.equal(parent.children.indexOf(f.model),index);assert.deepEqual(f.model.position,position);assert.equal(f.model.material,material);assert.equal(f.game.state.inspectionRecords.record.readComplete,false);assert.deepEqual(f.events,['story_sequence']);
 f.system.cancel('scene_change');assert.equal(f.events.length,1);
});
test('world keeps running by default and pause policy applies only to the active item',()=>{
 const f=fixture({worldPolicy:{pauseThreats:true,pauseScene:true}});assert.deepEqual(f.system.policy,LIVE_WORLD_POLICY);f.system.begin('record');assert.equal(f.system.policy.pauseThreats,true);assert.equal(f.system.policy.pauseStoryTimers,false);f.system.cancel();assert.deepEqual(f.system.policy,LIVE_WORLD_POLICY);
});
test('all four item types, back text, ranges and validation use a single registry',()=>{
 const f=fixture();for(const type of ['object','document','photo','device']){const c=normalizeInspectionConfig({id:type,type,model:f.model,backText:type==='photo'?'已有背面文字':'',allowReading:type==='photo',interactionRange:3.5});assert.equal(c.type,type);assert.equal(c.allowReading,type==='photo');}
 assert.throws(()=>f.system.register(f.config),/重复/);assert.throws(()=>normalizeInspectionConfig({...f.config,id:'__proto__'}));assert.throws(()=>normalizeInspectionConfig({...f.config,minDistance:2,maxDistance:1}));assert.throws(()=>normalizeInspectionConfig({...f.config,interactionRange:0}));
 f.system.register({...f.config,id:'extra',interactionRange:4});assert.equal(f.world.maxInteractionDistance,4);assert.equal(f.world.getInteractionRange('extra'),4);
});
