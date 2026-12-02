import * as THREE from 'three';

// Presentation only: collision, combat and saves continue to use the grounded eye.
export class ViewMotion {
 constructor(){this.reset();}
 reset(position=null,eyeHeight=1.65){
  this.floor=position?position.y-eyeHeight:null;this.velocity=0;
  this.last=position?.clone()||null;this.phase=0;this.amplitude=0;this.offset=0;
 }
 update(dt,position,eyeHeight,distance,{crouched=false,running=false}={}){
  if(dt<=0)return;
  const feet=position.y-eyeHeight;
  if(this.floor===null||!this.last||Math.hypot(position.x-this.last.x,position.z-this.last.z)>.8||Math.abs(feet-(this.last.y-eyeHeight))>.6)this.reset(position,eyeHeight);
  // Critically damped stair height: continuous velocity at each new riser, no bounce.
  const omega=18,delta=this.floor-feet,decay=Math.exp(-omega*dt),term=(this.velocity+omega*delta)*dt;
  this.floor=feet+(delta+term)*decay;this.velocity=(this.velocity-omega*term)*decay;
  const moving=distance>.0001,target=moving?(crouched?.004:running?.018:.012):0;
  this.amplitude=THREE.MathUtils.damp(this.amplitude,target,moving?10:16,dt);
  if(moving)this.phase=(this.phase+distance/(running?1.25:1.05)*Math.PI*2)%(Math.PI*2);
  this.offset=this.floor-feet+Math.sin(this.phase)*this.amplitude;
  this.last.copy(position);
 }
}
