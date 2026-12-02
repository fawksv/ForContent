const {chromium}=require('@playwright/test');
const path=require('path'),os=require('os');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/No target node/.test(m.text()))errors.push(m.text());});
  await page.goto('http://127.0.0.1:5190/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house=jump]').click();await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house=phase2]').click();await page.waitForFunction(()=>window.__game.survival.enemies.instances.get('walker')?.assetLoaded,null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);
  console.log('TURN',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js'),g=window.__game,m=g.survival.enemies,e=m.instances.get('walker');
   const bone=part=>{let found;e.visual.traverse(o=>{if(o.isBone&&o.name.includes(part+'_'))found=o;});return found;};
   const point=node=>node.getWorldPosition(new T.Vector3());
   const results=[];
   for(const angle of [Math.PI*.95,-Math.PI*.65,.45]){
    g.timeline.cancel();g.gate.reasons.clear();g.gate.mode='free';g.paused=false;
    m.data.encounterTriggered=false;e.yaw=0;e.displayYaw=0;e.root.rotation.y=0;delete e.turnPose;m.change(e,'Idle');m.render(e,.4,0);
    const origin=e.position.clone().add(new T.Vector3(Math.sin(angle)*3,1.65,Math.cos(angle)*3));g.camera.position.copy(origin);g.camera.lookAt(e.position.clone().add(new T.Vector3(0,1.4,0)));g.player.sync();
    const health=g.survival.state.data.health;
    if(!m.beginEncounter())throw Error('Encounter refused to start');
    let initialPose=null,maxSupport=0,maxLift=0,maxChest=0,maxHead=0,count=0;
    const startChest=bone('Spine2').quaternion.clone(),startHead=bone('Head').quaternion.clone();
    while(g.timeline.running&&count++<1200){
     g.timeline.update(1/120);
     if(e.turnPose){
      e.visual.updateWorldMatrix(true,true);const pose=e.turnPose;initialPose??=pose;
      const stage=Math.floor(Math.min(2.99999,pose.progress*3));
      for(const leg of pose.legs){
       const support=stage===1?leg.side===pose.leading:leg.side!==pose.leading;
       const fraction=leg.side===pose.leading?(stage===1?.5:0):(stage===2?1:0);
       if(support){const expected=leg.origin.clone().sub(pose.origin).applyAxisAngle(new T.Vector3(0,1,0),angle*fraction).add(pose.origin);maxSupport=Math.max(maxSupport,point(leg.foot).distanceTo(expected));}
       maxLift=Math.max(maxLift,point(leg.foot).y-leg.origin.y);
      }
      maxChest=Math.max(maxChest,bone('Spine2').quaternion.angleTo(startChest));maxHead=Math.max(maxHead,bone('Head').quaternion.angleTo(startHead));
     }
    }
    if(!initialPose)throw Error('Turn animation did not run inside the cinematic');
    const yawError=Math.abs(Math.atan2(Math.sin(e.yaw-angle),Math.cos(e.yaw-angle)));
    const result={angle,maxSupport,maxLift,maxChest,maxHead,yawError,completed:m.data.encounterTriggered,free:g.gate.act};results.push(result);
    if(maxSupport>.004||maxLift<.060*Math.min(1,Math.abs(angle)/1.2)||maxChest<.08||maxHead<.08||yawError>.001||!m.data.encounterTriggered||!g.gate.act||g.survival.state.data.health!==health)throw Error(JSON.stringify(result));
   }
   const keeperModel=[...m.instances.values()].find(v=>v.type==='keeper').cfg.model;
   const {beginWalkerTurn,walkerTurnHeading}=await import('/src/survival/walker-turn.js');
   const scene=new T.Scene();scene.background=new T.Color('#252b30');e.position.set(0,0,0);e.yaw=0;e.displayYaw=0;delete e.turnPose;m.change(e,'Idle');m.render(e,.4,0);scene.add(e.root);
   scene.add(new T.HemisphereLight(0xffffff,0x778899,3));const light=new T.DirectionalLight(0xffe5cf,3);light.position.set(2,4,4);scene.add(light);scene.add(new T.GridHelper(5,20,0x737f86,0x414a50));
   const camera=new T.PerspectiveCamera(40,1280/900,.01,30);camera.position.set(2.5,1.7,4.2);camera.lookAt(0,1,0);g.renderer.setSize(1280,900);
   beginWalkerTurn(e,Math.PI*.95);
   window.drawTurn=progress=>{e.turnPose.progress=progress;e.yaw=e.turnPose.angle*walkerTurnHeading(progress);e.displayYaw=e.yaw;m.render(e,.1,0);g.renderer.render(scene,camera);};
   for(const node of document.body.children)if(node.tagName!=='CANVAS')node.style.display='none';document.querySelector('canvas').style.cssText='position:fixed;inset:0;width:1280px;height:900px;display:block';
   return {walkerModel:e.cfg.model,keeperModel,results};
  }));
  for(const [label,progress]of [['start',0],['step',.20],['mid',.50],['end',1]]){
   await page.evaluate(progress=>window.drawTurn(progress),progress);const file=path.join(os.tmpdir(),'walker-turn-'+label+'.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);
  }
  if(errors.length)throw Error(errors.join('\n'));console.log('PASS authored torso/head turn, alternating planted feet, arbitrary turn angles, cinematic completion and controls');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
