import test from 'node:test';
import assert from 'node:assert/strict';
import {AutosaveClock,stableProgress} from '../src/core/autosave.js';
import {SaveSystem,SAVE_KEY} from '../src/core/save.js';
import {newProgress} from '../src/story/config.js';

test('40 seconds of active time; pause excluded and unsafe scenes defer until safe',()=>{
 const clock=new AutosaveClock();let count=0;const save=()=>{count++;return true;};
 clock.update(39,{active:true,safe:true},save);
 clock.update(100,{active:false,safe:true},save);assert.equal(count,0);
 clock.update(1,{active:true,safe:false},save);assert.equal(count,0);
 clock.update(5,{active:true,safe:false},save);assert.equal(count,0);
 clock.update(.1,{active:true,safe:true},save);assert.equal(count,1);
 clock.update(39,{active:true,safe:true},save);assert.equal(count,1);
 clock.update(1,{active:true,safe:true},save);assert.equal(count,2);
 clock.reset();assert.equal(clock.elapsed,0);
});

test('only resumable stages may be saved by the timer',()=>{
 for(const [checkpoint,stage]of [['seated','seated_ready'],['seated','rental_free'],['phone_done','phone_done'],['equipped','equipped'],['house_entered','house_entered']])assert.ok(stableProgress({checkpoint,stage}));
 for(const stage of ['pullback','standing','phone_reading','travel','team_dialogue','entering_house'])assert.equal(stableProgress({checkpoint:'seated',stage}),false);
});

test('latest snapshot overwrites position and progress; older saves and invalid poses fall back',()=>{
 const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};const saves=new SaveSystem(storage);
 const p={...newProgress(),checkpoint:'seated',stage:'rental_free',phoneElapsed:27,phoneRinging:true,readInfo:['record'],resume:{stage:'rental_free',position:[1,1.65,2],yaw:.5,pitch:.2,world:'rental',doors:[{id:'bathDoor',angle:-1,target:-1.57}]}};
 assert.ok(saves.save(p,'seated'));assert.deepEqual(saves.load().resume,p.resume);
 p.resume.position=[3,1.65,4];p.interactions=['sink'];assert.ok(saves.save(p,'seated'));assert.deepEqual(saves.load().resume.position,p.resume.position);assert.deepEqual(saves.load().interactions,['sink']);assert.equal(saves.load().phoneElapsed,27);
 p.resume.position=[null,1,2];saves.save(p,'seated');assert.equal(saves.load().resume,undefined);
 storage.setItem(SAVE_KEY,JSON.stringify({version:2,progress:{...newProgress(),checkpoint:'seated'}}));assert.equal(saves.load().checkpoint,'seated');assert.equal(saves.load().resume,undefined);
});
