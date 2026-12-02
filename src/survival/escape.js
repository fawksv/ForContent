import * as THREE from 'three';
import {OFFERINGS} from '../story/escape-config.js';
import {offeringShape,makeOffering} from './offering-models.js';
import {HouseNavigation} from './navigation.js';
const v=a=>new THREE.Vector3(...a);
export function validEscape(d,spawns){return d?.version===1&&Array.isArray(d.inserted)&&new Set(d.inserted).size===d.inserted.length&&d.inserted.every(item=>OFFERINGS.some(o=>o.item===item)&&Object.values(spawns).some(s=>s.item===item&&s.status==='consumed'))&&OFFERINGS.every(o=>Object.values(spawns).filter(s=>s.item===o.item).length===1);}
export function initializeOfferings(data,points,eligible,random=Math.random){
 if(data.escape)return false;
 const chosen=[],spaces=new Map();
 for(const p of points.filter(p=>p.id.startsWith('surface:')&&eligible(p))){const id=p.spaceId||p.room;if(!id)continue;if(!spaces.has(id))spaces.set(id,[]);spaces.get(id).push(p);}
 if(spaces.size<3)throw Error('缺少三个独立房间可供Keeper守护');
 const roll=n=>Math.min(n-1,Math.max(0,Math.floor(random()*n)));
 for(const o of OFFERINGS){const rooms=[...spaces.keys()],room=rooms[roll(rooms.length)],surfaces=spaces.get(room),p=surfaces[roll(surfaces.length)];spaces.delete(room);chosen.push({...p,id:'offering:'+o.item,item:o.item,status:'available',instanceId:null,remaining:0,replacements:0,rotation:[0,0,0]});}
 for(const p of chosen)data.spawns[p.id]=p;
 data.escape={version:1,inserted:[]};return true;
}
export class EscapeSystem {
 constructor(system){this.s=system;this.sockets=[];}
 get data(){return this.s.state?.data.escape;}
 get restored(){return this.data?.inserted.length===3;}
 guardFor(p){const g=this.s.g,nav=this.nav,room=g.world.rooms.find(r=>r.id===p.room);if(!room)return null;
 for(let ring=.8;ring<=1.4;ring+=.3)for(let i=0;i<16;i++){const a=i*Math.PI/8,x=p.position[0]+Math.cos(a)*ring,z=p.position[2]+Math.sin(a)*ring,h=g.world.groundHeight(x,z,room.floor);if(h!==null&&Math.abs(h-room.floor)<.3&&nav.valid(new THREE.Vector3(x,h,z),.3,false))return {id:'guard:'+p.id,itemId:p.id,room:p.room,position:[x,h+1.65,z],rotation:[0,Math.atan2(p.position[0]-x,p.position[2]-z),0],radius:.4};}return null;
 }
 candidates(){const s=this.s,g=s.g,result=[],down=new THREE.Vector3(0,-1,0);g.world.scene.updateMatrixWorld(true);
  for(const point of g.world.spawnPoints.filter(p=>p.id.startsWith('surface:'))){const mesh=g.world.components.find(o=>o.name===point.surface);if(!mesh)continue;const bounds=new THREE.Box3().setFromObject(mesh),size=bounds.getSize(new THREE.Vector3());
   for(const [fx,fz]of [[.3,.3],[.7,.7],[.3,.7],[.7,.3],[.5,.5]]){const x=bounds.min.x+size.x*fx,z=bounds.min.z+size.z*fz;
    if(Object.values(s.state.data.spawns).some(p=>p.status==='available'&&p.item&&Math.hypot(p.position[0]-x,p.position[2]-z)<.34&&Math.abs(p.position[1]-point.position[1])<.4))continue;
    const ray=new THREE.Raycaster(new THREE.Vector3(x,bounds.max.y+.1,z),down,0,size.y+.2),hit=ray.intersectObject(mesh,true).find(h=>h.face?.normal.clone().transformDirection(h.object.matrixWorld).y>.8);if(!hit)continue;
    const candidate={...point,position:[x,hit.point.y+.015,z]},guard=this.guardFor(candidate);if(!guard)continue;
    const eye=v(guard.position),delta=v(candidate.position).sub(eye),sight=new THREE.Raycaster(eye,delta.clone().normalize(),0,delta.length()-.08);if(sight.intersectObject(g.world.root,true).some(h=>g.player.visible(h.object)&&!h.object.userData.noCollision))continue;
    result.push(candidate);break;
   }
  }return result;
 }
 enter(){const s=this.s,g=s.g;this.nav=new HouseNavigation(g.world);if(s.state.isNew)delete s.state.data.spawns['test-quest'];const added=initializeOfferings(s.state.data,this.data?[]:this.candidates(),p=>!!this.guardFor(p));this.guards=new Map();for(const o of OFFERINGS){const p=s.state.data.spawns['offering:'+o.item],guard=this.guardFor(p);if(!guard)throw Error('祭品守护点失效：'+o.item);this.guards.set(p.id,guard);}
 this.mount();this.refresh();if(added)s.state.sync();
 }
 mount(){const g=this.s.g;for(const cfg of OFFERINGS){let door=cfg.door?g.world.doors.find(d=>d.id===cfg.door):null;if(!door){const room=g.world.rooms.find(r=>r.id===cfg.room);door=g.world.doors.filter(d=>d.id!=='houseExit').sort((a,b)=>Math.hypot(a.pivot.position.x-room.x,a.pivot.position.z-room.z)+Math.abs(a.pivot.position.y-room.floor)*5-Math.hypot(b.pivot.position.x-room.x,b.pivot.position.z-room.z)-Math.abs(b.pivot.position.y-room.floor)*5)[0];}if(!door)throw Error('缺少祭品房门：'+cfg.room);
 const bounds=door.mesh.geometry.boundingBox||(door.mesh.geometry.computeBoundingBox(),door.mesh.geometry.boundingBox),center=bounds.getCenter(new THREE.Vector3());
 for(const side of [-1,1]){const root=new THREE.Group();root.position.set(center.x,center.y,bounds[side>0?'max':'min'].z+side*.014);root.rotation.y=side<0?Math.PI:0;root.userData={id:'socket:'+cfg.item,offering:cfg.item,label:'嵌入'+({seal_disc:'古旧金属圆盘',seal_stone:'石质三角碎片',seal_wood:'烧焦木牌'}[cfg.item])};
 const inset=new THREE.Mesh(new THREE.ShapeGeometry(offeringShape(cfg.item)),new THREE.MeshStandardMaterial({color:0x080707,roughness:1,side:THREE.DoubleSide}));root.add(inset);const edge=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.ExtrudeGeometry(offeringShape(cfg.item),{depth:.008,bevelEnabled:false})),new THREE.LineBasicMaterial({color:0x8a7660}));edge.userData.ignoreRay=true;root.add(edge);
 const fitted=makeOffering(cfg.item);fitted.children[0].rotation.x=0;fitted.children[0].position.y=0;fitted.position.set(0,0,.003);fitted.visible=false;root.add(fitted);door.mesh.add(root);g.world.interactables.push(root);this.sockets.push({root,fitted,item:cfg.item,door:door.id});}
 }}
 refresh(){const unlocked=this.s.state.data.space.basementEncounterCompleted;for(const socket of this.sockets){socket.root.visible=unlocked;socket.fitted.visible=this.data.inserted.includes(socket.item);socket.root.userData.label=socket.fitted.visible?'媒介已归位':socket.root.userData.label;}
 if(this.restored){const space=this.s.state.data.space;space.randomSpaceEnabled=false;for(const c of space.connections)c.active=false;const walker=this.s.enemies.instances.get('walker');if(walker){walker.portalId=null;walker.portalQueue=[];}}}
 insert(item){const s=this.s,g=s.g;if(!s.enabled||!g.gate.act||!s.state.data.space.basementEncounterCompleted||this.data.inserted.includes(item)||!OFFERINGS.some(o=>o.item===item))return false;const id=s.state.data.inventory.find(id=>s.state.data.spawns[id].item===item);if(!id)return false;if(!s.state.consumeQuest(id))return false;this.data.inserted.push(item);this.refresh();s.hud();g.houseStory.apply();s.commit('offering_inserted');return true;}
 clear(){for(const {root}of this.sockets){const w=this.s.g.world;if(w)w.interactables=w.interactables.filter(o=>o!==root);this.s.disposeModel(root);}this.sockets=[];this.guards=null;}
}
