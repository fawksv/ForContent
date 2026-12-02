import * as THREE from 'three';
export const CLOSET_SLAM=Object.freeze({time:2.05,damage:10});
const up=new THREE.Vector3(0,1,0),ease=t=>{t=THREE.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
// Every outdoor camera position lies on a validated capsule path. Only the
// existing authored inside->exit transition crosses the wardrobe front.
export function planClosetGrab(g,spot,walker,nav){
 const outside=new THREE.Vector3(...spot.exit);outside.y-=1.65;
 if(!nav.valid(outside,.24))return null;
 const forward=outside.clone().sub(new THREE.Vector3(...spot.inside));forward.y=0;forward.normalize();
 let landing=outside.clone();
 for(const distance of [1.1,.8,.5]){let found=false;for(const angle of [0,.5,-.5,1,-1]){const p=outside.clone().add(forward.clone().applyAxisAngle(up,angle).multiplyScalar(distance)),h=g.world.groundHeight(p.x,p.z,outside.y);if(h===null)continue;p.y=h;if(nav.valid(p,.24)&&nav.segment(outside,p,.24)){landing=p;found=true;break;}}if(found)break;}
 // The actor stays on its proven approach route, clear of the falling camera.
 const actor=walker.position.clone();if(actor.distanceTo(landing)<.85||actor.distanceTo(outside)<.85){
  const options=[...[...walker.trail||[]].reverse()];
  for(const angle of [Math.PI/2,-Math.PI/2,Math.PI,-Math.PI/4,Math.PI/4]){const p=outside.clone().add(forward.clone().applyAxisAngle(up,angle).multiplyScalar(.95)),h=g.world.groundHeight(p.x,p.z,outside.y);if(h!==null){p.y=h;options.push(p);}}
  const safe=options.filter(p=>p.distanceTo(landing)>.85&&p.distanceTo(outside)>.85&&p.distanceTo(outside)<2.2&&nav.valid(p,walker.cfg.radius)&&nav.segment(actor,p,walker.cfg.radius)).sort((a,b)=>a.distanceToSquared(actor)-b.distanceToSquared(actor))[0];if(safe)actor.copy(safe);
 }
 return {outside,landing,actor,forward};
}
export function sampleClosetGrab(plan,inside,time,reduced=false){
 const stand=plan.landing.clone().add(new THREE.Vector3(0,1.65,0)),out=plan.outside.clone().add(new THREE.Vector3(0,1.65,0));
 let position=out.clone(),pitch=0,roll=0,phase='open';
 if(time<.8)position.lerpVectors(inside,out,ease(time/.8));
 else if(time<1.5){phase='grab';position.lerpVectors(out,stand,ease((time-.8)/.7)*.32);position.y-=.15*Math.sin(Math.PI*(time-.8)/.7);roll=.10*Math.sin(Math.PI*(time-.8)/.7);}
 else if(time<2.05){phase='slam';const t=ease((time-1.5)/.55);position.lerpVectors(out.clone().lerp(stand,.32),out,t);position.y-=.18*t;pitch=-.15*t;roll=-.14*Math.sin(Math.PI*(time-1.5)/.55);}
 else if(time<2.9){phase='throw';const t=ease((time-2.05)/.85);position.lerpVectors(out,stand,t);position.y=THREE.MathUtils.lerp(out.y-.18,plan.landing.y+.28,t)+Math.sin(Math.PI*t)*.16;pitch=t*.65;roll=t*.52;}
 else if(time<4){phase='ground';position.copy(plan.landing);position.y+=.28;pitch=.65;roll=.52;}
 else{phase='rise';const t=ease((time-4)/2.2);position.copy(stand);position.y=THREE.MathUtils.lerp(plan.landing.y+.28,stand.y,t);pitch=.65*(1-t);roll=.52*(1-t);}
 if(reduced){pitch*=.4;roll*=.4;}
 return {position,pitch,roll,phase,done:time>=6.2};
}
