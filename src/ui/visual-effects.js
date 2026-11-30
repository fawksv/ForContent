// Presentation only: no render targets, gameplay timers, or persisted state.
export class VisualEffects {
 constructor(game){
  this.g=game;this.motionPreference=matchMedia('(prefers-reduced-motion: reduce)');this.animations=[];this.layer=document.createElement('div');
  this.layer.id='visual-effects';this.layer.setAttribute('aria-hidden','true');
  this.layer.innerHTML='<div class="scene-vignette"></div><div class="damage-wash"></div><div class="transfer-wash"></div>';
  document.body.append(this.layer);
  window.addEventListener('survival:damage',()=>this.damage());
 }
 get reduced(){return this.g.settings.value.reducedEffects||this.motionPreference.matches;}
 pulse(element,keyframes,duration){
  element.getAnimations().forEach(animation=>animation.cancel());
  this.animations=this.animations.filter(animation=>animation.playState!=='finished');
  this.animations.push(element.animate(keyframes,{duration,easing:'ease-out'}));
 }
 damage(){this.pulse(this.layer.querySelector('.damage-wash'),[{opacity:0},{opacity:this.reduced ? .12 : .28,offset:.12},{opacity:0}],this.reduced?320:650);}
 teleport(){
  if(this.reduced)return;
  this.pulse(this.layer.querySelector('.transfer-wash'),[{opacity:0},{opacity:.16,offset:.18},{opacity:0}],280);
  this.pulse(this.g.canvas,[{transform:'scale(1.003) translateX(.7px)'},{transform:'scale(1.002) translateX(-.5px)',offset:.3},{transform:'none'}],260);
 }
 update(){
  const g=this.g,visible=g.session&&!g.menuVisible&&!g.dead;
  this.layer.hidden=!visible;
  this.layer.classList.toggle('camera-mode',!!g.cameraView);
  const reduced=this.reduced;
  if(reduced&&!this.wasReduced)for(const animation of this.animations)animation.cancel();
  this.wasReduced=reduced;
  const phase2=g.world?.kind==='house'&&!!g.state?.house?.phase2Started;
  if(this.world!==g.world||this.phase2!==phase2){
   this.world=g.world;this.phase2=phase2;
   // A small change to existing indirect light; window light remains blue.
   const fill=g.world?.scene.children.find(light=>light.isHemisphereLight);
   if(g.world?.kind==='house'&&fill)fill.color.setHex(phase2?0xa9b4ce:0xa1b7cb);
  }
  if(!visible){for(const animation of this.animations)animation.cancel();this.animations=[];}
 }
}
