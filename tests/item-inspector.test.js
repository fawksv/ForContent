import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {ItemInspector} from '../src/interaction/item-inspector.js';
import {createPaperGeometry} from '../src/scenes/paper-document.js';
const advance=(inspector,n=60)=>{for(let i=0;i<n;i++)inspector.update(1/60);};
test('paper has curved vertices, UVs and finite normals',()=>{
 const geometry=createPaperGeometry(.21,.297),p=geometry.attributes.position,z=Array.from({length:p.count},(_,i)=>p.getZ(i));
 assert.ok(Math.max(...z)-Math.min(...z)>.001);assert.equal(geometry.attributes.uv.count,p.count);assert.ok([...geometry.attributes.normal.array].every(Number.isFinite));geometry.dispose();
});
test('inspection smoothly lifts, rotates, zooms and restores exact local pose/material',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,16/9,.05,100),parent=new THREE.Group();parent.position.set(2,0,-3);parent.rotation.y=.3;scene.add(parent,camera);
 const object=new THREE.Mesh(new THREE.BoxGeometry(.2,.3,.01),new THREE.MeshStandardMaterial());object.position.set(.2,.8,.1);object.rotation.set(.1,.3,.2);parent.add(object);scene.updateMatrixWorld(true);
 const original={position:object.position.clone(),quaternion:object.quaternion.clone(),scale:object.scale.clone(),material:object.material};let returned=0;
 camera.position.set(1,1.65,2);const inspector=new ItemInspector(camera);assert.ok(inspector.open(object,{onReturn:()=>returned++}));assert.equal(inspector.open(object),false);
 inspector.update(.1);assert.equal(inspector.state,'lifting');assert.notDeepEqual(object.position,original.position);advance(inspector);assert.equal(inspector.state,'holding');
 const q=object.quaternion.clone();inspector.rotate(24,12);inspector.scaleBy(100);inspector.update(1/60);assert.equal(inspector.zoom,1.7);assert.ok(object.quaternion.angleTo(q)>.1);
 inspector.scaleBy(.0001);assert.equal(inspector.zoom,.65);assert.ok(inspector.close());assert.equal(inspector.close(),false);advance(inspector);
 assert.equal(returned,1);assert.equal(inspector.state,'idle');assert.equal(object.parent,parent);assert.deepEqual(object.position,original.position);assert.deepEqual(object.quaternion.toArray(),original.quaternion.toArray());assert.deepEqual(object.scale,original.scale);assert.equal(object.material,original.material);
});
test('cancelling during pickup or return restores props without firing completion',()=>{
 const camera=new THREE.PerspectiveCamera(),scene=new THREE.Scene(),object=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());scene.add(object);object.position.set(3,2,-1);const position=object.position.clone(),material=object.material,inspector=new ItemInspector(camera);let calls=0;
 inspector.open(object,{onReturn:()=>calls++});inspector.update(.1);inspector.cancel();assert.deepEqual(object.position,position);assert.equal(object.material,material);assert.equal(calls,0);
 inspector.open(object,{onReturn:()=>calls++});advance(inspector);inspector.close();inspector.update(.1);inspector.cancel();assert.deepEqual(object.position,position);assert.equal(inspector.state,'idle');assert.equal(calls,0);
});
test('camera distance fits actual size, dolly is bounded, and 360 rotation preserves original scale',()=>{
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(60,16/9,.05,100),small=new THREE.Mesh(new THREE.BoxGeometry(.1,.1,.1),new THREE.MeshStandardMaterial()),large=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial());scene.add(small,large);const inspector=new ItemInspector(camera);
 inspector.open(small);const near=inspector.defaultDistance;advance(inspector);assert.deepEqual(small.scale.toArray(),[1,1,1]);inspector.rotate(1000,2000);inspector.update(1/60);assert.ok(Math.abs(inspector.rotation.x)>Math.PI);inspector.scaleBy(100);advance(inspector);assert.ok(inspector.distance>=inspector.minDistance);inspector.cancel();
 inspector.open(large,{minDistance:1.1,maxDistance:3});assert.ok(inspector.defaultDistance>near);advance(inspector);inspector.scaleBy(.0001);advance(inspector);assert.ok(inspector.distance<=3);assert.equal(large.material.depthTest,true);inspector.cancel();
});
