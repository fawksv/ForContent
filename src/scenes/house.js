import * as THREE from 'three';
import {makeDoor,toggleDoor,updateDoors} from './doors.js';
import {LEVELS,RAMPS,ROOMS,groundHeight} from './house-layout.js';
export const VISIBILITY={COMMON:0,NAKED_EYE:1,CAMERA:2};
export function createHouse(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x333e43);scene.fog=new THREE.Fog(0x273034,20,65);
 const ambient=new THREE.HemisphereLight(0xa6bbc4,0x34312a,.95),sun=new THREE.DirectionalLight(0xc6c2a2,.65);sun.position.set(-8,18,4);scene.add(ambient,sun);
 const root=new THREE.Group();scene.add(root);const walls=[],doors=[],interactables=[],arrows=new Map(),materials=new Map();
 const mat=color=>{if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.95}));return materials.get(color);};
 function box(name,x,y,z,w,h,d,color=0x77786c,solid=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);m.name=name;root.add(m);if(solid)walls.push(new THREE.Box3().setFromObject(m));return m;}
 function item(id,label,x,y,z,w,h,d,color=0x7e7967,solid=true,description=null){const m=box(id,x,y,z,w,h,d,color,solid);m.userData={id,label,description};interactables.push(m);return m;}
 function hinge(id,label,x,y,z,axis='z',width=1.8){const door=makeDoor(root,{id,label,x,y,z,axis,width});doors.push(door);interactables.push(door.mesh);}
 function wall(axis,fixed,start,end,y,openings=[]){let cursor=start;for(const o of [...openings,{at:end,width:0}].sort((a,b)=>a.at-b.at)){const left=o.at-o.width/2,right=o.at+o.width/2;if(left>cursor)segment(cursor,left,1.65,3.3);if(o.width){segment(left,right,3, .6);hinge(o.id,o.label,axis==='z'?left:fixed,y,axis==='z'?fixed:left,axis,o.width);}cursor=right;}function segment(a,b,cy,h){if(b-a<=0)return;box('wall',axis==='z'?(a+b)/2:fixed,y+cy,axis==='z'?fixed:(a+b)/2,axis==='z'?b-a:.18,h,axis==='z'?.18:b-a,0x787c71);}}
 // Slabs have genuine stairwell holes; no hidden full-size floor blocks the stairs.
 function slab(y,hole){const parts=hole?[[-12,hole.x0,-10,12],[hole.x1,12,-10,12],[hole.x0,hole.x1,-10,hole.z0],[hole.x0,hole.x1,hole.z1,12]]:[[-12,12,-10,12]];for(const [x0,x1,z0,z1]of parts)if(x1>x0&&z1>z0)box('floor slab',(x0+x1)/2,y-.1,(z0+z1)/2,x1-x0,.2,z1-z0,0x666457,false);}
 slab(-3.6);slab(0,RAMPS[1]);slab(3.6,RAMPS[0]);slab(7.05);
 for(const y of [-3.6,0,3.6]){wall('x',-12,-10,12,y);wall('x',12,-10,12,y);wall('z',-10,-12,12,y);if(y!==0)wall('z',12,-12,12,y);else{box('front wall',-6.45,1.65,12,11.1,3.3,.2);box('front wall',6.45,1.65,12,11.1,3.3,.2);box('front lintel',0,3,12,1.8,.6,.2);}}
 const exit=item('houseExit','打开住宅正门',0,1.35,11.88,1.8,2.7,.18,0x544b3e);box('entrance mat',0,.015,10,2,.025,1.6,0x5c6359,false);
 // Separate stair enclosures: right to upstairs, left to basement.
 for(const r of RAMPS){const low=Math.min(r.atNorth,r.atSouth),high=Math.max(r.atNorth,r.atSouth);for(const x of [r.x0-.08,r.x1+.08])box('stairwell side',x,(low+high)/2+1.65,-4,.16,high-low+3.3,8,0x74786e);for(let i=0;i<24;i++){const z=-8+(i+.5)*8/24,h=r.atNorth+(r.atSouth-r.atNorth)*(z+8)/8;box('stair tread',(r.x0+r.x1)/2,h-.07,z,r.x1-r.x0,.14,8/24,0x817b66,false);}const upperAtNorth=r.atNorth>r.atSouth;box('stair safety rail',(r.x0+r.x1)/2,high+.55,upperAtNorth?0:-8,r.x1-r.x0,1.1,.12,0x565e56);}
 // Ground-floor rooms open into a wide foyer, not a chain of small boxes.
 wall('x',-4.5,2,12,0,[{at:6,width:1.8,id:'livingDoor',label:'开／关客厅门'}]);wall('x',4.5,2,12,0,[{at:6,width:1.8,id:'diningDoor',label:'开／关餐厅门'}]);
 wall('z',-2,-12,-4.5,0,[{at:-7.8,width:1.8,id:'storageDoor',label:'开／关储物间门'}]);wall('z',2,4.5,12,0,[{at:8.3,width:1.8,id:'kitchenDoor',label:'开／关厨房门'}]);
 // Upstairs bathrooms: the ensuite has exactly one entrance, inside the master.
 wall('x',-4.5,-10,12,3.6,[{at:-3,width:1.8,id:'masterDoor',label:'开／关主卧门'},{at:6,width:1.8,id:'guestDoor',label:'开／关客房门'}]);
 wall('x',4.5,-10,12,3.6,[{at:-9.05,width:1.8,id:'publicBathDoor',label:'开／关公共卫生间门'},{at:5,width:1.8,id:'childDoor',label:'开／关儿童房门'}]);wall('z',2,-12,-4.5,3.6);wall('z',0,4.5,12,3.6);
 wall('x',-8,-10,-5,3.6);wall('z',-5,-12,-8,3.6,[{at:-10,width:1.8,id:'ensuiteDoor',label:'开／关主卧卫生间门'}]);
 // Basement zones, all reachable from the lower stair landing.
 wall('x',-4.5,0,12,-3.6,[{at:5,width:1.8,id:'junkDoor',label:'开／关旧家具区门'}]);wall('x',4.5,0,12,-3.6,[{at:5,width:1.8,id:'ritualDoor',label:'开／关地下室房门'}]);wall('z',0,4.5,12,-3.6);
 function bed(x,z,y,width=2,side=1){box('bed frame',x,y+.3,z,width,.6,3,0x5b4d3d);box('mattress',x,y+.68,z,width-.1,.2,2.9,0x7f8578);box('pillow',x,y+.83,z-.95,width*.65,.12,.5,0xa5aa96);box('bedside table',x+side*(width/2+.5),y+.4,z-.9,.65,.8,.8,0x685d47);}
 function wardrobe(x,z,y){box('wardrobe',x,y+1.1,z,1.8,2.2,.8,0x5f5747);}
 function desk(x,z,y){box('desk top',x,y+.82,z,2,.12,.9,0x797058);for(const dx of [-.8,.8])box('desk leg',x+dx,y+.4,z,.12,.8,.75,0x5a5748);box('desk chair',x,y+.45,z+.9,.7,.9,.6,0x5b645a);}
 function bathroom(prefix,x,z,y){item(prefix+'Toilet','使用马桶',x,y+.46,z,.75,.92,1,0xb6b7a4);box('cistern',x,y+.9,z-.42,.74,.7,.25,0xb9bba8);item(prefix+'Sink','检查水龙头',x+2,y+1,z,1.3,.16,.8,0x929f94);box('vanity',x+2,y+.5,z,1.3,1,.8,0x777968);box('bath mirror',x+2,y+1.9,z-.46,1.2,1.1,.04,0x657b7c,false);box('bathtub',x+.7,y+.32,z+2.6,2.6,.64,1.4,0x9fa89b);box('shower pole',x+1.7,y+1.3,z+2.8,.06,2.4,.06,0x75857d);}
 // Living room / dining room / kitchen / storage.
 box('sofa',-9,.45,7,3,.9,1.2,0x596a60);box('sofa back',-9,.95,7.5,3,.8,.25,0x4f6057);box('coffee table',-9,.45,4.6,2,.9,1.1,0x6b5b44);box('fireplace',-11.5,.8,1.2,.8,1.6,2.1,0x5d5c51);item('oldTV','检查电视',-6.1,1.15,2.2,1.6,1,.4,0x293735,true,'电视没有通电。');
 item('familyPhoto','查看一家三口合照',-11.04,1.85,1.2,.08,.65,.95,0x927a56,false,'照片里是一对夫妻和一个女孩。');for(const [z,h,c]of [[.98,.34,0x566a69],[1.24,.34,0x7c6e5a],[1.45,.23,0x8a8e6f]]){box('photo figure',-10.99,1.8,z,.025,h,.17,c,false);}
 box('dining table top',8.3,.76,7,2.8,.12,1.5,0x71624b);for(const x of [7.2,9.4])for(const z of [6.5,7.5])box('dining table leg',x,.35,z,.15,.7,.15,0x655640);for(const [x,z]of [[6.3,7],[10.3,7],[7.5,5.7],[9,8.3]])box('dining chair',x,.45,z,.65,.9,.65,0x666650);
 for(const x of [6,8,10]){box('kitchen cabinet',x,.5,-9.2,1.8,1,1.2,0x686e60);box('counter',x,1.04,-9.2,1.9,.08,1.3,0x939482);}item('kitchenSink','检查水龙头',8,1.1,-9.2,1.1,.05,.8,0x71877e,false);box('stove',6,1.12,-9.2,1.2,.05,.7,0x36443f);box('fridge',11,1.15,-5.6,1.4,2.3,1.3,0x92998a);item('lightSwitch','检查电灯开关',4.65,1.4,3,.05,.18,.13,0xaaa58a,false);
 for(const x of [-10.8,-7]){box('shelves',x,1.1,-8.8,1.6,2.2,.65,0x655e49);for(let i=0;i<3;i++)box('storage box',x,.4+i*.6,-8.35,1.1,.45,.65,0x8b7e5c);}box('storage trunk',-10,.5,-4.5,1.8,1,1.1,0x625e4b);
 // Master, guest, child; deliberate spare locations for future authored clues.
 bed(-6.1,-7,3.6,1.9,-1);wardrobe(-11,0.8,3.6);desk(-7,-.6,3.6);bathroom('ensuite',-11,-8.9,3.6);
 bed(-10,7,3.6);wardrobe(-6,10.8,3.6);desk(-10,3,3.6);
 bed(10,7,3.6,1.5);desk(7,10.8,3.6);wardrobe(10.7,1.3,3.6);item('toys','查看玩具',6.6,3.85,3,.8,.5,.8,0x899572,true,'一些留在房间里的玩具。');item('childDrawing','查看儿童画',11.86,5.2,5,.03,.6,.8,0xb6af8c,false,'一张留在墙上的儿童画。');
 bathroom('public',6,-8.2,3.6);
 // Fire marks are static, with no invented cause or supernatural result.
 for(const [x,z]of [[10.8,4],[11.85,7],[-11.85,2]])box('fire marks',x,1.6+(x>0?3.6:0),z,.03,1.8,1.3,0x343b34,false);
 // Basement: ordinary boxes and old furniture; ritual props are all unlit.
 for(const [x,z]of [[-9,-7],[7,-7],[10,-5],[-8,-4]])box('basement boxes',x,-3.1,z,1.7,1,1.3,0x6a634c);box('discarded sofa',-9,-3.1,6,3,1,1.3,0x47564c);box('old wardrobe',-10,-2.5,2,1.8,2.2,.9,0x655842);box('stacked furniture',-6,-3,9,1.8,1.2,2,0x615942);
 item('ritualTable','查看地下室桌面',9,-2.78,7,2.8,.12,1.4,0x6b5b45,true,'桌上留下了蜡烛、书籍和相框。');for(const x of [7.9,10.1])for(const z of [6.5,7.5])box('ritual table leg',x,-3.22,z,.14,.76,.14,0x62543f);for(const x of [8.1,9.9])box('unlit candle',x,-2.57,7,.12,.3,.12,0xb3ac8f,false);box('closed book',8.9,-2.68,7,.6,.08,.45,0x73654e,false);box('empty frame',9.6,-2.495,7,.4,.45,.06,0x8f7956,false);
 // Daylight openings are scenery, not powered light sources.
 for(const y of [0,3.6])for(const [x,z,axis]of [[-11.88,8,'x'],[11.88,6,'x'],[-8,-9.88,'z'],[8,-9.88,'z']])box('window',x,y+1.9,z,axis==='x'?.03:1.8,1.4,axis==='x'?1.8:.03,0x71888c,false);
 const arrowGroup=new THREE.Group(),am=new THREE.MeshBasicMaterial({color:0xdce9a7});const cone=new THREE.Mesh(new THREE.ConeGeometry(.1,.23,4),am);cone.rotation.z=Math.PI;arrowGroup.add(cone);arrowGroup.position.set(0,2.85,11.5);arrowGroup.traverse(o=>o.userData.ignoreRay=true);arrowGroup.visible=false;scene.add(arrowGroup);arrows.set('houseExit',{group:arrowGroup,base:2.85});
 return {kind:'house',scene,walls,doors,rooms:ROOMS,ramps:RAMPS,interactables,arrows,spawn:[0,1.65,10],box,
 getColliders(){return [...walls,...doors.map(d=>d.box)];},groundHeight,
 toggleDoor(id,p){return toggleDoor(doors,id,p);},
 update(dt,p,time){updateDoors(doors,dt,p);arrowGroup.position.y=2.85+Math.sin(time*2.8)*.05;arrowGroup.rotation.y=time*.5;},
 guide(id){arrowGroup.visible=id==='houseExit';},setDaylight(progress){ambient.intensity=.95-progress*.55;sun.intensity=.65-progress*.5;},
 setView(mode){/* Future authored view-only props opt into layers 1 or 2; day one uses common layer 0. */},
 captureDoors(){return Object.fromEntries(doors.map(d=>[d.id,{angle:d.angle,target:d.target}]));},
 restoreDoors(saved={}){for(const d of doors){const v=saved[d.id];if(!v||!Number.isFinite(v.angle)||!Number.isFinite(v.target))continue;d.angle=THREE.MathUtils.clamp(v.angle,-Math.PI/2,0);d.target=THREE.MathUtils.clamp(v.target,-Math.PI/2,0);d.pivot.rotation.y=d.base+d.angle;d.pivot.updateMatrixWorld(true);d.box.setFromObject(d.mesh);}},
 dispose(){const geometries=new Set(),mats=new Set();scene.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)mats.add(o.material);});geometries.forEach(g=>g.dispose());mats.forEach(m=>m.dispose());}
 };
}

