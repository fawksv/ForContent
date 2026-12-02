import * as THREE from 'three';
import {UI_FONT,PAPER_FONT} from '../ui/typography.js';

export function createPaperGeometry(width,height){
 const geometry=new THREE.PlaneGeometry(width,height,28,36),p=geometry.attributes.position;
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),u=x/(width/2),v=y/(height/2);
  const curl=.0014*(u*u+v*v)+.0008*u*v;
  const fold=.0012*Math.exp(-Math.abs(u+.12*v)/.055);
  p.setZ(i,curl+fold);
  if(Math.abs(u)>.99)p.setX(i,x+Math.sin(i*7.13)*.00025);
  if(Math.abs(v)>.99)p.setY(i,y+Math.cos(i*3.71)*.00025);
 }
 geometry.computeVertexNormals();return geometry;
}
function random(seed){return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};}
function wrap(context,text,width){
 const lines=[];
 for(const paragraph of text.split('\n')){
  let line='';for(const char of paragraph){if(line&&context.measureText(line+char).width>width){lines.push(line);line='';}line+=char;}lines.push(line);
 }return lines;
}
function surface(ctx,w,h,seed,style='news'){
 const rand=random(seed);ctx.fillStyle=style==='bill'?'#f5f3ec':'#e6ddc6';ctx.fillRect(0,0,w,h);
 const age=ctx.createRadialGradient(w*.46,h*.4,w*.1,w*.5,h*.5,h*.7);age.addColorStop(0,style==='bill'?'#fffef7':'#f6f0df');age.addColorStop(1,style==='bill'?'#e3dece':'#c4b696');ctx.fillStyle=age;ctx.fillRect(0,0,w,h);
 for(let i=0;i<24000;i++){ctx.fillStyle=rand()>.5?'rgba(75,56,31,.06)':'rgba(255,255,245,.14)';ctx.fillRect(rand()*w,rand()*h,rand()*2+1,rand()*3+1);}
 for(let i=0;i<160;i++){const x=rand()*w,y=rand()*h;ctx.strokeStyle='rgba(104,83,54,.06)';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+rand()*22,y+rand()*6);ctx.stroke();}
 // Uneven worn margins and a soft, slightly diagonal central fold.
 for(let i=0;i<350;i++){const x=rand()*w,y=rand()*h;ctx.fillStyle='rgba(91,67,37,.09)';ctx.fillRect(rand()>.5?x:(rand()>.5?0:w-7),rand()>.5?y:(rand()>.5?0:h-8),rand()*8+1,rand()*9+1);}
 ctx.save();ctx.translate(w*.48,0);ctx.rotate(-.012);const fold=ctx.createLinearGradient(-13,0,13,0);fold.addColorStop(0,'#fff0');fold.addColorStop(.42,'#5c48212a');fold.addColorStop(.55,'#ffffef66');fold.addColorStop(1,'#fff0');ctx.fillStyle=fold;ctx.fillRect(-13,0,26,h);ctx.restore();
 ctx.strokeStyle='rgba(92,70,38,.12)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,h*.61);ctx.lineTo(w,h*.605);ctx.stroke();
}
export function createDocumentTexture(id,doc){
 const canvas=document.createElement('canvas');canvas.width=1536;canvas.height=id==='record'?1960:2172;
 if(doc.handwritten){
  const measure=canvas.getContext('2d');measure.font='80px "KaiTi", "楷体", "STKaiti", serif';
  canvas.height=340+wrap(measure,doc.text,1260).length*123;
 }
 const ctx=canvas.getContext('2d'),w=canvas.width,h=canvas.height;surface(ctx,w,h,id==='record'?71:113,id==='record'?'news':'bill');
 ctx.fillStyle='#302d27';ctx.textBaseline='top';
 const margin=118,contentWidth=w-margin*2;
 if(doc.handwritten){
  const rand=random(id==='house-entry-notice'?827:419);
  const handwriting='"KaiTi", "楷体", "STKaiti", serif';
  ctx.font=`80px ${handwriting}`;
  const lines=wrap(ctx,doc.text,contentWidth-40);
  const emphasisRanges=(doc.emphasis||[]).flatMap(phrase=>{
   const start=doc.text.indexOf(phrase);return start<0?[]:[[start,start+phrase.length]];
  });
  let y=190,textOffset=0;
  for(const [row,line] of lines.entries()){
   let x=margin+12+(rand()-.5)*22;
   const slope=(rand()-.5)*.018;
   for(const char of line){
    const size=75+rand()*11;
    ctx.save();ctx.translate(x,y+Math.sin(x*.015+row)*5+(rand()-.5)*10);ctx.rotate((rand()-.5)*.09+slope);
    const emphasized=emphasisRanges.some(([start,end])=>textOffset>=start&&textOffset<end);
    ctx.font=`${rand()>.65?700:400} ${size}px ${handwriting}`;ctx.fillStyle=`rgba(${emphasized?'151,29,23':'38,30,24'},${.8+rand()*.2})`;ctx.fillText(char,0,0);
    if(rand()>.72){ctx.globalAlpha=.28;ctx.fillText(char,.8,1.2);}
    ctx.restore();
    x+=ctx.measureText(char).width;textOffset+=char.length;
   }
   y+=117+rand()*10;
  }
 }else if(id==='record'){
  const paragraphs=doc.text.split('\n\n');ctx.font=`42px ${PAPER_FONT}`;ctx.fillText(paragraphs[0],margin,83);
  // Reserve the date field without inventing a story date absent from source.
  ctx.font=`36px ${PAPER_FONT}`;if(doc.date)ctx.fillText(doc.date,w-margin-350,88);else {ctx.strokeStyle='#736c5d55';ctx.setLineDash([3,7]);ctx.beginPath();ctx.moveTo(w-margin-350,125);ctx.lineTo(w-margin,125);ctx.stroke();ctx.setLineDash([]);}
  ctx.font=`700 94px ${PAPER_FONT}`;let y=185;
  for(const line of wrap(ctx,doc.title,contentWidth)){ctx.fillText(line,margin,y);y+=120;}
  y+=25;ctx.fillRect(margin,y,contentWidth,6);y+=65;
  const gap=64,columnWidth=(contentWidth-gap)/2;ctx.font=`54px ${PAPER_FONT}`;
  const lines=wrap(ctx,paragraphs.slice(1).join('\n\n'),columnWidth),rows=Math.ceil(lines.length/2);
  lines.forEach((line,i)=>ctx.fillText(line,margin+(i>=rows?columnWidth+gap:0),y+(i%rows)*82));
  ctx.strokeStyle='#6b63534d';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w/2,y);ctx.lineTo(w/2,y+rows*82);ctx.stroke();
  const imageY=Math.max(y+rows*82+70,h*.72),imageHeight=Math.min(340,h-margin-imageY);
  if(imageHeight>90){ctx.fillStyle='#87806b0c';ctx.fillRect(margin,imageY,contentWidth,imageHeight);ctx.strokeStyle='#635b4544';ctx.strokeRect(margin,imageY,contentWidth,imageHeight);if(doc.image)ctx.drawImage(doc.image,margin,imageY,contentWidth,imageHeight);}
 }else{
  ctx.font=`700 110px ${UI_FONT}`;let y=150;
  for(const line of wrap(ctx,doc.title,contentWidth)){ctx.fillText(line,margin,y);y+=145;}
  ctx.fillStyle='#53676d';ctx.fillRect(margin,y+25,contentWidth,8);y+=115;ctx.fillStyle='#302d27';ctx.font=`68px ${UI_FONT}`;
  for(const line of wrap(ctx,doc.text,contentWidth)){if(line){ctx.fillStyle='#6377820b';ctx.fillRect(margin-12,y-12,contentWidth+24,100);ctx.fillStyle='#302d27';ctx.fillText(line,margin,y);}y+=118;}
 }
 if(doc.burnt){
  // Char stays in the margins so every word remains readable.
  const scorch=ctx.createLinearGradient(0,0,w,0);
  scorch.addColorStop(0,'#1c1009');scorch.addColorStop(.025,'#5b3018');scorch.addColorStop(.075,'#7c461800');scorch.addColorStop(.92,'#7c461800');scorch.addColorStop(.98,'#5b3018');scorch.addColorStop(1,'#180d08');ctx.fillStyle=scorch;ctx.fillRect(0,0,w,h);
  for(const [x,y,r] of [[25,30,190],[w-20,h-35,210],[w-15,460,95]]){const burn=ctx.createRadialGradient(x,y,5,x,y,r);burn.addColorStop(0,'#160d08');burn.addColorStop(.45,'#4d2914dd');burn.addColorStop(1,'#87532600');ctx.fillStyle=burn;ctx.fillRect(x-r,y-r,r*2,r*2);}
 }
 const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
 texture.userData.document={id,title:doc.title,text:doc.text};return texture;
}
function sheetEdges(geometry,thickness){
 const p=geometry.attributes.position,perimeter=[];
 for(let x=0;x<=28;x++)perimeter.push(x);
 for(let y=1;y<=36;y++)perimeter.push(y*29+28);
 for(let x=27;x>=0;x--)perimeter.push(36*29+x);
 for(let y=35;y>0;y--)perimeter.push(y*29);
 const points=[];
 for(let i=0;i<perimeter.length;i++){
  const a=perimeter[i],b=perimeter[(i+1)%perimeter.length],ax=p.getX(a),ay=p.getY(a),az=p.getZ(a),bx=p.getX(b),by=p.getY(b),bz=p.getZ(b),t=thickness/2;
  points.push(ax,ay,az+t,bx,by,bz+t,bx,by,bz-t,ax,ay,az+t,bx,by,bz-t,ax,ay,az-t);
 }
 const result=new THREE.BufferGeometry();result.setAttribute('position',new THREE.Float32BufferAttribute(points,3));result.computeVertexNormals();return result;
}
function makeSheet(id,{frontTexture,backTexture,width,height,label,angle=0,thickness=.0002,roughness=.97,edgeColor=0xbdb499}){
 const root=new THREE.Group();root.name=`paper:${id}`;root.userData={id,label};
 const geometry=createPaperGeometry(width,height),frontGeometry=geometry.clone(),backGeometry=geometry.clone();
 for(let i=0;i<geometry.attributes.position.count;i++){frontGeometry.attributes.position.setZ(i,geometry.attributes.position.getZ(i)+thickness/2);backGeometry.attributes.position.setZ(i,geometry.attributes.position.getZ(i)-thickness/2);}
 const front=new THREE.Mesh(frontGeometry,new THREE.MeshStandardMaterial({map:frontTexture,roughness,metalness:0,side:THREE.FrontSide}));
 const back=new THREE.Mesh(backGeometry,new THREE.MeshStandardMaterial({map:backTexture,roughness:1,side:THREE.BackSide}));
 const edges=new THREE.Mesh(sheetEdges(geometry,thickness),new THREE.MeshStandardMaterial({color:edgeColor,roughness:1,side:THREE.DoubleSide}));geometry.dispose();
 for(const mesh of [front,back,edges]){mesh.rotation.set(-Math.PI/2,0,angle);mesh.receiveShadow=true;mesh.castShadow=true;mesh.userData={id,label};root.add(mesh);}
 root.userData.paperThickness=thickness;return root;
}
export function createPaperDocument(id,doc,{width=.21,height=.297,label,angle=0}={}){
 const texture=createDocumentTexture(id,doc),backCanvas=document.createElement('canvas');backCanvas.width=768;backCanvas.height=1024;surface(backCanvas.getContext('2d'),768,1024,219,id==='record'?'news':'bill');
 if(doc.handwritten)height=width*texture.image.height/texture.image.width;
 const backTexture=new THREE.CanvasTexture(backCanvas);backTexture.colorSpace=THREE.SRGBColorSpace;
 return makeSheet(id,{frontTexture:texture,backTexture,width,height,label,angle,thickness:id==='record' ? .00016 : .00022,roughness:id==='record' ? .98 : .88,edgeColor:id==='record'?0xbdb499:0xddd9ca});
}
// Future photos use an authored image and optional authored back text. This
// factory adds no fictional image or clue and is not instantiated in scenes.
export function createInspectionPhoto({id,frontTexture,backText='',width=.15,height=.1,label='照片'}){
 if(!frontTexture?.isTexture)throw new Error('照片需要调用者提供已有图片纹理');frontTexture.userData.external=true;
 const canvas=document.createElement('canvas');canvas.width=1200;canvas.height=800;const ctx=canvas.getContext('2d');surface(ctx,1200,800,313,'bill');
 ctx.save();ctx.translate(1200,0);ctx.scale(-1,1);ctx.font='48px "KaiTi","SimSun",serif';ctx.fillStyle='#46433d';wrap(ctx,backText,1020).forEach((line,i)=>ctx.fillText(line,90,145+i*72));ctx.restore();
 const backTexture=new THREE.CanvasTexture(canvas);backTexture.colorSpace=THREE.SRGBColorSpace;
 return makeSheet(id,{frontTexture,backTexture,width,height,label,thickness:.0004,roughness:.42});
}
