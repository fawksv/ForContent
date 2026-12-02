const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');
 await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
 await page.locator('[data-house="jump"]').click();await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
 await page.locator('[data-house="phase2"]').click();await page.waitForFunction(()=>window.__game.survival.enemies.instances.size===5&&[...window.__game.survival.enemies.instances.values()].every(e=>e.assetLoaded),null,{timeout:120000});
 await page.waitForFunction(()=>!window.__game.survival.enemies.warming,null,{timeout:120000});
 console.log('PERFORMANCE',await page.evaluate(async()=>{window.requestAnimationFrame=()=>0;const g=window.__game,m=g.survival.enemies,e=m.instances.get('walker');g.paused=false;g.gate.reasons.clear();g.gate.mode='free';
  const measure=fn=>{const start=performance.now();fn();return +(performance.now()-start).toFixed(2);};
  const programs=()=>g.renderer.info.programs.length,render=()=>g.renderer.render(g.world.scene,g.camera);
  g.camera.position.copy(e.position);g.camera.position.y+=1.65;g.camera.position.z+=3;g.camera.lookAt(e.position);e.root.visible=true;
  const result={warmup:m.warmupStats||null,programsBefore:programs(),firstWalker:measure(()=>{m.render(e,.016,0);render();}),programsWalker:programs()};
  result.firstMuzzle=measure(()=>{g.viewmodels.muzzle();render();});result.programsMuzzle=programs();result.secondMuzzle=measure(()=>{g.viewmodels.muzzle();render();});
  result.sight=measure(()=>{for(let i=0;i<10;i++)m.canSee(e);})/10;
  result.raycast=measure(()=>{for(let i=0;i<5;i++)g.player.target(g.world);})/5;return result;
 }));assert.deepEqual(errors,[]);
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
