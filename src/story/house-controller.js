import * as THREE from 'three';
import {HOUSE_STORY,PHASE,houseProgress} from './house-config.js';
import {PhoneMessaging} from '../ui/phone-messaging.js';
import {PhoneChat} from '../ui/phone-chat.js';
const smooth=t=>t*t*(3-2*t);
export class HouseStory {
 constructor(g){this.g=g;this.cooldown=0;this.pending=false;this.cameraBefore=false;this.phone=new PhoneMessaging();}
 get state(){return this.g.state.house??=houseProgress();}
 get inside(){return this.g.state?.scene==='house'&&this.g.state.stage==='house_entered';}
 get phase2(){return this.inside&&this.state.phase2Started;}
 get notification(){return this.inside&&this.state.messageTriggered&&!this.state.chatCompleted;}
 enter(){const g=this.g;g.state.house=houseProgress(g.state.house);this.pending=false;this.phone.setOnline(g.state.phone?.signal!==false&&!g.state.house.noSignalCompleted);this.phone.messages=structuredClone(g.state.phone?.messages||[]);this.cooldown=0;this.apply();if(this.phase2)g.survival.enter();}
 apply(){const g=this.g;if(!this.inside)return;const s=this.state;g.world.setNoticePhase?.(s.phase2Started);g.world.guide(s.phase2Started?(g.state.survival?.space.basementEncounterCompleted?null:'basement'):s.chatCompleted?'investigate':null);this.hud();}
 hud(){const g=this.g;document.querySelector('#combat-hud').hidden=!this.phase2;const task=document.querySelector('#house-objective');task.hidden=!this.inside;if(this.inside&&g.survival.escape.restored){task.textContent='从正门离开';return;}if(this.inside)task.textContent=this.state.phase2Started?(g.state.survival?.space.basementEncounterCompleted?'想办法离开这里':'调查地下室'):this.state.chatCompleted?'调查一楼的异常灯光':'探索住宅并拍摄';}
 update(dt){const g=this.g;if(!this.inside||g.paused||g.gate.reasons.has('settings')||g.gate.reasons.has('assets')||g.world.assetStatus!=='ready')return;this.cooldown=Math.max(0,this.cooldown-dt);const s=this.state;
 if(!s.timerStarted&&g.gate.move&&!g.timeline.running)s.timerStarted=true;
 // Reading and camera use count; loading, pause and settings are excluded by the game loop.
 if(s.timerStarted&&!s.messageTriggered){s.elapsed=Math.min(HOUSE_STORY.explorationSeconds,s.elapsed+dt);if(s.elapsed>=HOUSE_STORY.explorationSeconds)this.notify();}
 const available=!g.gate.reasons.size&&!g.timeline.running&&g.gate.mode==='free';
 if(this.pending&&available){this.pending=false;g.audio.play('ring');g.ui.speak('团队发来了消息。',3);g.save(undefined,{reason:'house_event'});}
 if(s.chatCompleted&&!s.phase2Started&&available){const p=g.camera.position,c=g.world.investigation.position;if(Math.abs(p.y-1.65-c[1])<.3&&Math.hypot(p.x-c[0],p.z-c[2])<=g.world.investigation.radius)this.anomaly();}
 this.hud();
 }
 notify(){if(!this.inside||this.state.messageTriggered)return;this.state.messageTriggered=true;this.state.elapsed=60;this.pending=true;}
 exit(){const g=this.g;if(g.survival.escape.restored){g.endings.start('escape');return;}if(!this.phase2){if(!this.cooldown){g.ui.speak('不行，我还没完成拍摄，现在还不是出去的时候。',4);this.cooldown=HOUSE_STORY.exitCooldown;}return;}if(!g.state.survival?.space.basementEncounterCompleted){g.ui.speak('得先弄清楚地下室发生了什么。',3);return;}g.survival.space.transfer({door:'houseExit'});}
 phoneSteps(messages,{noSignal=false}={}){const g=this.g,phone=document.querySelector('#held-phone'),header=phone.querySelector('header'),list=document.querySelector('#phone-messages');let notifications;
 const pose=t=>{const v=smooth(t);phone.style.left='50%';phone.style.top=`${85-37*v}%`;phone.style.transform=`translate(-50%,-50%) scale(${.65+.35*v}) rotate(${(1-v)*12}deg)`;phone.style.opacity=v;g.viewmodels?.externalPose('phone',{left:phone.style.left,top:phone.style.top,transform:phone.style.transform,opacity:String(v)});};
 return [{duration:.7,start:()=>{g.viewmodels?.claimExternal('phone');phone.hidden=false;phone.classList.add('house-chat');header.querySelector('span').textContent=noSignal?'无信号':'团队群聊';header.querySelector('small').textContent=noSignal?'离线':'在线';this.phone.setOnline(!noSignal);notifications=new PhoneChat(list);},update:pose},...messages.map(message=>({duration:2.8,start:()=>{const delivered=noSignal||message.sender==='我'?this.phone.send(message):this.phone.receive(message);notifications.append(delivered);if(delivered.status==='failed'){const row=notifications.list.lastElementChild;row.classList.add('send-failed');const status=document.createElement('small');status.textContent='！发送失败 · 无网络连接';row.append(status);}else g.audio.play('notification');if(message.monologue)g.ui.speak(message.monologue,3);},update:t=>notifications.update(t*2.8)})),{duration:1.5,start:()=>{if(noSignal)g.ui.speak('……',1.5);}},{duration:.7,update:t=>pose(1-t),end:()=>{phone.hidden=true;g.viewmodels?.releaseExternal('phone');phone.style.opacity='';}}];
 }
 chat(){const g=this.g;if(!this.notification||g.timeline.running||g.gate.reasons.size)return;this.pending=false;this.cameraBefore=g.cameraView;const recorded=g.recordingTime;g.setCameraMode(false);
 g.story.sequence(this.phoneSteps(HOUSE_STORY.messages),()=>{this.state.chatCompleted=true;this.state.investigationStarted=true;this.state.phase=PHASE.INVESTIGATION;g.setCameraMode(this.cameraBefore);g.recordingTime=recorded;this.apply();g.checkpoint('CP06');});
 }
 anomaly(){const g=this.g,s=this.state;if(!this.inside||s.phase2Started||!s.chatCompleted||g.timeline.running||g.gate.reasons.size)return;const config=g.world.investigation;const cameraBefore=g.cameraView,recorded=g.recordingTime;g.setCameraMode(false);const original=g.camera.quaternion.clone(),originalPosition=g.camera.position.clone(),focusPosition=new THREE.Vector3(...(config.cameraPosition||g.camera.position.toArray()));const temp=g.camera.clone();temp.position.copy(focusPosition);temp.lookAt(new THREE.Vector3(...config.lookAt));const target=temp.quaternion.clone();s.phase=PHASE.TRANSITION;
 // Look at the actual bound bulb before the existing basement-door reveal.
 const lampPosition=g.world.lamp?new THREE.Box3().setFromObject(g.world.lamp).getCenter(new THREE.Vector3()):g.world.anomaly?.getWorldPosition(new THREE.Vector3())||originalPosition.clone().add(new THREE.Vector3(0,1,-.2));
 temp.position.copy(originalPosition);temp.lookAt(lampPosition);const lampRotation=temp.quaternion.clone();
 const flashAt=time=>{const on=[[0,.18],[.4,.64],[.92,1.12],[1.38,1.65]].some(([a,b])=>time>=a&&time<b);g.world.setAnomaly?.(on?(g.settings.value.reducedEffects?.25:1):0);};
 const rotate=(a,b,from,to,{duration=config.turn,openDoor=false,update}={})=>({duration,start:()=>{const door=g.world.basementDoor;if(openDoor&&door)door.target=door.swing;},update:t=>{g.camera.quaternion.slerpQuaternions(a,b,smooth(t));g.camera.position.lerpVectors(from,to,smooth(t));update?.(t);},end:()=>g.player.sync()});
 const look=s.lightsCompleted?[]:[
  {duration:.18,start:()=>flashAt(0)},
  rotate(original,lampRotation,originalPosition,originalPosition,{duration:.9,update:t=>flashAt(.18+t*.9)}),
  {duration:.9,update:t=>flashAt(1.08+t*.9),end:()=>g.world.setAnomaly?.(0)},
  rotate(lampRotation,target,originalPosition,focusPosition,{openDoor:true}),{duration:config.hold},
  rotate(target,original,focusPosition,originalPosition),{duration:.1,end:()=>{s.lightsCompleted=true;}}
 ];
 g.story.sequence([...look,...this.phoneSteps([HOUSE_STORY.failedMessage],{noSignal:true})],()=>{g.camera.position.copy(originalPosition);g.camera.quaternion.copy(original);g.player.sync();g.world.setAnomaly?.(0);s.noSignalCompleted=true;this.enablePhase2();g.setCameraMode(cameraBefore);g.recordingTime=recorded;g.checkpoint('CP07',()=>this.publishPhase2());});
 }
 enablePhase2(){const g=this.g,s=this.state;s.phase=PHASE.OTHERWORLD;s.phase2Started=true;s.chatCompleted=true;s.investigationStarted=true;s.messageTriggered=true;s.timerStarted=true;s.elapsed=60;this.pending=false;s.noSignalCompleted=true;s.lightsCompleted=true;this.apply();g.survival.enter();}
 publishPhase2(){const g=this.g,s=this.state;for(const event of HOUSE_STORY.phase2Hooks)window.dispatchEvent(new CustomEvent(event,{detail:{phase:s.phase,safeLandings:g.world.safeLandings,randomSpaceEnabled:g.state.survival?.space.basementEncounterCompleted===true}}));}
 reset(){const g=this.g;g.survival.clear();delete g.state.survival;g.state.playerState={health:null,weapon:null,ammo:null};g.state.inventory={pickedUp:[],backpack:[]};g.autosave.reset();this.phone=new PhoneMessaging();g.state.phone={signal:true,messages:[]};g.timeline.cancel();g.gate.reasons.delete('story');g.gate.mode='free';document.querySelector('#held-phone').hidden=true;g.world.setAnomaly?.(0);g.state.house=houseProgress();this.pending=false;this.apply();g.checkpoint('CP05');}
}
