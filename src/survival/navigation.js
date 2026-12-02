import * as THREE from 'three';
class MinHeap {
 constructor(first){this.items=[first];}
 get length(){return this.items.length;}
 push(value){const a=this.items;let i=a.length;a.push(value);while(i){const p=(i-1)>>1;if(a[p].f<=value.f)break;a[i]=a[p];i=p;}a[i]=value;}
 pop(){const a=this.items,first=a[0],last=a.pop();if(a.length){let i=0;while(i*2+1<a.length){let j=i*2+1;if(j+1<a.length&&a[j+1].f<a[j].f)j++;if(a[j].f>=last.f)break;a[i]=a[j];i=j;}a[i]=last;}return first;}
}
// Lazy collision-sampled A*. Height is part of the key: floors never connect
// unless a sequence of supported steps exists (same ground rules as Player).
export class HouseNavigation {
 constructor(world){this.world=world;this.step=.32;this.jobs=[];const rooms=world.rooms||[];this.bounds=rooms.length?{minX:Math.min(...rooms.map(r=>r.x-r.w/2))-1,maxX:Math.max(...rooms.map(r=>r.x+r.w/2))+1,minZ:Math.min(...rooms.map(r=>r.z-r.d/2))-1,maxZ:Math.max(...rooms.map(r=>r.z+r.d/2))+1}:null;}
 valid(p,r=.24,doors=true){const w=this.world,h=w.groundHeight(p.x,p.z,p.y);return h!==null&&Math.abs(h-p.y)<.29&&!w.blocked(p.x,p.z,h,r)&&(!doors||!(w.getColliders?.()||[]).some(b=>{if(doors==='plan'&&b.door&&(Math.abs(b.door.angle)<.12||b.door.pivot.position.y-p.y>.3))return false;return b.blocksBody?b.blocksBody(p.x,p.z,h,r):b.max.y>h+.15&&b.min.y<h+1.8&&p.x+r>b.min.x&&p.x-r<b.max.x&&p.z+r>b.min.z&&p.z-r<b.max.z;}));}
 segment(a,b,r=.24,doors=true){const n=Math.ceil(a.distanceTo(b)/.12);let p=a.clone();for(let i=1;i<=n;i++){const t=a.clone().lerp(b,i/n),h=this.world.groundHeight(t.x,t.z,p.y);if(h===null)return false;t.y=h;if(!this.valid(t,r,doors))return false;p=t;}return Math.abs(p.y-b.y)<.3;}
 *search(start,end,r=.24,operable=false){const planning=operable?false:'plan';yield null;if(start.distanceTo(end)<3&&this.segment(start,end,r,planning))return [end.clone()];const step=this.step,key=p=>`${Math.round((p.x-start.x)/step)},${Math.round(p.y/.16)},${Math.round((p.z-start.z)/step)}`,heur=p=>Math.hypot(p.x-end.x,p.z-end.z)+Math.abs(p.y-end.y)*2;
 const first={p:start.clone(),g:0,f:heur(start),parent:null},open=new MinHeap(first),cost=new Map([[key(start),0]]);let found=null;const stats=this.searchStats={nodes:0,minY:start.y,maxY:start.y,closest:start.distanceTo(end)};
 for(let count=0;open.length&&count<40000;count++){yield null;const n=open.pop();if(n.g>cost.get(key(n.p))+.00001)continue;stats.nodes++;stats.minY=Math.min(stats.minY,n.p.y);stats.maxY=Math.max(stats.maxY,n.p.y);if(n.p.distanceTo(end)<stats.closest){stats.closest=n.p.distanceTo(end);stats.closestPoint=n.p.toArray();}if(n.p.distanceTo(end)<.48&&this.segment(n.p,end,r,planning)){found=n;break;}
 for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){const p=n.p.clone().add(new THREE.Vector3(dx*step,0,dz*step));const bounds=this.bounds;if(bounds&&(p.x<bounds.minX||p.x>bounds.maxX||p.z<bounds.minZ||p.z>bounds.maxZ))continue;const h=this.world.groundHeight(p.x,p.z,n.p.y);if(h===null)continue;p.y=h;if(!this.segment(n.p,p,r,planning))continue;const k=key(p),g=n.g+Math.hypot(dx,dz)*step+Math.abs(h-n.p.y);if((cost.get(k)??Infinity)<=g)continue;cost.set(k,g);open.push({p,g,f:g+heur(p),parent:n});}}
 stats.found=!!found;if(!found)return operable?[]:yield* this.search(start,end,r,true);const path=[end.clone()];for(let n=found;n?.parent;n=n.parent)path.unshift(n.p);return path;
 }
 path(start,end,r=.24){const search=this.search(start,end,r);let result;do{result=search.next();}while(!result.done);return result.value;}
 cancel(enemy){this.jobs=this.jobs.filter(j=>j.enemy!==enemy);enemy.pendingPath=false;enemy.path=[];enemy.destination=null;enemy.retreat=null;enemy.replan=0;}
 tick(){const start=performance.now();while(this.jobs.length&&performance.now()-start<1.5){const job=this.jobs[0],result=job.search.next();if(result.done){job.enemy.path=result.value;job.enemy.pendingPath=false;this.jobs.shift();}else{this.jobs.push(this.jobs.shift());}}}
 move(enemy,target,speed,dt){
 const r=enemy.cfg.radius,before=enemy.position.clone();
 // Keep doors open while a moving actor occupies their doorway, including pauses.
 for(const door of this.world.doors||[]){const local=door.pivot.worldToLocal(enemy.position.clone()).applyAxisAngle(new THREE.Vector3(0,1,0),door.angle);const width=door.mesh.geometry?.parameters?.width??1.2;if(local.y>-.3&&local.y<2&&local.x>-r&&local.x<width+r&&Math.abs(local.z)<r+.65){door.target=door.swing??-Math.PI/2;door.holdOpen=.8;}}
 enemy.trail??=[];
 if(this.valid(before,r)&&(!enemy.trail.length||enemy.trail.at(-1).distanceTo(before)>.2)){enemy.trail.push(before.clone());if(enemy.trail.length>20)enemy.trail.shift();}
 if(enemy.retreat){
  const next=before.clone().lerp(enemy.retreat,Math.min(1,Math.max(speed,1)*dt/(before.distanceTo(enemy.retreat)||1)));
  // A moving leaf may already overlap us; retrace known ground without crossing walls.
  if(this.segment(before,next,r,this.valid(before,r)?true:false))enemy.position.copy(next);else enemy.retreat=null;
  if(enemy.retreat&&enemy.position.distanceTo(enemy.retreat)<.06)enemy.retreat=null;
  enemy.replan=0;return false;
 }
 enemy.replan=(enemy.replan||0)-dt;if(!enemy.destination||enemy.destination.distanceTo(target)>.65||(enemy.replan<=0&&!enemy.path?.length)){if(!enemy.pendingPath){if(enemy.position.distanceTo(target)<2&&this.segment(enemy.position,target,enemy.cfg.radius,'plan'))enemy.path=[target.clone()];else{enemy.pendingPath=true;this.jobs.push({enemy,search:this.search(enemy.position.clone(),target.clone(),enemy.cfg.radius)});}enemy.destination=target.clone();enemy.replan=2;}}
 const want=enemy.path?.length?speed:0,accel=enemy.cfg.accel??8,decel=enemy.cfg.decel??10;let current=enemy.moveSpeed||0;current=want>current?Math.min(want,current+accel*dt):Math.max(want,current-decel*dt);enemy.moveSpeed=current;
 let budget=current*dt;while(enemy.path?.length&&budget>0){const next=enemy.path[0],distance=enemy.position.distanceTo(next),p=enemy.position.clone().lerp(next,Math.min(1,budget/(distance||1)));if(!this.segment(enemy.position,p,enemy.cfg.radius)){for(const door of this.world.doors||[])if(door.box.distanceToPoint(enemy.position.clone().add(new THREE.Vector3(0,.8,0)))<r+.5){const local=door.pivot.worldToLocal(enemy.position.clone()).applyAxisAngle(new THREE.Vector3(0,1,0),door.angle),clearLeaf=Math.abs(door.angle)>1&&Math.abs(local.z)>r+.22;const close=clearLeaf||door.pivot.position.y-enemy.position.y>.3;door.target=close?0:door.swing??-Math.PI/2;door.holdOpen=close?0:.8;}enemy.replan=Math.min(enemy.replan,.4);break;}enemy.yaw=Math.atan2(next.x-enemy.position.x,next.z-enemy.position.z);enemy.position.copy(p);const used=Math.min(distance,budget);budget-=used;if(distance<=used+.001)enemy.path.shift();else break;}
 const moved=before.distanceTo(enemy.position);
 enemy.stuck=(enemy.path?.length||!enemy.pendingPath)&&enemy.position.distanceTo(target)>.5&&moved<.001?(enemy.stuck||0)+dt:0;
 if(enemy.stuck>1){
  enemy.stuck=0;enemy.moveSpeed=0;enemy.replan=0;enemy.path=[];
  this.jobs=this.jobs.filter(j=>j.enemy!==enemy);enemy.pendingPath=false;
  // Prefer retreat along the actual travelled route; no teleport or wall crossing.
  let safe=enemy.trail.findLast(p=>p.distanceTo(enemy.position)>.3&&p.distanceTo(enemy.position)<1.2&&this.valid(p,r)&&this.segment(enemy.position,p,r,false));
  if(!safe){
   for(const door of this.world.doors||[]){
    const width=door.mesh.geometry?.parameters?.width??1.2,delta=enemy.position.clone().sub(door.pivot.getWorldPosition(new THREE.Vector3()));if(Math.abs(delta.y)>.5)continue;delta.y=0;
    if(delta.length()>width+r+.8||delta.length()<.01)continue;
    for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2]){
     const p=enemy.position.clone().add(delta.clone().normalize().applyAxisAngle(new THREE.Vector3(0,1,0),angle).multiplyScalar(.8)),h=this.world.groundHeight(p.x,p.z,p.y);
     if(h===null)continue;p.y=h;
     if(this.valid(p,r)&&this.segment(enemy.position,p,r,this.valid(enemy.position,r))){safe=p;break;}
    }
    if(safe)break;
   }
  }
  if(safe){enemy.retreat=safe.clone();enemy.trail=enemy.trail.filter(p=>p.distanceTo(safe)>.05);}
 }
 return enemy.position.distanceTo(target)<.5;
 }
}
