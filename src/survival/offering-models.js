import * as THREE from 'three';
export function offeringShape(item){const s=new THREE.Shape();if(item==='seal_disc'){s.absarc(0,0,.15,0,Math.PI*2,false);const hole=new THREE.Path();hole.absarc(0,0,.034,0,Math.PI*2,true);s.holes.push(hole);}else{const points=item==='seal_stone'?[[-.16,-.12],[.12,-.12],[.16,-.08],[.025,.16],[-.01,.13],[-.045,.15]]:[[-.045,-.2],[.035,-.18],[.064,-.06],[.048,.18],[0,.22],[-.055,.14]];points.forEach(([x,y],i)=>i?s.lineTo(x,y):s.moveTo(x,y));s.closePath();}return s;}
export function makeOffering(item){
 const root=new THREE.Group(),shape=offeringShape(item),stone=item==='seal_stone',wood=item==='seal_wood';
 const c=document.createElement('canvas');c.width=c.height=512;const ctx=c.getContext('2d');ctx.fillStyle=stone?'#66635b':wood?'#211c19':'#62563d';ctx.fillRect(0,0,512,512);
 let seed=19;const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<17000;i++){const x=rand()*512,y=rand()*512;ctx.fillStyle=i%3?'#00000035':'#c8bca828';ctx.fillRect(x,y,wood?1:2,wood?8+rand()*30:1+rand()*3);}
 // Broad oxidation, soot and embedded dirt beneath the small surface scratches.
 for(let i=0;i<95;i++){const x=rand()*512,y=rand()*512,r=8+rand()*55,patch=ctx.createRadialGradient(x,y,0,x,y,r);patch.addColorStop(0,stone?'#262722a0':wood?'#050404d0':i%2?'#743a1bac':'#23473b80');patch.addColorStop(1,'#00000000');ctx.fillStyle=patch;ctx.fillRect(x-r,y-r,r*2,r*2);}
 for(let i=0;i<45;i++){const x=rand()*512,y=rand()*512;ctx.strokeStyle=i%3?'#15120eb0':'#b2a38c70';ctx.lineWidth=rand()*1.8+.5;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*18-9,y+12+rand()*48);ctx.stroke();}
 // Sparse, dried blood: dark maroon irregular edges, never bright fresh red.
 for(let i=0;i<36;i++){const a=rand()*Math.PI*2,r=rand()*44,x=326+Math.cos(a)*r,y=220+Math.sin(a)*r;ctx.fillStyle=i%3?'#38100ed0':'#571b15bb';ctx.beginPath();ctx.ellipse(x,y,2+rand()*11,1+rand()*6,rand()*3,0,Math.PI*2);ctx.fill();}
 ctx.strokeStyle='#35100ec0';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(330,238);ctx.bezierCurveTo(342,266,326,278,336,310);ctx.stroke();
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshStandardMaterial({color:0xd0bfa1,map,bumpMap:map,bumpScale:stone?.006:.003,roughness:stone?.98:wood?1:.84,metalness:stone||wood?0:.48});
 const geometry=new THREE.ExtrudeGeometry(shape,{depth:.025,bevelEnabled:true,bevelSize:.007,bevelThickness:.005,bevelSegments:2,steps:1,curveSegments:32});const uv=geometry.attributes.uv,p=geometry.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,(p.getX(i)+.2)/.4,(p.getY(i)+.23)/.46);
 const body=new THREE.Mesh(geometry,material);root.add(body);
 const ink=new THREE.MeshStandardMaterial({color:0x241412,roughness:1});for(let i=0;i<7;i++){const mark=new THREE.Mesh(new THREE.BoxGeometry(.0025,.035+(i%3)*.012,.002),ink);mark.position.set((i-3)*.018,(i%2)*.025-.02,.032);mark.rotation.z=i*.79;root.add(mark);}
 root.rotation.x=-Math.PI/2;root.position.y=.012;const wrapper=new THREE.Group();wrapper.add(root);wrapper.userData.loaded=true;return wrapper;
}
