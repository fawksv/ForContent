const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const output=path.join(os.tmpdir(),'for-content-documents');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const ready=()=>page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',{timeout:120000});
  const holding=()=>page.waitForFunction(()=>window.__game.interaction.inspector.state==='holding');
  const returned=()=>page.waitForFunction(()=>window.__game.interaction.inspector.state==='idle'&&!window.__game.gate.reasons.has('reading'));
  const shot=name=>page.screenshot({path:path.join(output,name+'.png')});
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');await ready();assert.equal(await page.title(),'节目效果 · FOR CONTENT');
  const documents=await page.evaluate(async()=>{
   const {PROLOGUE,newProgress}=await import('/src/story/config.js'),g=window.__game;
   g.timeline.cancel();g.state=newProgress();g.state.stage='phone_done';g.state.storyEvents=['phone_done'];g.session=true;g.paused=false;g.menuVisible=false;g.gate.reasons.clear();g.gate.mode='free';g.ui.hide();g.player.reset(g.world.spawn);
   window.documentOriginals={};for(const [id,object]of g.world.inspectables)window.documentOriginals[id]={position:object.position.toArray(),quaternion:object.quaternion.toArray(),scale:object.scale.toArray()};return PROLOGUE.documents;
  });
  const aim=async id=>{
   await page.evaluate(id=>{const g=window.__game,o=g.world.inspectables.get(id);g.camera.position.set(-.5,1.65,10.2);g.camera.lookAt(o.getWorldPosition(g.camera.position.clone()));g.player.sync();},id);
   await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__game.player.target(window.__game.world)?.userData.id),id);
  };
  await page.locator('#game').click();await page.evaluate(()=>window.__game.requestPointer());
  await aim('record');await shot('01-desk-papers');await page.keyboard.press('KeyE');await holding();
  assert.equal(await page.evaluate(()=>window.__game.gate.move),false);assert.equal(await page.evaluate(()=>document.pointerLockElement),null);
  const texture=await page.evaluate(()=>window.__game.world.inspectables.get('record').children[0].material.map.userData.document);assert.deepEqual(texture,{id:'record',...documents.record});
  await shot('02-newspaper-inspect');
  const before=await page.evaluate(()=>window.__game.world.inspectables.get('record').quaternion.toArray());
  await page.mouse.move(720,330);await page.mouse.down();await page.mouse.move(790,350,{steps:8});await page.mouse.up();
  assert.notDeepEqual(await page.evaluate(()=>window.__game.world.inspectables.get('record').quaternion.toArray()),before);
  await page.mouse.wheel(0,-200);assert.ok(await page.evaluate(()=>window.__game.interaction.inspector.zoom>1));
  await page.click('#inspect-reset');assert.equal(await page.evaluate(()=>window.__game.interaction.inspector.zoom),1);
  await page.click('#inspect-read');assert.equal(await page.locator('#inspection-text p').textContent(),documents.record.text);assert.equal(await page.locator('#inspection-text h2').textContent(),documents.record.title);await shot('03-newspaper-text');
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.waitForSelector('#resume');const paused=await page.evaluate(()=>window.__game.world.inspectables.get('record').position.toArray());await page.waitForTimeout(150);assert.deepEqual(await page.evaluate(()=>window.__game.world.inspectables.get('record').position.toArray()),paused);
  await page.click('#resume');assert.equal(await page.locator('#inspection-text p').textContent(),documents.record.text);assert.equal(await page.evaluate(()=>window.__game.interaction.inspector.state),'holding');
  await page.keyboard.press('Escape');assert.equal(await page.evaluate(()=>window.__game.interaction.inspection.mode),'inspect');await page.keyboard.press('Escape');await returned();
  assert.deepEqual(await page.evaluate(()=>{const o=window.__game.world.inspectables.get('record');return {position:o.position.toArray(),quaternion:o.quaternion.toArray(),scale:o.scale.toArray()};}),await page.evaluate(()=>window.documentOriginals.record));
  await aim('bill');await page.keyboard.press('KeyE');await holding();await page.click('#inspect-read');assert.equal(await page.locator('#inspection-text p').textContent(),documents.bill.text);await shot('04-bill-text');
  await page.click('#close-read');await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await page.waitForSelector('#resume');assert.equal(await page.evaluate(()=>window.__game.interaction.inspector.state),'returning');await page.click('#resume');await returned();
  assert.deepEqual(await page.evaluate(()=>window.__game.state.readInfo),['record','bill']);assert.deepEqual(await page.evaluate(()=>window.__game.state.interactions),['record','bill']);assert.equal(await page.evaluate(()=>window.__game.state.stage),'phone_done');assert.deepEqual(await page.evaluate(()=>window.__game.state.storyEvents),['phone_done']);
  await aim('record');await page.keyboard.press('KeyE');await holding();await page.evaluate(()=>window.__game.menu());await ready();assert.equal(await page.evaluate(()=>window.__game.interaction.inspector.state),'idle');assert.equal(await page.evaluate(()=>window.__game.readingId),null);
  await page.setViewportSize({width:390,height:844});await page.evaluate(async()=>{const {newProgress}=await import('/src/story/config.js'),g=window.__game;g.state=newProgress();g.state.stage='phone_done';g.session=true;g.paused=false;g.menuVisible=false;g.gate.reasons.clear();g.gate.mode='free';g.camera.position.set(...g.world.spawn);g.interaction.document('record');});await holding();await page.click('#inspect-read');await shot('05-mobile-reading');assert.ok(await page.locator('#close-read').isVisible());assert.equal(await page.locator('#inspection-text p').textContent(),documents.record.text);
  assert.deepEqual(errors,[]);console.log('PASS curved Chinese paper textures, unchanged canonical text, E pickup, smooth inspection, drag/zoom/reset, text mode, pause/resume, animated return, story records, scene cleanup, mobile reading, zero browser errors. SCREENSHOTS '+output);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
