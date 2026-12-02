import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {planClosetGrab,sampleClosetGrab} from '../src/survival/closet-grab.js';
import {CLOSET_SLAM} from '../src/survival/closet-grab.js';
import {SurvivalSystem} from '../src/survival/system.js';
test('grab pose has a grounded landing and finishes upright',()=>{
 const plan={outside:new THREE.Vector3(0,0,0),landing:new THREE.Vector3(1,0,0)},inside=new THREE.Vector3(-.5,1.4,0),phases=new Set();
 for(let t=0;t<=6.3;t+=.02){const p=sampleClosetGrab(plan,inside,t);phases.add(p.phase);assert(p.position.toArray().every(Number.isFinite));assert(p.position.y>=.279);}
 assert.deepEqual([...phases],['open','grab','slam','throw','ground','rise']);const end=sampleClosetGrab(plan,inside,6.2);assert(end.done);assert.equal(end.pitch,0);assert.equal(end.roll,0);assert.equal(end.position.y,1.65);
 assert(Math.abs(sampleClosetGrab(plan,inside,2.8,true).roll)<Math.abs(sampleClosetGrab(plan,inside,2.8).roll));
});

test('slam damage consumes one impact marker, bypasses attack grace, and suppresses duplicate camera shake',()=>{
 const s=Object.create(SurvivalSystem.prototype),calls=[],grab={time:CLOSET_SLAM.time,walker:{id:'walker'}};
 s.g={houseStory:{phase2:true},paused:false,dead:false};s.state={};s.space={grab};s.grace=100;s.applyDamage=(...args)=>{calls.push(args);return true;};
 assert(s.damageClosetSlam(grab));assert(grab.slamDamageApplied);assert(!s.damageClosetSlam(grab));assert.deepEqual(calls,[[10,'walker',{cameraShake:false}]]);
});
test('paused, stale and pre-impact grabs cannot consume damage markers',()=>{
 const s=Object.create(SurvivalSystem.prototype),grab={time:CLOSET_SLAM.time-.01,walker:{id:'walker'}};
 s.g={houseStory:{phase2:true},paused:false,dead:false};s.state={};s.space={grab};s.applyDamage=()=>{throw Error('unexpected damage');};
 assert(!s.damageClosetSlam(grab));grab.time=10;s.g.paused=true;assert(!s.damageClosetSlam(grab));s.g.paused=false;s.space.grab={...grab};assert(!s.damageClosetSlam(grab));assert(!grab.slamDamageApplied);
});
test('narrow closet uses its existing exit when no collision-safe throw space exists',()=>{
 const spot={inside:[0,1.4,0],exit:[1,1.65,0]},walker={position:new THREE.Vector3(1,0,0),cfg:{radius:.24}},nav={valid:p=>p.x===1,segment:()=>false};
 const plan=planClosetGrab({world:{groundHeight:()=>0}},spot,walker,nav);assert(plan);assert.equal(plan.landing.x,1);assert.equal(plan.landing.y,0);
 assert.equal(planClosetGrab({world:{}},spot,walker,{valid:()=>false}),null);
});
