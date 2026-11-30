import * as THREE from 'three';
// First-person fall and involuntary jolts. Driven by the paused scene clock.
export class DeathPresentation {
 constructor(game){this.g=game;this.layer=document.createElement('div');this.layer.id='death-blood';this.layer.hidden=true;this.layer.setAttribute('aria-hidden','true');this.layer.innerHTML=Array.from({length:16},(_,i)=>`<i style="--x:${i*6.6}%;--delay:${(i*7%11)*.08}s;--length:${55+(i*13%45)}vh"></i>`).join('');document.body.append(this.layer);}
 start(){this.time=0;this.active=true;this.shown=false;this.position=this.g.camera.position.clone();this.quaternion=this.g.camera.quaternion.clone();const e=new THREE.Euler(1.25,this.g.player.yaw,.2,'YXZ');this.target=new THREE.Quaternion().setFromEuler(e);this.layer.hidden=false;this.layer.classList.remove('flow');void this.layer.offsetWidth;this.layer.classList.add('flow');this.g.ui.hide();document.querySelector('#hud').hidden=true;document.querySelector('#healing-status').hidden=true;}
 update(dt){if(!this.active)return;this.time+=dt;const t=Math.min(1,this.time/1.4),ease=t*t*(3-2*t),g=this.g;g.camera.position.copy(this.position);g.camera.position.y-=Math.max(0,g.player.eyeHeight-.22)*ease;g.camera.quaternion.slerpQuaternions(this.quaternion,this.target,ease);if(t===1&&this.time<3){const j=Math.sin((this.time-1.4)*24)*Math.exp(-(this.time-1.4)*2)*.035;g.camera.rotation.z+=j;g.camera.position.y+=Math.abs(j)*.4;}if(this.time>=3.4&&!this.shown){this.shown=true;g.showDeathChoices();}}
 clear(){this.active=false;this.layer.hidden=true;this.layer.classList.remove('flow');}
}
