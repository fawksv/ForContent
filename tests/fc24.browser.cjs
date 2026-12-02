const {chromium}=require('@playwright/test'),assert=require('node:assert/strict'),path=require('node:path'),os=require('node:os');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});try{
 const page=await browser.newPage({viewport:{width:1280,height:800}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
 assert.match(await page.title(),/FOR CONTENT/);await page.locator('[data-house="jump"]').click();await page.waitForFunction(()=>window.__game.world.kind==='house'&&window.__game.world.assetStatus==='ready',null,{timeout:120000});
 
 await page.locator('[data-house="phase2"]').click();await page.waitForFunction(()=>window.__game.survival.enemies.warmed,null,{timeout:120000});
 console.log('FIRST_BATCH',await page.evaluate(async()=>{
  window.requestAnimationFrame=()=>0;const g=window.__game,s=g.survival,m=s.enemies;g.requestPointer=()=>{};g.paused=false;g.gate.reasons.clear();g.gate.mode='free';g.ui.hide();
  const {initializeOfferings}=await import('/src/survival/escape.js');const candidates=s.escape.candidates(),rooms=new Set();for(let i=0;i<100;i++){const d={spawns:{}};initializeOfferings(d,candidates,p=>!!s.escape.guardFor(p));const selected=Object.values(d.spawns).map(p=>p.room);if(new Set(selected).size!==3)throw Error('Keeper rooms overlap');selected.forEach(r=>rooms.add(r));}
  const T=await import('/node_modules/.vite/deps/three.js'),{updateDoors,doorBlocks}=await import('/src/scenes/doors.js');let checks=0;
  for(const id of new Set(s.escape.sockets.map(x=>x.door))){const d=g.world.doors.find(d=>d.id===id);d.bodies=[];d.target=d.swing;updateDoors([d],2,new T.Vector3(100,1.65,100));const width=d.mesh.geometry.parameters.width;
   let tested=false;for(let x=.35;x<width-.1&&!tested;x+=.15)for(const z of [-.12,.12]){const p=d.pivot.localToWorld(new T.Vector3(x,0,z).applyAxisAngle(new T.Vector3(0,1,0),-d.angle));p.y=d.pivot.position.y; if(g.world.blocked(p.x,p.z,p.y,.24)||g.world.groundHeight(p.x,p.z,p.y)===null)continue;p.y+=1.65;const before=p.clone();d.openElapsed=5;updateDoors(g.world.doors,.1,p,g.world);if(doorBlocks(d,p.x,p.z,p.y-1.65,.24)||g.world.blocked(p.x,p.z,p.y-1.65,.24))throw Error('Door trapped player '+id);checks++;tested=true;break;}
   if(!tested)throw Error('No testable doorway '+id);
  }
  for(const e of m.instances.values()){e.state='Stagger';e.timer=999;}m.data.encounterTriggered=true;s.state.data.basementWeaponCollected=true;s.state.data.space.basementEncounterCompleted=true;
  return {keepers:[...s.escape.guards.values()].map(p=>p.room),randomRooms:[...rooms],taskDoors:checks};
 }));
 console.log('HUD',await page.evaluate(()=>{const g=window.__game,s=g.survival;let damageEvents=0;window.addEventListener('survival:damage',()=>damageEvents++);s.state.data.health=100;s.healthPresentation.reset(100);s.hud();s.grace=0;g.settings.value.reducedEffects=false;if(!s.damage(30,'walker'))throw Error('Damage rejected');if(!g.player.hurtTime||!document.querySelector('.health-display').getAnimations().length)throw Error('Missing camera/HUD hit feedback');const rotation=g.camera.quaternion.clone();g.player.hurtTime=.14;let changed=false;g.player.withView(()=>changed=!g.camera.quaternion.equals(rotation));if(!changed||!g.camera.quaternion.equals(rotation))throw Error('Hit camera changed permanent aim');g.settings.value.reducedEffects=true;if(s.healthPresentation.chip!==100||s.state.data.health!==70)throw Error('Chip start');s.hud(.49);if(s.healthPresentation.chip!==100)throw Error('Chip hold');s.hud(.4);if(s.healthPresentation.chip>=100)throw Error('Chip decay');s.grace=0;s.damage(40,'keeper:test');if(g.player.hurtTime<=0||g.player.hurtScale!==.35)throw Error('Reduced effects should retain a weaker impact');if(document.querySelector('.health-display').dataset.tone!=='critical'||!document.body.classList.contains('low-health'))throw Error('Low health boundary');if(s.damage(30,'walker')||damageEvents!==2)throw Error('False damage feedback');s.state.data.health=70;s.hud();if(s.healthPresentation.chip!==70||document.body.classList.contains('low-health'))throw Error('Heal sync');return {damageEvents,health:s.state.data.health,chip:s.healthPresentation.chip};}));
 await page.screenshot({path:path.join(os.tmpdir(),'fc24-hud.png')});
 console.log('NAVIGATION',JSON.stringify(await page.evaluate(async()=>{const g=window.__game,m=g.survival.enemies,T=await import('/node_modules/.vite/deps/three.js');const routes=[];for(const d of g.world.doors){d.angle=d.target=d.swing;d.pivot.rotation.y=d.base+d.angle;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);}
  const {updateDoors}=await import('/src/scenes/doors.js');
  for(const [from,to]of [['basement_storage','ground_hall'],['ground_hall','upper_hall'],['upper_hall','ground_hall'],['ground_hall','basement_storage']]){
   const point=id=>new T.Vector3(...g.world.logic.patrolPoints.find(p=>p.room===id).position).add(new T.Vector3(0,-1.65,0)),start=performance.now(),goal=point(to),route=m.nav.path(point(from),goal);
   if(!route.length)throw Error('No floor route '+from+' -> '+to);
   const actor={position:point(from),cfg:{radius:.24,speed:1.05},path:route,destination:goal.clone(),replan:2};m.nav.jobs=[];let ticks=0;
   for(;ticks<4000&&actor.position.distanceTo(goal)>.5;ticks++){
    m.nav.tick();m.nav.move(actor,goal,1.05,.05);
    for(const door of g.world.doors)door.bodies=[{position:actor.position,radius:.24}];updateDoors(g.world.doors,.05,new T.Vector3(100,1.65,100));
    if(!m.nav.valid(actor.position,.24))throw Error('Actor collided on '+from+' -> '+to+' '+JSON.stringify(actor.position.toArray()));
   }
   if(actor.position.distanceTo(goal)>.5)throw Error('Actor stuck '+from+' -> '+to+' '+JSON.stringify({p:actor.position.toArray(),goal:goal.toArray(),path:actor.path.length,retreat:actor.retreat?.toArray(),pending:actor.pendingPath}));
   routes.push({from,to,nodes:route.length,walkSeconds:ticks*.05,ms:Math.round(performance.now()-start)});
  }return routes;
 })));
 assert.equal(await page.locator('vite-error-overlay').count(),0);assert.deepEqual(errors,[]);console.log('PASS FC24 batches 1–2 and navigation baseline');
}finally{await browser.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
