import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeDoor,toggleDoor,updateDoors,doorBlocks} from '../src/scenes/doors.js';

const away=new THREE.Vector3(5,1.65,5);
const door=()=>makeDoor(new THREE.Group(),{id:'testDoor',x:0,z:0});
test('opened doors close automatically after five seconds, including direct openings',()=>{
 for(const direct of [false,true]){
  const d=door();if(direct){d.angle=d.target=d.swing;}else assert(toggleDoor([d],d.id,away));
  updateDoors([d],4.99,away);assert.notEqual(d.target,0);
  updateDoors([d],.011,away);assert.equal(d.target,0);
  updateDoors([d],1,away);assert(Math.abs(d.angle)<.01);
 }
});
test('manual closing cancels countdown and reopening starts a fresh five seconds',()=>{
 const d=door();toggleDoor([d],d.id,away);updateDoors([d],4,away);
 toggleDoor([d],d.id,away);assert.equal(d.target,0);
 toggleDoor([d],d.id,away);updateDoors([d],4,away);assert.notEqual(d.target,0);
 updateDoors([d],1,away);assert.equal(d.target,0);
});
test('automatic closing waits for a player blocking its sweep and retries after they leave',()=>{
 const d=door();d.angle=d.target=d.swing;d.pivot.rotation.y=d.base+d.angle;
 updateDoors([d],5,new THREE.Vector3(.8,1.65,0));
 assert(d.angle<0);assert.equal(d.target,0);assert(!doorBlocks(d,.8,0,0,.24));
 updateDoors([d],1,away);assert(Math.abs(d.angle)<.01);
});

test('diagonal door collision follows the leaf rather than the enclosing box',()=>{
 const d=door();d.angle=d.target=-Math.PI/4;updateDoors([d],0,away);
 assert(d.box.containsPoint(new THREE.Vector3(.15,1,1)));
 assert(!doorBlocks(d,.15,1,0,.24));
 assert(doorBlocks(d,.6,.6,0,.24));
});

test('a large frame cannot swing a door through a monster and opening resumes after retreat',()=>{
 const d=door();d.target=d.swing;d.bodies=[{position:new THREE.Vector3(.6,0,.6),radius:.24}];
 updateDoors([d],1,away);assert(d.angle>d.swing+.1);assert(!doorBlocks(d,.6,.6,0,.24));
 d.bodies=[];updateDoors([d],1,away);assert(Math.abs(d.angle-d.swing)<.01);
});

test('doorway hold pauses automatic closing and releases afterward',()=>{
 const d=door();d.angle=d.target=d.swing;d.holdOpen=1;
 updateDoors([d],5,away);assert.equal(d.target,d.swing);
 updateDoors([d],5,away);assert.equal(d.target,0);
});

const clearWorld={groundHeight:()=>0,blocked:()=>false};
test('closing leaf pushes a capsule through supported clear space without embedding',()=>{
 const d=door(),p=new THREE.Vector3(.8,1.65,.15);d.angle=d.target=d.swing;updateDoors([d],0,away);
 updateDoors([d],5,p,clearWorld);
 assert(p.distanceTo(new THREE.Vector3(.8,1.65,.15))>.02);assert(!doorBlocks(d,p.x,p.z,0,.24));assert(clearWorld.playerDoorPushed);
});
test('closing leaf waits when every push path would cross furniture or a void',()=>{
 for(const world of [{groundHeight:()=>0,blocked:()=>true},{groundHeight:()=>null,blocked:()=>false}]){
  const d=door(),p=new THREE.Vector3(.8,1.65,.15),before=p.clone();d.angle=d.target=d.swing;updateDoors([d],0,away);
  updateDoors([d],5,p,world);assert(p.equals(before));assert(!doorBlocks(d,p.x,p.z,0,.24));assert(d.angle<-.01);
  updateDoors([d],1,away,world);assert(Math.abs(d.angle)<.01);
 }
});
test('already overlapping player is separated and crouched feet keep the right floor',()=>{
 const d=door(),p=new THREE.Vector3(.8,1.05,0);updateDoors([d],.016,p,clearWorld,{eyeHeight:1.05});assert(!doorBlocks(d,p.x,p.z,0,.24));assert.equal(p.y,1.05);
});
