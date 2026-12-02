import {VIEWMODELS} from './config.js';

// Metres/radians in normalized item space. Finger rotations are offsets from
// the imported bind pose, separately authored for each of the three joints.
const fingers=(index,middle,ring,pinky,thumb)=>Object.fromEntries(
 Object.entries({index,middle,ring,pinky,thumb}).map(([id,values])=>[id,values.map(x=>[-x,0,0])])
);
const hand=(position,rotation,pose,scale=1)=>({side:'right',position,rotation,wrist:[0,0,0],scale,fingers:pose});
const closed=fingers([-.6,-1.7,-1.2],[-.65,-1.75,-1.2],[-.7,-1.7,-1.2],[-.75,-1.6,-1.15],[-.4,-.8,-.6]);
const authored={
 crowbar:{anchor:{position:[.12,0,0],rotation:[-Math.PI/2,0,0]},pivot:[.12,0,0],hand:hand([.015,-.058,.0259],[0,0,Math.PI],closed,.9),view:{position:[.26,-.20,-.62],rotation:[-.12,-.2,-1.12]}},
 knife:{weapon:{position:[.012,-.0218,.0028]},view:{position:[.22,-.20,-.62],rotation:[.12,.4,-.55]},anchor:{position:[-.014,.09,.12],rotation:[-2.110,.605,1.448]},pivot:[-.014,.09,.12],hand:hand([.02,-.075,-.005],[0,0,Math.PI],fingers([-.6,-1.65,-1.2],[-.65,-1.7,-1.2],[-.7,-1.65,-1.2],[-.75,-1.55,-1.15],[-.4,-.8,-.6]),.9)},
 pistol:{weapon:{position:[-.012,0,0]},view:{position:[.2,-.13,-.58],rotation:[-.06,Math.PI,.04]},anchor:{position:[0,-.03,-.105],rotation:[0,0,0]},hand:hand([-.065,0,.005],[0,0,Math.PI/2],fingers([-.05,-.15,-.12],[-.8,-1.4,-1.1],[-.9,-1.45,-1.15],[-1,-1.4,-1.15],[-.2,-.45,-.4]),.9)},
 camera:{anchor:{position:[.075,-.025,.015],rotation:[0,0,0]},hand:hand([.025,-.06,.03],[0,-Math.PI/2,.08],fingers([-.25,-.5,-.3],[-.6,-1.1,-.8],[-.7,-1.2,-.9],[-.8,-1.2,-.9],[-.15,-.4,-.35]),.9)},
 phone:{anchor:{position:[.045,-.035,.005],rotation:[0,0,0]},hand:hand([.02,-.065,.025],[0,-Math.PI/2,.12],fingers([-.45,-.7,-.5],[-.5,-.8,-.55],[-.55,-.9,-.6],[-.6,-.9,-.65],[-.1,-.2,-.15]),.9)},
 flashlight:{anchor:{position:[0,0,.035],rotation:[0,0,0]},hand:hand([.035,-.065,0],[0,-Math.PI/2,0],fingers([-.7,-1.2,-.9],[-.8,-1.25,-1],[-.85,-1.3,-1],[-.9,-1.3,-1.05],[-.2,-.55,-.4]),.9)}
};
authored.pistol.hand.fingers.index=[[.65,0,0],[1.25,0,0],[.85,0,0]];
authored.pistol.hand.fingers.thumb=[[.01091,.12961,-.16515],[.03949,.02357,-1.01276],[.3,0,0]];
authored.pistol.hand.wrist=[0,0,.2];
export const DEFAULT_GRIPS=Object.fromEntries(Object.entries(authored).map(([id,p])=>[id,{
 version:1,id,view:{position:[...VIEWMODELS[id].position],rotation:[...VIEWMODELS[id].rotation],fov:VIEWMODELS[id].observeFov||60,...p.view},
 weapon:{position:[0,0,0],rotation:[0,0,0],scale:1,...p.weapon},anchor:p.anchor,pivot:p.pivot||[0,0,0],hand:p.hand,
 animation:{position:[0,0,0],rotation:[0,0,0]}
}]));
export const GRIP_PRESETS=structuredClone(DEFAULT_GRIPS);
const vector=v=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=100);
export function validateGrip(value,id=value?.id){
 const p=structuredClone(value);
 if(!DEFAULT_GRIPS[id]||p?.version!==1||p.id!==id)throw Error('握持预设版本或物品 ID 无效');
 for(const key of ['view','weapon','anchor','animation'])if(!vector(p[key]?.position)||!vector(p[key]?.rotation))throw Error(key+' 位置或旋转无效');
 if(!vector(p.pivot)||!vector(p.hand?.position)||!vector(p.hand?.rotation)||!vector(p.hand?.wrist))throw Error('握持锚点、旋转中心或手腕无效');
 for(const scale of [p.weapon.scale,p.hand.scale])if(!Number.isFinite(scale)||scale<.1||scale>3)throw Error('模型缩放范围为 0.1–3');
 if(!Number.isFinite(p.view.fov)||p.view.fov<30||p.view.fov>90||!['right','left'].includes(p.hand.side)||p.view.position[2]>=-.1)throw Error('视野或观察距离无效');
 for(const finger of ['thumb','index','middle','ring','pinky'])if(!Array.isArray(p.hand.fingers[finger])||p.hand.fingers[finger].length!==3||!p.hand.fingers[finger].every(vector))throw Error('手指必须包含三节骨骼旋转');
 return p;
}
export function setGrip(id,preset){return GRIP_PRESETS[id]=validateGrip(preset,id);}








