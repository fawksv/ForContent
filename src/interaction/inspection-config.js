export const ITEM_TYPES=Object.freeze(['object','document','photo','device']);
export const LIVE_WORLD_POLICY=Object.freeze({pauseTimeline:false,pauseScene:false,pauseStoryTimers:false,pauseThreats:false});
const defaults={object:{pickup:'objectPickup',putdown:'objectPutdown'},document:{pickup:'paperPickup',flip:'paperFlip',putdown:'paperPutdown'},photo:{pickup:'paperPickup',flip:'paperFlip',putdown:'paperPutdown'},device:{pickup:'devicePickup',putdown:'devicePutdown'}};
export function validItemId(id){return typeof id==='string'&&/^[\w:-]+$/.test(id)&&!['__proto__','prototype','constructor'].includes(id);}
export function normalizeInspectionConfig(input){
 if(!validItemId(input?.id)||!input.model?.isObject3D)throw new Error('检视物品需要唯一 ID 和 Object3D 模型');
 const type=input.type||'object';if(!ITEM_TYPES.includes(type))throw new Error(`未知物品类型: ${type}`);
 const text=input.text??input.readingContent?.text??'',backText=input.backText??input.readingContent?.backText??'';
 const range=input.interactionRange??2.6;if(!Number.isFinite(range)||range<=0)throw new Error('交互范围必须为正数');
 for(const key of ['distance','minDistance','maxDistance'])if(input[key]!=null&&(!Number.isFinite(input[key])||input[key]<=0))throw new Error(`无效检视距离: ${key}`);
 if(input.minDistance&&input.maxDistance&&input.minDistance>input.maxDistance)throw new Error('最小检视距离不能超过最大距离');
 const rotation=input.rotation??[0,0,0];if(rotation.length!==3||!rotation.every(Number.isFinite))throw new Error('初始角度需要三个有限弧度值');
 return {...input,type,name:input.name||input.id,rotation:[...rotation],interactionRange:range,allowRotation:input.allowRotation!==false,
  text,backText,allowReading:input.allowReading!==false&&!!(text||backText),sounds:{...defaults[type],...input.sounds},worldPolicy:{...LIVE_WORLD_POLICY,...input.worldPolicy},isStoryClue:input.isStoryClue===true};
}
export function normalizeInspectionRecords(value){
 const out={};if(!value||typeof value!=='object'||Array.isArray(value))return out;
 for(const [id,r]of Object.entries(value))if(validItemId(id)&&r&&typeof r==='object')out[id]={discovered:r.discovered===true,inspected:r.inspected===true,inspectCount:Number.isSafeInteger(r.inspectCount)&&r.inspectCount>=0?r.inspectCount:0,readCount:Number.isSafeInteger(r.readCount)&&r.readCount>=0?r.readCount:0,readComplete:r.readComplete===true,exitCount:Number.isSafeInteger(r.exitCount)&&r.exitCount>=0?r.exitCount:0};
 return out;
}
