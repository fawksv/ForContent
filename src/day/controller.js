import * as THREE from 'three';
import {DAY_CONFIG,newDay,advanceDay,reviewFor,worldTime} from './config.js';
import {bindingName} from '../core/settings.js';
export class DayController {
 constructor(game){this.g=game;this.autoElapsed=0;this.openingElapsed=null;this.pendingEnd=false;}
 begin({resume=false,raised=false}={}){const g=this.g;g.state.dayData??=newDay();g.state.stage=g.state.dayData.ended?'day1_finished':'day1';g.state.legacy.day=1;g.gate.mode='free';this.autoElapsed=0;this.pendingEnd=false;g.setCameraMode(resume&&raised&&!g.state.dayData.ended);g.world.restoreDoors?.(g.state.resumePoint?.doors);this.restorePosition();if(!resume){g.ui.speak(DAY_CONFIG.opening,DAY_CONFIG.openingSeconds);this.openingElapsed=0;}else this.openingElapsed=null;
 if(g.state.dayData.ended){g.world.guide('houseExit');this.pendingEnd=!g.state.dayData.endSpeechPlayed;}else g.world.guide(null);
 }
 restorePosition(){const g=this.g,p=g.state.resumePoint;if(p?.scene!==g.state.scene||!Array.isArray(p.position)||p.position.length!==3||!p.position.every(Number.isFinite))return;const feet=p.position[1]-1.65,h=g.world.groundHeight?g.world.groundHeight(p.position[0],p.position[2],feet):feet;if(h===null||h===undefined||g.player.blocked(p.position[0],p.position[2],g.world.getColliders(),h))return;g.camera.position.set(p.position[0],h+1.65,p.position[2]);g.player.orient(Number.isFinite(p.yaw)?p.yaw:0,Number.isFinite(p.pitch)?p.pitch:0);}
 safeSave(checkpoint){const g=this.g;if(g.gate.reasons.size||g.timeline.running)return false;g.state.resumePoint={scene:g.state.scene,position:g.camera.position.toArray(),yaw:g.player.yaw,pitch:g.player.pitch,doors:g.world.captureDoors?.()||{}};g.state.dayData.cameraRaised=g.recording;g.save(checkpoint);return true;}
 update(dt){const g=this.g,d=g.state?.dayData;if(!d)return;
 if(g.state.scene==='house'&&['day1','day1_finished'].includes(g.state.stage)){
 const ended=advanceDay(d,dt,{recording:g.recording});g.state.legacy.remainingTime=d.remaining;
 if(ended){g.state.stage='day1_finished';this.pendingEnd=true;g.world.guide('houseExit');this.safeSave('day1_finished');}
 const room=g.player.area(g.world);if(room!=='entry'||Math.abs(g.camera.position.y-1.65)<.3)d.visitedRooms=[...new Set([...d.visitedRooms,room])];
 g.world.setDaylight?.(d.elapsed/DAY_CONFIG.duration);
 if(this.openingElapsed!==null){this.openingElapsed+=dt;const start=DAY_CONFIG.openingSeconds;if(this.openingElapsed>=start&&this.openingElapsed<start+DAY_CONFIG.hintSeconds)g.ui.cameraHint(`[${bindingName(g.settings.value.camera)}] 打开摄像机`);else if(this.openingElapsed>=start+DAY_CONFIG.hintSeconds){this.openingElapsed=null;g.ui.cameraHint('');}}
 if(this.pendingEnd&&!g.gate.reasons.size&&!g.timeline.running&&g.ui.subtitleRemaining<=0){this.pendingEnd=false;d.endSpeechPlayed=true;g.ui.speak(DAY_CONFIG.finished,DAY_CONFIG.speechSeconds);this.safeSave('day1_finished');}
 this.autoElapsed+=dt;if(this.autoElapsed>=DAY_CONFIG.autosaveSeconds&&this.safeSave(d.ended?'day1_finished':'day1'))this.autoElapsed=0;
 }
 const time=document.querySelector('#world-time');time.textContent=worldTime(d);
 }
 toilet(id){const g=this.g,d=g.state.dayData;if(d.toiletUses>=2){g.ui.speak(DAY_CONFIG.toilets[2],5);return;}g.setCameraMode(false,false);const fade=document.querySelector('#fade');g.story.sequence([{duration:.3,update:t=>fade.style.opacity=t},{duration:1.6,start:()=>g.audio.play('restroom')},{duration:.4,update:t=>fade.style.opacity=1-t}],()=>{d.toiletUses++;d.interactedItems=[...new Set([...d.interactedItems,id])];g.ui.speak(DAY_CONFIG.toilets[d.toiletUses-1],5);this.safeSave(d.ended?'day1_finished':'day1');});}
 leave(){const g=this.g,d=g.state.dayData;if(!d.ended){g.ui.speak('拍摄时间还没结束。',3);return;}g.state.stage='day1_leaving';g.setCameraMode(false,false);g.story.transition('','exterior',()=>{g.state.stage='day1_outside';g.gate.mode='free';g.world.guide('returnEquipment');this.safeSave('day1_outside');});}
 returnEquipment(){const g=this.g,d=g.state.dayData;if(g.state.stage!=='day1_outside')return;g.state.stage='day1_returning';g.world.guide(null);g.input.keys.clear();g.setCameraMode(false,false);const position=g.camera.position.clone();const look=new THREE.Vector3(-2,1.5,3);const review=reviewFor(d.recorded);g.story.sequence([g.story.moveCamera(position,.6,look),{duration:1.3,start:()=>g.audio.play('equipment'),update:t=>g.camera.rotation.x=-Math.sin(t*Math.PI)*.15,end:()=>{g.state.equipment=[];g.flashlightOn=false;d.equipmentStatus='returned';g.player.sync();}},...DAY_CONFIG.reviews[review].map(text=>({duration:DAY_CONFIG.speechSeconds,start:()=>g.ui.speak(`团队负责人：${text}`,DAY_CONFIG.speechSeconds)}))],()=>{d.review=review;d.ratio=d.recorded/DAY_CONFIG.duration;d.completed=true;g.state.stage='day1_reviewed';g.gate.mode='none';this.safeSave('day1_reviewed');this.finish();});}
 finish(){const g=this.g;g.state.stage='day1_complete';g.state.dayData.completed=true;g.gate.mode='none';this.safeSave('day1_complete');const fade=document.querySelector('#fade');g.story.sequence([{duration:1,update:t=>fade.style.opacity=t,end:()=>{fade.querySelector('span').textContent='DAY 01 END';g.releasePointer();}}],()=>{});}
 resumeOutside(checkpoint){const g=this.g;g.gate.mode='free';g.setCameraMode(false,false);if(checkpoint==='day1_reviewed'||checkpoint==='day1_complete'){this.finish();return;}g.state.stage='day1_outside';g.world.guide('returnEquipment');this.restorePosition();}
}



