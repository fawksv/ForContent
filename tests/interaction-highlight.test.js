import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {InteractionHighlight} from '../src/interaction/highlight.js';
test('highlight follows the ray target and clears when looking away or controls lock',()=>{
 const scene=new THREE.Scene(),doors=['a','b'].map(id=>{const m=new THREE.Mesh(new THREE.BoxGeometry(),new THREE.MeshStandardMaterial());m.userData={id,label:'door'};scene.add(m);return m;});
 const h=new InteractionHighlight();h.bind({scene});let target=doors[0];
 const g={time:1,settings:{value:{reducedEffects:false}},gate:{act:true,move:true},world:{scene},player:{target:()=>target,visible:o=>o.visible},interaction:{inspection:{items:new Map()}},survival:{enabled:false}};
 const values=()=>h.entries.map(e=>e.uniforms.enabled.value);
 h.update(g);assert.deepEqual(values(),[1,0]);
 target=doors[1];h.update(g);assert.deepEqual(values(),[0,1]);
 target=null;h.update(g);assert.deepEqual(values(),[0,0]);
 target=doors[0];g.settings.value.reducedEffects=true;h.update(g);assert.deepEqual(values(),[1,0]);assert.equal(h.uniforms.reduced.value,1);
 g.gate.move=false;h.update(g);assert.deepEqual(values(),[0,0]);
 g.gate.move=true;g.gate.act=false;h.update(g);assert.deepEqual(values(),[0,0]);
 h.clear();
});
