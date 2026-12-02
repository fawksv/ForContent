// FC-23 confirmed combat durations; no monster has health or a permanent death state.
export const MONSTERS={
 walker:{model:'monsters-optimized/walker.animated.glb?v=fc24-run2',inPlaceAnimations:true,clips:{idle:'Walker_Idle',patrol:'Walker_Walk',chase:'Walker_Run',attack:'Walker_Attack',hit:'Walker_Stagger',turnLeft:'Walker_TurnLeft',turnRight:'Walker_TurnRight'},height:1.85,radius:.24,speed:1.05,chaseSpeed:4.2,sight:11,fov:Math.PI*.72,lostSeconds:3,searchSeconds:5,range:1.35,damage:30,windup:.38,active:.18,recovery:.72,animFade:.25},
 hugger:{model:'monsters-optimized/hugger.animated.glb?v=e24b3796',inPlaceAnimations:true,authoredHugger:true,authoredRunSpeed:2.2,dropDuration:.70,dropAirTime:.42,height:1.1,radius:.22,speed:2.2,fleeSpeed:4.5,sight:8,range:.85,waitSeconds:8,observeDot:.65,attachDistance:.48,faceRatio:.93,faceEyeOffset:.05,attachLiftSpeed:18,hugUpperOut:.30,hugUpperForward:.42,hugUpperUp:.06,hugForeIn:.12,hugForeForward:.38,hugForeUp:.12,hugPoseSpeed:12,animFade:.25,clips:{idle:'Hugger_Wait',chase:'Hugger_Run',attached:'Hugger_Attached',drop:'Hugger_Drop'}},
 keeper:{model:'monsters-optimized/keeper.animated.glb?v=4c34457b',height:1.9,radius:.26,range:1.65,damage:30,windup:1.1,active:.25,recovery:2.1,attackDot:0,animFade:.25}
};
export const COMBAT={short:2,crowbar:4,backstab:6,immunity:1,backstabDot:-.7};
export const SOUND={walk:4,run:9,gunshot:23,crossRoom:true,crossSpace:false,occludedMultiplier:.4};
export const SPACE={cooldown:2,arrivalSeparation:3,monsterGrace:1.3,visitWindow:4};
export function hitControl(type,state,immunity,weapon,behind,aware){
 if(type==='hugger'||state==='Stagger'||immunity>0)return null;
 const backstab=weapon==='knife'&&behind&&(type==='keeper'||!aware);
 return {seconds:backstab?COMBAT.backstab:weapon==='crowbar'?COMBAT.crowbar:COMBAT.short,backstab};
}
