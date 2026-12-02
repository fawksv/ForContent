const {chromium}=require('@playwright/test');
const {spawn}=require('child_process');
const path=require('path'),os=require('os');
(async()=>{
 const server=spawn(process.execPath,[path.resolve('node_modules/vite/bin/vite.js'),'--host','127.0.0.1','--port','5184','--strictPort'],{stdio:'ignore',windowsHide:true});let browser;
 try{
  await new Promise(r=>setTimeout(r,1500));
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']});
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto('http://127.0.0.1:5184/?debug=1');await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready',null,{timeout:120000});
  await page.evaluate(()=>{const g=window.__game;g.timeline.cancel();g.load('exterior');});
  await page.waitForFunction(()=>window.__game?.world.assetStatus==='ready'&&window.__game.world.teamActors?.length===2,null,{timeout:120000});
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0;});await page.waitForTimeout(100);
  console.log('CHECK',await page.evaluate(async()=>{
   const T=await import('/node_modules/.vite/deps/three.js');const g=window.__game,w=g.world,actors=w.teamActors;
   const scene=new T.Scene();scene.background=new T.Color('#293038');
   const center=new T.Vector3();for(const a of actors){center.add(a.root.position);scene.add(a.root);}center.multiplyScalar(.5);
   const camera=new T.PerspectiveCamera(36,1440/1000,.01,30);camera.position.set(center.x,center.y+1.25,center.z+4.2);camera.lookAt(center.clone().add(new T.Vector3(0,1,0)));
   scene.add(new T.HemisphereLight(0xffffff,0x8191a0,2));const light=new T.DirectionalLight(0xffe5cf,3);light.position.set(center.x+2,4,center.z+4);scene.add(light);
   const grid=new T.GridHelper(7,28,0x737f86,0x414a50);grid.position.copy(center);scene.add(grid);g.renderer.setSize(1440,1000);
   let t=0;const step=(speaker,seconds)=>{w.setTeamSpeaker(speaker);for(let i=0;i<seconds*60;i++){t+=1/60;w.update(1/60,camera.position,t);}for(const a of actors)a.root.updateMatrixWorld(true);};
   const hands=a=>['leftHand','rightHand'].map(k=>a.parts[k].getWorldPosition(new T.Vector3()));
   step(null,1);const rest=actors.map(hands),motions=[];
   for(let j=0;j<actors.length;j++){
    step(actors[j].config.speaker,1.4);const current=hands(actors[j]);const motion=Math.max(...current.map((p,i)=>p.distanceTo(rest[j][i])));
    if(motion<.20)throw Error('Conversation gesture too small '+actors[j].config.id+' '+motion);
    motions.push({id:actors[j].config.id,motion});step(null,2);
   }
   const male=actors.find(a=>a.config.id==='member');let skinned;male.root.traverse(o=>{if(o.isSkinnedMesh)skinned=o;});
   let fingerVertices=0;
   for(let i=0;i<skinned.geometry.attributes.skinWeight.count;i++){
    let sum=0;for(let j=0;j<4;j++){const weight=skinned.geometry.attributes.skinWeight.array[i*4+j],index=skinned.geometry.attributes.skinIndex.array[i*4+j];sum+=weight;if(weight>.1&&/Index|Middle|Ring|Little|Thumb/.test(skinned.skeleton.bones[index].name))fingerVertices++;}
    if(Math.abs(sum-1)>1e-5)throw Error('Invalid skin weights');
   }
   if(fingerVertices<50)throw Error('Finger joints do not own the mesh');
   window.renderTeam=(speaker,close=false)=>{
    step(speaker,1.5);
    if(close){const h=male.parts.leftHand.getWorldPosition(new T.Vector3());camera.position.copy(h).add(new T.Vector3(.23,.04,.36));camera.lookAt(h.clone().add(new T.Vector3(0,-.025,0)));}
    g.renderer.render(scene,camera);
   };
   for(const node of document.body.children)if(node.tagName!=='CANVAS')node.style.display='none';document.querySelector('canvas').style.cssText='position:fixed;inset:0;width:1440px;height:1000px;display:block';
   return {actors:actors.map(a=>({id:a.config.id,joints:Object.keys(a.parts).length})),motions,fingerVertices};
  }));
  for(const [name,speaker,close]of [['idle',null,false],['woman-speaking','团队负责人',false],['man-speaking','团队成员',false],['male-hand',null,true]]){
   await page.evaluate(({speaker,close})=>window.renderTeam(speaker,close),{speaker,close});const file=path.join(os.tmpdir(),'team-'+name+'.png');await page.screenshot({path:file});console.log('SCREENSHOT',file);
  }
  if(errors.length)throw Error(errors.join('\n'));console.log('PASS: real exterior actors, gesture response, weighted fingers, no page/console errors');
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exit(1)});
