import * as THREE from 'three';
// Lazy collision-sampled A*. Height is part of the key: floors never connect
// unless a sequence of supported steps exists (same ground rules as Player).
export class HouseNavigation {
 constructor(world){this.world=world;this.step=.32;this.jobs=[];const rooms=world.rooms||[];this.bounds=rooms.length?{minX:Math.min(...rooms.map(r=>r.x-r.w/2))-1,maxX:Math.max(...rooms.map(r=>r.x+r.w/2))+1,minZ:Math.min(...rooms.map(r=>r.z-r.d/2))-1,maxZ:Math.max(...rooms.map(r=>r.z+r.d/2))+1}:null;}
 valid(p,r=.24,doors=true){const w=this.world,h=w.groundHeight(p.x,p.z,p.y);return h!==null&&Math.abs(h-p.y)<.29&&!w.blocked(p.x,p.z,h,r)&&(!doors||!(w.getColliders?.()||[]).some(b=>b.max.y>h+.15&&b.min.y<h+1.8&&p.x+r>b.min.x&&p.x-r<b.max.x&&p.z+r>b.min.z&&p.z-r<b.max.z));}
 segment(a,b,r=.24,doors=true){const n=Math.ceil(a.distanceTo(b)/.12);let p=a.clone();for(let i=1;i<=n;i++){const t=a.clone().lerp(b,i/n),h=this.world.groundHeight(t.x,t.z,p.y);if(h===null)return false;t.y=h;if(!this.valid(t,r,doors))return false;p=t;}return Math.abs(p.y-b.y)<.3;}
 *search(start,end,r=.24){yield null;if(start.distanceTo(end)<3&&this.segment(start,end,r,false))return [end.clone()];const step=this.step,key=p=>`${Math.round((p.x-start.x)/step)},${Math.round(p.y/.16)},${Math.round((p.z-start.z)/step)}`,heur=p=>Math.hypot(p.x-end.x,p.z-end.z)+Math.abs(p.y-end.y)*2;
 const first={p:start.clone(),g:0,f:heur(start),parent:null},open=[first],cost=new Map([[key(start),0]]);let found=null;
 for(let count=0;open.length&&count<12000;count++){yield null;let best=0;for(let i=1;i<open.length;i++)if(open[i].f<open[best].f)best=i;const n=open.splice(best,1)[0];if(n.p.distanceTo(end)<.48&&this.segment(n.p,end,r,false)){found=n;break;}
 for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1]]){const p=n.p.clone().add(new THREE.Vector3(dx*step,0,dz*step));const bounds=this.bounds;if(bounds&&(p.x<bounds.minX||p.x>bounds.maxX||p.z<bounds.minZ||p.z>bounds.maxZ))continue;const h=this.world.groundHeight(p.x,p.z,n.p.y);if(h===null)continue;p.y=h;if(!this.segment(n.p,p,r,false))continue;const k=key(p),g=n.g+step+Math.abs(h-n.p.y);if((cost.get(k)??Infinity)<=g)continue;cost.set(k,g);open.push({p,g,f:g+heur(p),parent:n});}}
 if(!found)return [];const path=[end.clone()];for(let n=found;n?.parent;n=n.parent)path.unshift(n.p);return path;
 }
 path(start,end,r=.24){const search=this.search(start,end,r);let result;do{result=search.next();}while(!result.done);return result.value;}
 tick(){const start=performance.now();while(this.jobs.length&&performance.now()-start<1.5){const job=this.jobs[0],result=job.search.next();if(result.done){job.enemy.path=result.value;job.enemy.pendingPath=false;this.jobs.shift();}else{this.jobs.push(this.jobs.shift());}}}
 move(enemy,target,speed,dt){enemy.replan=(enemy.replan||0)-dt;if(!enemy.destination||enemy.destination.distanceTo(target)>.65||enemy.replan<=0){if(!enemy.pendingPath){if(enemy.position.distanceTo(target)<2&&this.segment(enemy.position,target,enemy.cfg.radius,false))enemy.path=[target.clone()];else{enemy.pendingPath=true;this.jobs.push({enemy,search:this.search(enemy.position.clone(),target.clone(),enemy.cfg.radius)});}enemy.destination=target.clone();enemy.replan=2;}}
 const want=enemy.path?.length?speed:0,accel=enemy.cfg.accel??8,decel=enemy.cfg.decel??10;let current=enemy.moveSpeed||0;current=want>current?Math.min(want,current+accel*dt):Math.max(want,current-decel*dt);enemy.moveSpeed=current;
 let budget=current*dt;while(enemy.path?.length&&budget>0){const next=enemy.path[0],distance=enemy.position.distanceTo(next),p=enemy.position.clone().lerp(next,Math.min(1,budget/(distance||1)));if(!this.segment(enemy.position,p,enemy.cfg.radius)){for(const door of this.world.doors||[])if(door.pivot.position.distanceTo(enemy.position)<2&&Math.abs(door.target)<.1)door.target=door.swing??-Math.PI/2;enemy.replan=Math.min(enemy.replan,.4);break;}enemy.yaw=Math.atan2(next.x-enemy.position.x,next.z-enemy.position.z);enemy.position.copy(p);const used=Math.min(distance,budget);budget-=used;if(distance<=used+.001)enemy.path.shift();else break;}
 return enemy.position.distanceTo(target)<.5;
 }
}
