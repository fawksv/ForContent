import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeDoor,toggleDoor,updateDoors} from '../src/scenes/doors.js';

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
 assert.equal(d.angle,d.swing);assert.equal(d.target,0);
 updateDoors([d],1,away);assert(Math.abs(d.angle)<.01);
});
