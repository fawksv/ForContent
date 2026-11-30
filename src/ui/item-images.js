import * as THREE from 'three';
import {loadModel} from '../core/model-cache.js';
import {ITEMS} from '../survival/config.js';
// Photograph the same mesh used in the world, once per item type. No live 3D UI.
const cache=new Map();
export function itemImage(item,system){
 if(cache.has(item))return cache.get(item);
 const promise=(async()=>{
  const scene=new THREE.Scene(),root=new THREE.Group();scene.add(root);
  if(ITEMS[item].model){const source=await loadModel(ITEMS[item].model);system.mountItem(root,item,source.scene);}else root.add(system.makeModel(item));
  const box=new THREE.Box3().setFromObject(root),center=box.getCenter(new THREE.Vector3()),size=box.getSize(new THREE.Vector3()),extent=Math.max(size.x,size.y,size.z)*.75;
  root.position.sub(center);scene.add(new THREE.HemisphereLight(0xffffff,0x777b81,3));const light=new THREE.DirectionalLight(0xffffff,4);light.position.set(2,3,4);scene.add(light);
  const camera=new THREE.OrthographicCamera(-extent,extent,extent,-extent,.001,10);camera.position.set(1, .8, 1.5);camera.lookAt(0,0,0);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});renderer.setSize(192,192);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.render(scene,camera);const url=renderer.domElement.toDataURL('image/png');renderer.dispose();renderer.forceContextLoss();
  root.traverse(o=>{if(o.material&&ITEMS[item].model)for(const m of Array.isArray(o.material)?o.material:[o.material])m.dispose();});return url;
 })();cache.set(item,promise);promise.catch(()=>cache.delete(item));return promise;
}
