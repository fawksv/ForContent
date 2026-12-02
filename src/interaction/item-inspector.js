import * as THREE from 'three';

// Presentation only: original objects move into a small lit overlay scene.
// Geometry/materials are shared, never cloned, scaled to fit, or overwritten.
export class ItemInspector {
 constructor(camera){
  this.camera=camera;this.state='idle';this.rotation=new THREE.Euler(0,0,0,'YXZ');this.zoom=1;
  this.scene=new THREE.Scene();this.scene.name='inspection-overlay';
  this.hemisphere=new THREE.HemisphereLight(0xfff3e1,0x7f92ac,2);this.scene.add(this.hemisphere);
  this.key=new THREE.DirectionalLight(0xfff1db,2.3);this.fill=new THREE.DirectionalLight(0xd1e2ff,.9);this.scene.add(this.key,this.key.target,this.fill,this.fill.target);
  this.dimmerScene=new THREE.Scene();this.dimmerCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,2);
  this.dimmer=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.MeshBasicMaterial({color:0x000000,transparent:true,opacity:0,depthTest:false,depthWrite:false}));this.dimmer.position.z=-1;this.dimmerScene.add(this.dimmer);
 }
 get active(){return this.state!=='idle';}
 open(object,{rotation=[0,0,0],distance=null,minDistance=null,maxDistance=null,allowRotation=true,dim=.34,onReturn=()=>{}}={}){
  if(this.active||!object?.isObject3D)return false;
  const lighting=object.userData.inspectionLighting;
  this.hemisphere.intensity=lighting?.hemisphere??2;this.key.intensity=lighting?.key??2.3;this.fill.intensity=lighting?.fill??.9;
  object.updateWorldMatrix(true,true);const bounds=new THREE.Box3().setFromObject(object),size=bounds.getSize(new THREE.Vector3());
  if(bounds.isEmpty())return false;
  this.object=object;this.parent=object.parent;this.index=this.parent?.children.indexOf(object)??-1;
  this.original={position:object.position.clone(),quaternion:object.quaternion.clone(),scale:object.scale.clone(),visible:object.visible,matrixAutoUpdate:object.matrixAutoUpdate,matrix:object.matrix.clone()};
  this.start=this.pose();this.center=object.worldToLocal(bounds.getCenter(new THREE.Vector3()));this.radius=Math.max(size.length()/2,.005);
  this.baseRotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation));this.allowRotation=allowRotation;this.dim=THREE.MathUtils.clamp(dim,0,.65);this.onReturn=onReturn;
  this.distanceOptions={distance,minDistance,maxDistance};this.zoom=1;this.aspect=null;this.configureDistance();
  this.rotation.set(0,0,0);this.elapsed=0;this.state='lifting';object.matrixAutoUpdate=true;this.scene.attach(object);this.update(0);return true;
 }
 pose(){return {position:this.object.getWorldPosition(new THREE.Vector3()),quaternion:this.object.getWorldQuaternion(new THREE.Quaternion()),scale:this.object.getWorldScale(new THREE.Vector3())};}
 configureDistance(){
  const oldZoom=this.zoom||1,{distance,minDistance,maxDistance}=this.distanceOptions;
  const angle=Math.min(THREE.MathUtils.degToRad(this.camera.fov)/2,Math.atan(Math.tan(THREE.MathUtils.degToRad(this.camera.fov)/2)*this.camera.aspect));
  const fitted=Math.max(.2,this.radius/Math.sin(angle)*1.12);
  this.minDistance=Math.max(this.radius+this.camera.near*1.25,minDistance??fitted/1.7);
  this.maxDistance=Math.max(this.minDistance,maxDistance??Math.max(fitted/ .65,this.minDistance*1.5));
  this.defaultDistance=THREE.MathUtils.clamp(distance??fitted,this.minDistance,this.maxDistance);
  this.distance=THREE.MathUtils.clamp(this.defaultDistance/oldZoom,this.minDistance,this.maxDistance);this.targetDistance=this.distance;this.zoom=this.defaultDistance/this.distance;this.aspect=this.camera.aspect;
 }
 rotate(dx,dy){if(this.state!=='holding'||!this.allowRotation)return false;this.rotation.y=(this.rotation.y+dx*.008)%(Math.PI*2);this.rotation.x=(this.rotation.x+dy*.008)%(Math.PI*2);return true;}
 scaleBy(factor){if(this.state!=='holding'||!Number.isFinite(factor)||factor<=0)return;this.targetDistance=THREE.MathUtils.clamp(this.targetDistance/factor,this.minDistance,this.maxDistance);this.zoom=this.defaultDistance/this.targetDistance;}
 resetView(){this.rotation.set(0,0,0);this.targetDistance=this.defaultDistance;this.zoom=1;}
 close(){if(!this.active||this.state==='returning')return false;this.object.updateWorldMatrix(true,true);this.start=this.pose();this.state='returning';this.elapsed=0;return true;}
 restore(){
  if(!this.object)return;const object=this.object;
  if(this.parent){this.parent.add(object);if(this.index>=0){const children=this.parent.children;children.splice(children.indexOf(object),1);children.splice(Math.min(this.index,children.length),0,object);}}
  else object.removeFromParent();
  object.position.copy(this.original.position);object.quaternion.copy(this.original.quaternion);object.scale.copy(this.original.scale);object.visible=this.original.visible;object.matrix.copy(this.original.matrix);object.matrixAutoUpdate=this.original.matrixAutoUpdate;object.updateMatrixWorld(true);
  this.object=null;this.state='idle';this.dimmer.material.opacity=0;
  this.hemisphere.intensity=2;this.key.intensity=2.3;this.fill.intensity=.9;
 }
 cancel(){if(this.active)this.restore();}
 update(dt){
  if(!this.active)return;this.elapsed+=Math.max(0,dt);this.camera.updateWorldMatrix(true,false);this.parent?.updateWorldMatrix(true,false);
  if(this.aspect!==this.camera.aspect)this.configureDistance();
  this.distance=THREE.MathUtils.damp(this.distance,this.targetDistance,14,dt);
  const cameraRotation=this.camera.getWorldQuaternion(new THREE.Quaternion()),cameraPosition=this.camera.getWorldPosition(new THREE.Vector3());
  let position,quaternion,scale;
  if(this.state==='returning'){
   const matrix=this.parent?.matrixWorld||new THREE.Matrix4(),parentRotation=new THREE.Quaternion(),parentScale=new THREE.Vector3();matrix.decompose(new THREE.Vector3(),parentRotation,parentScale);
   position=this.original.position.clone().applyMatrix4(matrix);quaternion=parentRotation.multiply(this.original.quaternion);scale=this.original.scale.clone().multiply(parentScale);
  }else{
   quaternion=cameraRotation.clone().multiply(new THREE.Quaternion().setFromEuler(this.rotation)).multiply(this.baseRotation);
   scale=this.start.scale.clone();position=new THREE.Vector3(0,0,-this.distance).applyQuaternion(cameraRotation).add(cameraPosition).sub(this.center.clone().multiply(scale).applyQuaternion(quaternion));
  }
  const t=this.state==='holding'?1:THREE.MathUtils.clamp(this.elapsed/.38,0,1),smooth=t*t*(3-2*t);
  this.object.position.copy(this.start.position).lerp(position,smooth);this.object.quaternion.copy(this.start.quaternion).slerp(quaternion,smooth);this.object.scale.copy(this.start.scale).lerp(scale,smooth);this.object.updateMatrixWorld(true);
  const center=this.object.localToWorld(this.center.clone());
  this.key.position.copy(cameraPosition).add(new THREE.Vector3(-.8,1,.5).applyQuaternion(cameraRotation));this.fill.position.copy(cameraPosition).add(new THREE.Vector3(1,-.1,.3).applyQuaternion(cameraRotation));this.key.target.position.copy(center);this.fill.target.position.copy(center);
  this.dimmer.material.opacity=this.dim*(this.state==='returning'?1-smooth:smooth);
  if(t===1&&this.state==='lifting')this.state='holding';
  else if(t===1&&this.state==='returning'){const callback=this.onReturn;this.restore();callback();}
 }
 render(renderer){
  if(!this.active)return;const autoClear=renderer.autoClear;renderer.autoClear=false;
  try{renderer.render(this.dimmerScene,this.dimmerCamera);renderer.clearDepth();renderer.render(this.scene,this.camera);}finally{renderer.autoClear=autoClear;}
 }
 dispose(){this.cancel();this.dimmer.geometry.dispose();this.dimmer.material.dispose();}
}
