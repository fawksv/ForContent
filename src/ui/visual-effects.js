import {HURT_DURATION} from '../player/hurt-feedback.js';
// Presentation only: no render targets, gameplay timers, or persisted state.
export class VisualEffects {
 constructor(game){
  this.g=game;this.motionPreference=matchMedia('(prefers-reduced-motion: reduce)');this.animations=[];this.layer=document.createElement('div');
  this.layer.id='visual-effects';this.layer.setAttribute('aria-hidden','true');
  this.layer.innerHTML='<div class="scene-vignette"></div><div class="scene-grain"></div><div class="camera-scanlines"></div><div class="otherworld-stain"></div><div class="damage-wash"></div><div class="transfer-wash"></div>';
  // One small procedural tile at startup, reused by CSS. No per-frame canvas work.
  const tile=document.createElement('canvas');tile.width=tile.height=128;
  const context=tile.getContext('2d'),pixels=context.createImageData(128,128);
  let seed=7331;
  for(let i=0;i<pixels.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const value=seed>>>24;pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=value;pixels.data[i+3]=140;}
  this.layer.querySelector('.scene-grain').style.backgroundImage=`url(${tile.toDataURL()})`;
  document.body.append(this.layer);
  window.addEventListener('survival:damage',event=>this.damage(event.detail));
 }
 get reduced(){return this.g.settings.value.reducedEffects||this.motionPreference.matches;}
 pulse(element,keyframes,duration){
  element.getAnimations().forEach(animation=>animation.cancel());
  this.animations=this.animations.filter(animation=>animation.playState!=='finished');
  this.animations.push(element.animate(keyframes,{duration,easing:'ease-out'}));
 }
 damage({cameraShake=true}={}){this.pulse(this.layer.querySelector('.damage-wash'),[{opacity:0},{opacity:this.reduced ? .28 : .78,offset:.06},{opacity:0}],this.reduced?340:520);
  const strength=!cameraShake||this.motionPreference.matches?0:this.reduced ? .35 : 1;
  this.g.player.hurtScale=strength;this.g.player.hurtTime=strength?HURT_DURATION:0;
  const meter=document.querySelector('.health-display');if(meter&&!this.motionPreference.matches)this.pulse(meter,this.reduced?[{transform:'translateX(-2px)'},{transform:'none'}]:[{transform:'translate(0,0)'},{transform:'translate(-7px,2px)',offset:.10},{transform:'translate(5px,-1px)',offset:.28},{transform:'translate(-3px,0)',offset:.48},{transform:'none'}],this.reduced?220:380);
 }
 teleport(){
  if(this.reduced)return;
  this.pulse(this.layer.querySelector('.transfer-wash'),[{opacity:0},{opacity:.16,offset:.18},{opacity:0}],280);
  this.pulse(this.g.canvas,[{transform:'scale(1.003) translateX(.7px)'},{transform:'scale(1.002) translateX(-.5px)',offset:.3},{transform:'none'}],260);
 }
 update(){
  const g=this.g,visible=g.session&&!g.menuVisible&&!g.dead;
  this.layer.hidden=!visible;
  this.layer.classList.toggle('camera-mode',!!g.cameraView);
  this.layer.classList.toggle('effects-reduced',this.reduced);
  this.layer.classList.toggle('effects-paused',g.paused||document.hidden);
  for(const animation of this.animations){if(g.paused||document.hidden){if(animation.playState==='running')animation.pause();}else if(animation.playState==='paused')animation.play();}
  const reduced=this.reduced;
  if(reduced&&!this.wasReduced)for(const animation of this.animations)animation.cancel();
  this.wasReduced=reduced;
  const phase2=g.world?.kind==='house'&&!!g.state?.house?.phase2Started;
  this.layer.classList.toggle('otherworld',phase2);
  // Colour matrices share the canvas's existing brightness/compositing layer.
  // Device screens and the unified night sensor retain their own colour response.
  const grade=visible&&!g.cameraView?(g.world?.kind==='house'?'house':'rental'):'device';
  if(this.grade!==grade){this.grade=grade;g.canvas.style.setProperty('--scene-saturation',grade==='house'?'.56':grade==='rental'?'.82':'1');g.canvas.style.setProperty('--scene-contrast',grade==='house'?'1.07':grade==='rental'?'1.04':'1');}
  if(this.world!==g.world||this.phase2!==phase2){
   this.world=g.world;this.phase2=phase2;
   // A small change to existing indirect light; window light remains blue.
   const fill=g.world?.scene.children.find(light=>light.isHemisphereLight);
   if(g.world?.kind==='house'&&fill){fill.color.setHex(phase2?0xadb0c4:0xa7bac6);fill.groundColor.setHex(phase2?0x20221f:0x171b20);}
  }
  if(!visible){for(const animation of this.animations)animation.cancel();this.animations=[];}
 }
}
