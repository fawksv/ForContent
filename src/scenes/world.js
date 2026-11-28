import * as THREE from 'three';
export function buildWorld(kind, day=0) {
 const scene=new THREE.Scene();scene.background=new THREE.Color('#101616');scene.fog=new THREE.Fog('#101616',6,26);
 scene.add(new THREE.HemisphereLight(0xa0b3ae,0x292420,1.5));
 const walls=[], interactables=[], rooms=[], owned=[];
 const box=(name,x,y,z,w,h,d,color,solid=true)=>{const g=new THREE.BoxGeometry(w,h,d),m=new THREE.MeshStandardMaterial({color,roughness:.9});const mesh=new THREE.Mesh(g,m);mesh.position.set(x,y,z);mesh.name=name;scene.add(mesh);owned.push(mesh);if(solid)walls.push(new THREE.Box3().setFromObject(mesh));return mesh;};
 const item=(id,label,x,y,z,w,h,d,color)=>{let m=box(id,x,y,z,w,h,d,color);m.userData={id,label};interactables.push(m);return m;};
 const light=(x,z,color=0xe1b985)=>{let l=new THREE.PointLight(color,20,10,2);l.position.set(x,2.6,z);scene.add(l);box('灯',x,2.9,z,.5,.08,.25,0xdbd4ba,false);return l;};
 const room=(id,x,z,w,d)=>{rooms.push({id,x,z,w,d});box('地板',x,-.12,z,w,.24,d,0x44443b);box('天花板',x,3.15,z,w,.2,d,0x353b38);};
 if(kind==='rental'){
 room('rental',0,0,10,10);box('墙',-5,1.5,0,.2,3,10,0x757769);box('墙',5,1.5,0,.2,3,10,0x757769);box('墙',0,1.5,-5,10,3,.2,0x686d65);box('墙',0,1.5,5,10,3,.2,0x686d65);
 box('床',-3,.4,-2,2,.8,3,0x646f6b);box('枕头',-3,.9,-3,1.4,.2,.6,0xb0b0a0);box('书桌',2,.65,-3,3,1.3,1,0x655340);item('computer','查看视频后台',2,1.55,-3,.9,.65,.12,0x809b91);item('phone','查看手机',1,1.36,-2.8,.25,.06,.45,0x668b80);item('record','查看复诊预约',-1.7,.9,-2,.45,.04,.6,0xc8c2aa);item('bill','查看账单',3,1.36,-2.8,.4,.03,.5,0xb7ad92);item('depart','拿起设备，前往凶宅',3.7,.9,3.5,.65,.55,.5,0x8a7653);box('出口',4.87,1.3,3,.05,2.6,1.4,0x40392d);light(0,0);light(2,-3);return finish([0,1.65,2]);
 }
 room('entry',0,7,4,4);room('corridor',0,0,4,10);room('living',-5,2,6,6);room('bedroom',5,2,6,6);room('storage',-5,-4,6,6);room('stairs',5,-4,6,6);
 box('外墙',-8,1.5,0,.2,3,14,0x4c5149);box('外墙',8,1.5,0,.2,3,14,0x4c5149);box('外墙',0,1.5,-7,16,3,.2,0x4c5149);box('外墙',0,1.5,9,4,3,.2,0x4c5149);
 for(const x of [-2,2]){for(const [z,d] of [[-6,2],[-1,2],[4.4,1.2],[7,4]])box('隔墙',x,1.5,z,.18,3,d,0x5d6052);for(const z of [-3.3,1.8])box('门楣',x,2.8,z,.18,.4,2.4,0x514e41);}
 for(const x of [-5,5])box('房间隔墙',x,1.5,-1,6,3,.16,0x55594e);
 if(day===1){box('封闭储物室',-2,1.3,-3.3,.18,2.6,2.4,0x413d31);box('封闭楼梯',2,1.3,-3.3,.18,2.6,2.4,0x413d31);}
 box('沙发',-6,.5,3,1.3,1,3,0x454b3d);box('茶几',-4,.4,2,1.5,.8,1,0x64553e);item('living','检查旧电视',-6,1.2,.2,1.4,1,.6,0x82928b);
 item('corridor','检查走廊房门',0,1.2,-6.8,1.4,2.4,.15,0x4a3b30);box('旧床',6,.4,3,2,.8,3,0x53584b);item('bedroom','检查床头镜面',6,1.5,.1,1,1.5,.18,0x91a59b);item('storage','打开储物柜',-6,1,-5,1.5,2,.8,0x655240);for(let i=0;i<5;i++)box('楼梯',5,.15+i*.18,-2-i*.6,2,.3+i*.36,.6,0x57574c);box('封闭楼梯上端',5,2,-6,3,2,.3,0x302f29);item('rules','阅读拍摄须知',1.8,1.5,7,.05,.6,.5,0xc0b59a);item('exit','出口',0,1.25,8.85,1.5,2.5,.1,0x4e6858);
 light(0,7);light(-5,2);light(5,2,0xb2c4ba);light(0,-3);light(-5,-4);light(5,-4,0x819b9c);
 return finish([0,1.65,7]);
 function finish(spawn){return {scene,walls,interactables,rooms,spawn,box,dispose(){scene.traverse(o=>{o.geometry?.dispose();if(o.material) o.material.dispose();});}};}
}
