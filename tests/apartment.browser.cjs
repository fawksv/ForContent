const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const url=process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1';
const output=process.env.QA_OUTPUT_DIR||path.join(os.tmpdir(),'for-content-apartment');fs.mkdirSync(output,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:1440,height:900}}),errors=[];
 page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url());});page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
 const shot=name=>page.screenshot({path:path.join(output,name+'.png')});
 const ready=()=>page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',{timeout:120000});
 const stage=s=>page.waitForFunction(s=>window.__game?.state?.stage===s&&window.__game.world.assetStatus!=='loading',s,{timeout:90000});
 const use=()=>page.keyboard.press('KeyE');
 // All test viewpoints must stand on real floor, outside all static/dynamic
 // collisions, and hit the target through the ordinary occlusion-aware ray.
 const aim=async id=>{
  const result=await page.evaluate(id=>{
   const g=window.__game,w=g.world,o=w.interactables.find(o=>o.userData.id===id),pos=o.getWorldPosition(g.camera.position.clone()),candidates=[];
   const step=.1,origin=w.spawn,queue=[[Math.round(origin[0]/step),Math.round(origin[2]/step)]],seen=new Set(queue.map(p=>p.join(','))),walls=w.getColliders();
   if(w.kind==='rental'&&w.groundHeight)for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,k=a+','+b,px=a*step,pz=b*step,h=w.groundHeight(px,pz);if(a<-160||a>5||b<0||b>170||seen.has(k)||h===null||w.blocked(px,pz,h,.24)||g.player.blocked(px,pz,walls,h))continue;seen.add(k);queue.push([a,b]);}}

   const positions=[];
   if(w.kind==='rental'&&w.groundHeight){for(const [x,z] of queue)if(Math.hypot(x*step-pos.x,z*step-pos.z)<2.4)positions.push([x*step,z*step]);}
   else for(const r of [1.8,2.1,1.3,.85,2.4])for(let k=0;k<48;k++)positions.push([pos.x+Math.cos(k*Math.PI/24)*r,pos.z+Math.sin(k*Math.PI/24)*r]);
   positions.sort((a,b)=>(a[0]-pos.x)**2+(a[1]-pos.z-1.8)**2-((b[0]-pos.x)**2+(b[1]-pos.z-1.8)**2));
   const door=w.doors.find(d=>d.id===id);let c;
   for(const [x,z] of positions){
    const h=w.groundHeight?.(x,z)??(w.groundHeight?null:0);
    if(door&&Math.hypot(x-door.pivot.position.x,z-door.pivot.position.z)<(door.clearance??1.6)+.03)continue;
    if(h===null||w.blocked?.(x,z,h,.24)||g.player.blocked(x,z,w.getColliders(),h))continue;
    g.camera.position.set(x,h+1.65,z);g.camera.lookAt(pos);g.player.sync();
    if(g.player.target(w)?.userData.id===id){c={x,z,h};break;}
   }
   if(!c)return {id,error:'no unobstructed collision-free viewpoint',pos:pos.toArray()};
   g.camera.position.set(c.x,c.h+1.65,c.z);g.camera.lookAt(pos);g.player.sync();return {id,position:g.camera.position.toArray()};
  },id);assert.ok(!result.error,JSON.stringify(result));await page.waitForTimeout(100);assert.equal(await page.evaluate(()=>window.__game.player.target(window.__game.world)?.userData.id),id,JSON.stringify(result));return result;
 };
 try{
  await page.goto(url);await ready();assert.equal(await page.title(),'节目效果 · FOR CONTENT');assert.ok(await page.locator('#start').isEnabled());
  assert.equal(await page.evaluate(()=>window.__game.world.assetMode),'imported');
  assert.ok(await page.evaluate(()=>!window.__game.world.scene.getObjectByName('workstation-computer')&&window.__game.world.monitor.name==='laptop-dashboard'));
  assert.equal(await page.evaluate(()=>!!window.__game.world.scene.getObjectByName('floor')),false);
  console.log('AUDIT',JSON.stringify(await page.evaluate(()=>window.__game.world.assetAudit)));await shot('01-menu');
  await page.click('#start');await stage('seated_tutorial');assert.ok(await page.evaluate(()=>{const g=window.__game;return g.camera.position.y<1&&g.player.target(g.world)?.userData.id==='computer';}));await shot('02-computer');await stage('seated_ready');
  assert.equal(await page.evaluate(()=>window.__game.dashboard.messages.length),2);await use();await stage('rental_free');
  assert.ok(await page.evaluate(()=>{const g=window.__game,p=g.camera.position;return !g.world.blocked(p.x,p.z,0,.24)&&!g.player.blocked(p.x,p.z,g.world.getColliders());}));
  await page.keyboard.press('Escape');await page.waitForSelector('#resume');const elapsed=await page.evaluate(()=>window.__game.state.phoneElapsed);await page.waitForTimeout(250);assert.equal(await page.evaluate(()=>window.__game.state.phoneElapsed),elapsed);await page.click('#resume');await page.waitForFunction(()=>document.pointerLockElement===window.__game.canvas&&!window.__game.paused);
  await aim('computer');await use();assert.ok((await page.locator('#subtitle').innerText()).includes('播放量'),JSON.stringify(await page.evaluate(()=>({stage:window.__game.state.stage,paused:window.__game.paused,gate:[...window.__game.gate.reasons],target:window.__game.player.target(window.__game.world)?.userData.id,subtitle:document.querySelector('#subtitle').textContent}))));
  for(const id of ['record','bill']){console.log('VIEW',await aim(id));await use();await page.waitForSelector('#close-read');assert.ok(await page.evaluate(()=>window.__game.gate.reasons.has('reading')));await page.keyboard.press('Escape');assert.ok(await page.locator('#panel').isHidden());await page.waitForFunction(()=>!window.__game.gate.reasons.has('reading'));}
  for(const id of ['hallDoor','bedroomDoor','bathDoor','showerDoor']){
   console.log('VIEW',await aim(id));if(await page.evaluate(id=>Math.abs(window.__game.world.doors.find(d=>d.id===id).angle)>1.4,id)){await use();await page.waitForTimeout(1100);assert.ok(await page.evaluate(id=>Math.abs(window.__game.world.doors.find(d=>d.id===id).angle)<.02,id));await aim(id);}await use();await page.waitForTimeout(1100);
   assert.ok(await page.evaluate(id=>Math.abs(window.__game.world.doors.find(d=>d.id===id).angle)>1.4,id));
  }
  for(const id of ['sink','toilet']){console.log('VIEW',await aim(id));await use();await page.waitForFunction(id=>window.__game.state.interactions.includes(id),id,{timeout:10000});}
  const navigation=await page.evaluate(()=>{
   const g=window.__game,w=g.world,step=.1,start=w.spawn,queue=[[Math.round(start[0]/step),Math.round(start[2]/step)]],seen=new Set(queue.map(p=>p.join(','))),colliders=w.getColliders();
   for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const a=x+dx,b=z+dz,k=a+','+b,px=a*step,pz=b*step,h=w.groundHeight(px,pz);if(a<-160||a>5||b<0||b>170||seen.has(k)||h===null||w.blocked(px,pz,h,.24)||g.player.blocked(px,pz,colliders,h))continue;seen.add(k);queue.push([a,b]);}}
   return {cells:queue.length,rooms:w.rooms.map(r=>({id:r.id,reachable:queue.some(([x,z])=>Math.abs(x*step-r.x)<r.w/2&&Math.abs(z*step-r.z)<r.d/2)})),anchors:w.interactables.filter(o=>o.userData.interactionRegion).map(o=>({id:o.userData.id,nearest:Math.min(...queue.map(([x,z])=>Math.hypot(x*step-o.position.x,z*step-o.position.z)))}))};
  });console.log('NAVIGATION',JSON.stringify(navigation));assert.ok(navigation.rooms.every(r=>r.reachable));assert.ok(navigation.anchors.every(a=>a.nearest<2.2));
  await aim('rentalExit');await use();assert.equal(await page.evaluate(()=>window.__game.state.scene),'rental');
  await page.waitForFunction(()=>window.__game.state.phoneRinging,null,{timeout:60000});assert.ok(await page.evaluate(()=>window.__game.state.phoneElapsed>=40));
  await aim('phone');await shot('03-phone-on-table');await use();await stage('phone_reading');await page.waitForTimeout(8000);await shot('04-phone-messages');await stage('phone_done');
  assert.equal(await page.evaluate(()=>window.__game.world.phone.visible),true);assert.equal(await page.evaluate(()=>window.__game.saves.load().checkpoint),'phone_done');
  await page.reload();await ready();await page.click('#continue');await stage('phone_done');assert.ok(await page.evaluate(()=>window.__game.world.arrows.get('rentalExit').group.visible));
  await page.keyboard.press('F3');await shot('05-debug');await page.keyboard.press('F3');
  await aim('rentalExit');await use();await stage('team_dialogue');await stage('equipped');
  assert.deepEqual(await page.evaluate(()=>window.__game.state.equipment),['camera','radio']);
  await aim('houseEntrance');await use();await stage('house_entered');assert.equal(await page.evaluate(()=>window.__game.state.scene),'house');
  assert.deepEqual(errors,[]);console.log('PASS imported assets, desk camera, all 9 IDs, doors, supported navigation, documents, water/flush, real 40s phone timer, messages, reload, exit, team and house transition; zero browser errors.');
  await page.goto(url+'&apartment=legacy');assert.equal(await page.evaluate(()=>window.__game.world.assetMode),undefined);assert.ok(await page.evaluate(()=>!!window.__game.world.scene.getObjectByName('floor')));
  await page.setViewportSize({width:390,height:844});await page.goto(url);await ready();assert.ok(await page.locator('#start').isVisible());await shot('06-mobile-menu');
  console.log('SCREENSHOTS',output);
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});

