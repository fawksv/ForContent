import * as THREE from 'three';
import {loadTeamActors} from './team-actors.js';
import {createImportedHouse} from './imported-house.js';
// The arrival scene uses exactly the same house and neighborhood asset as indoors.
export function createImportedExterior(){
 const w=createImportedHouse(),insideHeight=w.groundHeight.bind(w),insideBlocked=w.blocked.bind(w),insideUpdate=w.update.bind(w),insideColliders=w.getColliders.bind(w);
 let team=null,disposed=false;const originalDispose=w.dispose.bind(w),teamReady=loadTeamActors().catch(error=>({error}));w.dispose=()=>{disposed=true;team?.dispose();originalDispose();};w.setTeamSpeaker=speaker=>team?.setSpeaker(speaker);
 w.kind='exterior';w.assetMode='imported-house-exterior-v1';w.spawn=[10.95,.815,17.5];w.rooms=[{id:'exterior',name:'凶宅门前',x:10.95,z:15.4,w:3.4,d:10,floor:-.8}];w.teamLookAt=[9.2,.8,15.5];w.entranceLookAt=[10.95,1.2,10.02];
 w.scene.fog=new THREE.Fog(0x02040a,70,180);w.scene.children.find(o=>o.isHemisphereLight).intensity=.2;
 w.groundHeight=(x,z,h=0)=>{if(x<10.14||x>11.75||z<10.3||z>21.5)return null;const source=insideHeight(x,z,h);if(source!==null)return source;const landing=z<12.3?0:-.244-(z-12.3)*.1135;return Math.abs(landing-h)<.32?landing:null;};
 w.blocked=(x,z,h,r)=>insideBlocked(x,z,h,r);
 w.getColliders=()=>[...insideColliders(),...w.walls];
 w.update=(dt,p,time)=>{insideUpdate(dt,p,time);team?.update(dt,p);const arrow=w.entranceArrow;if(arrow){arrow.position.y=2.6+Math.sin(time*2.8)*.05;arrow.rotation.y=time;}};
 w.guide=id=>{w.guideId=id;if(w.entranceArrow)w.entranceArrow.visible=id==='houseEntrance';};
 const ready=w.ready;w.ready=ready.then(async()=>{if(w.assetStatus!=='ready'){const result=await teamReady;result.dispose?.();return;}w.assetStatus='loading';const result=await teamReady;if(result.error)throw result.error;if(disposed){result.dispose();return;}team=result;w.teamActors=team.actors;for(const actor of team.actors){const ray=new THREE.Raycaster(new THREE.Vector3(actor.root.position.x,3,actor.root.position.z),new THREE.Vector3(0,-1,0),0,8);const ground=ray.intersectObject(w.root,true).find(hit=>{let visible=true;for(let o=hit.object;o;o=o.parent)if(!o.visible)visible=false;return visible&&hit.point.y<.2&&hit.face&&Math.abs(hit.face.normal.clone().transformDirection(hit.object.matrixWorld).y)>.8;});if(ground){actor.root.position.y=ground.point.y+.008;actor.collider.min.y=actor.root.position.y;actor.collider.max.y=actor.root.position.y+actor.config.height;}w.scene.add(actor.root);w.walls.push(actor.collider);}team.faceImmediately(new THREE.Vector3(...w.spawn));const faces=team.actors.map(a=>a.parts.head.getWorldPosition(new THREE.Vector3()));w.teamLookAt=[8.95,(faces[0].y+faces[1].y)*.5+.04,15.35];const fill=new THREE.PointLight(0xb9cbea,12,8,1.7);fill.name='team moon bounce';fill.position.set(10.3,2.2,16.9);w.scene.add(fill);
 const door=w.frontDoor;if(!door)throw Error('凶宅正门缺失');door.mesh.userData.id='houseEntrance';door.mesh.userData.label='进入凶宅';
 const arrow=new THREE.Mesh(new THREE.ConeGeometry(.12,.3,4),new THREE.MeshBasicMaterial({color:0xdce9a7}));arrow.rotation.z=Math.PI;arrow.position.set(10.95,2.6,10.3);arrow.userData.ignoreRay=true;arrow.visible=w.guideId==='houseEntrance';w.scene.add(arrow);w.entranceArrow=arrow;
 w.assetStatus='ready';
 }).catch(e=>{w.assetStatus='error';w.assetError=String(e.message);});return w;
}
