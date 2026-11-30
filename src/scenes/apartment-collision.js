import * as THREE from 'three';

const cell=.5;
const key=(x,z)=>`${Math.floor(x/cell)},${Math.floor(z/cell)}`;
function clip(poly,height,above){
 const out=[];
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],ai=above?a.y>=height:a.y<=height,bi=above?b.y>=height:b.y<=height;
  if(ai)out.push(a);
  if(ai!==bi)out.push(a.clone().lerp(b,(height-a.y)/(b.y-a.y)));
 }
 return out;
}
export function nearPolygon(x,z,poly,radius){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[j],b=poly[i];
  if((a.z>z)!==(b.z>z)&&x<(b.x-a.x)*(z-a.z)/(b.z-a.z)+a.x)inside=!inside;
  const dx=b.x-a.x,dz=b.z-a.z,t=THREE.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz||1),0,1);
  if((x-a.x-t*dx)**2+(z-a.z-t*dz)**2<radius*radius)return true;
 }
 return inside;
}
// Index clipped triangle projections rather than room-sized merged mesh AABBs.
export function buildApartmentCollision(root){
 const obstacles=new Map(),floors=new Map(),boxes=[];let triangles=0;
 const insert=(map,poly,value)=>{
  const box=new THREE.Box3().setFromPoints(poly);
  for(let x=Math.floor(box.min.x/cell);x<=Math.floor(box.max.x/cell);x++)for(let z=Math.floor(box.min.z/cell);z<=Math.floor(box.max.z/cell);z++){
   const k=`${x},${z}`;if(!map.has(k))map.set(k,[]);map.get(k).push(value);
  }
 };
 root.updateMatrixWorld(true);
 root.traverse(o=>{
  if(!o.isMesh||!o.visible)return;
  const p=o.geometry.attributes.position,idx=o.geometry.index;
  for(let i=0;i<(idx?.count??p.count);i+=3){
   const vs=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld));
   triangles++;
   const lo=Math.min(...vs.map(v=>v.y)),hi=Math.max(...vs.map(v=>v.y));
   if(lo>=-.08&&hi<=.18&&hi-lo<.06){insert(floors,vs,{poly:vs,height:hi});continue;}
   if(hi<.2||lo>1.8)continue;
   const poly=clip(clip(vs,.2,true),1.8,false);
   if(poly.length>=2)insert(obstacles,poly,poly);
  }
 });
 // A compact debug representation of occupied cells; actual collision is exact
 // against the clipped projections inside each cell.
 for(const k of obstacles.keys()){
  const [x,z]=k.split(',').map(Number);
  boxes.push(new THREE.Box3(new THREE.Vector3(x*cell,.2,z*cell),new THREE.Vector3((x+1)*cell,1.8,(z+1)*cell)));
 }
 return {
  triangles,boxes,
  debugGeometry(){
   const polygons=new Set(),edges=new Set(),positions=[];
   for(const list of obstacles.values())for(const poly of list)polygons.add(poly);
   const line=(ax,ay,az,bx,by,bz)=>positions.push(ax,ay,az,bx,by,bz);
   for(const poly of polygons)for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];if(Math.hypot(a.x-b.x,a.z-b.z)<.001)continue;
    const ends=[`${Math.round(a.x*1000)},${Math.round(a.z*1000)}`,`${Math.round(b.x*1000)},${Math.round(b.z*1000)}`].sort(),edge=ends.join(':');if(edges.has(edge))continue;edges.add(edge);
    line(a.x,.2,a.z,b.x,.2,b.z);line(a.x,1.8,a.z,b.x,1.8,b.z);line(a.x,.2,a.z,a.x,1.8,a.z);
   }
   return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  },
  blocked(x,z,radius=.24){
   const seen=new Set();
   for(let ix=Math.floor((x-radius)/cell);ix<=Math.floor((x+radius)/cell);ix++)for(let iz=Math.floor((z-radius)/cell);iz<=Math.floor((z+radius)/cell);iz++)for(const poly of obstacles.get(`${ix},${iz}`)||[]){if(seen.has(poly))continue;seen.add(poly);if(nearPolygon(x,z,poly,radius))return true;}
   return false;
  },
  groundHeight(x,z){let h=null;for(const f of floors.get(key(x,z))||[])if(nearPolygon(x,z,f.poly,1e-5))h=Math.max(h??-Infinity,f.height);return h;},
 };
}
