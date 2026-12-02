const {chromium}=require('@playwright/test');
const path=require('path'),os=require('os');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:5190/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house=jump]').click();await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);
  console.log('LAMP',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js'),g=window.__game,w=g.world;
   g.session=false;g.timeline.cancel();g.gate.reasons.clear();g.gate.mode='free';g.paused=false;g.ui.hide();
   const c=w.investigation;g.camera.position.set(c.position[0],c.position[1]+1.65,c.position[2]);g.player.orient(0);
   const original=g.camera.position.clone(),rotation=g.camera.quaternion.clone();
   g.houseStory.state.chatCompleted=true;g.houseStory.state.lightsCompleted=false;
   w.basementDoor.target=0;
   g.houseStory.anomaly();
   const step=()=>{g.timeline.update(.02);w.update(.02,g.camera.position,0);};
   for(let i=0;i<200&&!(g.timeline.index===2&&g.timeline.elapsed>.4);i++)step();
   if(g.timeline.index!==2)throw Error('Missing lamp hold');
   const lamp=new T.Box3().setFromObject(w.lamp).getCenter(new T.Vector3()),direction=g.camera.getWorldDirection(new T.Vector3()),alignment=direction.dot(lamp.clone().sub(g.camera.position).normalize());
   if(alignment<.999||direction.y<=0||g.camera.position.distanceTo(original)>.001)throw Error('Camera did not look up at the actual bulb '+JSON.stringify({lamp:lamp.toArray(),position:g.camera.position.toArray(),original:original.toArray(),alignment,direction:direction.toArray(),index:g.timeline.index,elapsed:g.timeline.elapsed}));
   if(w.basementDoor.target!==0)throw Error('Door opens before looking at the lamp');
   window.lampTest={original,rotation,step};
   g.renderer.render(w.scene,g.camera);
   return {lamp:lamp.toArray(),camera:g.camera.position.toArray(),alignment,upward:direction.y,flash:w.anomaly.intensity};
  }));
  const lampShot=path.join(os.tmpdir(),'basement-look-at-lamp.png');await page.screenshot({path:lampShot});console.log('SCREENSHOT',lampShot);
  console.log('BASEMENT',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js'),g=window.__game,w=g.world;
   for(let i=0;i<300&&g.timeline.index<4;i++)window.lampTest.step();
   const target=new T.Vector3(...w.investigation.lookAt),alignment=g.camera.getWorldDirection(new T.Vector3()).dot(target.sub(g.camera.position).normalize());
   if(alignment<.999||w.basementDoor.target!==w.basementDoor.swing)throw Error('Basement reveal failed');
   if(w.anomaly.intensity!==0)throw Error('Lamp remains flashing after its shot');
   g.renderer.render(w.scene,g.camera);return {alignment,doorOpened:true};
  }));
  const basementShot=path.join(os.tmpdir(),'basement-after-lamp.png');await page.screenshot({path:basementShot});console.log('SCREENSHOT',basementShot);
  console.log('RESTORE',await page.evaluate(()=>{
   const g=window.__game;for(let i=0;i<2000&&g.timeline.running;i++)window.lampTest.step();
   const positionError=g.camera.position.distanceTo(window.lampTest.original),rotationError=g.camera.quaternion.angleTo(window.lampTest.rotation);
   if(g.timeline.running||g.gate.reasons.has('story')||positionError>.001||rotationError>.001||!g.houseStory.state.phase2Started)throw Error('View/control/progression was not restored');
   return {positionError,rotationError,controlsFree:g.gate.move,phase2:g.houseStory.state.phase2Started};
  }));
  if(errors.length)throw Error(errors.join('\n'));console.log('PASS lamp first, basement second, original view and controls restored');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
