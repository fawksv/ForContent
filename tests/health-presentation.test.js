import test from 'node:test';
import assert from 'node:assert/strict';
import {HealthPresentation} from '../src/ui/health-presentation.js';
test('actual health changes immediately; white chip holds .5s and consecutive hits restart hold',()=>{
 const h=new HealthPresentation();assert.equal(h.update(70).chip,100);h.update(70,.49);assert.equal(h.chip,100);h.update(70,.11);assert(Math.abs(h.chip-90)<.001);
 h.update(40);h.update(40,.5);assert.equal(h.chip,90);h.update(40,.5);assert.equal(h.chip,40);
});
test('healing, death, reload and new-game resets synchronize; exact color thresholds',()=>{
 const h=new HealthPresentation();for(const [health,tone]of [[61,'healthy'],[60,'warning'],[31,'warning'],[30,'critical'],[1,'critical']])assert.equal(h.update(health).tone,tone);
 assert.equal(h.update(41).chip,41);assert.equal(h.update(0).chip,0);h.reset(70);assert.equal(h.update(70).chip,70);h.reset(100);assert.equal(h.chip,100);
});
