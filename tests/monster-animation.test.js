import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {roleFromClipName,logicalRole,missingRoles,ANIM_ROLES,attachMonsterAnimation,setAnimRole,updateMonsterAnimation} from '../src/survival/monster-animation.js';
import {hitControl,MONSTERS,COMBAT} from '../src/survival/monster-config.js';
import {MonsterManager} from '../src/survival/monsters.js';

test('clip names map to roles and do not invent missing ones',()=>{
 assert.equal(roleFromClipName('Armature|RunFast|baselayer'),'chase');
 assert.equal(roleFromClipName('mixamo.com|Walk'),'patrol');
 assert.equal(roleFromClipName('Idle'),'idle');
 assert.equal(roleFromClipName('Attack01'),'attack');
 assert.equal(roleFromClipName('HitReact'),'hit');
 assert.equal(roleFromClipName('Death'),'death');
 assert.equal(roleFromClipName('Armature|baselayer'),null);
 assert.deepEqual(missingRoles({chase:{}}),['idle','patrol','attack','hit','death']);
 assert.deepEqual(missingRoles({}),[...ANIM_ROLES]);
});

test('behavior states map to animation roles without filling gaps',()=>{
 assert.equal(logicalRole('Flee',true),'chase');
 assert.equal(logicalRole('Relocate',true),'chase');
 assert.equal(logicalRole('Approach',true),'patrol');
 assert.equal(logicalRole('Patrol',true),'patrol');
 assert.equal(logicalRole('Waiting',false),'idle');
 assert.equal(logicalRole('Attached',true),'idle');
 assert.equal(logicalRole('Idle',false),'idle');
 assert.equal(logicalRole('Stagger',false),'hit');
 assert.equal(logicalRole('AttackWindup',false),'attack');
 assert.equal(logicalRole('Attack',false),'attack');
 assert.equal(logicalRole('AttackRecovery',false),'attack');
});

test('setAnimRole does not restart the same role',()=>{
 const calls=[];
 const action={enabled:false,weight:0,running:false,isRunning(){return this.running;},getEffectiveWeight(){return this.weight;},reset(){calls.push('reset');return this;},play(){this.running=true;this.enabled=true;calls.push('play');return this;},setEffectiveWeight(w){this.weight=w;return this;},fadeIn(){return this;},fadeOut(){this.running=false;return this;},crossFadeTo(){calls.push('crossFade');return this;}};
 const e={cfg:{},anim:{role:null,actions:{chase:action},fade:0}};
 setAnimRole(e,'chase');
 assert.deepEqual(calls,['reset','play']);
 setAnimRole(e,'chase');
 assert.deepEqual(calls,['reset','play']);
 setAnimRole(e,'idle');
 assert.equal(action.enabled,false);
 assert.equal(action.weight,0);
 assert.equal(e.anim.role,'idle');
 assert.ok(!calls.includes('crossFade'));
});

test('attachMonsterAnimation binds existing clips and updates mixer with raw deltaTime',()=>{
 const track=new THREE.VectorKeyframeTrack('Hips.position',[0,.5],[1,0,2,3,0,4]);
 const clip=new THREE.AnimationClip('Armature|RunFast|baselayer',.5,[track]);
 const visual=new THREE.Object3D();
 const e={cfg:{clips:{chase:'Armature|RunFast|baselayer'}},state:'Waiting',visual,bones:[]};
 attachMonsterAnimation(e,{animations:[clip],scene:visual},visual);
 assert.ok(e.anim.actions.chase);
 assert.equal(e.run,e.anim.actions.chase);
 assert.deepEqual(e.anim.missing,['idle','patrol','attack','hit','death']);
 assert.equal(e.anim.catalog.clips[0].name,'Armature|RunFast|baselayer');
 const values=e.anim.actions.chase.getClip().tracks[0].values;
 assert.equal(values[0],1);
 assert.equal(values[3],1);
 assert.equal(values[5],2);
 let stamped=0;
 const inner=e.mixer.update.bind(e.mixer);
 e.mixer.update=dt=>{stamped=dt;return inner(dt);};
 updateMonsterAnimation(e,.016,0,0,false);
 assert.equal(stamped,.016);
 assert.equal(e.anim.role,'idle');
 assert.equal(e.run.enabled,false);
 e.state='Flee';
 updateMonsterAnimation(e,.016,4.5,0,true);
 assert.equal(e.anim.role,'chase');
 assert.equal(e.run.enabled,true);
});

test('walker attacks faster while damage and other combat rules stay unchanged',()=>{
 assert.equal(MONSTERS.walker.windup,.38);
 assert.equal(MONSTERS.walker.active,.18);
 assert.equal(MONSTERS.walker.recovery,.72);
 assert.equal(MONSTERS.walker.damage,30);
 assert.equal(MONSTERS.keeper.windup,1.1);
 assert.equal(MONSTERS.keeper.active,.25);
 assert.equal(MONSTERS.keeper.recovery,2.1);
 assert.equal(MONSTERS.keeper.damage,30);
 assert.equal(COMBAT.short,2);
 assert.equal(COMBAT.crowbar,4);
 assert.equal(COMBAT.backstab,6);
 assert.equal(hitControl('hugger','Attached',0,'knife',true,false),null);
 let damage=0;
 const g={camera:{position:new THREE.Vector3(0,1.05,.8)},player:{eyeHeight:1.05}};
 const manager=new MonsterManager({g,damage:n=>damage+=n});
 manager.visibleLine=()=>true;
 manager.cue=()=>{};
 const e={id:'walker',cfg:MONSTERS.walker,type:'walker',position:new THREE.Vector3(),yaw:0,state:'Attack',timer:.1,grace:0,attackHit:false};
 manager.attack(e,.02);
 manager.attack(e,.02);
 assert.equal(damage,30);
});

test('animFade 0.25 crossFades between roles and does not restart the same role',()=>{
 const calls=[];
 const make=()=>({enabled:false,weight:0,running:false,isRunning(){return this.running;},getEffectiveWeight(){return this.weight;},reset(){calls.push('reset');return this;},play(){this.running=true;this.enabled=true;calls.push('play');return this;},setEffectiveWeight(w){this.weight=w;return this;},fadeIn(d){calls.push('fadeIn');calls.push(d);return this;},fadeOut(){this.running=false;calls.push('fadeOut');return this;},crossFadeTo(next,d){calls.push('crossFade');calls.push(d);return this;}});
 const chase=make(),idle=make();
 const e={cfg:{animFade:.25},anim:{role:null,actions:{chase,idle},fade:.25}};
 setAnimRole(e,'chase');
 assert.equal(e.anim.role,'chase');
 assert.ok(calls.includes('fadeIn'));
 assert.equal(calls[calls.indexOf('fadeIn')+1],.25);
 const mid=calls.length;
 setAnimRole(e,'chase');
 assert.equal(calls.length,mid);
 setAnimRole(e,'idle');
 assert.ok(calls.slice(mid).includes('crossFade'));
 assert.equal(calls[calls.indexOf('crossFade')+1],.25);
 assert.equal(e.anim.role,'idle');
});
test('monster animFade stays in the 0.2 to 0.35 window',()=>{
 for(const type of ['walker','hugger','keeper']){
  assert.ok(MONSTERS[type].animFade>=.2&&MONSTERS[type].animFade<=.35);
 }
});

test('walker body and arms stay continuous across attack windows without accumulating offsets',()=>{
 const node=new THREE.Bone();node.name='LeftArm';
 const e={type:'walker',cfg:MONSTERS.walker,visual:new THREE.Group(),bones:[{node,base:node.quaternion.clone()}]};
 const fore=new THREE.Bone(),hand=new THREE.Bone();fore.position.y=.35;hand.position.y=.35;
 e.visual.add(node);node.add(fore);fore.add(hand);
 e.attackArms=[{side:1,upper:node,fore,hand}];
 e.attackRest=[node,fore,hand].map(node=>({node,quaternion:node.quaternion.clone()}));
 node.rotation.x=.7;e.visual.rotation.x=.3;
 let previous=null,lastArm=null;
 for(const [state,duration] of [['AttackWindup',e.cfg.windup],['Attack',e.cfg.active],['AttackRecovery',e.cfg.recovery]]){
  e.state=state;
  for(let i=0;i<=Math.ceil(duration*120);i++){
   e.timer=Math.max(0,duration-i/120);
   updateMonsterAnimation(e,1/120,0,0,false);
   if(previous!==null)assert.ok(Math.abs(e.visual.rotation.x-previous)<.05);
   if(lastArm)assert.ok(lastArm.angleTo(node.quaternion)<.12);
   previous=e.visual.rotation.x;lastArm=node.quaternion.clone();
   if(state==='Attack'&&i===0){
    e.visual.updateWorldMatrix(true,true);
    assert.ok(hand.getWorldPosition(new THREE.Vector3()).z>.3,'hand reaches in front of the body');
    assert.ok(Math.abs(e.visual.rotation.x)<.01,'attack does not hinge the whole body forward');
   }
  }
 }
 assert.ok(Math.abs(e.visual.rotation.x)<.001);
 assert.ok(node.quaternion.angleTo(e.bones[0].base)<.001);
 e.state='Stagger';updateMonsterAnimation(e,1/120,0,0,false);
 assert.equal(e.attackPose,null);
});
