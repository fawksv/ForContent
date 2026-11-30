import * as THREE from 'three';
import {nearPolygon} from './apartment-collision.js';
// Shared triangle grid supports merged architecture on every floor and stairs.
export function buildHouseCollision(root){
 const grid=new Map(),cell=1;let triangles=0;root.updateMatrixWorld(true);
 root.traverse(o=>{if(!o.isMesh||!visible(o)||o.userData.noCollision)return;const p=o.geometry.attributes.position,idx=o.geometry.index;
 for(let i=0;i<(idx?.count??p.count);i+=3){const v=[0,1,2].map(k=>new THREE.Vector3().fromBufferAttribute(p,idx?idx.getX(i+k):i+k).applyMatrix4(o.matrixWorld));const normal=new THREE.Vector3().subVectors(v[1],v[0]).cross(new THREE.Vector3().subVectors(v[2],v[0])).normalize(),b=new THREE.Box3().setFromPoints(v);const t={v,normal,b};triangles++;for(let x=Math.floor(b.min.x);x<=Math.floor(b.max.x);x++)for(let z=Math.floor(b.min.z);z<=Math.floor(b.max.z);z++){const k=x+','+z;if(!grid.has(k))grid.set(k,[]);grid.get(k).push(t);}}
 });
 function candidates(x,z,r=0){const s=new Set();for(let a=Math.floor(x-r);a<=Math.floor(x+r);a++)for(let b=Math.floor(z-r);b<=Math.floor(z+r);b++)for(const t of grid.get(a+','+b)||[])s.add(t);return s;}
 function clip(poly,y,above){const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],ai=above?a.y>=y:a.y<=y,bi=above?b.y>=y:b.y<=y;if(ai)out.push(a);if(ai!==bi)out.push(a.clone().lerp(b,(y-a.y)/(b.y-a.y)));}return out;}
 return {triangles,
 groundHeight(x,z,current=0){let h=null;for(const t of candidates(x,z)){if(Math.abs(t.normal.y)<.55||!nearPolygon(x,z,t.v,.00001))continue;const y=t.v[0].y-(t.normal.x*(x-t.v[0].x)+t.normal.z*(z-t.v[0].z))/t.normal.y;if(y<=current+.27&&y>=current-.32)h=Math.max(h??-Infinity,y);}return h;},
 blocked(x,z,feet,r=.24){for(const t of candidates(x,z,r)){if(t.b.max.y<=feet+.28||t.b.min.y>=feet+1.78)continue;const poly=clip(clip(t.v,feet+.28,true),feet+1.78,false);if(poly.length>=2&&nearPolygon(x,z,poly,r))return true;}return false;},
 debugGeometry(){const a=[];for(const ts of grid.values())for(const t of ts)if(Math.abs(t.normal.y)<.55)for(let i=0;i<3;i++)a.push(...t.v[i].toArray(),...t.v[(i+1)%3].toArray());return new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(a,3));}
 };
}
function visible(o){for(;o;o=o.parent)if(!o.visible)return false;return true;}
