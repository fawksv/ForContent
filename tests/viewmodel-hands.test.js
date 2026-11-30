import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {alignWrist} from '../src/player/viewmodel/hands.js';
test('wrist alignment preserves centimetre asset scale instead of enlarging hands 100 times',()=>{
 const root=new THREE.Group(),wrapper=new THREE.Group(),model=new THREE.Group(),wrist=new THREE.Bone();
 root.add(wrapper);wrapper.add(model);model.scale.setScalar(.01);model.add(wrist);wrist.position.set(28,6,0);
 alignWrist(wrapper,wrist,[.1,0,.02],[-Math.PI/2,0,-Math.PI]);
 const position=new THREE.Vector3(),scale=new THREE.Vector3();wrist.getWorldPosition(position);wrist.getWorldScale(scale);
 assert(position.distanceTo(new THREE.Vector3(.1,0,.02))<1e-9);
 for(const n of scale)assert(Math.abs(n-.01)<1e-9);
});
