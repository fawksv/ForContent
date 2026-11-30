import * as THREE from 'three';
// Separate the configured original front panel; retain original vertices / UVs.
// Decorative cupboards without a validated configuration remain unchanged.
export function bindHidingDoors(world){
 world.hidingDoors=new Map();world.root.updateMatrixWorld(true);
 for(const spot of world.logic.closets){const mesh=world.components.find(o=>o.name===spot.component);if(!mesh||Array.isArray(mesh.material))continue;const box=new THREE.Box3().setFromObject(mesh),axis=spot.doorAxis??'x',edge=box[spot.doorSide==='min'?'min':'max'][axis],source=mesh.geometry,attr=source.attributes.position,index=source.index,front=[],body=[];
 for(let i=0;i<(index?.count??attr.count);i+=3){const ids=[0,1,2].map(k=>index?index.getX(i+k):i+k),vs=ids.map(j=>new THREE.Vector3().fromBufferAttribute(attr,j).applyMatrix4(mesh.matrixWorld));(vs.every(v=>Math.abs(v[axis]-edge)<spot.doorThickness)?front:body).push(...ids);}
 if(front.length<6||!body.length)continue;
 const make=indices=>{const geo=new THREE.BufferGeometry();for(const [name,a]of Object.entries(source.attributes))geo.setAttribute(name,a);geo.setIndex(indices);geo.computeBoundingBox();geo.computeBoundingSphere();return geo;};
 mesh.geometry=make(body);const leaf=new THREE.Mesh(make(front),mesh.material);leaf.name=spot.id+':original-front';leaf.position.copy(mesh.position);leaf.quaternion.copy(mesh.quaternion);leaf.scale.copy(mesh.scale);leaf.userData={id:'closet:'+spot.id,hidingSpot:spot.id,label:'进入衣柜躲藏',noCollision:true};mesh.parent.add(leaf);const pivot=new THREE.Group();pivot.name=spot.id+':hinge';pivot.position.set(edge,box.min.y,box.min.z);world.scene.add(pivot);pivot.attach(leaf);world.hidingDoors.set(spot.id,pivot);
 }
}
