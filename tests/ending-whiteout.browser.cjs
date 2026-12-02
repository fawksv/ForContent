const {chromium}=require('@playwright/test'),assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
 await page.locator('[data-house="ending2"]').click();await page.waitForFunction(()=>window.__game.endings.ready||window.__game.endings.error,null,{timeout:120000});
 const samples=await page.evaluate(()=>{const g=window.__game,e=g.endings;window.requestAnimationFrame=()=>0;g.requestPointer=()=>{};g.paused=false;for(const node of [document.querySelector('#house-debug'),g.debugPanel])if(node)node.hidden=true;
  const samples=[];for(const time of [26.9,27,31.5,36,40.5,45]){e.time=time;e.update(0);const fade=document.querySelector('#fade');samples.push({time,opacity:+fade.style.opacity,color:getComputedStyle(fade).backgroundColor,camera:g.camera.position.toArray(),titles:e.shown});}
  g.renderer.render(g.world.scene,g.camera);return samples;
 });
 assert.equal(samples[0].opacity,0);assert.equal(samples[1].opacity,0);assert.equal(samples[3].opacity,.5);assert.equal(samples.at(-1).opacity,1);assert.equal(samples.at(-1).titles,false);assert.equal(samples.at(-1).color,'rgb(255, 255, 255)');
 await page.screenshot({path:path.join(os.tmpdir(),'fc-ending2-full-white.png')});
 await page.evaluate(()=>window.__game.endings.update(.81));await page.waitForSelector('#ending-menu');await page.waitForTimeout(1100);
 assert(await page.getByRole('heading',{name:'这个视频一定是爆款',exact:true}).isVisible());assert.equal(await page.locator('#panel').getAttribute('class'),'ending-white');assert.equal(await page.locator('#panel').evaluate(e=>getComputedStyle(e).color),'rgb(48, 51, 44)');
 await page.screenshot({path:path.join(os.tmpdir(),'fc-ending2-white-titles.png')});
 await page.locator('#ending-menu').click();assert.equal(await page.locator('#fade').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
 await page.waitForFunction(()=>window.__game.world.assetStatus==='ready');await page.evaluate(()=>document.querySelector('#house-debug').hidden=false);await page.locator('[data-house="ending3"]').click();await page.waitForFunction(()=>window.__game.endings.ready||window.__game.endings.error,null,{timeout:120000});await page.evaluate(()=>window.__game.endings.update(9.4));assert(await page.getByRole('heading',{name:'迷失',exact:true}).isVisible());assert.equal(await page.locator('#fade').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(0, 0, 0)');
 assert.deepEqual(errors,[]);console.log('PASS ending two gradual whiteout at pullback, full white at camera stop, title delay/contrast, menu reset, unchanged black ending three',JSON.stringify(samples));
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
