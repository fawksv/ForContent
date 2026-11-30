import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const loader=new GLTFLoader();
const pending=new Map();
const loaded=new Map();
export const modelUrl=file=>file.startsWith('/')?file:'/assets/models/'+file;
export function loadModel(file){
 const url=modelUrl(file);
 if(loaded.has(url))return Promise.resolve(loaded.get(url));
 if(pending.has(url))return pending.get(url);
 const request=new Promise((resolve,reject)=>{
  loader.load(url,gltf=>{loaded.set(url,gltf);pending.delete(url);resolve(gltf);},undefined,error=>{pending.delete(url);reject(error);});
 });
 pending.set(url,request);
 return request;
}
export function cloneModel(file){
 const gltf=loaded.get(modelUrl(file));
 return gltf?gltf.scene.clone(true):null;
}
export function preloadModels(files){
 return Promise.all([...new Set(files.filter(Boolean))].map(file=>loadModel(file)));
}
