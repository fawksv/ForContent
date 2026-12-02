import test from 'node:test';
import assert from 'node:assert/strict';
import {ESCAPE_PULLBACK,escapeWhiteOut} from '../src/story/ending-fade.js';
test('ending two fades to white exactly over the existing camera pullback, then holds before titles',()=>{
 assert.equal(escapeWhiteOut(26.99),0);assert.equal(escapeWhiteOut(27),0);assert.equal(escapeWhiteOut(36),.5);assert.equal(escapeWhiteOut(45),1);assert.equal(escapeWhiteOut(52),1);
 let previous=0;for(let t=27;t<=46;t+=.01){const value=escapeWhiteOut(t);assert(value>=previous);previous=value;}
 assert(ESCAPE_PULLBACK.titleDelay>0);
});
