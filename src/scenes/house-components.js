import * as THREE from 'three';
// Architecture only: separate broad coplanar surfaces, retain all triangles/UVs.
// Furniture, fixtures, curtains and small source objects retain their authored grouping.
export function splitHouseArchitecture(world){
 const report=[];world.root.updateMatrixWorld(true);
 for(const mesh of [...world.components]){
 if(!/^Casa_(Ladrillos|Pared|Madera4|Madera5|Techo|Pared2)_|^Piso00[15]_/.test(mesh.name)||Array.isArray(mesh.material))continue;
 const geometry=mesh.geometry,p=geometry.attributes.position,idx=geometry.index,groups=new Map();
 for(let i=0;i<(idx?.count??p.count);i+=3){const indices=[0,1,2].map(k=>idx?idx.getX(i+k):i+k),v=indices.map(j=>new THREE.Vector3().fromBufferAttribute(p,j).applyMatrix4(mesh.matrixWorld)),n=new THREE.Vector3().subVectors(v[1],v[0]).cross(new THREE.Vector3().subVectors(v[2],v[0])).normalize();let key='detail';for(const axis of['x','y','z'])if(Math.abs(n[axis])>.999){key=axis+':'+(Math.round(v[0][axis]*50)/50).toFixed(2);break;}if(!groups.has(key))groups.set(key,[]);groups.get(key).push(...indices);}
 if(groups.size<2||groups.size>160)continue;const pieces=[];for(const [key,indices]of groups){const g=new THREE.BufferGeometry();for(const [name,a]of Object.entries(geometry.attributes))g.setAttribute(name,a);g.setIndex(indices);g.computeBoundingBox();g.computeBoundingSphere();const part=new THREE.Mesh(g,mesh.material);part.name=mesh.name+' / '+key;part.castShadow=mesh.castShadow;part.receiveShadow=mesh.receiveShadow;part.position.copy(mesh.position);part.quaternion.copy(mesh.quaternion);part.scale.copy(mesh.scale);part.userData={...mesh.userData,editorKey:mesh.userData.editorKey+':surface:'+key};mesh.parent.add(part);pieces.push(part);}
 mesh.removeFromParent();world.components.splice(world.components.indexOf(mesh),1,...pieces);report.push({source:mesh.name,surfaces:pieces.length});
 }
 return report;
}
