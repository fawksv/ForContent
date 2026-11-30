import {validBinding,BINDING_ACTIONS} from './settings.js';
export class Input {
 constructor(canvas,settings,handlers){this.canvas=canvas;this.settings=settings;this.handlers=handlers;this.keys=new Set();this.capture=null;this.escapePending=false;
 window.addEventListener('keydown',e=>{if(this.capture){e.preventDefault();e.stopImmediatePropagation();if(e.code==='Escape')this.finishBinding(null);else if(!e.repeat)this.tryBinding(e.code);return;}if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.escapePending=true;return;}if(e.target.matches('input,button,textarea,select'))return;if(['KeyW','KeyA','KeyS','KeyD','Space',settings.value.crouch].includes(e.code))e.preventDefault();this.keys.add(e.code);if(!e.repeat)handlers.action(e.code);},true);
 window.addEventListener('keyup',e=>{this.keys.delete(e.code);if(e.code==='Escape'&&this.escapePending){this.escapePending=false;e.preventDefault();e.stopImmediatePropagation();handlers.pause();}},true);window.addEventListener('blur',()=>{this.keys.clear();this.escapePending=false;});
 window.addEventListener('mousedown',e=>{if(this.capture){e.preventDefault();e.stopImmediatePropagation();this.suppressClick=e.button===0;this.tryBinding('Mouse'+e.button);return;}if(e.target===canvas){this.keys.add('Mouse'+e.button);handlers.action('Mouse'+e.button);}},true);
 window.addEventListener('mouseup',e=>this.keys.delete('Mouse'+e.button),true);
 window.addEventListener('click',e=>{if(this.suppressClick){this.suppressClick=false;e.preventDefault();e.stopImmediatePropagation();}},true);
 window.addEventListener('contextmenu',e=>e.preventDefault());
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)handlers.look(e.movementX,e.movementY);});
 }
 beginBinding(action,changed){this.capture={action,changed};}
 tryBinding(code){const other=BINDING_ACTIONS.filter(action=>action!==this.capture.action).map(action=>this.settings.value[action]);if(!validBinding(code,other,this.capture.action)){this.capture.changed(null,'该按键不可用或已被占用，请重新输入');return;}this.settings.set(this.capture.action,code);this.finishBinding(code);}
 finishBinding(code){const changed=this.capture?.changed;this.capture=null;changed?.(code,code?'':'已取消');}
}

