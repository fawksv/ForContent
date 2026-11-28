import * as THREE from 'three';
export class Dashboard {
 constructor(){this.canvas=document.createElement('canvas');this.canvas.width=1600;this.canvas.height=900;this.ctx=this.canvas.getContext('2d');this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;this.messages=[];this.refresh=0;this.refreshCount=0;this.draw();}
 addMessage(text){this.messages.push(text);this.draw();}
 reset(){this.messages=[];this.draw();}
 update(dt){this.refresh+=dt;if(this.refresh>=8){this.refresh=0;this.refreshCount++;this.draw();}}
 draw(){const c=this.ctx;c.fillStyle='#15191e';c.fillRect(0,0,1600,900);c.fillStyle='#20252b';c.fillRect(0,0,1600,70);c.fillStyle='#a7b4af';c.font='bold 24px Microsoft YaHei';c.fillText('FRAME / 创作者工作室',110,45);c.fillStyle='#363f46';c.fillRect(600,21,430,30);c.fillStyle='#78858b';c.font='15px Microsoft YaHei';c.fillText('搜索你的视频',618,42);c.fillText('创作者账号',1410,43);
 c.fillStyle='#191f25';c.fillRect(0,70,520,830);c.fillStyle='#344348';c.beginPath();c.arc(190,155,35,0,Math.PI*2);c.fill();c.fillStyle='#8e9d9f';c.textAlign='center';c.font='18px Microsoft YaHei';c.fillText('恐怖探险频道',190,225);c.font='14px Microsoft YaHei';c.fillText('你的频道',190,255);c.textAlign='left';['内容管理','数据分析','收益记录'].forEach((t,i)=>{c.fillStyle=i===2?'#a8bfb9':'#56636c';c.fillText(t,65,700+i*55);});
 const x=600;c.fillStyle='#cad3d3';c.font='28px Microsoft YaHei';c.fillText('频道数据分析',x,135);c.fillStyle='#677881';c.font='15px Microsoft YaHei';c.fillText('最近 28 天 · 相比上一周期',x,170);
 [['视频播放量','12,408','↓ 82.6%'],['粉丝数量','86,219','↓ 2,146'],['预计收益','$ 43.18','↓ 91.2%']].forEach((a,i)=>{const xx=x+i*303;c.strokeStyle='#354047';c.strokeRect(xx,205,280,135);c.fillStyle='#91a1a8';c.font='17px Microsoft YaHei';c.fillText(a[0],xx+20,240);c.fillStyle='#d3dcdc';c.font='32px Microsoft YaHei';c.fillText(a[1],xx+20,288);c.fillStyle='#b78179';c.font='14px Microsoft YaHei';c.fillText(a[2],xx+20,318);});
 c.fillStyle='#92a3aa';c.font='18px Microsoft YaHei';c.fillText('播放量变化',x,395);for(let i=0;i<4;i++){c.strokeStyle='#2a343b';c.beginPath();c.moveTo(x,435+i*45);c.lineTo(1510,435+i*45);c.stroke();}const values=[.12,.32,.18,.5,.4,.58,.52,.7,.66,.79,.73,.83,.8,.9,.87,.93,.9,.95];c.strokeStyle='#6f9f9b';c.lineWidth=3;c.beginPath();values.forEach((v,i)=>{const xx=x+i*910/(values.length-1),yy=430+v*150;i?c.lineTo(xx,yy):c.moveTo(xx,yy);});c.stroke();c.fillStyle='#596d77';c.font='13px Microsoft YaHei';c.fillText('28 天前',x,619);c.fillText('今天',1470,619);
 c.fillStyle='#c2cecf';c.font='21px Microsoft YaHei';c.fillText('最近发布的视频',x,675);['废弃旅馆 / 深夜调查','旧住宅 / 一个人的走廊','回访 / 那扇门之后'].forEach((t,i)=>{const yy=704+i*58;c.fillStyle=['#363f3d','#3f3b36','#2e3a3e'][i];c.fillRect(x,yy,76,46);c.fillStyle='#64716b';c.fillRect(x+26,yy+8,20,38);c.fillStyle='#9fadb1';c.font='15px Microsoft YaHei';c.fillText(t,x+95,yy+22);c.fillStyle='#697e87';c.font='13px Microsoft YaHei';c.fillText([(1204+this.refreshCount).toLocaleString('en-US')+' 次播放','986 次播放','743 次播放'][i],1050,yy+22);c.fillStyle='#ad8179';c.fillText('低于平常表现',1330,yy+22);});
 if(this.messages.length){c.fillStyle='#26363e';c.fillRect(970,94,580,95+this.messages.length*58);c.fillStyle='#d8dfdc';c.font='21px Microsoft YaHei';c.fillText('团队负责人',1000,138);c.font='19px Microsoft YaHei';this.messages.forEach((t,i)=>c.fillText(t,1000,193+i*58));}
 // subtle monitor scanlines belong to the device, not an overlay on menu text.
 c.fillStyle=this.reducedEffects?'#00000005':'#00000010';for(let y=0;y<900;y+=4)c.fillRect(0,y,1600,1);this.texture.needsUpdate=true;
 }
 dispose(){this.texture.dispose();}
}



