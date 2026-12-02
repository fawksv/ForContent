import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ViewMotion} from '../src/player/view-motion.js';
import {Player} from '../src/player/player.js';

test('walking view follows actual travel, settles when blocked, and never changes grounded position',()=>{
 const p=new Player(new THREE.PerspectiveCamera());p.reset([0,1.65,0]);
 const world={walls:[],groundHeight:()=>0},heights=[];
 for(let i=0;i<120;i++){
  p.update(1/60,world,new Set(['KeyW']));
  assert.equal(p.camera.position.y,1.65);
  heights.push(p.withView(()=>p.camera.position.y));
  assert.equal(p.camera.position.y,1.65);
 }
 assert.ok(Math.max(...heights)-Math.min(...heights)>.020);
 assert.ok(Math.max(...heights)-Math.min(...heights)<.025);
 const phase=p.viewMotion.phase;
 for(let i=0;i<60;i++)p.update(1/60,{...world,blocked:()=>true},new Set(['KeyW']));
 assert.equal(p.viewMotion.phase,phase);
 assert.ok(Math.abs(p.viewMotion.offset)<1e-7);
 assert.throws(()=>p.withView(()=>{throw Error('render failed');}),/render failed/);
 assert.equal(p.camera.position.y,1.65);
});

test('a stair riser is smoothed without overshoot at 30, 60 and 144 fps',()=>{
 const samples=[];
 for(const fps of [30,60,144]){
  const motion=new ViewMotion(),position=new THREE.Vector3(0,1.65,0);motion.reset(position);
  position.y+=.18;let previous=1.65,largest=0;
  for(let i=0;i<fps;i++){
   motion.update(1/fps,position,1.65,0);
   const rendered=position.y+motion.offset;
   assert.ok(rendered>=previous-1e-8&&rendered<=position.y+1e-8);
   largest=Math.max(largest,rendered-previous);previous=rendered;
   if(i+1===Math.round(fps/2))samples.push(rendered);
  }
  assert.ok(largest<.045,'never instantly jumps an entire 18 cm riser');
  assert.ok(Math.abs(motion.offset)<1e-6);
 }
 assert.ok(Math.max(...samples)-Math.min(...samples)<.0001);
});

test('teleports and scripted camera sync clear old stair offsets; crouching keeps grounded feet',()=>{
 const p=new Player(new THREE.PerspectiveCamera());p.reset([0,1.65,0]);
 p.update(1/60,{walls:[],groundHeight:()=>.2},new Set());
 assert.ok(p.viewMotion.offset<-.1);
 p.camera.position.set(10,5.22,0);
 p.update(1/60,{walls:[],groundHeight:()=>3.57},new Set());
 assert.ok(Math.abs(p.viewMotion.offset)<1e-6);
 p.viewMotion.offset=.2;p.sync();assert.equal(p.viewMotion.offset,0);
 for(let i=0;i<60;i++){p.updateStance(1/60,true);p.update(1/60,{walls:[],groundHeight:()=>3.57},new Set());}
 assert.ok(Math.abs(p.camera.position.y-p.eyeHeight-3.57)<1e-6);
 assert.ok(Math.abs(p.viewMotion.offset)<1e-5);
});
