import * as THREE from 'three';
export class CameraRig {
 constructor(camera,{managedBody=false}={}){this.managedBody=managedBody;this.camera=camera;this.amount=0;this.target=0;}
 set(raised,{instant=false}={}){this.target=raised?1:0;if(instant)this.amount=this.target;this.camera.layers.disable(1);this.camera.layers.disable(2);this.camera.layers.enable(raised?2:1);this.apply();}
 update(dt){const delta=dt/.35;this.amount=this.target>this.amount?Math.min(this.target,this.amount+delta):Math.max(this.target,this.amount-delta);this.apply();}
 apply(){const t=this.amount*this.amount*(3-2*this.amount);this.camera.fov=THREE.MathUtils.lerp(60,48,t);this.camera.updateProjectionMatrix();const view=document.querySelector('#viewfinder'),rec=document.querySelector('#rec'),gear=document.querySelector('#gear');view.hidden=this.amount<=0;view.style.opacity=t;rec.style.opacity=t;gear.hidden=this.managedBody||this.amount<=0||this.amount>=1;gear.style.bottom=`${-100+this.amount*150}px`;gear.style.opacity=Math.sin(this.amount*Math.PI);}
}
