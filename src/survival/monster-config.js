// FC-23 confirmed combat durations; no monster has health or a permanent death state.
export const MONSTERS={
 walker:{model:'monsters-optimized/walker.game.glb',height:1.85,radius:.24,speed:1.05,chaseSpeed:4.2,sight:11,fov:Math.PI*.72,lostSeconds:3,searchSeconds:5,range:1.35,damage:30,windup:.65,active:.16,recovery:1.4,animFade:.25},
 hugger:{model:'monsters-optimized/hugger.game.glb',height:1.1,radius:.22,speed:2.2,fleeSpeed:4.5,sight:8,range:.85,waitSeconds:8,observeDot:.65,attachDistance:.48,faceRatio:.93,faceEyeOffset:.05,attachLiftSpeed:18,hugUpperOut:.30,hugUpperForward:.42,hugUpperUp:.06,hugForeIn:.12,hugForeForward:.38,hugForeUp:.12,hugPoseSpeed:12,animFade:.25,clips:{chase:'Armature|RunFast|baselayer'}},
 keeper:{model:'monsters-optimized/keeper.game.glb',height:1.9,radius:.26,range:1.65,damage:30,windup:1.1,active:.25,recovery:2.1,attackDot:0,animFade:.25}
};
export const COMBAT={short:2,crowbar:4,backstab:6,immunity:1,backstabDot:-.7};
export const SOUND={walk:4,run:9,gunshot:23,crossRoom:true,crossSpace:false,occludedMultiplier:.4};
export const SPACE={cooldown:2,arrivalSeparation:3,monsterGrace:1.3,visitWindow:4};
export function hitControl(type,state,immunity,weapon,behind,aware){
 if(type==='hugger'||state==='Stagger'||immunity>0)return null;
 const backstab=weapon==='knife'&&behind&&(type==='keeper'||!aware);
 return {seconds:backstab?COMBAT.backstab:weapon==='crowbar'?COMBAT.crowbar:COMBAT.short,backstab};
}
