// Adapter kept solely for the archived M0/M1 prototype. Not imported by the prologue.
import {Player as BasePlayer} from './player.js';
export class Player extends BasePlayer {
 constructor(camera,canvas){super(camera);this.canvas=canvas;this.keys=new Set();this.enabled=false;window.addEventListener('keydown',e=>this.keys.add(e.code));window.addEventListener('keyup',e=>this.keys.delete(e.code));window.addEventListener('blur',()=>this.keys.clear());document.addEventListener('mousemove',e=>{if(this.enabled&&document.pointerLockElement===canvas)this.look(e.movementX,e.movementY,1);});}
 reset(spawn){super.reset(spawn);this.keys?.clear();}
 update(dt,world){if(this.enabled)super.update(dt,world,this.keys);}
}
