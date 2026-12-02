import {bindingName} from '../core/settings.js';
export const $=s=>document.querySelector(s);
export class UI {
 constructor(){this.panel=$('#panel');this.subtitle=$('#subtitle');this.subtitleRemaining=0;this.saveRemaining=0;}
 speak(text,duration=5){this.subtitleQueue=[];this.subtitle.textContent=text;this.subtitleRemaining=duration;}
 speakSequence(lines){const [first,...rest]=lines;if(!first)return;this.speak(first.text,first.duration);this.subtitleQueue=rest;}
 update(dt,advanceSubtitle=true){if(advanceSubtitle&&this.subtitleRemaining>0){this.subtitleRemaining-=dt;if(this.subtitleRemaining<=0){const next=this.subtitleQueue?.shift();if(next){this.subtitle.textContent=next.text;this.subtitleRemaining=next.duration;}else this.subtitle.textContent='';}}if(this.saveRemaining>0){this.saveRemaining-=dt;$('#save-icon').style.opacity=String(Math.min(1,Math.max(0,this.saveRemaining/.6)));if(this.saveRemaining<=0)$('#save-icon').hidden=true;}}
 clear(){this.subtitleQueue=[];this.subtitle.textContent='';this.subtitleRemaining=0;$('#prompt').textContent='';$('#tutorial').textContent='';this.cameraHint('');}
 show(html,cls=''){this.panel.className=cls;this.panel.innerHTML=html;this.panel.hidden=false;}
 hide(){this.panel.hidden=true;}
 on(id,fn){$('#'+id)?.addEventListener('click',fn);}
 cameraHint(text){$('#camera-hint').textContent=text;}
 saved(){this.saveRemaining=1.7;$('#save-icon').style.opacity='1';$('#save-icon').hidden=false;}
 tutorial(settings){const entries=[['WASD','移动'],['鼠标','转动视角'],[bindingName(settings.interact),'交互'],[bindingName(settings.camera),'举起／放下摄像机'],[bindingName(settings.crouch),'蹲下／站起（切换）'],[bindingName(settings.sprint),'奔跑（第二阶段）'],[bindingName(settings.attack),'攻击（第二阶段）'],[bindingName(settings.reload),'换弹'],[bindingName(settings.backpack),'打开背包'],[bindingName(settings.heal),'使用急救包']];$('#tutorial').innerHTML=entries.map(([key,label])=>`<div class="tutorial-key"><kbd>${key}</kbd><span>${label}</span></div>`).join('');}
 prompt(text,settings){$('#prompt').textContent=text?`[${bindingName(settings.interact)}] ${text}`:'';}
}
export const button=(id,text,disabled=false)=>`<button id="${id}" ${disabled?'disabled':''}>${text}</button>`;






