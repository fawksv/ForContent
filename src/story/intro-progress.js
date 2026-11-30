export function introProgress(value,progress={}){
 const completed=progress.scene&&progress.scene!=='rental'||progress.stage==='seated_ready'||progress.storyEvents?.includes('team_messages');
 if(!value||value.version!==1)return {version:1,step:completed?6:0,elapsed:0,received:completed?2:0,notified:!!completed};
 return {version:1,step:Number.isInteger(value.step)?Math.max(0,Math.min(6,value.step)):0,elapsed:Number.isFinite(value.elapsed)?Math.max(0,Math.min(60,value.elapsed)):0,received:Number.isInteger(value.received)?Math.max(0,Math.min(2,value.received)):0,notified:value.notified===true};
}
