import {PROLOGUE} from '../story/config.js';
export class InteractionSystem {
 constructor(game){this.game=game;}
 use(){const g=this.game;if(!g.gate.act)return;if(g.state.stage==='seated_ready'){g.story.stand();return;}if(g.gate.mode!=='free')return;const obj=g.player.target(g.world);if(!obj)return;const id=obj.userData.id;
 if(g.state.scene==='house'){this.house(obj);return;}

 if(id.endsWith('Door')){if(!g.world.toggleDoor(id,g.camera.position))g.ui.speak('往后站一点，再开关门。',2);else g.audio.play('door');return;}
 if(PROLOGUE.documents[id]){this.document(id);return;}
 if(id==='phone'){if(g.state.phoneRinging&&g.state.stage==='rental_free')g.story.phone();else g.ui.speak('暂时没有新的消息。',2);return;}
 if(id==='rentalExit'){if(g.state.stage==='phone_done')g.story.travel();else g.ui.speak('先看看有没有新的消息。',2);return;}
 if(id==='houseEntrance'){if(g.state.stage==='equipped')g.story.enterHouse();return;}
 if(id==='toilet'||id==='sink'){g.story.livingAction(id);return;}
 if(id==='computer'){g.ui.speak('最近的视频播放量和收益又下降了。',4);return;}
 }
 house(obj){const g=this.game,id=obj.userData.id;
 if(obj.userData.door){if(g.world.toggleDoor(id,g.camera.position))g.audio.play('door');return;}
 if(id==='houseExit'){g.ui.speak('序章到此结束。',3);return;}
 if(id.endsWith('Toilet')){const lines=['……居然忘了这里没水，我不该在这里上厕所的。','不能再在这里上厕所了，真的很臭。','这个房子里没水，我还是忍一忍吧。'];const n=g.state.toiletUses||0;if(n>=2){g.ui.speak(lines[2],5);return;}g.setCameraMode(false);const fade=document.querySelector('#fade');g.story.sequence([{duration:.3,update:t=>fade.style.opacity=t},{duration:1.6,start:()=>g.audio.play('restroom')},{duration:.4,update:t=>fade.style.opacity=1-t}],()=>{g.state.toiletUses=n+1;g.ui.speak(lines[n],5);g.save('house_entered');});return;}
 if(id.endsWith('Sink')){g.ui.speak('没有水。',3);return;}
 if(id==='lightSwitch'){g.ui.speak('这里已经断电了。',3);return;}
 if(obj.userData.description)g.ui.speak(obj.userData.description,5);
 }
 closeDocument(){const g=this.game;g.ui.hide();g.readingId=null;g.gate.unlock('reading');g.input.keys.clear();g.requestPointer();}
 document(id){const g=this.game,doc=PROLOGUE.documents[id];g.readingId=id;g.gate.lock('reading');g.releasePointer();g.input.keys.clear();g.state.interactions=[...new Set([...g.state.interactions,id])];g.state.readInfo=[...new Set([...g.state.readInfo,id])];g.ui.show(`<article class="paper ${id==='record'?'newspaper':''}"><h2>${doc.title}</h2><p>${doc.text.replaceAll('\n','<br>')}</p>${'<button id="close-read">Esc · 放下</button>'}</article>`,'reading');g.ui.on('close-read',()=>this.closeDocument());}
}



