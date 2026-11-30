export const LOCOMOTION_STATES=['Idle','Walk','Sprint','Holstered'];
const easing={linear:t=>t,smooth:t=>t*t*(3-2*t),in:t=>t*t*t,out:t=>1-(1-t)**3};
export function sampleClip(clip,time){
 const t=Math.max(0,Math.min(1,time/(clip.duration||1))),keys=clip.keys;
 let a=keys[0],b=keys.at(-1);for(let i=1;i<keys.length;i++)if(t<=keys[i].t){a=keys[i-1];b=keys[i];break;}
 const u=(easing[b.ease]||easing.smooth)(Math.max(0,Math.min(1,(t-a.t)/(b.t-a.t||1))));
 return {p:a.p.map((v,i)=>v+(b.p[i]-v)*u),r:a.r.map((v,i)=>v+(b.r[i]-v)*u)};
}
// Gameplay markers are fired exactly once on crossing, including very large dt.
export class ViewmodelAnimator {
 constructor(){this.state='Holstered';this.action=null;this.serial=0;}
 get busy(){return !!this.action;}
 play(state,clip,{onMarker=()=>{},onComplete=()=>{},onCancel=()=>{},force=false}={}){
 if(this.busy&&!force)return false;if(!Number.isFinite(clip?.duration)||clip.duration<=0)throw Error('动画时长必须为正数');
 if(this.busy)this.cancel();this.serial++;this.state=state;this.action={serial:this.serial,clip,time:0,fired:new Set(),onMarker,onComplete,onCancel};return true;
 }
 cancel(){const old=this.action;this.serial++;this.action=null;this.state='Holstered';old?.onCancel();}
 update(dt){
 const a=this.action;if(!a)return;const end=Math.min(a.clip.duration,a.time+Math.max(0,dt));a.time=end;
 for(const [i,marker]of(a.clip.markers||[]).entries())if(!a.fired.has(i)&&end+1e-9>=marker.at*a.clip.duration){a.fired.add(i);a.onMarker(marker.event);if(this.action!==a)return;}
 if(end+1e-9>=a.clip.duration){this.action=null;this.state='Idle';a.onComplete();}
 }
 sample(){return this.action?sampleClip(this.action.clip,this.action.time):{p:[0,0,0],r:[0,0,0]};}
}
