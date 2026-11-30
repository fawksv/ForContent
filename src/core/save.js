import {validSurvival,migrateSurvival} from '../survival/state.js';
import {houseProgress} from '../story/house-config.js';
import {normalizeInspectionRecords} from '../interaction/inspection-config.js';
import {newProgress} from '../story/config.js';
import {checkpointDefinition} from './checkpoints.js';
import {validResume} from './autosave.js';
import {introProgress} from '../story/intro-progress.js';
// Retain the existing key so older installations migrate in place.
export const SAVE_KEY='for-content.progress.v2';
export const BACKUP_KEY='for-content.checkpoint.backup';
export const SAVE_VERSION=3;
export function saveIntegrity(record){let hash=2166136261;const value=JSON.stringify([record.version,record.savedAt,record.reason,record.checkpointId,record.progress]);for(let i=0;i<value.length;i++)hash=Math.imul(hash^value.charCodeAt(i),16777619);return (hash>>>0).toString(16).padStart(8,'0');}
export function validateSave(data){
 if(data?.version===SAVE_VERSION&&data.integrity!==undefined&&data.integrity!==saveIntegrity(data))return null;
 const p=data?.progress,definition=checkpointDefinition(p?.checkpoint);
 if(![2,SAVE_VERSION].includes(data?.version)||!p||!definition||p.scene!==definition.scene||!['interactions','storyEvents','equipment','readInfo'].every(k=>Array.isArray(p[k])&&p[k].every(v=>typeof v==='string')))return null;
 if(data.version===SAVE_VERSION&&(!Number.isFinite(Date.parse(data.savedAt))||typeof data.reason!=='string'||data.checkpointId!==definition.id))return null;
 if(data.version===SAVE_VERSION&&p.playerState?.health!=null&&(!Number.isFinite(p.playerState.health)||p.playerState.health<=0))return null;
 if(p.survival&&!validSurvival(p.survival))return null;
 const out={...newProgress(),...p};out.prologueIntro=introProgress(p.prologueIntro,out);if(out.survival)out.survival=migrateSurvival(out.survival);out.equipment=out.equipment.filter(id=>['camera','radio'].includes(id));out.inspectionRecords=normalizeInspectionRecords(p.inspectionRecords);
 if(!Number.isFinite(out.phoneElapsed)||out.phoneElapsed<0)out.phoneElapsed=0;
 out.phoneRinging=out.phoneRinging===true;if(out.scene==='house')out.house=houseProgress(p.house);
 if(out.resume&&!validResume(out.resume,out)){if(data.version===SAVE_VERSION)return null;delete out.resume;}
 if(out.resume?.devices)out.resume.devices={cameraView:out.resume.devices.cameraView===true,recordingTime:Number.isFinite(out.resume.devices.recordingTime)?Math.max(0,out.resume.devices.recordingTime):0};
 out.saveMeta={version:data.version,savedAt:data.savedAt||null,reason:data.reason||'legacy',checkpointId:definition.id,checkpointName:definition.name};return out;
}
export class SaveSystem {
 constructor(storage=localStorage){this.storage=storage;this.lastError=null;}
 read(key){try{return validateSave(JSON.parse(this.storage.getItem(key)));}catch{return null;}}
 loadCandidates(){return [[SAVE_KEY,'latest'],[BACKUP_KEY,'checkpoint-backup']].flatMap(([key,source])=>{const p=this.read(key);if(!p)return [];p.saveMeta.source=source;return [p];});}
 load(){return this.loadCandidates()[0]||null;}
 save(progress,checkpoint,{reason='event',critical=false}={}){
 this.lastError=null;
 try{
  const snapshot=structuredClone({...progress,checkpoint});delete snapshot.saveMeta;
  // Normalize legacy-shaped input once, then write the current envelope schema.
  const normalized=validateSave({version:2,progress:snapshot});if(!normalized)throw Error('存档进度无效');delete normalized.saveMeta;
  const definition=checkpointDefinition(checkpoint),record={version:SAVE_VERSION,savedAt:new Date().toISOString(),reason,checkpointId:definition.id,progress:normalized};
  record.integrity=saveIntegrity(record);const json=JSON.stringify(record);if(!validateSave(JSON.parse(json)))throw Error('存档序列化校验失败');
  const oldBackup=critical?this.storage.getItem(BACKUP_KEY):null;
  if(critical)this.storage.setItem(BACKUP_KEY,json);
  try{this.storage.setItem(SAVE_KEY,json);}catch(e){if(critical){try{if(oldBackup===null||oldBackup===undefined)this.storage.removeItem(BACKUP_KEY);else this.storage.setItem(BACKUP_KEY,oldBackup);}catch{/* Original latest remains untouched; any surviving backup is still valid. */}}throw e;}
  return true;
 }catch(e){this.lastError=String(e.message);return false;}
 }
 clear(){try{this.storage.removeItem(SAVE_KEY);this.storage.removeItem(BACKUP_KEY);return true;}catch(e){this.lastError=String(e.message);return false;}}
}
