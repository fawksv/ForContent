const {chromium}=require('@playwright/test');
const {spawn}=require('child_process');
const path=require('path'),os=require('os');
(async()=>{
 const server=spawn(process.execPath,[path.resolve('node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','5184','--strictPort'],{stdio:'ignore',windowsHide:true});
 let browser;
 try{
  await new Promise(resolve=>setTimeout(resolve,1500));
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1280,height:900}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error'||/No target node|not found for track/.test(m.text()))errors.push(m.text());});
  await page.goto('http://127.0.0.1:5184/?debug=1');
  await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  console.log('PAGE',await page.title(),await page.url());
  await page.locator('[data-house="jump"]').click();
  await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
  await page.locator('[data-house="phase2"]').click();
  await page.waitForFunction(()=>window.__game.survival.enemies.instances.get('walker')?.assetLoaded,null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);
  console.log('CHECK',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js');
   const {updateMonsterAnimation:update}=await import('/src/survival/monster-animation.js');
   const g=window.__game,e=g.survival.enemies.instances.get('walker');
   const root=e.root;root.position.set(0,0,0);root.rotation.set(0,0,0);root.visible=true;
   const bone=part=>{let result;e.visual.traverse(o=>{if(o.isBone&&o.name.includes(part+'_'))result=o;});return result;};
   const position=node=>node.getWorldPosition(new T.Vector3());
   const range=values=>Math.max(...values)-Math.min(...values);
   for(const role of ['idle','patrol','chase','attack','hit'])if(!e.anim.actions[role])throw Error('Missing '+role);
   const gait={};
   for(const [state,role,speed]of [['Patrol','patrol',e.cfg.speed],['Chase','chase',e.cfg.chaseSpeed]]){
    e.state=state;const knees=[],left=[],right=[],pelvis=[],planted=[],spine=[],chest=[],head=[];
    for(let i=0;i<180;i++){
     update(e,1/60,speed,i/60,true);e.visual.updateWorldMatrix(true,true);
     const phase=((e.anim.actions[role].time-1/60)/(role==='patrol'?1.2:.7))%1;
     if(i>30){
      knees.push(bone('LeftLeg').quaternion.clone());left.push(position(bone('LeftFoot')).y);right.push(position(bone('RightFoot')).y);pelvis.push(position(bone('Hips')).x);
      spine.push(bone('Spine').quaternion.clone());chest.push(bone('Spine2').quaternion.clone());head.push(bone('Head').quaternion.clone());
      if(phase>.03&&phase<(role==='patrol'?.58:.38))planted.push(position(bone('LeftFoot')).y);
     }
    }
    const kneeArc=Math.max(...knees.map(q=>q.angleTo(knees[0])));
    const arc=poses=>Math.max(...poses.map(q=>q.angleTo(poses[0]))),spineArc=arc(spine),chestArc=arc(chest),headArc=arc(head);
    gait[role]={kneeArc,spineArc,chestArc,headArc,leftLift:range(left),rightLift:range(right),weightShift:range(pelvis),plantedFootVerticalRange:range(planted),timeScale:e.anim.actions[role].getEffectiveTimeScale()};
    if(kneeArc<.15||spineArc<.04||chestArc<.08||headArc<.04||range(left)<.07||range(right)<.07||range(pelvis)<.02||range(planted)>.02)throw Error(JSON.stringify(gait));
   }
   const feet=[],hand=[],rootTilt=[];
   for(const [state,duration]of [['AttackWindup',e.cfg.windup],['Attack',e.cfg.active],['AttackRecovery',e.cfg.recovery]]){
    e.state=state;
    for(let i=0;i<=Math.ceil(duration*60);i++){
     e.timer=Math.max(0,duration-i/60);update(e,1/60,0,0,false);e.visual.updateWorldMatrix(true,true);
     if(state!=='AttackWindup'||i>15){feet.push(position(bone('LeftFoot')));hand.push(position(bone('RightHand')));rootTilt.push(Math.abs(e.visual.rotation.x));}
    }
   }
   const footMotion=Math.max(...feet.map(p=>p.distanceTo(feet[0]))),handMotion=Math.max(...hand.map(p=>p.distanceTo(hand[0])));
   if(footMotion>.005||handMotion<.25||Math.max(...rootTilt)>.001)throw Error('Attack failed '+JSON.stringify({footMotion,handMotion}));
   const standingHead=position(bone('Head')).y;
   e.state='Stagger';e.timer=4;for(let i=0;i<180;i++)update(e,1/60,0,0,false);
   if(!e.anim.actions.hit.paused)throw Error('Flinch did not hold');
   e.visual.updateWorldMatrix(true,true);
   const head=position(bone('Head')),leftHand=position(bone('LeftHand')),rightHand=position(bone('RightHand'));
   const headDrop=standingHead-head.y,handToHead=Math.max(leftHand.distanceTo(head),rightHand.distanceTo(head));
   if(headDrop<.10||handToHead>.35)throw Error('Stagger does not bend and cover the head '+JSON.stringify({headDrop,handToHead}));
   e.state='Idle';update(e,.25,0,0,false);
   if(e.anim.role!=='idle')throw Error('Idle did not recover');
   const scene=new T.Scene();scene.background=new T.Color('#252b30');scene.add(root);
   scene.add(new T.HemisphereLight(0xffffff,0x778899,3));const light=new T.DirectionalLight(0xffe5cf,3);light.position.set(2,4,4);scene.add(light);
   scene.add(new T.GridHelper(5,20,0x737f86,0x414a50));
   const camera=new T.PerspectiveCamera(40,1280/900,.01,30);camera.position.set(2.4,1.6,4);camera.lookAt(0,1,0);
   g.renderer.setSize(1280,900);
   window.renderWalker=(state,timer,time)=>{
    e.state=state;e.timer=timer;update(e,.2,state==='Patrol'?e.cfg.speed:state==='Chase'?e.cfg.chaseSpeed:0,0,['Patrol','Chase'].includes(state));
    if(time!==undefined){e.anim.actions[e.anim.role].time=time;e.mixer.update(0);}
    g.renderer.render(scene,camera);
   };
   for(const node of document.body.children)if(node.tagName!=='CANVAS')node.style.display='none';
   document.querySelector('canvas').style.cssText='position:fixed;inset:0;width:1280px;height:900px;display:block';
   return {catalog:e.anim.catalog,gait,footMotion,handMotion,headDrop,handToHead};
  }));
  for(const [label,state,timer,time]of [['walk','Patrol',0,.85],['run','Chase',0,.35],['attack','Attack',.08],['stagger','Stagger',4,.7]]){
   await page.evaluate(({state,timer,time})=>window.renderWalker(state,timer,time),{state,timer,time});
   const file=path.join(os.tmpdir(),'walker-'+label+'.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);
  }
  if(errors.length)throw Error(errors.join('\n'));
  console.log('PASS: articulated gait, planted support foot, arm strike and flinch recovery; no console errors');
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exit(1)});
