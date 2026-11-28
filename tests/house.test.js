import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createHouse} from '../src/scenes/house.js';
import {groundHeight,ROOMS} from '../src/scenes/house-layout.js';
import {Player} from '../src/player/player.js';
test('both stairs have continuous support and voids cannot be stepped through',()=>{for(const x of [-3.25,3.25]){let h=0;for(let i=0;i<=800;i++){const z=-i/100,next=groundHeight(x,z,h);assert.notEqual(next,null);assert.ok(Math.abs(next-h)<.01);h=next;}assert.ok(Math.abs(h-(x<0?-3.6:3.6))<.001);for(let i=800;i>=0;i--)h=groundHeight(x,-i/100,h);assert.equal(h,0);}assert.equal(groundHeight(3.25,-3,3.6),null);assert.equal(groundHeight(-3.25,-3,0),null);assert.equal(groundHeight(30,0,0),null);});
test('all required house rooms are reachable through actual collision and floor support',()=>{
 const w=createHouse(),p=new Player(new THREE.PerspectiveCamera());for(const d of w.doors){d.target=-Math.PI/2;}for(let i=0;i<120;i++)w.update(1/60,new THREE.Vector3(0,1.65,10),i/60);
 const walls=w.getColliders(),visited=new Set(),queue=[[.25,10.25,0]],keys=new Set(['.25:10.25:0']);let index=0;
 while(index<queue.length){const [x,z,h]=queue[index++];for(const r of ROOMS)if(Math.abs(h-r.floor)<.25&&Math.abs(x-r.x)<r.w/2&&Math.abs(z-r.z)<r.d/2)visited.add(r.id);for(const [dx,dz]of [[.25,0],[-.25,0],[0,.25],[0,-.25]]){const xx=x+dx,zz=z+dz,hh=groundHeight(xx,zz,h);if(hh===null||p.blocked(xx,zz,walls,hh))continue;const key=`${xx}:${zz}:${hh.toFixed(3)}`;if(!keys.has(key)){keys.add(key);queue.push([xx,zz,hh]);}}}
 assert.ok(queue.some(q=>q[2]===3.6),'upper floor reachable');assert.ok(queue.some(q=>q[2]===-3.6),'basement reachable');for(const r of ROOMS)assert.ok(visited.has(r.id),`unreachable room: ${r.id}`);assert.ok(w.interactables.some(o=>o.userData.id==='ensuiteToilet'));assert.ok(w.interactables.some(o=>o.userData.id==='publicToilet'));w.dispose();
});
