const {chromium}=require('@playwright/test');
const path=require('path'),os=require('os');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'||/No target node/.test(m.text()))errors.push(m.text());});
  await page.goto('http://127.0.0.1:5190/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house=jump]').click();await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house=phase2]').click();await page.waitForFunction(()=>window.__game.survival.enemies.instances.get('hugger')?.assetLoaded,null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);
  console.log('HUGGER',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js'),g=window.__game,m=g.survival.enemies,e=m.instances.get('hugger');
   const bone=name=>{let found;e.visual.traverse(o=>{if(o.isBone&&o.name.startsWith(name+'_'))found=o;});return found;};
   const position=node=>node.getWorldPosition(new T.Vector3()),range=a=>Math.max(...a)-Math.min(...a),arc=a=>Math.max(...a.map(q=>q.angleTo(a[0])));
   g.setCameraMode(false);g.cameraRig.set(false,{instant:true});e.root.visible=true;
   m.change(e,'Waiting',8);const heads=[],wrists=[],rub=[];
   for(let i=0;i<360;i++){m.render(e,1/60,0);e.visual.updateWorldMatrix(true,true);if(i>30){heads.push(bone('Head').quaternion.clone());wrists.push(position(bone('LeftHand')).y-position(bone('LeftArm')).y);rub.push(e.visual.worldToLocal(position(bone('LeftHand'))).sub(e.visual.worldToLocal(position(bone('RightHand')))).y);}}
   const scan=arc(heads);if(scan<.20||Math.min(...wrists)<-.18)throw Error('Waiting pose is not looking around with hands at chest '+JSON.stringify({scan,wrists:range(wrists)}));
   const rubStroke=range(rub);if(rubStroke<.025)throw Error('Hands are held rigidly instead of rubbing '+rubStroke);
   const runs=[];
   for(const [state,speed]of [['Approach',e.cfg.speed],['Flee',e.cfg.fleeSpeed]]){
    m.change(e,state,8);const knees=[],left=[],right=[],backs=[];
    for(let i=0;i<150;i++){m.render(e,1/60,speed);e.visual.updateWorldMatrix(true,true);if(i>30){knees.push(bone('LeftLeg').quaternion.clone());left.push(position(bone('LeftFoot')).y);right.push(position(bone('RightFoot')).y);backs.push(bone('Spine02').quaternion.clone());}}
    const data={state,role:e.anim.role,kneeArc:arc(knees),leftLift:range(left),rightLift:range(right),backArc:arc(backs),rate:e.anim.actions.chase.getEffectiveTimeScale()};runs.push(data);
    if(e.anim.role!=='chase'||data.kneeArc<.3||data.leftLift<.07||data.rightLift<.07)throw Error('Hugger still slides '+JSON.stringify(data));
   }
   const observed=m.observed,move=m.nav.move;m.observed=()=>false;
   g.camera.position.fromArray(g.world.spawn);g.player.orient(0);const feet=g.camera.position.clone().add(new T.Vector3(0,-g.player.eyeHeight,0));
   m.change(e,'Attached');e.attachYaw=Math.PI;
   for(let i=0;i<90;i++){m.hugger(e,feet,'entry',1/60);m.render(e,1/60,0);}
   const faceError=Math.abs(m.facePosition(e).y-g.camera.position.y);
   if(faceError>.02)throw Error('Attachment eye alignment changed '+faceError);
   const lift=e.mountLift;m.change(e,'Flee',8);if(!e.dismount)throw Error('Detachment has no drop');
   let navCalls=0,maxLift=lift,landingLift=null,dropFrames=0;
   e.waitPoint={id:'qa-other',position:[feet.x,feet.y+1.65,feet.z+3]};
   m.nav.move=()=>{navCalls++;return false;};
   while(e.dismount&&dropFrames++<120){
    m.hugger(e,feet,'entry',1/60);m.render(e,1/60,0);maxLift=Math.max(maxLift,e.mountLift);
    if(e.dismount&&e.dismount.time<e.dismount.duration&&navCalls)throw Error('Navigation starts before landing recovery');
    if(e.dismount&&e.dismount.time>e.cfg.dropAirTime)landingLift=e.mountLift;
   }
   m.observed=observed;m.nav.move=move;
   if(dropFrames<35||dropFrames>48||maxLift<=lift+.01||landingLift!==0||!navCalls)throw Error('Drop/land/run transition failed '+JSON.stringify({dropFrames,lift,maxLift,landingLift,navCalls}));
   const scene=new T.Scene();scene.background=new T.Color('#252b30');e.position.set(0,0,0);e.yaw=0;e.displayYaw=0;scene.add(e.root);scene.add(new T.HemisphereLight(0xffffff,0x778899,3));const light=new T.DirectionalLight(0xffe5cf,3);light.position.set(2,4,4);scene.add(light);scene.add(new T.GridHelper(4,20,0x737f86,0x414a50));
   const camera=new T.PerspectiveCamera(40,1280/900,.01,20);camera.position.set(1.7,1.15,2.7);camera.lookAt(0,.6,0);g.renderer.setSize(1280,900);
   window.drawHugger=(state,time)=>{delete e.dismount;m.change(e,state==='Drop'?'Flee':state,8);e.mountLift=0;e.hugPoseWeight=0;if(state==='Drop')e.dismount={time,duration:e.cfg.dropDuration,lift:.63};if(state==='Flee')e.animSpeed=e.cfg.fleeSpeed;if(state==='Waiting')e.animSpeed=0;m.render(e,.3,state==='Flee'?e.cfg.fleeSpeed:0);const action=e.anim.actions[e.anim.role];if(state!=='Drop')action.time=time;e.mixer.update(0);g.renderer.render(scene,camera);};
   for(const n of document.body.children)if(n.tagName!=='CANVAS')n.style.display='none';document.querySelector('canvas').style.cssText='position:fixed;inset:0;width:1280px;height:900px;display:block';
   return {model:e.cfg.model,bones:e.anim.catalog.bones,scan,rubStroke,runs,faceError,dropFrames,lift,maxLift,landingLift};
  }));
  for(const [label,state,time]of [['wait','Waiting',1.5],['run','Flee',.35],['drop-air','Drop',.15],['drop-land','Drop',.48]]){await page.evaluate(({state,time})=>window.drawHugger(state,time),{state,time});const file=path.join(os.tmpdir(),'hugger-'+label+'.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);}
  if(errors.length)throw Error(errors.join('\n'));console.log('PASS chest-held watchful idle, run on approach/flee, attached face alignment, dismount/landing before escape');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
