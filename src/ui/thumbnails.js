// Cached canvas illustrations: no per-frame image synthesis or network requests.
export function createThumbnail(kind){
 const canvas=document.createElement('canvas');canvas.width=480;canvas.height=270;const c=canvas.getContext('2d');
 const fill=(color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
 const poly=(points,color)=>{c.fillStyle=color;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill()};
 const bg=c.createLinearGradient(0,0,480,270);bg.addColorStop(0,['#283e49','#514434','#253f49'][kind]);bg.addColorStop(1,'#080e16');c.fillStyle=bg;c.fillRect(0,0,480,270);
 if(kind===0){
 fill('#101b23',70,55,330,220);poly([[60,57],[240,13],[412,57]],'#172832');
 for(let y=0;y<3;y++)for(let x=0;x<6;x++){fill('#040b11',91+x*48,77+y*62,27,38);if((x+y)%4===0){fill('#9e8b57',94+x*48,80+y*62,20,29);fill('#253135',102+x*48,80+y*62,3,30)}}
 fill('#071018',216,193,49,77);fill('#776c48',128,36,220,26);c.font='bold 22px sans-serif';c.fillStyle='#e1d3aa';c.fillText('HOTEL',198,57);poly([[0,270],[218,230],[263,230],[480,270]],'#647271');
 }else{
 poly([[0,0],[205,78],[205,183],[0,270]],kind===1?'#665f50':'#41595c');poly([[480,0],[275,78],[275,183],[480,270]],'#243236');poly([[0,270],[205,183],[275,183],[480,270]],'#3b4545');fill('#090f15',205,78,70,105);
 for(let i=0;i<4;i++){const x=18+i*47,y=18+i*16;poly([[x,y],[x+28,y+10],[x+28,232-i*13],[x,248-i*15]],'#152229');c.strokeStyle='#81908a66';c.strokeRect(300+i*40,70-i*14,15+i*6,110+i*19)}
 fill('#c9c1a1',229,30,22,5);const glow=c.createRadialGradient(240,100,4,240,100,180);glow.addColorStop(0,'#f4dca528');glow.addColorStop(1,'#f4dca500');c.fillStyle=glow;c.fillRect(0,0,480,270);
 }
 if(kind===2){poly([[318,270],[323,196],[346,168],[376,174],[412,217],[421,270]],'#080e16');c.fillStyle='#131e26';c.beginPath();c.arc(351,151,23,0,Math.PI*2);c.fill();fill('#242e32',281,169,69,37);fill('#0a1015',267,177,20,22);fill('#d74b3c',291,174,5,4);poly([[270,185],[115,127],[119,242]],'#b4d8d520');}
 let seed=91+kind;for(let i=0;i<4500;i++){seed=(seed*16807)%2147483647;const x=seed%480;seed=(seed*16807)%2147483647;const y=seed%270;c.fillStyle=i%2?'#fff00008':'#00000012';c.fillRect(x,y,1,1)}
 const shade=c.createLinearGradient(0,120,0,270);shade.addColorStop(0,'#0000');shade.addColorStop(1,'#000a');c.fillStyle=shade;c.fillRect(0,0,480,270);return canvas;
}
