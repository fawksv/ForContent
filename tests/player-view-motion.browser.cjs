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
  console.log('STAIRS',await page.evaluate(()=>{
   const g=window.__game,w=g.world,p=g.player;g.timeline.cancel();g.gate.reasons.clear();g.gate.mode='free';g.paused=false;g.menuVisible=false;g.ui.hide();
   for(const d of w.doors)if(d.id!=='houseExit')d.target=d.swing;
   for(let i=0;i<180;i++)w.update(1/60,g.camera.position,0);
   const queue=[[11,8.8,0,-1]],seen=new Set(['11,8.8,0']);let found=-1;
   for(let i=0;i<queue.length&&queue.length<40000;i++){
    const [x,z,h]=queue[i];if(h>3.5){found=i;break;}
    for(const [dx,dz]of [[.2,0],[-.2,0],[0,.2],[0,-.2]]){
     const xx=+(x+dx).toFixed(1),zz=+(z+dz).toFixed(1),hh=w.groundHeight(xx,zz,h);
     if(hh===null||w.blocked(xx,zz,hh,.24)||p.blocked(xx,zz,w.getColliders(),hh))continue;
     const key=xx+','+zz+','+Math.round(hh*20);if(!seen.has(key)){seen.add(key);queue.push([xx,zz,hh,i]);}
    }
   }
   if(found<0)throw Error('No route to upper floor');
   const route=[];for(let i=found;i>=0;i=queue[i][3])route.unshift(queue[i]);
   p.reset([11,1.65,8.8]);const checks=[];
   for(const [name,points]of [['up',route.slice(1)],['down',[...route].reverse().slice(1)]]){
    let maxRaw=0,maxView=0,previousRaw=g.camera.position.y,previousView=previousRaw+p.viewMotion.offset;
    for(const [x,z]of points){
     for(let n=0;n<25&&Math.hypot(g.camera.position.x-x,g.camera.position.z-z)>.015;n++){
      const dx=x-g.camera.position.x,dz=z-g.camera.position.z,dt=Math.min(.02,Math.hypot(dx,dz)/3);
      p.update(dt,w,new Set([Math.abs(dx)>Math.abs(dz)?dx>0?'KeyD':'KeyA':dz>0?'KeyS':'KeyW']));
      const raw=g.camera.position.y,view=p.withView(()=>g.camera.position.y);
      maxRaw=Math.max(maxRaw,Math.abs(raw-previousRaw));maxView=Math.max(maxView,Math.abs(view-previousView));previousRaw=raw;previousView=view;
      if(g.camera.position.y!==raw)throw Error('Visual motion leaked into collision position');
     }
     if(Math.hypot(g.camera.position.x-x,g.camera.position.z-z)>.04)throw Error('Stair route blocked');
    }
    if(maxRaw<.08||maxView>maxRaw*.65)throw Error('Stair smoothing ineffective '+JSON.stringify({name,maxRaw,maxView}));
    checks.push({name,maxRaw,maxView,height:g.camera.position.y-p.eyeHeight});
   }
   for(let i=0;i<60;i++)p.update(1/60,w,new Set());
   if(Math.abs(p.viewMotion.offset)>.0001)throw Error('View fails to settle after stairs');
   for(let i=0;i<30;i++)p.update(1/60,w,new Set(['KeyW']));
   const physical=g.camera.position.y;let drawn=null;const render=g.renderer.render.bind(g.renderer);
   g.renderer.render=(scene,camera)=>{if(scene===w.scene&&camera===g.camera)drawn=camera.position.y;return render(scene,camera);};
   g.session=true;g.frame(g.last+1000/60);g.renderer.render=render;
   if(drawn===null||Math.abs(drawn-g.camera.position.y-p.viewMotion.offset)>1e-6)throw Error('Main renderer does not apply view motion');
   if(Math.abs(physical-g.camera.position.y)>.001)throw Error('Render changed grounded height');
   return {routePoints:route.length,checks,renderOffset:drawn-g.camera.position.y};
  }));
  const file=path.join(os.tmpdir(),'player-view-motion.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);
  if(errors.length)throw Error(errors.join('\n'));console.log('PASS real upstairs/downstairs traversal, smooth render height, no physics drift or runtime errors');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1)});
