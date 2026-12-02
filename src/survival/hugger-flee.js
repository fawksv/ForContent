import * as THREE from 'three';
const up=new THREE.Vector3(0,1,0);
function concealed(manager,feet,height=1.1){return [.2,.6,.95].every(f=>!manager.visibleLine(manager.g.camera.position,feet.clone().addScaledVector(up,height*f)));}
// Search locally first, rather than requesting an unreachable waiting corner on
// another floor. The shared navigation queue spreads collision sampling across frames.
export function* escapeRoute(manager,e){
 const nav=manager.nav,start=e.position.clone(),player=manager.g.camera.position.clone(),step=.4,r=e.cfg.radius;
 const queue=[{p:start,parent:null}],seen=new Set(['0,0']),originDistance=start.distanceTo(player);let best=queue[0],score=-Infinity;
 for(let index=0;index<queue.length&&index<1700;index++){
  yield null;const node=queue[index],distance=node.p.distanceTo(start),away=node.p.distanceTo(player);
  const value=away-originDistance+distance*.12;if(value>score){best=node;score=value;}
  if(distance>2&&concealed(manager,node.p,e.cfg.height)){best=node;break;}
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const p=node.p.clone().add(new THREE.Vector3(dx*step,0,dz*step));if(p.distanceTo(start)>8||p.distanceTo(player)<.65)continue;const h=manager.g.world.groundHeight(p.x,p.z,node.p.y);if(h===null||Math.abs(h-start.y)>.35)continue;p.y=h;const key=Math.round((p.x-start.x)/step)+','+Math.round((p.z-start.z)/step);if(seen.has(key))continue;seen.add(key);if(!nav.valid(p,r,'plan')||!nav.segment(node.p,p,r,'plan'))continue;queue.push({p,parent:node});}
 }
 const path=[];for(let node=best;node?.parent;node=node.parent)path.unshift(node.p);e.fleeTarget=path.at(-1)?.clone()||null;e.destination=e.fleeTarget?.clone()||null;e.replan=60;return path;
}
export function fleeHugger(manager,e,dt){
 e.fleeTravel??=0;e.fleeRetry=Math.max(0,(e.fleeRetry||0)-dt);
 // Disappear only after real travel and geometric occlusion, never merely
 // because the player turned away or a timeout expired.
 if(e.fleeTravel>=2&&!e.dismount&&concealed(manager,e.position,e.cfg.height)){
  const choices=manager.g.world.logic.huggerWaitingPoints.filter(point=>point.id!==e.pointId).map(point=>({point,feet:new THREE.Vector3(...point.position).addScaledVector(up,-1.65)})).filter(({feet})=>feet.distanceTo(manager.g.camera.position)>4&&manager.nav.valid(feet,e.cfg.radius)&&concealed(manager,feet,e.cfg.height));
  if(choices.length){const {point,feet}=choices[Math.floor(Math.random()*choices.length)];e.position.copy(feet);e.pointId=point.id;e.waitPoint=null;e.fleeTravel=0;e.fleeTarget=null;e.path=[];manager.nav.jobs=manager.nav.jobs.filter(job=>job.enemy!==e);e.pendingPath=false;manager.change(e,'Waiting',e.cfg.waitSeconds);return;}
 }
 if(!e.pendingPath&&!e.path.length&&!e.fleeRetry){e.pendingPath=true;e.fleeTarget=null;manager.nav.jobs.push({enemy:e,search:escapeRoute(manager,e)});e.fleeRetry=1;}
 if(e.fleeTarget){const before=e.position.clone();const arrived=manager.nav.move(e,e.fleeTarget,e.cfg.fleeSpeed,dt);e.fleeTravel+=before.distanceTo(e.position);if(arrived){e.path=[];e.fleeTarget=null;e.destination=null;e.fleeRetry=.25;}}
}
