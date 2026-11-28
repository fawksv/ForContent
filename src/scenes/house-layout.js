// Geometry coordinates use metres; floors share one continuous scene.
export const LEVELS={basement:-3.6,ground:0,upper:3.6};
export const RAMPS=[{id:'upper_stairs',x0:2.1,x1:4.4,z0:-8,z1:0,atNorth:3.6,atSouth:0},{id:'basement_stairs',x0:-4.4,x1:-2.1,z0:-8,z1:0,atNorth:-3.6,atSouth:0}];
export const ROOMS=[
 {id:'entry',name:'玄关',floor:0,x:0,z:8,w:9,d:8},
 {id:'ground_hall',name:'一楼走廊',floor:0,x:0,z:-3,w:4,d:14},
 {id:'living',name:'客厅',floor:0,x:-8.25,z:5,w:7.5,d:14},
 {id:'dining',name:'餐厅',floor:0,x:8.25,z:7,w:7.5,d:10},
 {id:'kitchen',name:'厨房',floor:0,x:8.25,z:-4,w:7.5,d:12},
 {id:'storage',name:'储物间',floor:0,x:-8.25,z:-6,w:7.5,d:8},
 {id:'ensuite',name:'主卧独立卫生间',floor:3.6,x:-10,z:-7.5,w:4,d:5},
 {id:'master',name:'主卧',floor:3.6,x:-8.25,z:-4,w:7.5,d:12},
 {id:'guest',name:'客房',floor:3.6,x:-8.25,z:7,w:7.5,d:10},
 {id:'child',name:'儿童房',floor:3.6,x:8.25,z:6,w:7.5,d:12},
 {id:'public_bath',name:'公共卫生间',floor:3.6,x:8.25,z:-5,w:7.5,d:10},
 {id:'upper_hall',name:'二楼走廊',floor:3.6,x:0,z:1,w:9,d:22},
 {id:'ritual',name:'仪式物品区',floor:-3.6,x:8.25,z:6,w:7.5,d:12},
 {id:'old_furniture',name:'旧家具区',floor:-3.6,x:-8.25,z:4.5,w:7.5,d:15},
 {id:'basement_storage',name:'地下储藏区',floor:-3.6,x:0,z:-4,w:24,d:12}
];
export function inRect(x,z,r,margin=0){return x>=r.x0+margin&&x<=r.x1-margin&&z>=r.z0+margin&&z<=r.z1-margin;}
export function groundHeight(x,z,current){if(x< -11.78||x>11.78||z< -9.78||z>11.78)return null;
 for(const r of RAMPS){if(inRect(x,z,r)){const h=r.atNorth+(r.atSouth-r.atNorth)*(z-r.z0)/(r.z1-r.z0);if(Math.abs(h-current)<=.32)return h;}}
 const level=[-3.6,0,3.6].find(h=>Math.abs(h-current)<.32);if(level===undefined)return null;
 // Voids in the slabs cannot be crossed sideways. Only the stairs support them.
 if(level===0&&inRect(x,z,RAMPS[1]))return null;if(level===3.6&&inRect(x,z,RAMPS[0]))return null;return level;
}
