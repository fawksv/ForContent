export const HOUSE_ROOMS=[
 {id:'entry',name:'玄关',floor:0,x:10.95,z:8.8,w:2.8,d:2.3},
 {id:'kitchen',name:'厨房',floor:0,x:4,z:-2.3,w:3.7,d:6},
 {id:'storage',name:'储物间',floor:0,x:-11,z:0,w:6,d:4},
 {id:'ground_bath',name:'一楼卫生间',floor:0,x:-7,z:0,w:3,d:4.8},
 {id:'dining',name:'餐厅',floor:0,x:-4,z:4.5,w:8,d:4},
 {id:'living',name:'客厅',floor:0,x:14,z:6.7,w:6,d:5},
 {id:'ground_hall',name:'一楼走廊',floor:0,x:7.2,z:2,w:5.5,d:15},
 {id:'ensuite',name:'二楼卫生间',floor:3.57,x:7.3,z:-8.6,w:5.3,d:2.8},
 {id:'master',name:'主卧',floor:3.57,x:7,z:-3,w:5.5,d:7},
 {id:'upper_east_hall',name:'二楼东侧走廊',floor:3.57,x:15.2,z:1.8,w:4.7,d:3.8},
 {id:'upper_lounge',name:'二楼起居区',floor:3.57,x:7,z:7,w:5.5,d:6},
 {id:'upper_room',name:'二楼房间',floor:3.57,x:14,z:7,w:6.2,d:6},
 {id:'upper_hall',name:'二楼走廊',floor:3.57,x:3.1,z:-2,w:2,d:16},
 {id:'ritual',name:'仪式区',floor:-3.585,x:12,z:-2,w:9,d:10},
 {id:'old_furniture',name:'旧家具区',floor:-3.585,x:7,z:6,w:6,d:6},
 {id:'basement_storage',name:'地下储藏区',floor:-3.585,x:9,z:-1,w:13,d:16}
];
export const HOUSE_STORY={
 explorationSeconds:60,exitCooldown:4,
 investigation:{position:[3.5,0,3.1],radius:.65,lookAt:[5.5,-.3,1.42],cameraPosition:[3.6,1.65,1.42],lamp:'Lampara2.006_Foco_0',turn:2.4,hold:1.2},
 messages:[
 {sender:'团队成员',text:'刚刚我们在外面看到，一楼的灯亮了。'},
 {sender:'团队负责人',text:'你在里面做什么？是你开的灯吗？'},
 {sender:'我',text:'我没有开灯，这里根本没有电。',monologue:'这里都没有电，怎么可能开灯？'},
 {sender:'团队成员',text:'那是谁开的？你去一楼看看发生了什么。'}
 ],
 failedMessage:{sender:'我',text:'你们还在外面吗？刚刚灯又闪了。',status:'failed'},
 audio:{wind:null,woodFootstep:null,furnitureCreak:null,door:null},
 phase2Hooks:['otherworld:monsters-ready','otherworld:doors-ready']
};
export const PHASE={EXPLORATION:'PHASE_1_EXPLORATION',INVESTIGATION:'PHASE_1_INVESTIGATION',TRANSITION:'PHASE_TRANSITION',OTHERWORLD:'PHASE_2_OTHERWORLD'};
export function houseProgress(value={}){
 const out={phase:PHASE.EXPLORATION,elapsed:0,timerStarted:false,messageTriggered:false,chatCompleted:false,investigationStarted:false,lightsCompleted:false,noSignalCompleted:false,phase2Started:false,...value};
 out.elapsed=Number.isFinite(out.elapsed)?Math.min(60,Math.max(0,out.elapsed)):0;
 for(const k of ['timerStarted','messageTriggered','chatCompleted','investigationStarted','lightsCompleted','noSignalCompleted','phase2Started'])out[k]=out[k]===true;
 if(out.phase2Started||out.noSignalCompleted){out.phase=PHASE.OTHERWORLD;out.phase2Started=true;out.chatCompleted=true;out.investigationStarted=true;out.messageTriggered=true;out.timerStarted=true;out.elapsed=60;}
 else if(out.chatCompleted){out.phase=PHASE.INVESTIGATION;out.investigationStarted=true;}
 else out.phase=PHASE.EXPLORATION;if(out.chatCompleted)out.messageTriggered=true;
 // TRANSITION always resumes from investigation, never from a locked input state.
 return out;
}
