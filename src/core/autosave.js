import {checkpointDefinition} from './checkpoints.js';
export const AUTOSAVE_INTERVAL=40;
export function stableProgress(progress){return !!checkpointDefinition(progress?.checkpoint)?.stages.includes(progress.stage);}
export function validResume(resume,progress){
 return !!resume&&stableProgress({...progress,stage:resume.stage})&&Array.isArray(resume.position)&&resume.position.length===3&&resume.position.every(Number.isFinite)&&Number.isFinite(resume.yaw)&&Number.isFinite(resume.pitch)&&Math.abs(resume.pitch)<=Math.PI/2&&typeof resume.world==='string'&&Array.isArray(resume.doors)&&resume.doors.every(d=>typeof d.id==='string'&&Number.isFinite(d.angle)&&Number.isFinite(d.target)&&Math.abs(d.angle)<=Math.PI/2&&Math.abs(d.target)<=Math.PI/2);
}
// Future combat/space systems register a reason while their unsafe state lasts.
export const SAVE_DANGERS=Object.freeze(['debug_threats','attached','hiding','combat','healing','attacked','chased','unsafe_position','teleport','death','ending']);
export class SaveSafety {
 constructor(){this.reasons=new Set();}
 set(reason,active=true){if(!SAVE_DANGERS.includes(reason))throw Error('未知存档安全状态：'+reason);active?this.reasons.add(reason):this.reasons.delete(reason);}
 get terminal(){return this.reasons.has('death')||this.reasons.has('ending');}
 get safe(){return !this.reasons.size;}
 reset(){this.reasons.clear();}
}
// One queue and one clock for timer, event and checkpoint requests.
export class AutosaveClock {
 constructor(){this.reset();}
 reset(){this.elapsed=0;this.pending=null;this.retryIn=0;}
 request(checkpoint,{reason='event',critical=false,onSaved}={}){
  const previous=this.pending;const callbacks=new Set(previous?.callbacks||[]);if(onSaved)callbacks.add(onSaved);
  this.pending={checkpoint:checkpoint??previous?.checkpoint,reason:previous?.critical&&!critical?previous.reason:reason,critical:!!(critical||previous?.critical),callbacks};
 }
 flush(safe,save){
  if(!safe||!this.pending||this.retryIn>0)return false;
  const request=this.pending;
  if(save(request)!==true){this.retryIn=2;return false;}
  this.reset();for(const callback of request.callbacks)callback();return true;
 }
 update(dt,{active,safe,terminal=false},save){
  if(terminal){this.reset();return;}if(!active)return;
  this.elapsed=Math.min(AUTOSAVE_INTERVAL,this.elapsed+Math.max(0,dt));this.retryIn=Math.max(0,this.retryIn-dt);
  if(this.elapsed>=AUTOSAVE_INTERVAL&&!this.pending)this.request(null,{reason:'timer'});
  this.flush(safe,save);
 }
}
