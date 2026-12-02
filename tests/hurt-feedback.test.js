import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {hurtView,HURT_DURATION} from '../src/player/hurt-feedback.js';
import {Player} from '../src/player/player.js';
test('damage starts with an immediate kick, settles, and reduced strength scales the same safe motion',()=>{
 assert(Math.abs(hurtView(HURT_DURATION).roll)>.018);assert(Math.abs(hurtView(HURT_DURATION).pitch)>.009);
 for(let remaining=0;remaining<=HURT_DURATION;remaining+=.002){const full=hurtView(remaining),reduced=hurtView(remaining,.35);for(const axis of ['roll','pitch','height']){assert(Number.isFinite(full[axis]));assert(Math.abs(reduced[axis]-full[axis]*.35)<1e-8);}assert(Math.abs(full.roll)<.06);assert(Math.abs(full.pitch)<.04);assert(Math.abs(full.height)<.02);}
 assert.deepEqual(hurtView(0),{pitch:0,roll:0,height:0});assert.deepEqual(hurtView(.2,0),{pitch:0,roll:0,height:0});
});
test('stronger rendered damage never changes the grounded position or permanent aim, including a failed draw',()=>{
 const camera=new THREE.PerspectiveCamera(),player=new Player(camera);player.reset([1,1.65,2]);player.orient(.8,.2);const position=camera.position.clone(),rotation=camera.quaternion.clone();player.hurtTime=.32;player.hurtScale=1;
 player.withView(()=>{assert(!camera.quaternion.equals(rotation));assert.notEqual(camera.position.y,position.y);});assert(camera.position.equals(position));assert(camera.quaternion.equals(rotation));
 assert.throws(()=>player.withView(()=>{throw Error('render failure');}));assert(camera.position.equals(position));assert(camera.quaternion.equals(rotation));player.reset([1,1.65,2]);assert.equal(player.hurtTime,0);
});
