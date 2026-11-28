import {bindingName} from '../core/settings.js';
export const $=s=>document.querySelector(s);
export class UI {
 constructor(){this.panel=$('#panel');this.subtitle=$('#subtitle');this.subtitleRemaining=0;this.saveRemaining=0;}
 speak(text,duration=5){this.subtitle.textContent=text;this.subtitleRemaining=duration;}
 update(dt,advanceSubtitle=true){if(advanceSubtitle&&this.subtitleRemaining>0){this.subtitleRemaining-=dt;if(this.subtitleRemaining<=0)this.subtitle.textContent='';}if(this.saveRemaining>0){this.saveRemaining-=dt;if(this.saveRemaining<=0)$('#save-icon').hidden=true;}}
 clear(){this.subtitle.textContent='';this.subtitleRemaining=0;$('#prompt').textContent='';$('#tutorial').textContent='';this.cameraHint('');}
 show(html,cls=''){this.panel.className=cls;this.panel.innerHTML=html;this.panel.hidden=false;}
 hide(){this.panel.hidden=true;}
 on(id,fn){$('#'+id)?.addEventListener('click',fn);}
 cameraHint(text){$('#camera-hint').textContent=text;}
 saved(){this.saveRemaining=1.7;$('#save-icon').hidden=false;}
 tutorial(settings){$('#tutorial').innerHTML=`WASD — 移动<br>鼠标 — 转动视角<br>${bindingName(settings.flashlight)} — 开关手电筒<br>${bindingName(settings.camera)} — 举起／放下摄像机<br>${bindingName(settings.interact)} — 交互`;}
 prompt(text,settings){$('#prompt').textContent=text?`[${bindingName(settings.interact)}] ${text}`:'';}
}
export const button=(id,text,disabled=false)=>`<button id="${id}" ${disabled?'disabled':''}>${text}</button>`;






