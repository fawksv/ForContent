const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const output=path.join(os.tmpdir(),'for-content-grip-qa');fs.mkdirSync(output,{recursive:true});
const url=process.env.GAME_URL||'http://127.0.0.1:5178/?debug=1';
(async()=>{const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});try{
 const p=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 await p.goto(url);assert.match(await p.title(),/节目效果/);await p.waitForFunction(()=>window.__game?.world.assetStatus==='ready');
 assert(await p.locator('#start').isVisible());assert.equal(await p.locator('vite-error-overlay').count(),0);
 await p.locator('[data-house=jump]').click();await p.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready');
 await p.evaluate(()=>{const g=window.__game;g.requestPointer=()=>{};for(const [id,item]of [['living-weapon','crowbar'],['dining-weapon','knife'],['basement-weapon','pistol'],['entry-aid','medkit'],['hall-supply','ammo']])g.world.spawnPoints.find(p=>p.id===id).weights=[{item,weight:1}];
  if(g.houseStory.phase2)throw Error('phase one unexpectedly changed');g.houseStory.enablePhase2();
  // This fixture tests grips and compositing after the first encounter. Picking
  // up the basement weapon during that cinematic intentionally clears the held rig.
  g.survival.enemies.data.encounterTriggered=true;g.survival.space.data.basementEncounterCompleted=true;
  g.checkpoint('CP07');window.requestAnimationFrame=()=>0;
  window.__step=t=>{for(let n=0;n<t-1e-8;n+=.01){g.survival.update(.01);g.viewmodels.update(.01);}};
  window.__draw=(mode='normal')=>{g.nightVision.enabled=mode!=='camera';g.setCameraMode(mode!=='normal');g.cameraRig.set(mode!=='normal',{instant:true});g.frame(g.last+16);if(g.debugPanel)g.debugPanel.hidden=true;document.querySelector('#house-debug').hidden=true;};
  g.camera.position.set(10.95,1.65,8.8);g.player.orient(0);
 });
 await p.waitForFunction(()=>['crowbar','knife','pistol'].every(id=>window.__game.viewmodels.assets.get(id)?.userData.loaded));
 for(const [id,point]of [['crowbar','living-weapon'],['knife','dining-weapon'],['pistol','basement-weapon']]){
  console.log('Grip',await p.evaluate(point=>{const g=window.__game,v=g.viewmodels;window.__draw('normal');window.__step(.6);if(!g.survival.pickup(point))throw Error('pickup failed');window.__step(.8);const root=v.current;
   if(!root.userData.handsAttached||root.userData.assetError||root.userData.missingFingerBones.length)throw Error('hand rig incomplete');
   const wrist=root.getObjectByName('J_Right_Hand'),anchor=root.getObjectByName('GripAnchor');root.updateWorldMatrix(true,true);const pos=anchor.worldToLocal(wrist.getWorldPosition(g.camera.position.clone())).toArray();
   const checkSync=()=>{root.updateWorldMatrix(true,true);const next=anchor.worldToLocal(wrist.getWorldPosition(g.camera.position.clone())).toArray();if(next.some((n,i)=>Math.abs(n-pos[i])>1e-6))throw Error('wrist detached');};
   for(const state of ['Idle','Walk','Sprint']){g.input.keys.clear();if(state!=='Idle')g.input.keys.add('KeyW');if(state==='Sprint')g.input.keys.add(g.settings.value.sprint);window.__step(.3);checkSync();}g.input.keys.clear();window.__step(.5);
   let hits=0;const event=()=>hits++;window.addEventListener('survival:attack',event);if(!g.survival.attack())throw Error('attack unavailable');for(let i=0;i<100;i++){window.__step(.01);checkSync();}window.removeEventListener('survival:attack',event);if(hits!==1)throw Error('wrong attack marker count '+hits);
   return {id:v.currentId,wrist:pos,attackHits:hits};
  },point));
  for(const mode of ['normal','camera','night']){await p.evaluate(mode=>window.__draw(mode),mode);await p.screenshot({path:path.join(output,id+'-'+mode+'.png')});}
 }
 // Pixel proof uses a red 3D reference inside the held scene. It must traverse
 // the same sensor as the environment, not a material recolour or DOM filter.
 console.log('Pipeline',await p.evaluate(async()=>{const g=window.__game,v=g.viewmodels;
  const template=v.prepare('camera').getObjectByName('HeldModel').children[0],marker=template.clone();marker.geometry=template.geometry.clone();marker.geometry.scale(.4,.72,.1);marker.material=v.flash.material.clone();marker.material.color.setHex(0xff0000);marker.material.opacity=1;marker.material.transparent=false;marker.position.set(-.18,.05,-.5);v.scene.add(marker);
  const sample=()=>{const q=marker.position.clone().project(v.camera),gl=g.renderer.getContext(),pixel=new Uint8Array(4);gl.readPixels(Math.floor((q.x+1)*gl.drawingBufferWidth/2),Math.floor((q.y+1)*gl.drawingBufferHeight/2),1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);return [...pixel];};
  const style=getComputedStyle(document.querySelector('.weapon-display')).color;
  window.__draw('normal');const normal=sample();if(normal[0]<normal[1]+30)throw Error('reference not red');
  const trace=[],restores=[];for(const [name,pass]of [['world',g.nightVision.worldPass],['held',g.nightVision.layersPass],['sensor',g.nightVision.sensor],['output',g.nightVision.output]]){const old=pass.render;pass.render=function(...args){trace.push(name);return old.apply(this,args);};restores.push(()=>pass.render=old);}
  let heldDraws=0,insideTarget=false;const render=g.renderer.render;g.renderer.render=function(scene,...args){if(scene===v.scene){heldDraws++;insideTarget=!!this.getRenderTarget();}return render.call(this,scene,...args);};
  window.__draw('night');const night=sample();restores.forEach(fn=>fn());g.renderer.render=render;
  if(trace.join(',')!=='world,held,sensor,output'||heldDraws!==1||!insideTarget)throw Error('invalid composition '+trace);
  if(!(night[1]>night[0]&&night[0]>night[2]))throw Error('held scene bypasses sensor '+night);
  window.__draw('normal');const restored=sample();if(restored.some((n,i)=>Math.abs(n-normal[i])>1))throw Error('night vision permanently changed colour');
  const performance={};for(const mode of ['normal','camera','night']){g.renderer.info.autoReset=false;g.renderer.info.reset();window.__draw(mode);performance[mode]={drawCalls:g.renderer.info.render.calls,triangles:g.renderer.info.render.triangles};g.renderer.info.autoReset=true;}window.__draw('normal');if(performance.night.drawCalls!==performance.camera.drawCalls+2)throw Error('unexpected night rendering overhead '+JSON.stringify(performance));
  if(style!==getComputedStyle(document.querySelector('.weapon-display')).color)throw Error('HUD filtered');marker.removeFromParent();marker.geometry.dispose();marker.material.dispose();
  return {normal,night,restored,trace,heldDraws,insideTarget,performance};
 }));
 console.log('Compatibility',await p.evaluate(()=>{const g=window.__game,s=g.survival;window.__draw('normal');window.__step(.5);s.pickup('hall-supply');s.state.data.weapon.loaded=4;s.state.sync();const before=s.state.data.ammo;if(!s.reload())throw Error('reload failed');window.__step(2);if(s.state.data.weapon.loaded!==12||s.state.data.ammo!==before-8)throw Error('reload counts changed');
  if(!s.pickup('entry-aid'))throw Error('aid pickup failed');s.damage(40);window.__step(1);if(!s.tryHeal())throw Error('heal failed');window.__step(2.8);if(s.state.data.health!==100||s.state.medkits.length)throw Error('heal completion changed');
  g.openBackpack();if(!g.gate.reasons.has('backpack'))throw Error('backpack unavailable');g.closeBackpack();g.checkpoint('CP07');if(g.autosave.pending)throw Error('save deferred');return {ammo:s.state.data.ammo,weapon:s.state.data.weapon.id,health:s.state.data.health};
 }));
 // Real editor interactions, including local persistence and visual-only clips.
 await p.evaluate(()=>document.querySelector('#house-debug').hidden=false);await p.locator('#open-grip-editor').click();await p.locator('#grip-editor').waitFor({state:'visible'});await p.keyboard.press('F6');await p.locator('#grip-editor').waitFor({state:'hidden'});await p.locator('#open-grip-editor').click();await p.locator('#grip-editor').waitFor({state:'visible'});
 for(const id of ['crowbar','knife','pistol','camera','phone','flashlight']){await p.locator('#grip-item').selectOption(id);await p.waitForFunction(id=>window.__game.viewmodels.currentId===id&&window.__game.viewmodels.current?.userData.loaded,id);}
 await p.locator('#grip-item').selectOption('crowbar');await p.waitForFunction(()=>window.__game.viewmodels.currentId==='crowbar'&&window.__game.viewmodels.current?.userData.loaded);
 await p.getByLabel('持有物 FOV',{exact:true}).fill('65');await p.waitForFunction(()=>window.__game.viewmodels.camera.fov===65&&window.__game.viewmodels.current?.userData.loaded);
 const saveBefore=await p.evaluate(()=>localStorage.getItem('for-content.progress.v2'));
 await p.locator('#grip-save').click();await p.locator('#grip-vision').selectOption('night');await p.locator('#grip-animation').selectOption('Attack');await p.locator('#grip-play').click();await p.evaluate(()=>window.__step(1));
 assert.equal(await p.evaluate(()=>localStorage.getItem('for-content.progress.v2')),saveBefore);
 await p.locator('#grip-load').click();await p.waitForFunction(()=>document.querySelector('#grip-result').textContent.includes('已读取'));
 const downloadPromise=p.waitForEvent('download');await p.locator('#grip-export').click();const download=await downloadPromise;assert.equal(download.suggestedFilename(),'for-content-grips.json');const imported=await download.path();assert.equal(JSON.parse(fs.readFileSync(imported,'utf8')).presets.crowbar.view.fov,65);await p.locator('#grip-import').setInputFiles(imported);await p.waitForFunction(()=>document.querySelector('#grip-result').textContent.includes('已导入'));
 await p.evaluate(()=>window.__game.frame(window.__game.last+16));await p.screenshot({path:path.join(output,'editor.png')});await p.locator('#grip-close').click();assert(await p.locator('#grip-editor').isHidden());
 await p.reload();await p.waitForFunction(()=>window.__game?.world.assetStatus==='ready');await p.evaluate(async()=>{const g=window.__game;g.requestPointer=()=>{};await g.continue();if(!g.houseStory.phase2||g.state.survival.weapon.id!=='pistol'||g.state.survival.health!==100)throw Error('reload lost progress');});
 assert.equal(await p.locator('vite-error-overlay').count(),0);assert.deepEqual(errors,[]);
 console.log('PASS 9 views, attack synchronization, full-frame sensor pixels, UI, editor/persistence, reload/heal/backpack/save/continue. Screenshots:',output);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exit(1);});







