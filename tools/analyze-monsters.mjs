import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
const walk=p=>fs.readdirSync(p,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(p,e.name)):[path.join(p,e.name)]);
const reports=[];
for(const file of walk('public/assets/models').filter(p=>/(walker|hugger|keeper)/i.test(path.basename(p)))){
 const b=fs.readFileSync(file);if(b.toString('ascii',0,4)!=='glTF')continue;
 const j=JSON.parse(b.subarray(20,20+b.readUInt32LE(12))),binStart=28+b.readUInt32LE(12);
 const objects=j.nodes.map(n=>{const o=new THREE.Object3D();if(n.matrix)o.applyMatrix4(new THREE.Matrix4().fromArray(n.matrix));else {if(n.translation)o.position.fromArray(n.translation);if(n.rotation)o.quaternion.fromArray(n.rotation);if(n.scale)o.scale.fromArray(n.scale);}return o;});
 j.nodes.forEach((n,i)=>(n.children||[]).forEach(c=>objects[i].add(objects[c])));const root=new THREE.Group();j.scenes[j.scene||0].nodes.forEach(i=>root.add(objects[i]));root.updateMatrixWorld(true);
 const bounds=new THREE.Box3();let triangles=0;
 j.nodes.forEach((n,i)=>{if(n.mesh===undefined)return;for(const p of j.meshes[n.mesh].primitives){const a=j.accessors[p.attributes.POSITION];bounds.union(new THREE.Box3(new THREE.Vector3(...a.min),new THREE.Vector3(...a.max)).applyMatrix4(objects[i].matrixWorld));triangles+=(j.accessors[p.indices]?.count??a.count)/3;}});
 const images=(j.images||[]).map(i=>{const v=j.bufferViews[i.bufferView],data=v?b.subarray(binStart+(v.byteOffset||0),binStart+(v.byteOffset||0)+v.byteLength):null;let size=null;if(data?.subarray(1,4).toString()==='PNG')size=[data.readUInt32BE(16),data.readUInt32BE(20)];if(data?.[0]===255&&data?.[1]===216){let k=2;while(k+8<data.length){if(data[k]!==255){k++;continue;}const marker=data[k+1];if([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(marker)){size=[data.readUInt16BE(k+7),data.readUInt16BE(k+5)];break;}if(marker===216||marker===217){k+=2;continue;}const length=data.readUInt16BE(k+2);if(length<2)break;k+=2+length;}}return {...i,bytes:v?.byteLength,size};});
 reports.push({file,bytes:b.length,format:'GLB 2',triangles,meshes:j.meshes.length,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray(),size:bounds.getSize(new THREE.Vector3()).toArray()},hierarchy:j.nodes.map((n,i)=>({i,...n})),skins:j.skins||[],animations:(j.animations||[]).map(a=>({name:a.name,channels:a.channels.length,duration:Math.max(...a.samplers.map(s=>j.accessors[s.input].max?.[0]||0))})),materials:j.materials,images,orientation:'glTF +Y up; forward alignment requires visual calibration in editor',animationFallback:j.animations?.length?'existing run clip; procedural other states':'procedural pose / root motion only, no authored animation'});
}
fs.writeFileSync('docs/monster-assets.json',JSON.stringify(reports,null,2));console.log(reports.map(({file,triangles,animations,bounds})=>({file,triangles,animations,bounds})));
