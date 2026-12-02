import {RunRecord} from './core/run-record.js';
import {EndingPresentation} from './story/endings.js';
import {DeathPresentation} from './story/death.js';
import {ViewmodelSystem} from './player/viewmodel/system.js';
import './style.css';
import {VisualEffects} from './ui/visual-effects.js';
import {applyTypography} from './ui/typography.js';
import {SurvivalSystem} from './survival/system.js';
import * as THREE from 'three';
import {Player} from './player/player.js';
import {NightVision} from './player/night-vision.js';
import {CameraRig} from './player/camera-rig.js';
import {AudioSystem} from './audio/audio.js';
import {Settings,bindingName,BINDING_ACTIONS,CROSSHAIR_COLORS} from './core/settings.js';
import {mountBackpack,setBackpackOpen} from './ui/backpack.js';
import {SaveSystem} from './core/save.js';
import {AutosaveClock,SaveSafety,stableProgress} from './core/autosave.js';
import {checkpointDefinition} from './core/checkpoints.js';
import {CONFIG} from './config.js';
import {ControlGate,Timeline} from './core/control.js';
import {Input} from './core/input.js';
import {Dashboard} from './ui/dashboard.js';
import {UI,$,button} from './ui/ui.js';
import {createPrologueWorld} from './scenes/prologue-world.js';
import {StoryController} from './story/controller.js';
import {InteractionSystem} from './interaction/interaction.js';
import {HouseStory} from './story/house-controller.js';
import {newProgress,PROLOGUE} from './story/config.js';
class Game {
 constructor(){
 this.canvas=$('#game');this.ui=new UI();this.settings=new Settings();this.saves=new SaveSystem();this.autosave=new AutosaveClock();this.saveSafety=new SaveSafety();this.dead=false;this.runRecord=new RunRecord();this.gate=new ControlGate();this.timeline=new Timeline();this.audio=new AudioSystem();this.dashboard=new Dashboard();this.camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.05,120);this.player=new Player(this.camera);this.cameraRig=new CameraRig(this.camera,{managedBody:true});this.story=new StoryController(this);this.houseStory=new HouseStory(this);this.interaction=new InteractionSystem(this);this.survival=new SurvivalSystem(this);this.state=null;this.session=false;this.paused=false;this.recording=false;this.cameraView=false;this.recordingTime=0;this.menuVisible=true;this.ringClock=0;this.time=0;
 try{this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true});}catch{this.ui.show('<h2>需要支持 WebGL 的浏览器</h2>');return;}
 this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;
 this.nightVision=new NightVision(this.renderer);this.viewmodels=new ViewmodelSystem(this);this.deathPresentation=new DeathPresentation(this);this.endings=new EndingPresentation(this);this.visuals=new VisualEffects(this);

 this.input=new Input(this.canvas,this.settings,{action:code=>this.action(code),pause:()=>{if(this.gripEditor&&!this.gripEditor.panel.hidden)this.gripEditor.close();else if(this.gate.reasons.has('backpack')&&!this.paused)this.closeBackpack();else if(this.gate.reasons.has('reading')&&!this.paused)this.interaction.closeDocument();else this.pause();},look:(x,y)=>{if(this.survival.hidden&&this.gate.reasons.has('closet')){this.survival.space.look(x,y,this.settings.value.sensitivity);return;}if(this.gate.look){this.player.look(x,y,this.settings.value.sensitivity);this.viewmodels.onLook(x,y);}}});

 document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===this.canvas){if(!this.session||this.paused||document.hidden||this.menuVisible)this.releasePointer();}else if(this.session&&this.gate.look&&!this.menuVisible)this.pause();});
 window.addEventListener('blur',()=>{this.releasePointer();if(this.session)this.pause();});window.addEventListener('pagehide',()=>{this.story.persistSeatedPresentation();this.releasePointer();});document.addEventListener('visibilitychange',()=>{if(document.hidden){this.releasePointer();if(this.session)this.pause();}});window.addEventListener('resize',()=>this.resize());
 mountBackpack($('#backpack'));this.resize();this.applySettings();this.menu();this.audio.prepare();const armAudio=()=>{this.audio.start();this.audio.sync(this);};window.addEventListener('pointerdown',armAudio,{once:true});window.addEventListener('keydown',armAudio,{once:true});this.last=performance.now();requestAnimationFrame(t=>this.frame(t));
 }
 applySettings(){this.audio.setVolume(this.settings.value.volume);this.dashboard.reducedEffects=this.settings.value.reducedEffects;this.dashboard.draw();this.canvas.style.filter=`brightness(${this.settings.value.brightness}) saturate(var(--scene-saturation,1)) contrast(var(--scene-contrast,1))`;document.body.classList.toggle('reduce-effects',this.settings.value.reducedEffects);const crosshair=$('#crosshair');if(crosshair){crosshair.hidden=!this.settings.value.crosshair;crosshair.style.color=CROSSHAIR_COLORS[this.settings.value.crosshairColor]||CROSSHAIR_COLORS.white;}}
 load(kind){this.gripEditor?.close({pointer:false});this.survival.clear();this.viewmodels.reset();document.querySelector('#held-phone').classList.remove('house-chat');this.interaction.cancelInspection();this.audio.stopSfx();if(this.world){this.world.scene.remove(this.camera);this.world.dispose();}this.world=createPrologueWorld(kind,this.dashboard,{legacy:new URLSearchParams(location.search).get('apartment')==='legacy'});this.interaction.bindWorld(this.world);this.world.scene.add(this.camera);this.player.reset(this.world.spawn);if(this.state)this.state.scene=kind;this.setCameraMode(false,false);this.cameraRig.set(false,{instant:true});this.ui.clear();this.watchAssets(this.world);this.audio.sync(this);}
 resize(){this.renderer.setSize(innerWidth,innerHeight);this.nightVision.resize(innerWidth,innerHeight);this.viewmodels.resize(innerWidth,innerHeight);this.camera.aspect=innerWidth/innerHeight;this.camera.updateProjectionMatrix();if(this.menuVisible&&this.world?.kind==='rental')this.screenCamera();}
 screenCamera(){const s=this.world.screen,d=Math.min(s.height/2/Math.tan(Math.PI/6),s.width/2/(this.camera.aspect*Math.tan(Math.PI/6)));this.camera.position.copy(s.position).addScaledVector(s.normal||new THREE.Vector3(0,0,1),d*.995);this.camera.lookAt(s.position);this.player.sync();}
 releasePointer(){if(document.pointerLockElement)document.exitPointerLock();}
 requestPointer(){this.last=performance.now();this.canvas.focus({preventScroll:true});this.audio.start();this.audio.sync(this);if(document.pointerLockElement===this.canvas)return;try{const p=this.canvas.requestPointerLock?.();p?.catch(()=>{if(this.session&&!this.paused)this.pause('点击继续以启用鼠标视角');});}catch{this.pause('点击继续以启用鼠标视角');}}
 mark(id){if(!this.state.storyEvents.includes(id))this.state.storyEvents.push(id);}
 isSafePose(position=this.camera.position,stage=this.state?.stage){
 if(['seated','seated_ready'].includes(stage))return true;
 const feet=position.y-(position===this.camera.position?this.player.eyeHeight:CONFIG.eyeHeight),h=this.world.groundHeight?.(position.x,position.z,feet);
 return h!==null&&(h===undefined||Math.abs(h-feet)<.3)&&!this.world.blocked?.(position.x,position.z,feet,CONFIG.radius)&&!this.player.blocked(position.x,position.z,this.world.getColliders?.()||this.world.walls,feet);
 }
 canAutosave(){return !this.previewMode&&!!this.state&&stableProgress(this.state)&&!this.paused&&!this.menuVisible&&!document.hidden&&!this.dead&&this.saveSafety.safe&&!this.viewmodels.busy&&this.state.playerState?.health!==0&&!this.timeline.running&&!this.gate.reasons.size&&this.world.assetStatus!=='loading'&&this.world.assetStatus!=='error'&&this.isSafePose();}
 checkpoint(id,onSaved){const definition=checkpointDefinition(id);if(!definition)throw Error('未知检查点：'+id);this.mark('checkpoint:'+definition.id);return this.save(definition.key,{reason:'checkpoint',critical:true,onSaved});}
 save(checkpoint=this.state?.checkpoint,options={}){
 if(this.previewMode||!this.state||this.dead||this.saveSafety.terminal)return false;
 if(options.critical||!this.state.checkpoint)this.state.checkpoint=checkpoint;
 this.autosave.request(this.state.checkpoint,options);return this.flushSave();
 }
 flushSave(){return this.autosave.flush(this.canAutosave(),request=>this.writeSave(request));}
 writeSave(request,{presentation=false}={}){
 if(this.previewMode)return false;
 const presentationSafe=presentation&&this.story.canResumeSeated&&this.session&&!this.menuVisible&&!this.dead&&this.saveSafety.safe&&this.world.assetStatus==='ready'&&[...this.gate.reasons].every(r=>['pause','settings'].includes(r));if(!this.canAutosave()&&!presentationSafe)return false;
 this.survival.captureThreats();const snapshot=structuredClone(this.state);delete snapshot.resume;delete snapshot.saveMeta;
 const stableStage=presentationSafe?(this.state.prologueIntro?.step>=6?'seated_ready':'seated'):this.state.stage;snapshot.stage=stableStage;const scene=this.state.scene,house=this.state.house;
 const objective=scene==='house'?(house?.phase2Started?'investigate_basement':house?.chatCompleted?'investigate_ground_light':'explore_house'):scene==='exterior'?(this.state.stage==='equipped'?'enter_house':'meet_team'):this.state.stage==='phone_done'?'leave_apartment':'check_phone';
 snapshot.objective={...snapshot.objective,id:objective};this.state.objective=snapshot.objective;
 if(scene==='house')snapshot.phone={signal:this.houseStory.phone.online,messages:structuredClone(this.houseStory.phone.messages)};
 snapshot.resume={stage:stableStage,position:[this.camera.position.x,this.camera.position.y+CONFIG.eyeHeight-this.player.eyeHeight,this.camera.position.z],yaw:this.player.yaw,pitch:this.player.pitch,world:this.world.assetMode||this.world.kind,devices:{cameraView:this.cameraView,recordingTime:this.recordingTime},doors:(this.world.doors||[]).map(d=>({id:d.id,angle:d.angle,target:d.target}))};
 const saved=this.saves.save(snapshot,this.state.checkpoint,request);
 if(saved){this.lastSave=this.saves.load()?.saveMeta;this.saveFailureShown=false;this.ui.saved();}else if(!this.saveFailureShown){this.saveFailureShown=true;this.ui.speak('自动保存失败：此前有效存档已保留，稍后重试。',5);}return saved;
 }
 restoreResume(data){const r=data.resume;if(!r||r.world!==(this.world.assetMode||this.world.kind))return false;
 for(const d of this.world.doors||[]){const saved=r.doors.find(v=>v.id===d.id);if(!saved)continue;d.angle=saved.angle;d.target=saved.target;d.pivot.rotation.y=d.base+d.angle;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);}
 const [x,y,z]=r.position,feet=y-CONFIG.eyeHeight,h=this.world.groundHeight?.(x,z,feet);
 const seated=['seated','seated_ready'].includes(r.stage);const safe=seated||(h!==null&&(h===undefined||Math.abs(h-feet)<.3)&&!this.world.blocked?.(x,z,feet,CONFIG.radius)&&!this.player.blocked(x,z,this.world.getColliders(),feet));if(!safe)return false;
 if(seated)this.camera.position.set(...this.world.seated);else if(safe)this.camera.position.set(x,y,z);
 if(seated&&this.camera.position.distanceTo(new THREE.Vector3(x,y,z))>.25){this.camera.lookAt(this.world.screen.position);this.player.sync();}else this.player.orient(r.yaw,r.pitch);this.state.stage=r.stage;if(this.state.scene==='house'&&r.devices){this.setCameraMode(r.devices.cameraView===true);this.recordingTime=Number.isFinite(r.devices.recordingTime)?Math.max(0,r.devices.recordingTime):0;}this.gate.mode=seated?'seated':'free';
 if(this.state.scene==='rental'){if(seated)this.story.restoreSeatedDashboard();else{this.dashboard.chatOpen=true;this.dashboard.notification=false;this.dashboard.messages=[...PROLOGUE.teamMessages];this.dashboard.draw();}this.world.guide(r.stage==='phone_done'?'rentalExit':this.state.phoneRinging?'phone':null);}
 else if(r.stage==='equipped')this.world.guide('houseEntrance');
 return true;}

 watchAssets(world){if(!world.ready)return;this.gate.lock('assets');world.ready.then(()=>{if(this.world!==world)return;if(world.assetStatus==='error'){this.ui.show(`<h2>场景资源加载失败</h2><p>请检查本地模型文件后刷新重试。</p><p>${world.assetError.replace(/[<>&]/g,'')}</p>`);return;}this.gate.unlock('assets');this.interaction.highlight.bind(world);if(this.debugScene)world.setDebug?.(true);for(const id of ['start','continue']){const el=document.querySelector('#'+id);if(el)el.disabled=id==='continue'&&!this.saves.load();}document.querySelector('#asset-loading')?.remove();this.flushSave();});}
 menu(){this.endings?.clear();this.previewMode=false;this.deathPresentation?.clear();this.story.persistSeatedPresentation();this.gripEditor?.close({pointer:false});this.autosave.reset();this.session=false;this.paused=false;this.menuVisible=true;document.querySelector('#combat-hud').hidden=true;document.querySelector('#house-objective').hidden=true;this.ui.saveRemaining=0;document.querySelector("#save-icon").hidden=true;this.timeline.cancel();this.input.keys.clear();this.input.capture=null;this.gate.reasons.clear();this.gate.mode='none';this.releasePointer();this.audio.stopSfx();this.audio.pursuitKnown=null;this.state=null;$('#hud').hidden=true;$('#held-phone').hidden=true;$('#gear').hidden=true;setBackpackOpen($('#backpack'),false);$('#fade').style.opacity=0;$('#fade span').textContent='';this.dashboard.reset();this.load('rental');this.screenCamera();this.ui.show(`<h1 data-text="节目效果">节目效果</h1><div class="english">FOR CONTENT</div><nav>${button('start','开始游戏')}${button('continue','继续游戏',!this.saves.load())}${button('settings','设置')}${button('exit','退出游戏')}</nav>`,'main-menu');if(this.world.assetStatus==='loading'){document.querySelector('#start').disabled=true;document.querySelector('#continue').disabled=true;this.ui.panel.insertAdjacentHTML('beforeend','<p id="asset-loading" role="status">正在加载公寓与交互道具……</p>');}this.ui.on('start',()=>this.confirmStart());this.ui.on('continue',()=>this.continue());this.ui.on('settings',()=>this.showSettings(()=>this.menu()));this.ui.on('exit',()=>this.exit());this.audio.sync(this);}
 confirmStart(){if(this.saves.load()){this.ui.show(`<h2>覆盖现有游戏进度？</h2>${button('overwrite','开始新游戏')}${button('cancel','返回')}`);this.ui.on('overwrite',()=>this.start());this.ui.on('cancel',()=>this.menu());}else this.start();}
 start(){this.autosave.reset();this.saveSafety.reset();this.dead=false;if(!this.saves.clear()){this.ui.speak('无法清除旧进度，请检查本地存储权限。',5);return;}this.previewMode=false;this.state=newProgress();this.state.runId=this.runRecord.begin().id;this.session=true;this.menuVisible=false;this.paused=false;this.gate.reasons.clear();this.gate.mode='none';$('#hud').hidden=false;this.requestPointer();this.story.begin();}
 restoreCheckpoint(data){
 const key=data.checkpoint;this.input.keys.clear();this.gate.reasons.clear();
 if(data.scene==='rental'&&data.computerSeat){this.state.stage='seated_ready';this.camera.position.set(...this.world.seated);this.camera.lookAt(this.world.screen.position);this.player.sync();this.gate.mode='seated';this.story.restoreSeatedDashboard();return;}
 if(key==='seated'&&!data.storyEvents.includes('stood')){this.camera.position.set(...this.world.seated);this.camera.lookAt(this.world.screen.position);this.player.sync();this.story.seated();return;}
 if(key==='stood'||key==='seated'){this.state.stage='rental_free';this.gate.mode='free';this.camera.position.set(...(this.world.stand||this.world.spawn));this.dashboard.messages=[...PROLOGUE.teamMessages];this.dashboard.chatOpen=true;this.dashboard.draw();this.world.guide(data.phoneRinging?'phone':null);return;}
 if(key==='phone_done'){this.state.stage='phone_done';this.gate.mode='free';this.world.guide('rentalExit');return;}
 if(key==='exterior_arrival'){this.state.stage='exterior_arrival';this.story.team();return;}
 if(key==='equipped'){this.state.stage='equipped';this.gate.mode='free';this.world.guide('houseEntrance');return;}
 this.state.stage='house_entered';this.gate.mode='free';this.houseStory.enter();
 }
 async continue(){
 this.endings.clear();this.previewMode=false;this.deathPresentation.clear();
 this.autosave.reset();this.saveSafety.reset();this.dead=false;this.timeline.cancel();const candidates=this.saves.loadCandidates();if(!candidates.length){this.menu();return false;}
 this.session=true;this.menuVisible=false;this.paused=false;this.gate.reasons.clear();this.ui.hide();$('#hud').hidden=false;$('#fade').style.opacity=0;$('#held-phone').hidden=true;setBackpackOpen($('#backpack'),false);
 for(let i=0;i<candidates.length;i++){
 const data=candidates[i];this.state=data;this.state.runId=this.runRecord.ensure(data.runId).id;this.load(data.scene);const world=this.world;if(world.ready)await world.ready;if(this.world!==world||!this.session)return false;if(world.assetStatus==='error')continue;
 const hasCompatibleResume=data.resume?.world===(world.assetMode||world.kind);const restored=this.restoreResume(data);
 if(hasCompatibleResume&&!restored&&i+1<candidates.length)continue;
 if(!restored){for(const d of world.doors||[]){d.angle=0;d.target=0;d.pivot.rotation.y=d.base;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);}this.player.reset(world.spawn);this.restoreCheckpoint(data);}
 else if(data.scene==='house')this.houseStory.enter();else if(data.stage==='exterior_arrival')this.story.team();else if(data.stage==='seated')this.story.seated();
 this.lastSave=data.saveMeta;if(data.saveMeta?.source==='checkpoint-backup')this.ui.speak('已从最近的剧情检查点恢复。',4);
 this.requestPointer();return true;
 }
 this.session=false;this.gate.mode='none';this.ui.show('<h2>暂时无法恢复存档</h2><p>场景资源未能加载，游戏进度仍保留。</p>'+button('recover-menu','返回主菜单'));this.ui.on('recover-menu',()=>this.menu());return false;
 }
 async previewEnding(kind){if(this.endings.active)return false;this.previewMode=true;this.autosave.reset();this.saveSafety.reset();this.dead=false;this.timeline.cancel();this.gate.reasons.clear();this.state=newProgress();this.state.stage='house_entered';this.state.checkpoint='house_entered';this.session=true;this.menuVisible=false;this.paused=false;this.ui.hide();this.load('house');await this.world.ready;if(this.world.assetStatus!=='ready')return false;this.gate.mode='free';if(kind==='lost')this.houseStory.enablePhase2();return this.endings.start(kind,{preview:true,source:kind==='lost'?'keeper:preview':null});}
 setSaveDanger(reason,active=true){this.saveSafety.set(reason,active);if(this.saveSafety.terminal)this.autosave.reset();else if(!active)this.flushSave();}
 beginDeath(){this.survival.space.cancelGrab(true);this.dead=true;this.setSaveDanger('death',true);this.survival.cancelHeal();this.viewmodels.die();this.timeline.cancel();this.gate.lock('death');this.input.keys.clear();this.releasePointer();$('#held-phone').hidden=true;setBackpackOpen($('#backpack'),false);}
 showDeathEnding(source=null){if(this.dead)return;const record=this.previewMode?{deaths:0}:this.runRecord.death(this.state.runId);this.state.runId=record.id||this.state.runId;if(this.runRecord.failed)this.ui.speak('死亡次数无法写入本地存储，请检查浏览器存储权限。',5);if(record.deaths>=25){this.endings.start('lost',{source});return;}this.beginDeath();this.paused=false;this.setCameraMode(false);this.deathPresentation.start();}
 showDeathChoices(){this.ui.show('<h2>这是一场拍摄事故</h2><p>我们的主播因为个人原因在拍摄时没有遵循安全法则，下一个视频大概要下个月再和大家见面。</p>'+button('retry','再次尝试')+button('death-menu','回到主菜单'));this.ui.on('retry',()=>this.continue());this.ui.on('death-menu',()=>this.endRun());}
 endRun(){if(this.previewMode){this.menu();return true;}if(!this.saves.clear()){this.ui.speak('清除进度失败，请检查本地存储权限。',5);return false;}this.autosave.reset();this.saveSafety.reset();this.dead=false;this.menu();return true;}
 pause(note='暂停'){if(this.dead||this.saveSafety.terminal)return;this.releasePointer();if(!this.session||this.input.capture||this.paused)return;if(this.gate.reasons.has('backpack'))this.closeBackpack();this.paused=true;this.gate.lock('pause');this.input.keys.clear();this.audio.pause();this.releasePointer();this.showPause(note);}
 showPause(note='暂停'){this.ui.show(`<h2>${note}</h2>${button('resume','继续游戏')}${button('settings','设置')}${button('menu','返回主菜单')}${button('exit','退出游戏')}`);this.ui.on('resume',()=>{this.paused=false;this.gate.unlock('pause');if(this.gate.reasons.has('reading')){this.interaction.resumeDocument();}else this.ui.hide();if(!this.gate.reasons.has("reading"))this.requestPointer();this.audio.resume();});this.ui.on('settings',()=>this.showSettings(()=>this.showPause()));this.ui.on('menu',()=>this.menu());this.ui.on('exit',()=>this.exit());}
 showSettings(back){this.gate.lock('settings');this.releasePointer();const s=this.settings.value;this.ui.show(`<h2>设置</h2><label>总音量 <input id="volume" type="range" min="0" max="1" step=".01" value="${s.volume}"></label><label>鼠标灵敏度 <input id="sensitivity" type="range" min=".2" max="3" step=".1" value="${s.sensitivity}"></label><label>屏幕亮度 <input id="brightness" type="range" min=".5" max="1.8" step=".05" value="${s.brightness}"></label><label class="check"><input id="reduced" type="checkbox" ${s.reducedEffects?'checked':''}> 减弱闪烁与视觉特效</label><label class="check"><input id="toggle-crosshair" type="checkbox" ${s.crosshair?'checked':''}> 显示准心</label><div class="crosshair-colors" role="group" aria-label="准心颜色"><label class="swatch" data-color="red"><input type="radio" name="crosshair-color" value="red" ${s.crosshairColor==='red'?'checked':''}><span class="swatch-dot"></span><span class="swatch-name">红</span></label><label class="swatch" data-color="yellow"><input type="radio" name="crosshair-color" value="yellow" ${s.crosshairColor==='yellow'?'checked':''}><span class="swatch-dot"></span><span class="swatch-name">黄</span></label><label class="swatch" data-color="green"><input type="radio" name="crosshair-color" value="green" ${s.crosshairColor==='green'?'checked':''}><span class="swatch-dot"></span><span class="swatch-name">绿</span></label><label class="swatch" data-color="white"><input type="radio" name="crosshair-color" value="white" ${s.crosshairColor==='white'?'checked':''}><span class="swatch-dot"></span><span class="swatch-name">白</span></label></div><div class="binding"><span>举起／放下摄像机</span>${button('bind-camera',bindingName(s.camera))}</div><div class="binding"><span>交互</span>${button('bind-interact',bindingName(s.interact))}</div><div class="binding"><span>背包</span>${button('bind-backpack',bindingName(s.backpack))}</div><div class="binding"><span>使用急救包</span>${button('bind-heal',bindingName(s.heal))}</div><div class="binding"><span>换弹</span>${button('bind-reload',bindingName(s.reload))}</div><div class="binding"><span>攻击</span>${button('bind-attack',bindingName(s.attack))}</div><div class="binding"><span>奔跑（第二阶段）</span>${button('bind-sprint',bindingName(s.sprint))}</div><div class="binding"><span>蹲下／站起（切换）</span>${button('bind-crouch',bindingName(s.crouch))}</div><p id="binding-hint" aria-live="polite"></p>${button('defaults','恢复默认设置')}${button('back','返回')}`,'settings');
 for(const key of ['volume','sensitivity','brightness'])$('#'+key).oninput=e=>{this.settings.set(key,+e.target.value);this.applySettings();if(key==='volume'){this.audio.start();this.audio.play('notification');}};$('#reduced').onchange=e=>{this.settings.set('reducedEffects',e.target.checked);this.applySettings();};$('#toggle-crosshair').onchange=e=>{this.settings.set('crosshair',e.target.checked);this.applySettings();};for(const el of document.querySelectorAll('input[name="crosshair-color"]'))el.onchange=e=>{this.settings.set('crosshairColor',e.target.value);this.applySettings();};
 for(const action of BINDING_ACTIONS)this.ui.on('bind-'+action,()=>{if(this.input.capture)return;const el=$('#bind-'+action);el.textContent='替换为……';$('#binding-hint').textContent='按下新的按键，Esc 取消';this.input.beginBinding(action,(code,hint)=>{if(!this.input.capture)el.textContent=bindingName(this.settings.value[action]);$('#binding-hint').textContent=hint;});});
 this.ui.on('defaults',()=>{this.input.capture=null;this.settings.reset();this.applySettings();this.showSettings(back);});this.ui.on('back',()=>{this.input.capture=null;this.gate.unlock('settings');back();});
 }
 exit(){this.setCameraMode(false);this.cameraRig.set(false,{instant:true});this.interaction.cancelInspection();this.session=false;this.timeline.cancel();this.gate.lock('exit');this.releasePointer();this.audio.stop();$('#hud').hidden=true;$('#held-phone').hidden=true;$('#gear').hidden=true;setBackpackOpen($('#backpack'),false);$('#fade').style.opacity=0;this.ui.show(`<h2>已退出游戏</h2><p>现在可以关闭此标签页。</p>${button('back-menu','返回主菜单')}`);this.ui.on('back-menu',()=>this.menu());}
 setCameraMode(raised){if(raised&&!this.recording)this.recordingTime=0;this.recording=raised;this.cameraView=raised;this.cameraRig.set(raised);}
 unnecessaryAction(){if(this.time<(this.unnecessaryUntil||0))return;this.unnecessaryUntil=this.time+3;this.ui.speak('现在没必要这么做',3);}
 reload(){if(!this.session||this.paused||this.menuVisible||this.input.capture||!this.gate.act)return;if(!this.houseStory.phase2){this.unnecessaryAction();return;}window.dispatchEvent(new CustomEvent('player:reload-request',{detail:{weapon:this.state.playerState?.weapon,ammo:this.state.playerState?.ammo}}));this.survival.reload();}
 toggleBackpack(){if(!this.session||this.paused||this.menuVisible||this.input.capture)return;if(this.gate.reasons.has('backpack')){this.closeBackpack();return;}if(!this.houseStory.phase2)return;if(this.gate.reasons.size)return;this.openBackpack();}
 openBackpack(){if(!this.houseStory.phase2||this.dead)return;this.survival.hud();this.gate.lock('backpack');this.input.keys.clear();this.releasePointer();setBackpackOpen($('#backpack'),true);}
 closeBackpack({pointer=true}={}){setBackpackOpen($('#backpack'),false);this.gate.unlock('backpack');if(pointer&&this.session&&!this.paused&&!this.menuVisible&&!this.gate.reasons.size)this.requestPointer();}
 action(code){
 if(!this.session)return;
 if(code===this.settings.value.backpack){this.toggleBackpack();return;}if(code===this.settings.value.heal){this.survival.tryHeal();return;}if(code===this.settings.value.reload){this.reload();return;}
 if(this.dead)return;if(code===this.settings.value.interact&&this.survival.hidden){this.survival.space.exitCloset();return;}if(!this.gate.act)return;
 if(code===this.settings.value.crouch){if(this.gate.move)this.player.toggleCrouch();return;}
 if(code===this.settings.value.attack){this.survival.attack();return;}
 if(code===this.settings.value.interact){if(this.houseStory.notification){this.houseStory.chat();return;}this.interaction.use();}
 const inside=this.state.scene==='house'&&this.state.stage==='house_entered'&&this.state.equipment.includes('camera');
 if(code===this.settings.value.camera){if(inside){if(this.viewmodels.gameplayBusy)return;const raised=!this.recording;this.setCameraMode(raised,raised);}else this.ui.speak('现在还没必要开始拍摄',3);}
 

 } frame(now){requestAnimationFrame(t=>this.frame(t));const realDt=Math.max(0,(now-this.last)/1000),dt=Math.min(realDt,.1);this.last=now;const active=this.session&&!this.paused&&!document.hidden&&!this.gate.reasons.has('settings');if(active){this.player.hurtTime=Math.max(0,(this.player.hurtTime||0)-dt);this.interaction.update(dt);const policy=this.interaction.inspection.policy;if(!policy.pauseScene)this.time+=dt;if(!policy.pauseTimeline)this.timeline.update(dt);if(this.gate.move)this.player.updateStance(dt);this.survival.update(dt);if(this.gate.move){const step=this.player.update(dt,this.world,this.input.keys,this.survival.movementMultiplier||1);if(step){this.audio.playFootstep(step);this.survival.enemies.sound(step);}}if(!policy.pauseScene)this.world.update?.(dt,this.camera.position,this.time,{eyeHeight:this.player.eyeHeight,canPush:this.gate.move&&!this.survival.hidden});if(!policy.pauseThreats)this.world.updateThreats?.(dt,this.camera.position,this.time);if(this.recording)this.recordingTime+=dt;this.cameraRig.update(dt);this.dashboard.update(dt);if(!this.dead&&!this.gate.reasons.has('assets'))this.houseStory.update(realDt);
 if((this.state.stage==='rental_free'||this.state.computerSeat?.returnStage==='rental_free')&&!policy.pauseStoryTimers){this.state.phoneElapsed+=dt;if(this.state.phoneElapsed>=PROLOGUE.timing.phoneDelay)this.story.ring();}if(this.state.phoneRinging){this.ringClock+=dt;if(this.ringClock>4){this.audio.play('ring');this.ringClock=0;}}
 this.autosave.update(realDt,{active:!this.gate.reasons.has('assets'),safe:this.canAutosave(),terminal:this.dead||this.saveSafety.terminal},request=>this.writeSave(request));
 if(this.gate.act){if(this.state.stage==='seated_ready')this.ui.prompt(this.world.seatLabel||'离开椅子',this.settings.value);else{const target=this.gate.move?this.player.target(this.world):null;const id=target?.userData.id;const available=(id!=='houseEntrance'||this.state.stage==='equipped');this.ui.prompt(this.houseStory.notification?'查看团队消息':available?this.interaction.prompt(target):'',this.settings.value);}}else this.ui.prompt('',this.settings.value);
 }else if(!this.session){this.dashboard.update(dt);}
 this.audio.sync(this);this.visuals.update();this.deathPresentation.update(active?dt:0);this.endings.update(active?dt:0);this.monsterDebug?.update(active?dt:0);this.ui.update(realDt,active);$('#rec').textContent=this.recording?'● REC  '+new Date(this.recordingTime*1000).toISOString().slice(11,19):'';if(import.meta.env.DEV&&new URLSearchParams(location.search).has('debug')){if(!this.debugPanel){this.debugPanel=document.createElement('pre');Object.assign(this.debugPanel.style,{position:'fixed',right:'12px',bottom:'120px',color:'#eaffda',background:'#101820cc',padding:'10px',pointerEvents:'none',zIndex:20});document.body.append(this.debugPanel);window.addEventListener('keydown',e=>{if(e.code==='F3'){e.preventDefault();this.debugScene=!this.debugScene;this.world.setDebug?.(this.debugScene);}});}this.debugPanel.textContent=`F3 碰撞/交互/剧情标记\n${this.world.assetMode||this.world.kind} · ${this.world.assetStatus||'ready'}\nXYZ ${this.camera.position.toArray().map(v=>v.toFixed(2)).join(' / ')}\n房间 ${this.player.area(this.world)}\n剧情 ${this.state?.stage||'menu'} ${this.state?.house?.phase||''}\n探索 ${(this.state?.house?.elapsed||0).toFixed(1)} / 60\n存档 ${this.lastSave?.reason||'-'} ${this.lastSave?.checkpointId||'-'} ${this.lastSave?.checkpointName||''} ${this.lastSave?.savedAt||''}\n等待 ${this.autosave.pending?.reason||'-'} · 安全限制 ${[...this.saveSafety.reasons].join(',')||'-'}`;}this.viewmodels.update(active?realDt:0);this.player.withView(()=>this.viewmodels.renderWorld(()=>this.nightVision.render(this.world.scene,this.camera,this.cameraRig.amount,{brightness:this.settings.value.brightness,reducedEffects:this.settings.value.reducedEffects,viewmodels:this.viewmodels,renderOverlay:renderer=>this.interaction.render(renderer)})),this.session&&this.gate.mode==='free'&&!this.timeline.running&&!this.survival.hidden&&!this.dead);}
}
applyTypography();
const game=new Game();
 if(import.meta.env.DEV&&new URLSearchParams(location.search).has('debug')){
 import('./survival/debug.js').then(({mountMonsterDebug})=>game.monsterDebug=mountMonsterDebug(game));
 import('./scenes/house-editor.js').then(({mountHouseEditor})=>game.houseEditor=mountHouseEditor(game));
 import('./player/viewmodel/grip-editor.js').then(({mountGripEditor})=>game.gripEditor=mountGripEditor(game));
 const panel=document.createElement('aside');panel.id='house-debug';panel.innerHTML='<button data-house="jump">进入凶宅</button><button data-house="reset">重置剧情</button><button data-house="skip">跳过等待</button><button data-house="message">团队消息</button><button data-house="anomaly">异常演出</button><button data-house="phase2">第二阶段</button><span>F4 组件编辑</span>';document.body.append(panel);
 panel.insertAdjacentHTML('beforeend','<button data-house="ending2">预览结局二（不写存档）</button><button data-house="ending3">预览结局三（不写存档）</button>');
 panel.onclick=async e=>{const action=e.target.dataset.house;if(!action)return;const g=game;if(action==='ending2'||action==='ending3'){await g.previewEnding(action==='ending2'?'escape':'lost');return;}if(action==='jump'){g.autosave.reset();g.saveSafety.reset();g.dead=false;g.timeline.cancel();g.gate.reasons.clear();g.state=newProgress();g.state.scene='house';g.state.stage='house_entered';g.state.checkpoint='house_entered';g.state.equipment=['camera','radio'];g.session=true;g.paused=false;g.menuVisible=false;g.ui.hide();document.querySelector('#hud').hidden=false;g.load('house');await g.world.ready;g.gate.mode='free';g.houseStory.enter();g.checkpoint('CP05');return;}if(!g.houseStory.inside||g.world.assetStatus!=='ready'||g.paused)return;if(action==='reset')g.houseStory.reset();else if(g.gate.reasons.size||g.timeline.running)return;else if(action==='skip'||action==='message')g.houseStory.notify();else if(action==='anomaly'){g.houseStory.state.chatCompleted=true;g.houseStory.state.investigationStarted=true;g.houseStory.anomaly();}else if(action==='phase2'){g.houseStory.enablePhase2();g.checkpoint('CP07',()=>g.houseStory.publishPhase2());}};
 }
if(import.meta.env.DEV&&new URLSearchParams(location.search).has('debug'))window.__game=game;















