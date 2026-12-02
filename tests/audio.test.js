import {describe,it} from 'node:test';
import assert from 'node:assert/strict';
import {resolveTrack,isWalkerPursuing,crossedStridePlant,assetUrl,FOOTSTEP_SLICES,TRACKS,ONESHOTS} from '../src/audio/music.js';

const house={menuVisible:false,session:true,state:{scene:'house'}};
const phase2={...house,houseStory:{phase2:true}};
const withWalker=state=>({...phase2,survival:{enemies:{instances:new Map([['w',{type:'walker',state}]])}}});

describe('music cues',()=>{
 it('maps menu and apartment to the home loop',()=>{
  assert.equal(resolveTrack({menuVisible:true}),'home');
  assert.equal(resolveTrack({menuVisible:false,session:true,state:{scene:'rental'}}),'home');
 });
 it('silences the exterior once the player has left home',()=>{
  assert.equal(resolveTrack({menuVisible:false,session:true,state:{scene:'exterior'}}),null);
  assert.equal(resolveTrack({menuVisible:false,session:true,state:{scene:'exterior',stage:'equipped'}}),null);
 });
 it('uses house phase tracks and chase override',()=>{
  assert.equal(resolveTrack(house),'house1');
  assert.equal(resolveTrack(phase2),'house2');
  assert.equal(resolveTrack({...house,state:{scene:'house',house:{phase2Started:true}}}),'house2');
  assert.equal(resolveTrack(withWalker('Chase')),'chase');
 });
 it('keeps the chase bed through attacks, search and stagger so the crossfade is not cancelled',()=>{
  for(const state of ['Chase','Alert','InspectHidingSpot','PortalTraversal','Search','AttackWindup','Attack','AttackRecovery','Stagger']){
   assert.equal(isWalkerPursuing(withWalker(state)),true,state);
   assert.equal(resolveTrack(withWalker(state)),'chase',state);
  }
  assert.equal(isWalkerPursuing(withWalker('Patrol')),false);
  assert.equal(isWalkerPursuing(withWalker('Idle')),false);
  assert.equal(resolveTrack(withWalker('Patrol')),'house2');
  assert.equal(isWalkerPursuing({...phase2,survival:{enemies:{instances:new Map([['h',{type:'hugger',state:'Approach'}]])}}}),false);
 });
 it('gives ending tracks priority once the animation is active',()=>{
  const g={menuVisible:false,session:true,state:{scene:'house',house:{phase2Started:true}},endings:{active:true,kind:'escape'},survival:{enemies:{instances:new Map([['w',{type:'walker',state:'Chase'}]])}}};
  assert.equal(resolveTrack(g),'escape');
  g.endings.kind='lost';
  assert.equal(resolveTrack(g),'lost');
 });
 it('encodes cue-sheet filenames for fetch',()=>{
  assert.equal(assetUrl(TRACKS.home.file),'/assets/audio/music/%E4%B8%BB%E8%A7%92%E5%9C%A8%E5%AE%B6%E6%97%B6%E5%BE%AA%E7%8E%AF%E6%92%AD%E6%94%BE%E4%B8%BB%E8%8F%9C%E5%8D%95%E6%97%B6%E4%B9%9F%E6%98%AF%E8%BF%99%E4%B8%AA.mp3');
  assert.ok(ONESHOTS.houseFootsteps.file.includes('脚步'));
  assert.equal(FOOTSTEP_SLICES.length,3);
 });
});

describe('footstep plant timing',()=>{
 it('hits the 3/4 stride trough and keeps a steady interval',()=>{
  const interval=1.05,plant=interval*.75;
  assert.equal(crossedStridePlant(0,0.2,interval),false);
  assert.equal(crossedStridePlant(0.7,0.8,interval),true);
  assert.equal(crossedStridePlant(plant-0.01,plant,interval),true);
  assert.equal(crossedStridePlant(plant,plant+0.2,interval),false);
  assert.equal(crossedStridePlant(1.04,1.05+plant,interval),true);
 });
 it('does not fire while standing still',()=>{
  assert.equal(crossedStridePlant(1,1,1.05),false);
 });
});
