const {chromium}=require('@playwright/test');
const path=require('path'),os=require('os');
const {spawn}=require('child_process');
(async()=>{
 const port=5184;
 const server=spawn(process.execPath,[path.resolve('node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port',String(port),'--strictPort'],{stdio:'ignore',windowsHide:true});
 await new Promise(resolve=>setTimeout(resolve,1500));
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(`http://127.0.0.1:${port}/?debug=1`);
  await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  console.log('PAGE',await page.title(),await page.url());
  await page.locator('[data-house="jump"]').click();
  await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house="phase2"]').click();
  await page.waitForFunction(()=>[...window.__game.survival.enemies.instances.values()].some(e=>e.type==='keeper'&&e.assetLoaded),null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});
  await page.waitForTimeout(100);
  console.log('CHECK',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js');
   const {updateMonsterAnimation:update}=await import('/src/survival/monster-animation.js');
   const g=window.__game,manager=g.survival.enemies,e=[...manager.instances.values()].find(e=>e.type==='keeper');
   let mesh;e.visual.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});
   if(!mesh||e.anim.catalog.bones!==20)throw Error('Keeper skeleton did not load');
   const feet=[];for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    const v=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i);if(v.y<.08&&v.x<0)feet.push([i,v]);
   }
   const local=node=>e.visual.worldToLocal(node.getWorldPosition(new T.Vector3()));
   const left=e.visual.getObjectByName('LeftFoot'),chest=e.visual.getObjectByName('Chest');
   e.state='Idle';update(e,.3,0,0,false);e.visual.updateWorldMatrix(true,true);
   const startFoot=local(left),startChest=chest.quaternion.clone();
   let maxFoot=0,maxTilt=0,maxChest=0,maxStep=0,maxLift=0;const hands=[];
   for(const [state,duration]of [['AttackWindup',e.cfg.windup],['Attack',e.cfg.active],['AttackRecovery',e.cfg.recovery]]){
    e.state=state;
    for(let i=0;i<=Math.ceil(duration*60);i++){
     e.timer=Math.max(0,duration-i/60);update(e,1/60,0,i/60,false);e.visual.updateWorldMatrix(true,true);mesh.skeleton.update();
     for(const [index,v]of feet){const posed=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index);mesh.applyBoneTransform(index,posed);maxFoot=Math.max(maxFoot,posed.distanceTo(v));}
     maxTilt=Math.max(maxTilt,Math.abs(e.visual.rotation.x));
     maxChest=Math.max(maxChest,chest.quaternion.angleTo(startChest));
     const step=local(left).sub(startFoot);maxStep=Math.max(maxStep,step.z);maxLift=Math.max(maxLift,step.y);
     if(i===0)hands.push(e.visual.getObjectByName('LeftHand').getWorldPosition(new T.Vector3()).toArray());
    }
   }
   const returnedFoot=local(left).distanceTo(startFoot);
   if(maxStep<.15||maxStep>.22||maxLift<.025||returnedFoot>.002||maxChest<.12)throw Error('Missing body follow-through or controlled step '+JSON.stringify({maxStep,maxLift,returnedFoot,maxChest}));
   e.state='Idle';e.immunity=0;const hit=manager.receiveHit(e,{weapon:'crowbar'});
   for(let i=0;i<250;i++)update(e,.016,0,0,false);
   const held=e.anim.actions.hit.paused&&e.anim.actions.hit.clampWhenFinished;
   e.visual.updateWorldMatrix(true,true);mesh.skeleton.update();
   const spine=e.visual.getObjectByName('Spine'),bend=spine.quaternion.angleTo(new T.Quaternion());
   const shoulder=local(e.visual.getObjectByName('LeftArm')),elbow=local(e.visual.getObjectByName('LeftForeArm')),wrist=local(e.visual.getObjectByName('LeftHand'));
   const hanging=elbow.clone().sub(shoulder).normalize().dot(new T.Vector3(0,-1,0));
   let minY=Infinity;
   for(let index=0;index<mesh.geometry.attributes.position.count;index++){
    const posed=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,index);mesh.applyBoneTransform(index,posed);minY=Math.min(minY,posed.y);
   }
   if(bend<.35||hanging<.95||shoulder.y-wrist.y<.55||minY<-.015)throw Error('Flinch does not bend and hang cleanly '+JSON.stringify({bend,hanging,minY}));
   e.state='Idle';update(e,.2,0,0,false);
   const result={catalog:e.anim.catalog,supportSoleVertices:feet.length,maxFoot,maxTilt,maxChest,maxStep,maxLift,returnedFoot,bend,hanging,minY,hands,hit,staggerDuration:e.timer,held,restoredRole:e.anim.role};
   if(maxFoot>1e-5||maxTilt>1e-6||!held||!hit||e.timer!==4||e.anim.role!=='idle')throw Error(JSON.stringify(result));
   const scene=new T.Scene();scene.background=new T.Color('#252b30');
   e.root.position.set(0,0,0);e.root.rotation.set(0,0,0);e.root.visible=true;scene.add(e.root);
   scene.add(new T.HemisphereLight(0xffffff,0x778899,3));const light=new T.DirectionalLight(0xffe5cf,3);light.position.set(2,4,4);scene.add(light);
   scene.add(new T.GridHelper(5,20,0x737f86,0x414a50));
   const camera=new T.PerspectiveCamera(40,1280/900,.01,30);camera.position.set(2.5,1.7,4.7);camera.lookAt(0,1.25,0);
   g.renderer.setSize(1280,900);
   window.renderKeeper=(state,timer,dt=.2)=>{e.state=state;e.timer=timer;update(e,dt,0,.5,false);g.renderer.render(scene,camera);};
   for(const node of document.body.children)if(node.tagName!=='CANVAS')node.style.display='none';
   document.querySelector('canvas').style.cssText='position:fixed;inset:0;width:1280px;height:900px;display:block';
   return result;
  }));
  for(const [label,state,timer,dt]of [['ready','AttackWindup',0,.2],['swipe','Attack',.13,.2],['hit','Stagger',4,.7]]){
   await page.evaluate(({state,timer,dt})=>window.renderKeeper(state,timer,dt),{state,timer,dt});
   const file=path.join(os.tmpdir(),'keeper-'+label+'.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log('PASS: weighted slash, planted support foot, recovered step, bent hanging-arm flinch; no page errors');
 }finally{await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exit(1)});
