import test from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_GRIPS,GRIP_PRESETS,validateGrip,setGrip} from '../src/player/viewmodel/grips.js';
import {VIEWMODELS} from '../src/player/viewmodel/config.js';
test('six independent grips serialize hand joints, anchors and pivots without altering attack markers',()=>{
 const clips=JSON.stringify(Object.fromEntries(Object.entries(VIEWMODELS).map(([id,c])=>[id,c.clips])));
 for(const [id,preset]of Object.entries(DEFAULT_GRIPS)){
  assert.deepEqual(validateGrip(JSON.parse(JSON.stringify(preset)),id),preset);
  const next=structuredClone(preset);next.anchor.position[0]+=.01;setGrip(id,next);
  assert.deepEqual(DEFAULT_GRIPS[id],preset);setGrip(id,preset);
 }
 assert.equal(Object.keys(DEFAULT_GRIPS).length,6);
 assert.notDeepEqual(GRIP_PRESETS.pistol.hand.fingers,GRIP_PRESETS.crowbar.hand.fingers);
 assert.equal(JSON.stringify(Object.fromEntries(Object.entries(VIEWMODELS).map(([id,c])=>[id,c.clips]))),clips);
});
test('invalid imported presets cannot poison transforms, joint poses or the shared configuration',()=>{
 for(const mutate of [p=>p.view.fov=0,p=>p.hand.scale=100,p=>p.pivot=[NaN,0,0],p=>p.hand.fingers.index=[],p=>p.weapon.rotation[0]=Infinity,p=>p.id='missing']){
  const p=structuredClone(DEFAULT_GRIPS.crowbar),before=structuredClone(GRIP_PRESETS.crowbar);mutate(p);
  assert.throws(()=>setGrip('crowbar',p));assert.deepEqual(GRIP_PRESETS.crowbar,before);
 }
});
