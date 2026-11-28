export class ControlGate {
 constructor(){this.reasons=new Set();this.mode='none';}
 lock(reason){this.reasons.add(reason);}
 unlock(reason){this.reasons.delete(reason);}
 get look(){return !this.reasons.size&&['seated','free'].includes(this.mode);}
 get move(){return !this.reasons.size&&this.mode==='free';}
 get act(){return !this.reasons.size&&['seated','free'].includes(this.mode);}
}
// Frame-driven timelines: no setTimeout continues behind pause, menus or tab loss.
export class Timeline {
 constructor(){this.cancel();}
 cancel(){this.steps=[];this.index=0;this.elapsed=0;this.running=false;}
 play(steps,done=()=>{}){this.cancel();this.steps=steps;this.done=done;this.running=true;this.enter();}
 enter(){const step=this.steps[this.index];if(!step){this.running=false;this.done();return;}this.elapsed=0;step.start?.();step.update?.(0);}
 update(dt){if(!this.running)return;const step=this.steps[this.index];this.elapsed+=dt;step.update?.(Math.min(1,this.elapsed/step.duration));if(this.elapsed>=step.duration){step.end?.();this.index++;this.enter();}}
}
