import * as THREE from 'three';
import {createHouse} from './house.js';
import {toggleDoor,updateDoors} from './doors.js';
export function createPrologueWorld(kind,dashboard){
 if(kind==='house')return createHouse();
 const scene=new THREE.Scene();scene.background=new THREE.Color(kind==='exterior'?0x354047:0x222727);scene.add(new THREE.HemisphereLight(0xbccbd0,0x4b4339,kind==='exterior'?2.4:1.8));
 const walls=[],interactables=[],doors=[],rooms=[],arrows=new Map();const root=new THREE.Group();scene.add(root);
 const box=(name,x,y,z,w,h,d,color,solid=true)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));m.name=name;m.position.set(x,y,z);root.add(m);if(solid)walls.push(new THREE.Box3().setFromObject(m));return m;};
 const item=(id,label,x,y,z,w,h,d,color,solid=true)=>{const m=box(id,x,y,z,w,h,d,color,solid);m.userData={id,label};interactables.push(m);return m;};
 const light=(x,z)=>{const l=new THREE.PointLight(0xffe1ad,24,14,2);l.position.set(x,2.7,z);scene.add(l);box('ceilingLight',x,2.94,z,.65,.08,.4,0xdfd3ae,false);};
 function door(id,x,z,axis='z'){
 const pivot=new THREE.Group();pivot.position.set(x,0,z);if(axis==='x')pivot.rotation.y=-Math.PI/2;root.add(pivot);const mesh=new THREE.Mesh(new THREE.BoxGeometry(1.4,2.5,.1),new THREE.MeshStandardMaterial({color:0x6a5c48}));mesh.position.set(.7,1.25,0);mesh.userData={id,label:'开／关门'};pivot.add(mesh);interactables.push(mesh);const base=pivot.rotation.y;pivot.updateMatrixWorld(true);doors.push({id,pivot,mesh,base,angle:0,target:0,box:new THREE.Box3().setFromObject(mesh)});box('doorframe',x,2.65,z,axis==='z'?1.7:.2,.2,axis==='z'?.2:1.7,0x827c6b,false);return mesh;
 }
 function arrow(id,pos){const group=new THREE.Group(),material=new THREE.MeshBasicMaterial({color:0xd7e7a4,transparent:true,opacity:.9,depthTest:true});const cone=new THREE.Mesh(new THREE.ConeGeometry(.095,.24,4),material);cone.rotation.z=Math.PI;group.add(cone);const stem=new THREE.Mesh(new THREE.BoxGeometry(.045,.17,.045),material);stem.position.y=.18;group.add(stem);group.position.set(...pos);group.visible=false;group.userData.ignoreRay=true;group.traverse(o=>o.userData.ignoreRay=true);scene.add(group);arrows.set(id,{group,base:pos[1]});}
 let monitor,phone,spawn,seated,screen;
 if(kind==='rental'){
 box('floor',0,-.12,0,16,.24,12,0x77715e);box('ceiling',0,3.1,0,16,.2,12,0x8f9188);for(const x of [-8,8])box('outer wall',x,1.5,0,.18,3,12,0x989b8e);for(const z of [-6,6])box('outer wall',0,1.5,z,16,3,.18,0x96978a);
 // Bedroom at west, open living room and kitchen at east, bathroom and entry at south.
 box('bedroom wall',-1,1.5,-4.5,.16,3,3,0x999b8c);box('bedroom wall',-1,1.5,-.75,.16,3,1.5,0x999b8c);box('bedroom lintel',-1,2.8,-2.25,.16,.4,1.5,0x999b8c);door('bedroomDoor',-1,-3,'x');
 box('south bedroom wall',-4.5,1.5,0,7,3,.16,0x929486);box('bath wall',-3,1.5,1.5,.16,3,3,0x9b9e90);box('bath wall',-3,1.5,5.25,.16,3,1.5,0x9b9e90);box('bath lintel',-3,2.8,3.75,.16,.4,1.5,0x9b9e90);door('bathDoor',-3,3,'x');
 // Desk dimensions leave a genuine seated space and unobstructed standing checkpoint.
 box('desk top',-4, .8,-4.8,3.5,.14,1.35,0x726047);for(const x of [-5.4,-2.6])box('desk legs',x,.4,-4.8,.14,.8,1.1,0x4b4e48);box('monitor bezel',-4,1.45,-5.17,1.75,1.06,.12,0x171d20);box('monitor stand',-4,1.02,-5.18,.2,.35,.14,0x292e30);box('monitor foot',-4,.91,-5.02,.7,.06,.3,0x323a3b);
 monitor=new THREE.Mesh(new THREE.PlaneGeometry(1.6,.9),new THREE.MeshBasicMaterial({map:dashboard.texture,toneMapped:false}));monitor.position.set(-4,1.45,-5.099);monitor.userData={id:'computer',label:'查看电脑'};root.add(monitor);interactables.push(monitor);screen={position:monitor.position.clone(),width:1.6,height:.9};
 box('keyboard',-4,.91,-4.46,1.1,.055,.35,0x333d3d);box('mouse',-3.1,.93,-4.45,.12,.08,.22,0x323939);box('chair seat',-4,.52,-3.4,.65,.13,.6,0x393e3c,false);box('chair back',-4,.8,-3.08,.65,.7,.1,0x393e3c,false);
 phone=item('phone','拿起手机',-5.2,.91,-4.4,.24,.05,.43,0x394c52,false);box('bed frame',-6.5,.3,-2,2.3,.6,3.3,0x67533d);box('mattress',-6.5,.68,-2,2.2,.22,3.2,0x8a938a);box('pillow',-6.5,.85,-3.05,1.4,.15,.55,0xb4b9a8);box('dresser',-2,.65,-.55,1.4,1.3,.7,0x71614b);box('window',-7.88,1.9,-4,.03,1.25,2,0x60767a,false);
 box('sofa',2,.4,.9,3,.8,1.1,0x65746a);box('sofa back',2,.9,1.3,3,.7,.3,0x59685f);box('coffee table',2,.48,-1,2,.9,1.15,0x7b694f);item('record','阅读就诊记录',1.5,.96,-1,.48,.025,.65,0xe1dbbf,false);item('bill','阅读逾期账单',2.5,.96,-1,.48,.025,.65,0xd0c5a7,false);box('rug',2,.015,-.2,4,.02,4,0x62685e,false);box('bookcase',.1,1.1,-5.5,1.2,2.2,.65,0x6f6049);
 for(const x of [4.7,6.3,7.4])box('kitchen cabinet',x,.48,-5.3,1.4,.96,1.1,0x787a69);box('countertop',6,.99,-5.3,3.8,.08,1.2,0xaaa994);box('fridge',7.35,1.1,-3.1,1.1,2.2,1,0x9b9f92);box('hob',5,1.05,-5.3,1,.04,.7,0x3e4947);box('kitchen sink',6.6,1.06,-5.3,.8,.04,.7,0x677b7a);
 box('bath floor',-5.5,.01,3,4.8,.02,5.8,0x73847e,false);item('toilet','使用马桶',-6.8,.45,4.9,.75,.9,1,0xc0c5b4);box('cistern',-6.8,.9,5.35,.75,.65,.25,0xbfc4b5);box('vanity',-6.8,.5,1.3,1.5,1,.8,0x8b8c77);item('sink','洗手',-6.8,1.05,1.3,1.4,.16,.8,0xb1c1b5);box('bath mirror',-6.8,1.9,.12,1.4,1.1,.03,0x81989c,false);box('shower partition',-4.4,1,5.5,.1,2,.8,0x758583);box('entry bench',3,.35,5.3,2,.7,.8,0x756147);item('rentalExit','打开住宅大门',5.5,1.3,5.86,1.5,2.6,.12,0x655541);
 arrow('phone',[-5.2,1.65,-4.4]);arrow('rentalExit',[5.5,2.6,5.38]);light(-4,-2.5);light(2,-2);light(6,2);light(-5.5,3);
 spawn=[-4,1.65,-2.7];seated=[-4,1.57,-3.2];rooms.push({id:'bedroom',x:-4.5,z:-3,w:7,d:6},{id:'living',x:3,z:0,w:10,d:12});
 }else{
 scene.fog=new THREE.Fog(0x354047,18,65);box('ground',0,-.15,0,60,.3,60,0x4f594f);box('path',0,.012,3,2.8,.025,20,0x858478,false);
 box('abandoned house',0,3,-7,12,6,8,0x777971);box('roof ridge',0,6.2,-7,12.8,.5,9,0x414c4b);const roof=new THREE.Mesh(new THREE.ConeGeometry(9,3,4),new THREE.MeshStandardMaterial({color:0x46514d}));roof.position.set(0,7.1,-7);roof.rotation.y=Math.PI/4;root.add(roof);
 for(const x of [-4,4]){box('window',x,2.1,-2.94,1.6,1.8,.1,0x27383c,false);box('board',x,2.1,-2.8,1.8,.16,.15,0x5b4d38,false);box('upper window',x,4.7,-2.94,1.4,1.5,.1,0x27383c,false);}
 item('houseEntrance','进入凶宅',0,1.3,-2.8,1.65,2.6,.22,0x554b3e,true);box('porch',0,.07,-1.8,4,.14,2,0x858174,false);arrow('houseEntrance',[0,2.8,-2.5]);arrow('returnEquipment',[-2,2.2,3]);
 for(const [x,z] of [[-12,-8],[13,-5],[-16,8],[15,13],[-9,18]]){box('tree trunk',x,2,z,.6,4,.6,0x4a4439);const crown=new THREE.Mesh(new THREE.ConeGeometry(2.6,7,7),new THREE.MeshStandardMaterial({color:0x354a42}));crown.position.set(x,6,z);root.add(crown);}
 function person(id,x,z,color){box(id+' body',x,.95,z,.55,1,.32,color);box(id+' head',x,1.65,z,.34,.36,.34,0x9b9481);for(const dx of [-.16,.16])box(id+' leg',x+dx,.3,z,.18,.6,.22,0x343b3c);}
 person('lead',-2,3,0x576c6c);const lead=root.children.find(o=>o.name==='lead body');lead.userData={id:'returnEquipment',label:'交还设备'};interactables.push(lead);person('member',-3.5,2.5,0x756b52);box('equipment box',-1,.38,2,.9,.76,.65,0x434f4c);box('van',6,1.1,7,2.4,2.2,4.8,0x666f6b);box('van window',6,1.7,4.58,1.8,.8,.05,0x2f444c,false);spawn=[0,1.65,7];
 // Invisible boundary fences are represented by visible low barriers.
 for(const x of [-20,20])box('boundary fence',x,.8,2,.2,1.6,42,0x4b5148);for(const z of [-19,23])box('boundary fence',0,.8,z,40,1.6,.2,0x4b5148);
 }
 return {kind,scene,walls,interactables,rooms,spawn,seated,screen,phone,monitor,doors,arrows,box,
 getColliders(){return [...walls,...doors.map(d=>d.box)];},
 toggleDoor(id,player){return toggleDoor(doors,id,player);},
 update(dt,player,time){updateDoors(doors,dt,player);for(const a of arrows.values()){a.group.position.y=a.base+Math.sin(time*2.8)*.06;a.group.rotation.y=time*.5;}}, guide(id){for(const [key,a] of arrows)a.group.visible=key===id;},
 dispose(){const gs=new Set(),ms=new Set();scene.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material);});gs.forEach(g=>g.dispose());ms.forEach(m=>m.dispose());}
 };
}






