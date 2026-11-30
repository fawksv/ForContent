const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const output=path.join(os.tmpdir(),'for-content-inspection');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const ready=()=>page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',{timeout:120000});
  const hold=()=>page.waitForFunction(()=>window.__game.interaction.inspector.state==='holding');
  const returned=()=>page.waitForFunction(()=>window.__game.interaction.inspector.state==='idle'&&!window.__game.gate.reasons.has('reading'));
  const shot=name=>page.screenshot({path:path.join(output,name+'.png')});
  const aim=async id=>{
   const ok=await page.evaluate(id=>{
    const g=window.__game,w=g.world,target=w.interactables.find(o=>o.userData.id===id),pos=target.getWorldPosition(g.camera.position.clone());
    for(const r of [1.8,1.3,.8,2.2])for(let a=0;a<48;a++){
     const x=pos.x+Math.cos(a*Math.PI/24)*r,z=pos.z+Math.sin(a*Math.PI/24)*r,h=w.groundHeight(x,z);
     if(h===null||w.blocked(x,z,h,.24)||g.player.blocked(x,z,w.getColliders(),h))continue;
     g.camera.position.set(x,h+1.65,z);g.camera.lookAt(pos);g.player.sync();if(g.player.target(w)?.userData.id===id)return true;
    }return false;
   },id);assert.ok(ok,'supported viewpoint: '+id);await page.waitForTimeout(100);
  };
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');await ready();assert.equal(await page.title(),'节目效果 · FOR CONTENT');assert.ok(await page.locator('#start').isVisible());
  await page.evaluate(async()=>{
   const {newProgress}=await import('/src/story/config.js'),g=window.__game;g.timeline.cancel();g.state=newProgress();g.state.stage='phone_done';g.state.checkpoint='phone_done';g.session=true;g.paused=false;g.menuVisible=false;g.gate.mode='free';g.gate.reasons.clear();g.ui.hide();g.player.reset(g.world.spawn);
   window.inspectionCalls={first:0,repeat:0,read:0,complete:0,exit:0};const item=g.interaction.inspection.items.get('record');for(const [name,key]of Object.entries({onFirstInspect:'first',onRepeatInspect:'repeat',onRead:'read',onReadComplete:'complete',onExit:'exit'}))item[name]=()=>window.inspectionCalls[key]++;
   window.inspectionSounds=[];const play=g.audio.playInspection.bind(g.audio);g.audio.playInspection=(event,context)=>{window.inspectionSounds.push(event);return play(event,context);};
  });
  await page.locator('#game').click();await page.evaluate(()=>window.__game.requestPointer());await aim('record');await page.keyboard.press('KeyE');await hold();
  assert.ok(await page.evaluate(()=>window.__game.state.readInfo.includes('record')));assert.equal(await page.evaluate(()=>window.__game.state.inspectionRecords.record.readCount),0);
  assert.equal(await page.locator('.inspection-toolbar').evaluate(el=>getComputedStyle(el).backgroundColor),'rgba(0, 0, 0, 0)');assert.equal(await page.locator('.inspection-toolbar').evaluate(el=>getComputedStyle(el).borderTopWidth),'0px');
  assert.equal(await page.evaluate(()=>window.__game.gate.move),false);assert.equal(await page.evaluate(()=>window.__game.gate.look),false);
  assert.ok(await page.evaluate(()=>window.__game.interaction.inspector.dimmer.material.opacity>.2));
  const original=await page.evaluate(()=>window.__game.interaction.inspector.rotation.y);await page.mouse.move(700,350);await page.mouse.down();await page.mouse.move(850,370,{steps:10});await page.mouse.up();assert.notEqual(await page.evaluate(()=>window.__game.interaction.inspector.rotation.y),original);
  await page.mouse.click(700,350,{button:'right'});assert.equal(await page.evaluate(()=>window.__game.interaction.inspector.rotation.y),0);
  const distance=await page.evaluate(()=>window.__game.interaction.inspector.distance);await page.mouse.wheel(0,-200);await page.waitForTimeout(150);assert.ok(await page.evaluate(()=>window.__game.interaction.inspector.distance)<distance);
  await page.evaluate(()=>window.__game.settings.set('camera','KeyR'));await page.keyboard.press('KeyR');assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.mode),'reading');assert.equal(await page.evaluate(()=>window.__game.recording),false);
  assert.equal(await page.locator('#inspection-text p').textContent(),await page.evaluate(async()=>(await import('/src/story/config.js')).PROLOGUE.documents.record.text));await shot('01-paper-reading');
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.mode),'inspect');await shot('02-paper-inspection');await page.keyboard.press('Escape');await returned();await page.waitForFunction(()=>document.pointerLockElement===window.__game.canvas);
  await aim('record');await page.keyboard.press('KeyE');await hold();await page.keyboard.press('KeyR');await page.keyboard.press('KeyR');await page.keyboard.press('Escape');await returned();
  assert.deepEqual(await page.evaluate(()=>window.inspectionCalls),{first:1,repeat:1,read:2,complete:1,exit:2});assert.equal(await page.evaluate(()=>window.inspectionSounds.filter(e=>e==='clueFound').length),1);
  // Phone uses the original GLB object, never a duplicate or material clone.
  await aim('phone');const pose=await page.evaluate(()=>{const o=window.__game.world.inspectables.get('phone');window.phoneMaterials=new Map();o.traverse(m=>{if(m.isMesh)window.phoneMaterials.set(m,m.material);});return {position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray()};});
  for(let i=0;i<4;i++){
   await page.keyboard.press('KeyE');await hold();assert.equal(await page.locator('#inspect-read').count(),0);await page.keyboard.press('KeyR');assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.mode),'inspect');
   assert.equal(await page.evaluate(()=>!!window.__game.world.scene.getObjectById(window.__game.world.inspectables.get('phone').id)),false);assert.ok(await page.evaluate(()=>[...window.phoneMaterials].every(([mesh,material])=>mesh.material===material)));
   if(i===0)await shot('03-phone-inspection');await page.keyboard.press('Escape');await returned();
   assert.deepEqual(await page.evaluate(()=>{const o=window.__game.world.inspectables.get('phone');return {position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray()};}),pose);await aim('phone');
  }
  // Persisted first-inspection state survives the existing save format.
  await page.evaluate(()=>window.__game.save('phone_done'));await page.reload();await ready();await page.click('#continue');await page.waitForFunction(()=>window.__game.state?.stage==='phone_done'&&window.__game.world.assetStatus==='ready');
  assert.equal(await page.evaluate(()=>window.__game.state.inspectionRecords.record.inspectCount),2);
  // In-memory fixture demonstrates ordinary items, photos/back text and all
  // four independent world policies without adding any authored story props.
  await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js'),{createInspectionPhoto}=await import('/src/scenes/paper-document.js'),g=window.__game;
   const canvas=document.createElement('canvas');canvas.width=400;canvas.height=250;const c=canvas.getContext('2d');c.fillStyle='#7c8c9b';c.fillRect(0,0,400,250);const texture=new T.CanvasTexture(canvas);
   const photo=createInspectionPhoto({id:'qa_photo',frontTexture:texture,backText:'测试背面文字'});g.world.scene.add(photo);g.interaction.registerItem({id:'qa_photo',name:'照片测试',type:'photo',model:photo,rotation:[Math.PI/2,0,0],backText:'测试背面文字'});g.interaction.beginItem('qa_photo');
  });await hold();await page.keyboard.press('KeyR');assert.equal(await page.locator('#inspection-back-text').textContent(),'测试背面文字');await page.keyboard.press('Escape');await page.keyboard.press('Escape');await returned();
  await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js'),g=window.__game,model=new T.Mesh(new T.BoxGeometry(.08,.16,.05),new T.MeshStandardMaterial({color:0x77746a,metalness:.3,roughness:.5}));g.world.scene.add(model);
   g.interaction.registerItem({id:'qa_object',name:'普通物品测试',type:'object',model,rotation:[.1,.2,0],worldPolicy:{pauseScene:true,pauseStoryTimers:true,pauseTimeline:true,pauseThreats:true}});
   window.threatUpdates=0;g.world.updateThreats=()=>window.threatUpdates++;g.state.stage='rental_free';g.state.phoneElapsed=0;g.interaction.beginItem('qa_object');window.timelineUpdates=0;g.timeline.play([{duration:10,update:()=>window.timelineUpdates++}]);
  });await hold();const frozen=await page.evaluate(()=>({elapsed:window.__game.state.phoneElapsed,time:window.__game.time,threats:window.threatUpdates,timeline:window.timelineUpdates}));await page.waitForTimeout(250);assert.deepEqual(await page.evaluate(()=>({elapsed:window.__game.state.phoneElapsed,time:window.__game.time,threats:window.threatUpdates,timeline:window.timelineUpdates})),frozen);
  await page.evaluate(()=>{window.__game.interaction.cancelInspection('special_event');window.__game.timeline.cancel();window.__game.state.stage='phone_done';});await returned();assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.active),null);
  // Default inspection does not pause the phone timer. A notification restores
  // the model before the dedicated phone message UI is allowed to start.
  await aim('phone');await page.keyboard.press('KeyE');await hold();await page.evaluate(()=>{const g=window.__game;g.state.stage='rental_free';g.state.phoneElapsed=39.9;g.state.phoneRinging=false;g.state.storyEvents=g.state.storyEvents.filter(x=>!['phone_done','phone_ring'].includes(x));});
  await page.waitForFunction(()=>window.__game.state.phoneRinging&&!window.__game.interaction.inspection.active);
  assert.ok(await page.evaluate(()=>window.__game.world.inspectables.get('phone').parent===window.__game.world.phone));if(await page.locator('#resume').isVisible())await page.click('#resume');await page.waitForFunction(()=>document.pointerLockElement===window.__game.canvas&&!window.__game.paused);await aim('phone');assert.equal(await page.evaluate(()=>window.__game.player.target(window.__game.world)?.userData.id),'phone');await page.keyboard.press('KeyE');await page.waitForFunction(()=>window.__game.state.stage==='phone_reading');assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.active),null);await page.waitForTimeout(250);assert.ok(await page.locator('#held-phone').isVisible());
  assert.deepEqual(errors,[]);console.log('PASS pure-text toolbar, original text/flags, modal R and right-click, bounded dolly, repeat/persistent callbacks, phone GLB restoration, photo back text, ordinary props, independent world policies, default live phone timer and dedicated messages; zero browser errors. SCREENSHOTS '+output);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
