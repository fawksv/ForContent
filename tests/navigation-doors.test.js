import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {makeDoor,updateDoors} from '../src/scenes/doors.js';
import {HouseNavigation} from '../src/survival/navigation.js';
import {MonsterManager} from '../src/survival/monsters.js';

const away=new THREE.Vector3(20,1.65,20);
test('monster cleanup is safe before world creation and clears old door occupants',()=>{
 const manager=new MonsterManager({g:{}});assert.doesNotThrow(()=>manager.dispose());
 const d={bodies:[{position:new THREE.Vector3(),radius:.24}]};manager.g.world={doors:[d]};manager.dispose();assert.deepEqual(d.bodies,[]);
});
function fixture(){
 const d=makeDoor(new THREE.Group(),{id:'narrowDoor',x:0,z:0,width:.9});
 const world={doors:[d],groundHeight:(x,z)=>x< -2||x>3||Math.abs(z)>3?null:0,
  blocked:(x,z,h,r)=>Math.abs(z)<r+.08&&(x-r<0||x+r>.9),getColliders:()=>[d.box]};
 return {d,world};
}

for(const reverse of [false,true])test(`Walker crosses a narrow closed door ${reverse?'against':'with'} its opening direction`,()=>{
 const {d,world}=fixture(),nav=new HouseNavigation(world),e={position:new THREE.Vector3(.45,0,reverse?.85:-.85),cfg:{radius:.24}},end=new THREE.Vector3(.45,0,reverse?-.85:.85);
 let retreated=false;
 for(let i=0;i<600&&e.position.distanceTo(end)>.12;i++){
  d.bodies=[{position:e.position,radius:.24}];updateDoors([d],.025,away);
  nav.tick();nav.move(e,end,1.5,.025);retreated||=!!e.retreat;
  assert(nav.valid(e.position,.24),'body remains outside walls and the moving door');
 }
 assert(e.position.distanceTo(end)<.12,'reaches the other side without a permanent deadlock');
 if(reverse)assert(retreated,'steps out of the door sweep before trying again');
});

test('planning routes around an open leaf instead of repeatedly choosing the blocked straight line',()=>{
 const {d,world}=fixture();d.angle=d.target=-Math.PI/2;updateDoors([d],0,away);
 const nav=new HouseNavigation(world),a=new THREE.Vector3(-.5,0,.7),b=new THREE.Vector3(.5,0,.7);
 assert(!nav.segment(a,b,.24,'plan'));const route=nav.path(a,b,.24);assert(route.length>1);
 let prev=a;for(const p of route){assert(nav.segment(prev,p,.24,'plan'));prev=p;}
});
