import * as THREE from 'three';
import {createPaperDocument} from './paper-document.js';

export const HOUSE_NOTICES=[
 {id:'house-bathroom-notice',title:'卫生间门口的手记',phase2Only:true,position:[-5.85,1.65,2.542],yaw:0,emphasis:['归还他们的祭品'],text:'家里变得好奇怪 明明我要进自己的房间 却总是在穿过门的瞬间出现在其他的房间里 那本黑魔法书里说 这就是我们彻底失败的征兆 我们召唤来的是一群恶魔 他们扭曲了我们的房子…我已经研究了好几天 似乎有应对的方法 归还他们的祭品 他们就会放我们离开 可是那些没有头的家伙一直守着那几个奇怪的东西…… 露西也不帮我 着了魔似和她背上的怪物说话 我几乎要崩溃了 我受不了这些了 我一定要赶走这些怪物 克洛伊 爸爸对不起你 但爸爸已经快要被折磨疯了！'},
 {id:'house-entry-notice',title:'烧焦的手记',position:[9.848,1.65,8.8],yaw:Math.PI/2,text:'自从第一次失败以后 屋里就闹鬼了 我亲眼见到的 一个浑身烧焦的怪物 他追着我 要杀了我！他根本杀不死 挨了枪子也只是揉揉脑袋 他是魔鬼！可是露西一直不肯相信我 她对克洛伊的执念已经到了疯狂的地步 她已经停不下来了 上帝啊 救救我们吧…'},
 {id:'house-upstairs-notice',title:'楼梯口的手记',position:[3.3,5.22,3.915],yaw:Math.PI,text:'她一直抱着我 长长的头发 瘦弱的四肢 还有她的声音…我真的认为我的女儿回来了 可我只要一回头 她就会跑掉 宝贝 那是你对不对 你终于肯回来看妈妈了 妈妈愿意一直背着你 你在下面受苦了 回来之后就变得这么重 我已经逐渐连路都走不动了 但我也不会回头 也不会再试图用摄像机拍摄你的样子 宝贝 不要再离开妈妈了…'}
];

export const UPSTAIRS_NOTICE_MONOLOGUE=[
 {text:'为什么她不愿意拍女儿的样子呢……',duration:4},
 {text:'难道她现在的模样很可怕？',duration:3.5},
 {text:'还是说，那不是她的女儿……',duration:3.5},
 {text:'相机里才看不到魔鬼的样子……',duration:4}
];

function onUpstairsNoticeReturned({game,reason}){
 if(reason!=='returned')return;
 const flag='house-upstairs-notice-monologue';
 game.state.interactions??=[];
 if(game.state.interactions.includes(flag))return;
 game.state.interactions.push(flag);
 game.ui.speakSequence(UPSTAIRS_NOTICE_MONOLOGUE);
}
export const BATHROOM_NOTICE_MONOLOGUE='归还祭品？门上有个洞 难道说是要找到能放在里面的东西…';
function onBathroomNoticeReturned({game,reason}){if(reason!=='returned')return;const flag='house-bathroom-notice-monologue';game.state.interactions??=[];if(game.state.interactions.includes(flag))return;game.state.interactions.push(flag);game.ui.speak(BATHROOM_NOTICE_MONOLOGUE,7);game.save(undefined,{reason:'bathroom_notice_returned'});}

export function addHouseNotices(world){
 world.inspectionItems??=[];
 world.notices=HOUSE_NOTICES.map(doc=>{
  const emphasis=doc.emphasis||(doc.id==='house-entry-notice'?['他根本杀不死']:['只要一回头 她就会跑掉','一直背着你']);
  const paper=createPaperDocument(doc.id,{...doc,emphasis,burnt:true,handwritten:true},{width:.36,height:.49,label:'查看墙上的手记'});
  // The shared paper factory lies flat; lift its front upright onto the wall.
  paper.rotation.set(Math.PI/2,doc.yaw,0,'YXZ');paper.position.set(...doc.position);
  paper.userData.noCollision=true;paper.userData.notice=true;
  paper.userData.phase2Only=!!doc.phase2Only;paper.visible=!doc.phase2Only;
  paper.userData.inspectionLighting={hemisphere:1.2,key:1.4,fill:.55};
  const sweepEnabled={value:1},inspecting=active=>{sweepEnabled.value=active?0:1;};
  paper.userData.sweepEnabled=sweepEnabled;
  for(const mesh of paper.children)mesh.userData.notice=true;
  const front=paper.children[0].material;
  front.emissive.setHex(0xffecd2);front.emissiveMap=front.map;front.emissiveIntensity=.18;
  // A broad white diagonal sweep remains visible before the player aims at it.
  front.onBeforeCompile=shader=>{
   shader.uniforms.noticeTime={value:0};shader.uniforms.noticeSweepEnabled=sweepEnabled;paper.userData.sweep=shader.uniforms.noticeTime;
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform float noticeTime, noticeSweepEnabled;').replace('#include <opaque_fragment>',`float band=1.0-smoothstep(0.02,0.16,abs(vMapUv.y+vMapUv.x*0.25-(mod(noticeTime*0.48,2.1)-0.4))); outgoingLight+=vec3(0.95)*band*noticeSweepEnabled;\n#include <opaque_fragment>`);
  };
  front.customProgramCacheKey=()=> 'house-notice-sweep-v2';
  // Two small yellowed adhesive strips make the mounting legible.
  for(const x of [-.12,.12]){
   const tape=new THREE.Mesh(new THREE.PlaneGeometry(.085,.035),new THREE.MeshStandardMaterial({color:0xcbb785,transparent:true,opacity:.72,roughness:1,side:THREE.DoubleSide}));
   const sheetHeight=.36*front.map.image.height/front.map.image.width;
   tape.rotation.x=-Math.PI/2;tape.position.set(x,.005,-sheetHeight/2+.007);tape.userData.ignoreRay=true;paper.add(tape);
  }
  world.scene.add(paper);world.interactables.push(paper);
  const onReturn=doc.id==='house-upstairs-notice'?onUpstairsNoticeReturned:doc.id==='house-bathroom-notice'?onBathroomNoticeReturned:null;
  world.inspectionItems.push({id:doc.id,name:doc.title,title:doc.title,type:'document',model:paper,text:doc.text,emphasis,canInspect:doc.phase2Only?g=>g.houseStory.phase2:undefined,rotation:[Math.PI/2,0,0],interactionRange:2.8,onFirstInspect:()=>inspecting(true),onRepeatInspect:()=>inspecting(true),onExit:context=>{inspecting(false);onReturn?.(context);}});
  return paper;
 });
 world.setNoticePhase=phase2=>{for(const paper of world.notices)if(paper.userData.phase2Only)paper.visible=!!phase2;};
}

export function updateHouseNotices(world,time){
 for(const paper of world.notices||[])if(paper.userData.sweep)paper.userData.sweep.value=time;
}
