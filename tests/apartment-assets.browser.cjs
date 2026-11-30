const {chromium}=require('@playwright/test');
const assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(process.env.GAME_URL||'http://127.0.0.1:5173/?debug=1');await page.waitForFunction(()=>window.__game);
  await page.keyboard.press('F3');await page.waitForFunction(()=>window.__game.world.assetStatus==='ready',{timeout:120000});
  const result=await page.evaluate(async()=>{
   const T=await import('/node_modules/three/build/three.module.js'),{newProgress}=await import('/src/story/config.js'),g=window.__game,w=g.world;
   if(!w.scene.getObjectByName('development overlays')?.visible)throw new Error('early debug toggle lost');
   const phoneBounds=new T.Box3().setFromObject(w.phone.children[0]),size=phoneBounds.getSize(new T.Vector3());
   if(size.y>.02||size.z<.13||Math.abs(phoneBounds.min.y-1.1475813069661436*30/37)>.003)throw new Error('phone is not flat on table');
   g.state=newProgress();g.state.stage='phone_done';g.gate.reasons.clear();g.gate.mode='free';g.menuVisible=false;g.ui.hide();
   const d=w.doors.find(d=>d.id==='hallDoor');if(!d)throw new Error('hall door absent');
   const aim=()=>{
    const pos=d.mesh.getWorldPosition(new T.Vector3());
    for(let x=-7;x<-.5;x+=.1)for(let z=3;z<8.5;z+=.1){
     if(Math.hypot(x-pos.x,z-pos.z)>2.4||Math.hypot(x-d.pivot.position.x,z-d.pivot.position.z)<d.clearance+.03)continue;
     const h=w.groundHeight(x,z);if(h===null||w.blocked(x,z,h,.24)||g.player.blocked(x,z,w.getColliders(),h))continue;
     g.camera.position.set(x,h+1.65,z);g.camera.lookAt(pos);g.player.sync();if(g.player.target(w)?.userData.id==='hallDoor')return g.camera.position.clone();
    }throw new Error('no supported hall-door viewpoint');
   };
   for(const open of [false,true]){const position=aim();g.interaction.use();for(let i=0;i<180;i++)w.update(1/60,position,i/60);if(open?Math.abs(d.angle)<1.4:Math.abs(d.angle)>.02)throw new Error('hall toggle failed');}
   for(const door of w.doors){door.angle=door.target=door.swing;door.pivot.rotation.y=door.base+door.angle;door.pivot.updateMatrixWorld(true);door.box.setFromObject(door.mesh);}
   const step=.1,queue=[[Math.round(w.spawn[0]/step),Math.round(w.spawn[2]/step)]],seen=new Set(queue.map(v=>v.join(','))),walls=w.getColliders();
   for(let i=0;i<queue.length;i++){const [x,z]=queue[i];for(const [a,b]of[[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){const k=a+','+b,h=w.groundHeight(a*step,b*step);if(a<-160||a>5||b<0||b>170||seen.has(k)||h===null||w.blocked(a*step,b*step,h,.24)||g.player.blocked(a*step,b*step,walls,h))continue;seen.add(k);queue.push([a,b]);}}
   if(!w.rooms.every(r=>queue.some(([x,z])=>Math.abs(x*step-r.x)<r.w/2&&Math.abs(z*step-r.z)<r.d/2)))throw new Error('unreachable room');
   return {phoneSize:size.toArray(),doors:w.doors.map(d=>d.id),reachableCells:queue.length,audit:w.assetAudit};
  });assert.deepEqual(errors,[]);console.log('PASS flat phone/table contact, debug during loading, hall door close/open through existing interaction, and all-room navigation',JSON.stringify(result));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exit(1);});
