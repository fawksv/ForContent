export const DAY_CONFIG = {
 duration:300, startMinute:15*60, endMinute:18*60, autosaveSeconds:30,
 cameraTransition:.35, openingSeconds:4.5, hintSeconds:5, speechSeconds:5,
 opening:'现在让我去到处看看吧。别忘了多录点素材。',
 finished:'到时间了，我该出去和他们会合。',
 toilets:['……居然忘了这里没水，我不该在这里上厕所的。','不能再在这里上厕所了，真的很臭。','这个房子里没水，我还是忍一忍吧。'],
 reviews:{high:['今天拍得不错嘛，素材挺多的。明天继续保持。'],middle:['今天的素材还算够用，不过明天得再多拍一点。'],low:['你进去这么久，就拍了这么点东西？','我们都指望着这次翻身呢，你能不能认真一点？']}
};
export function newDay(day=1){return {day,elapsed:0,remaining:DAY_CONFIG.duration,worldMinute:DAY_CONFIG.startMinute,recorded:0,ratio:0,review:null,ended:false,completed:false,endSpeechPlayed:false,visitedRooms:[],interactedItems:[],discoveredClues:[],triggeredEvents:[],toiletUses:0,equipmentStatus:'held',cameraRaised:false};}
export function advanceDay(day,dt,{active=true,recording=false}={}){if(!active||day.ended||day.completed)return false;const delta=Math.min(Math.max(0,dt),Math.max(0,DAY_CONFIG.duration-day.elapsed));day.elapsed=Math.min(DAY_CONFIG.duration,day.elapsed+delta);day.remaining=Math.max(0,DAY_CONFIG.duration-day.elapsed);if(recording)day.recorded=Math.min(day.elapsed,day.recorded+delta);day.worldMinute=DAY_CONFIG.startMinute+(DAY_CONFIG.endMinute-DAY_CONFIG.startMinute)*day.elapsed/DAY_CONFIG.duration;day.ratio=day.recorded/DAY_CONFIG.duration;if(day.elapsed>=DAY_CONFIG.duration){day.ended=true;return true;}return false;}
export function reviewFor(recorded){const ratio=recorded/DAY_CONFIG.duration;return ratio>=.9?'high':ratio>.5?'middle':'low';}
export function worldTime(day){const minute=Math.floor(day?.worldMinute??DAY_CONFIG.startMinute);return `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;}
export function normalizeDay(data){const d={...newDay(),...data};if(!Number.isFinite(d.elapsed)||!Number.isFinite(d.recorded)||!Number.isInteger(d.toiletUses)||d.toiletUses<0||!['visitedRooms','interactedItems','discoveredClues','triggeredEvents'].every(k=>Array.isArray(d[k])&&d[k].every(x=>typeof x==='string')))return null;d.elapsed=Math.min(DAY_CONFIG.duration,Math.max(0,d.elapsed));d.recorded=Math.min(d.elapsed,Math.max(0,d.recorded));d.remaining=DAY_CONFIG.duration-d.elapsed;d.worldMinute=DAY_CONFIG.startMinute+(DAY_CONFIG.endMinute-DAY_CONFIG.startMinute)*d.elapsed/DAY_CONFIG.duration;d.ratio=d.recorded/DAY_CONFIG.duration;d.ended=d.elapsed>=DAY_CONFIG.duration;d.cameraRaised=!!d.cameraRaised;return d;}


