// Offsets: metres/radians in a dedicated camera space. Source GLBs stay untouched.
const key=(t,p=[0,0,0],r=[0,0,0],ease='smooth')=>({t,p,r,ease});
export const VIEWMODEL_SETTINGS={fov:60,near:.015,far:6,wallNear:.18,wallFar:.85,poseSpeed:18,swayDecay:12,swayScale:.0014,hitStop:.045,shake:.004};
export const COMMON_CLIPS={
 Equip:{duration:.26,keys:[key(0,[.03,-.5,.15],[.4,-.15,.3]),key(.7,[0,.012,-.01],[-.025,0,-.02]),key(1)]},
 Unequip:{duration:.18,keys:[key(0),key(1,[.08,-.55,.12],[.5,-.15,.45])]},
 Death:{duration:.65,keys:[key(0),key(1,[.25,-.9,.35],[1.3,-.4,1.1],'in')]},
 Heal:{duration:2,swapAt:.16,keys:[key(0,[.05,-.55,.15],[.4,0,.3]),key(.2,[0,0,0],[0,0,-.05]),key(.4,[0,.025,-.025],[0,.1,.14]),key(.6,[0,.01,0],[0,-.1,-.14]),key(.8,[0,.025,-.025],[0,.1,.14]),key(1,[.04,-.5,.1],[.4,0,.2])],markers:[{at:1,event:'heal-complete'}]}
};
const pistolAttack={duration:.35,keys:[key(0),key(.08,[0,.024,.09],[.42,0,.045],'out'),key(.28,[0,.010,.025],[.09,0,.012]),key(1)],markers:[{at:0,event:'attack'}]};
export const VIEWMODELS={
 pistol:{model:'9mm_pistol.glb',size:.32,position:[.22,-.16,-.52],rotation:[-.06,Math.PI,.04],scale:1,modelRotation:[0,Math.PI/2,0],observeFov:60,muzzle:[0,.03,.16],idle:.003,walk:.014,sprint:.028,clips:{Attack:[pistolAttack],Reload:{duration:1.6,keys:[key(0),key(.18,[-.065,.075,.055],[.12,-.1,-.32]),key(.42,[-.065,.065,.055],[.14,-.1,-.34]),key(.63,[-.065,.075,.055],[.12,-.1,-.32]),key(.69,[-.065,.083,.052],[.09,-.1,-.3]),key(.85,[-.025,.03,.015],[.03,-.04,-.1]),key(1)],markers:[{at:.18,event:'reload-out'},{at:.63,event:'reload-in'},{at:1,event:'reload-complete'}]}}},
 knife:{model:'kitchen_knife.glb',size:.36,position:[.2,-.2,-.48],rotation:[.12,.4,-.55],scale:1,modelRotation:[0,-Math.PI/2,0],observeFov:60,idle:.004,walk:.018,sprint:.035,sprintDrop:.02,sprintTilt:.04,wallDrop:.16,clips:{Attack:[{duration:.45,keys:[key(0),key(.23,[.12,.05,.08],[.1,.5,.85],'in'),key(.5,[-.25,.06,-.12],[-.2,-.4,-1.2],'out'),key(.7,[-.2,-.04,-.02],[.1,-.2,-.7]),key(1)],markers:[{at:.4,event:'attack'}]}]}},
 crowbar:{model:'rusty_crowbar.glb',size:.55,position:[.2,-.1,-.55],rotation:[-.2,-.35,-1.05],scale:1,modelRotation:[Math.PI/2,Math.PI,0],observeFov:60,idle:.003,walk:.013,sprint:.025,sprintDrop:.02,sprintTilt:.04,wallDrop:.16,clips:{Attack:[{duration:.8,keys:[key(0),key(.32,[-.10,.38,.065],[1.18,.025,-.22],'in'),key(.56,[-.085,-.14,-.16],[-.65,-.025,-.12],'out'),key(.73,[-.10,-.18,-.12],[-.85,-.035,-.10]),key(1)],markers:[{at:.49,event:'attack'}]}]}},
 medkit:{model:'first_aid_kit_box.glb',size:.27,position:[0,-.2,-.53],rotation:[.15,0,0],scale:1,observeFov:60,idle:.002,walk:.006,sprint:0,clips:{}},
 camera:{procedural:'camera',position:[.18,-.16,-.42],rotation:[0,0,0],scale:1,observeFov:60,idle:.002,walk:.008,sprint:.015,clips:{}},
 phone:{model:'apple_iphone_18_pro_max_black.glb',size:.2,position:[0,-.12,-.42],rotation:[0,0,0],scale:1,observeFov:52,idle:.002,walk:.006,sprint:.012,external:true,clips:{}},
 flashlight:{procedural:'flashlight',position:[.24,-.2,-.44],rotation:[0,0,0],scale:1,observeFov:60,idle:.003,walk:.014,sprint:.025,extensionOnly:true,clips:{}}
};











