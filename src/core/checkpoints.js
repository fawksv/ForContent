export const CHECKPOINT_DEFINITIONS={
 CP00:{key:'seated',name:'游戏初始化',scene:'rental',stages:['seated','seated_ready','rental_free']},
 CP01:{key:'stood',name:'离开电脑',scene:'rental',stages:['rental_free','seated_ready']},
 CP02:{key:'phone_done',name:'公寓手机剧情完成',scene:'rental',stages:['phone_done','seated_ready']},
 CP03:{key:'exterior_arrival',name:'到达拍摄地点',scene:'exterior',stages:['exterior_arrival']},
 CP04:{key:'equipped',name:'团队对话完成',scene:'exterior',stages:['equipped']},
 CP05:{key:'house_entered',name:'进入凶宅',scene:'house',stages:['house_entered']},
 CP06:{key:'house_chat_done',name:'凶宅群聊完成',scene:'house',stages:['house_entered']},
 CP07:{key:'otherworld_opened',name:'异界开启',scene:'house',stages:['house_entered']}
};
export function checkpointDefinition(id){const direct=CHECKPOINT_DEFINITIONS[id];if(direct)return {id,...direct};const found=Object.entries(CHECKPOINT_DEFINITIONS).find(([,v])=>v.key===id);return found?{id:found[0],...found[1]}:null;}
