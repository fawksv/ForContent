import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {MonsterManager} from '../src/survival/monsters.js';
test('decorative socket outlines do not occlude perception, while real walls still do',()=>{
 const root=new THREE.Group(),line=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(.1,.1,.1)),new THREE.LineBasicMaterial());line.position.set(.4,1,1);root.add(line);root.updateMatrixWorld(true);
 const manager=new MonsterManager({g:{world:{root,doors:[],hidingDoors:new Map()},player:{visible:()=>true}}}),a=new THREE.Vector3(0,1,0),b=new THREE.Vector3(0,1,2);
 assert(manager.visibleLine(a,b));const wall=new THREE.Mesh(new THREE.BoxGeometry(2,2,.1),new THREE.MeshBasicMaterial());wall.position.set(0,1,1);root.add(wall);root.updateMatrixWorld(true);assert(!manager.visibleLine(a,b));
});
