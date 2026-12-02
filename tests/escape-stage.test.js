import test from 'node:test';
import assert from 'node:assert/strict';
import {escapeStage,ESCAPE_FALL} from '../src/story/escape-stage.js';
import {ESCAPE_DIALOGUE} from '../src/story/escape-config.js';
test('escape camera reaches the waiting team, falls, then rises with supporting actors',()=>{
 assert(escapeStage(0).z<escapeStage(4).z);assert.equal(escapeStage(5.4).height,.28);assert.equal(escapeStage(8).height,1.65);assert(escapeStage(6).support>.9);assert.equal(escapeStage(8).support,0);assert(escapeStage(6).near>.9);
 for(const time of [4,5.4,8]){const a=escapeStage(time-.00001),b=escapeStage(time+.00001);assert(Math.abs(a.z-b.z)<.0001);assert(Math.abs(a.height-b.height)<.0001);assert(Math.abs(a.roll-b.roll)<.0001);}
});
test('trip reaches the floor in .32 seconds with one brief impact rather than a slow collapse',()=>{
 const contact=ESCAPE_FALL.start+ESCAPE_FALL.duration;assert(ESCAPE_FALL.duration<.4);assert(escapeStage(4.1).height>escapeStage(4.2).height);assert(escapeStage(contact).height<.281);assert(escapeStage(contact).impactPitch>0);
 for(const t of [4.7,5,5.4]){assert.equal(escapeStage(t).height,.28);assert.equal(escapeStage(t).impactPitch,0);}
});
test('looking at teammates is smooth and the final turn goes left through +X to behind',()=>{
 assert.equal(escapeStage(8).look,.5);assert.equal(escapeStage(9).look,0);assert.equal(escapeStage(12).look,1);let previous=0;
 for(let t=24;t<=27;t+=.01){const {turn}=escapeStage(t);assert(turn>=previous);previous=turn;if(turn>.1&&turn<Math.PI-.1)assert(-Math.sin(Math.PI+turn)>0);}
 assert.equal(escapeStage(27).turn,Math.PI);
});
test('all five confirmed dialogue beats have visible subtitle text and reading time',()=>{
 assert.equal(ESCAPE_DIALOGUE.length,5);for(const line of ESCAPE_DIALOGUE){assert(line.text.trim());assert(line.duration>=3);assert(line.at+line.duration<=24);}assert.match(ESCAPE_DIALOGUE[4].text,/凌晨四点多.*警察/);
});
