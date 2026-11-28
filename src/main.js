import './style.css';
import * as THREE from 'three';
import {Player} from './player/player.js';
import {CameraRig} from './player/camera-rig.js';
import {DayController} from './day/controller.js';
import {AudioSystem} from './audio/audio.js';
import {Settings,bindingName,BINDING_ACTIONS} from './core/settings.js';
import {SaveSystem} from './core/save.js';
import {ControlGate,Timeline} from './core/control.js';
import {Input} from './core/input.js';
import {Dashboard} from './ui/dashboard.js';
import {UI,$,button} from './ui/ui.js';
import {createPrologueWorld} from './scenes/prologue-world.js';
import {StoryController} from './story/controller.js';
import {InteractionSystem} from './interaction/interaction.js';
import {newProgress,PROLOGUE} from './story/config.js';
class Game {
 constructor(){
 this.canvas=$('#game');this.ui=new UI();this.settings=new Settings();this.saves=new SaveSystem();this.gate=new ControlGate();this.timeline=new Timeline();this.audio=new AudioSystem();this.dashboard=new Dashboard();this.camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.05,120);this.player=new Player(this.camera);this.cameraRig=new CameraRig(this.camera);this.day=new DayController(this);this.story=new StoryController(this);this.interaction=new InteractionSystem(this);this.state=null;this.session=false;this.paused=false;this.recording=false;this.cameraView=false;this.flashlightOn=false;this.menuVisible=true;this.ringClock=0;this.time=0;
 try{this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true});}catch{this.ui.show('<h2>需要支持 WebGL 的浏览器</h2>');return;}
 this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.75));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
 this.input=new Input(this.canvas,this.settings,{action:code=>this.action(code),pause:()=>this.pause(),look:(x,y)=>{if(this.gate.look)this.player.look(x,y,this.settings.value.sensitivity);}});
 this.flashlight=new THREE.SpotLight(0xffedca,20,18,.42,.5,1.5);this.flashlight.position.set(.16,-.15,-.1);this.flashlight.target.position.set(0,0,-8);this.camera.add(this.flashlight,this.flashlight.target);
 document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement!==this.canvas&&this.session&&this.gate.look&&!this.menuVisible)this.pause();});
 window.addEventListener('blur',()=>{if(this.session)this.pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.session)this.pause();});window.addEventListener('resize',()=>this.resize());
 this.load('rental');this.resize();this.applySettings();this.menu();this.last=performance.now();requestAnimationFrame(t=>this.frame(t));
 }
 applySettings(){this.audio.setVolume(this.settings.value.volume);this.dashboard.reducedEffects=this.settings.value.reducedEffects;this.dashboard.draw();this.canvas.style.filter=`brightness(${this.settings.value.brightness})`;document.body.classList.toggle('reduce-effects',this.settings.value.reducedEffects);}
 load(kind){this.audio.stop();if(this.world){this.world.scene.remove(this.camera);this.world.dispose();}this.world=createPrologueWorld(kind,this.dashboard);this.world.scene.add(this.camera);this.player.reset(this.world.spawn);if(this.state)this.state.scene=kind;this.setCameraMode(false,false);this.cameraRig.set(false,{instant:true});this.ui.clear();}
 resize(){this.renderer.setSize(innerWidth,innerHeight);this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();if(this.menuVisible&&this.world.kind==='rental')this.screenCamera();}
 screenCamera(){const s=this.world.screen,d=Math.min(s.height/2/Math.tan(Math.PI/6),s.width/2/(this.camera.aspect*Math.tan(Math.PI/6)));this.camera.position.copy(s.position).add(new THREE.Vector3(0,0,d*.995));this.player.orient(0);}
 releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
 requestPointer(){this.last=performance.now();this.canvas.focus({preventScroll:true});this.audio.start();if(document.pointerLockElement===this.canvas)return;try{const p=this.canvas.requestPointerLock?.();p?.catch(()=>{if(this.session&&!this.paused)this.pause('点击继续以启用鼠标视角');});}catch{this.pause('点击继续以启用鼠标视角');}}
 mark(id){if(!this.state.storyEvents.includes(id))this.state.storyEvents.push(id);}
 save(checkpoint){this.state.checkpoint=checkpoint;if(this.saves.save(this.state,checkpoint))this.ui.saved();else this.ui.speak('自动保存失败：请检查浏览器本地存储权限。',5);}
 menu(){this.session=false;this.paused=false;this.menuVisible=true;this.ui.saveRemaining=0;document.querySelector("#save-icon").hidden=true;this.timeline.cancel();this.input.keys.clear();this.input.capture=null;this.gate.reasons.clear();this.gate.mode='none';this.releasePointer();this.audio.stop();this.state=null;$('#hud').hidden=true;$('#held-phone').hidden=true;$('#gear').hidden=true;$('#fade').style.opacity=0;$('#fade span').textContent='';this.dashboard.reset();this.load('rental');this.screenCamera();this.ui.show(`<h1>节目效果</h1><div class="english">FOR CONTENT</div><nav>${button('start','开始游戏')}${button('continue','继续游戏',!this.saves.load())}${button('settings','设置')}${button('exit','退出游戏')}</nav>`,'main-menu');this.ui.on('start',()=>this.confirmStart());this.ui.on('continue',()=>this.continue());this.ui.on('settings',()=>this.showSettings(()=>this.menu()));this.ui.on('exit',()=>this.exit());}
 confirmStart(){if(this.saves.load()){this.ui.show(`<h2>覆盖现有游戏进度？</h2>${button('overwrite','开始新游戏')}${button('cancel','返回')}`);this.ui.on('overwrite',()=>this.start());this.ui.on('cancel',()=>this.menu());}else this.start();}
 start(){this.saves.clear();this.state=newProgress();this.session=true;this.menuVisible=false;this.paused=false;this.gate.reasons.clear();this.gate.mode='none';$('#hud').hidden=false;this.dashboard.reset();this.load('rental');this.screenCamera();this.requestPointer();this.story.begin();}
 continue(){const data=this.saves.load();const raised=!!data?.dayData?.cameraRaised;if(!data){this.menu();return;}this.state=data;this.session=true;this.menuVisible=false;this.paused=false;this.gate.reasons.clear();this.ui.hide();$('#hud').hidden=false;this.load(data.scene);this.requestPointer();
 switch(data.checkpoint){case 'seated':this.camera.position.set(...this.world.seated);this.camera.lookAt(this.world.screen.position);this.player.sync();this.story.seated();break;case 'phone_done':this.state.stage='phone_done';this.gate.mode='free';this.world.guide('rentalExit');break;case 'exterior_arrival':this.story.team();break;case 'equipped':this.state.stage='equipped';this.gate.mode='free';this.world.guide('houseEntrance');break;case 'day1':case 'day1_finished':this.day.begin({resume:true,raised});break;case 'day1_outside':case 'day1_reviewed':case 'day1_complete':this.day.resumeOutside(data.checkpoint);break;}
 }
 pause(note='暂停'){if(!this.session||this.input.capture||this.paused)return;this.paused=true;this.gate.lock('pause');this.input.keys.clear();this.audio.pause();this.releasePointer();this.showPause(note);}
 showPause(note='暂停'){this.ui.show(`<h2>${note}</h2>${button('resume','继续游戏')}${button('settings','设置')}${button('menu','返回主菜单')}${button('exit','退出游戏')}`);this.ui.on('resume',()=>{this.paused=false;this.gate.unlock('pause');if(this.gate.reasons.has('reading')){const id=this.readingId;this.gate.unlock('reading');this.interaction.document(id);}else this.ui.hide();if(!this.gate.reasons.has("reading"))this.requestPointer();this.audio.resume();});this.ui.on('settings',()=>this.showSettings(()=>this.showPause()));this.ui.on('menu',()=>this.menu());this.ui.on('exit',()=>this.exit());}
 showSettings(back){this.gate.lock('settings');this.releasePointer();const s=this.settings.value;this.ui.show(`<h2>设置</h2><label>总音量 <input id="volume" type="range" min="0" max="1" step=".01" value="${s.volume}"></label><label>鼠标灵敏度 <input id="sensitivity" type="range" min=".2" max="3" step=".1" value="${s.sensitivity}"></label><label>屏幕亮度 <input id="brightness" type="range" min=".5" max="1.8" step=".05" value="${s.brightness}"></label><label class="check"><input id="reduced" type="checkbox" ${s.reducedEffects?'checked':''}> 减弱闪烁与视觉特效</label><div class="binding"><span>举起／放下摄像机</span>${button('bind-camera',bindingName(s.camera))}</div><div class="binding"><span>手电筒开／关</span>${button('bind-flashlight',bindingName(s.flashlight))}</div><div class="binding"><span>交互</span>${button('bind-interact',bindingName(s.interact))}</div><p id="binding-hint" aria-live="polite"></p>${button('defaults','恢复默认设置')}${button('back','返回')}`,'settings');
 for(const key of ['volume','sensitivity','brightness'])$('#'+key).oninput=e=>{this.settings.set(key,+e.target.value);this.applySettings();if(key==='volume'){this.audio.start();this.audio.play('notification');}};$('#reduced').onchange=e=>{this.settings.set('reducedEffects',e.target.checked);this.applySettings();};
 for(const action of BINDING_ACTIONS)this.ui.on('bind-'+action,()=>{if(this.input.capture)return;const el=$('#bind-'+action);el.textContent='替换为……';$('#binding-hint').textContent='按下新的按键，Esc 取消';this.input.beginBinding(action,(code,hint)=>{if(!this.input.capture)el.textContent=bindingName(this.settings.value[action]);$('#binding-hint').textContent=hint;});});
 this.ui.on('defaults',()=>{this.input.capture=null;this.settings.reset();this.applySettings();this.showSettings(back);});this.ui.on('back',()=>{this.input.capture=null;this.gate.unlock('settings');back();});
 }
 exit(){this.session=false;this.timeline.cancel();this.gate.lock('exit');this.releasePointer();this.audio.stop();$('#hud').hidden=true;$('#held-phone').hidden=true;$('#gear').hidden=true;$('#fade').style.opacity=0;this.ui.show(`<h2>已退出游戏</h2><p>现在可以关闭此标签页。</p>${button('back-menu','返回主菜单')}`);this.ui.on('back-menu',()=>this.menu());}
 setCameraMode(raised){this.recording=raised;this.cameraView=raised;this.cameraRig.set(raised);if(this.state?.dayData)this.state.dayData.cameraRaised=raised;} action(code){
 if(!this.session||!this.gate.act)return;
 if(code===this.settings.value.interact)this.interaction.use();
 const inside=this.state.scene==='house'&&['day1','day1_finished'].includes(this.state.stage)&&this.state.equipment.includes('camera');
 if(code===this.settings.value.camera){if(inside){const raised=!this.recording;this.setCameraMode(raised,raised);}else if(this.state.scene!=='house')this.ui.speak('我现在还没拿到设备',3);}
 
 if(code===this.settings.value.flashlight&&this.state.equipment.includes('flashlight'))this.flashlightOn=!this.flashlightOn;
 } frame(now){requestAnimationFrame(t=>this.frame(t));const realDt=Math.max(0,(now-this.last)/1000),dt=Math.min(realDt,.1);this.last=now;const active=this.session&&!this.paused&&!document.hidden&&!this.gate.reasons.has('settings');if(active){this.time+=dt;this.timeline.update(dt);if(this.gate.move)this.player.update(dt,this.world,this.input.keys);this.world.update?.(dt,this.camera.position,this.time);this.cameraRig.update(dt);this.day.update(realDt);
 if(this.state.stage==='rental_free'){this.state.phoneElapsed+=dt;if(this.state.phoneElapsed>=PROLOGUE.timing.phoneDelay)this.story.ring();}if(this.state.phoneRinging){this.ringClock+=dt;if(this.ringClock>4){this.audio.play('ring');this.ringClock=0;}}
 if(this.gate.act){if(this.state.stage==='seated_ready')this.ui.prompt('离开椅子',this.settings.value);else{const target=this.gate.move?this.player.target(this.world):null;const id=target?.userData.id;const available=(id!=='returnEquipment'||this.state.stage==='day1_outside')&&(id!=='houseEntrance'||this.state.stage==='equipped');this.ui.prompt(available?(target?.userData.label||''):'',this.settings.value);}}else this.ui.prompt('',this.settings.value);
 }else if(!this.session){this.dashboard.update(dt);}
 this.ui.update(realDt,active);this.flashlight.visible=this.flashlightOn&&this.state?.equipment.includes('flashlight');$('#rec').textContent=this.recording?'● REC':'';$('#viewfinder span').textContent=`${bindingName(this.settings.value.camera)} — 返回肉眼视角`;this.renderer.render(this.world.scene,this.camera);}
}
const game=new Game();if(new URLSearchParams(location.search).has('debug'))window.__game=game;












