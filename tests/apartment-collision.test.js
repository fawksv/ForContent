import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {buildApartmentCollision} from '../src/scenes/apartment-collision.js';
import {Player} from '../src/player/player.js';

const box=(root,x,y,z,w,h,d)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d));m.position.set(x,y,z);root.add(m);return m;};
test('material-merged walls keep a doorway open instead of blocking their combined bounds',()=>{
 const root=new THREE.Group();box(root,-1.5,1.5,0,1,3,.1);box(root,1.5,1.5,0,1,3,.1);box(root,0,2.7,0,2,.6,.1);box(root,0,-.05,0,6,.1,6);
 const c=buildApartmentCollision(root);assert.equal(c.blocked(0,0),false);assert.equal(c.blocked(1.5,0),true);assert.equal(c.blocked(1.01,.25),true);assert.ok(Math.abs(c.groundHeight(0,0))<1e-6);assert.equal(c.groundHeight(4,0),null);
});
test('rotated furniture collision follows geometry instead of diagonal AABB corners',()=>{
 const root=new THREE.Group(),sofa=box(root,0,.5,0,3,1,.4);sofa.rotation.y=Math.PI/4;
 const c=buildApartmentCollision(root);assert.equal(c.blocked(0,0),true);assert.equal(c.blocked(1,1),false);
});
test('player cannot leave a supported floor or walk into imported geometry',()=>{
 const root=new THREE.Group();box(root,0,-.05,0,3,.1,3);box(root,0,1,-1,.9,2,.15);const c=buildApartmentCollision(root);
 const world={walls:[],blocked:(x,z,h,r)=>c.blocked(x,z,r),groundHeight:(x,z)=>c.groundHeight(x,z)};
 const p=new Player(new THREE.PerspectiveCamera());p.reset([0,1.65,0]);for(let i=0;i<100;i++)p.update(1/60,world,new Set(['KeyW']));assert.ok(p.camera.position.z>-.7);
 p.reset([1,1.65,0]);for(let i=0;i<100;i++)p.update(1/60,world,new Set(['KeyW']));assert.ok(p.camera.position.z>=-1.5);
});
test('invisible scene objects never intercept interaction rays',()=>{
 const scene=new THREE.Scene(),hidden=box(scene,0,1.65,-1,1,1,.1),target=box(scene,0,1.65,-2,1,1,.1);hidden.visible=false;hidden.userData.id='hidden';target.userData.id='computer';
 const player=new Player(new THREE.PerspectiveCamera());player.reset([0,1.65,0]);assert.equal(player.target({scene}).userData.id,'computer');
});
test('a thin wall still occludes an independent interaction region immediately behind it',()=>{
 const scene=new THREE.Scene();box(scene,0,1.65,-1,1,1,.05);const target=box(scene,0,1.65,-1.1,.4,.4,.05);target.userData={id:'phone',interactionRegion:true};
 const player=new Player(new THREE.PerspectiveCamera());player.reset([0,1.65,0]);assert.equal(player.target({scene}),null);
});

