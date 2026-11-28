import {CHECKPOINTS,newProgress} from '../story/config.js';
import {newDay,normalizeDay} from '../day/config.js';
export const SAVE_KEY='for-content.progress.v1';
export function validateSave(data){
 const p=data?.progress;if(data?.version!==1||!p||!CHECKPOINTS.includes(p.checkpoint))return null;
 const expected={seated:'rental',phone_done:'rental',exterior_arrival:'exterior',equipped:'exterior',day1:'house',day1_finished:'house',day1_outside:'exterior',day1_reviewed:'exterior',day1_complete:'exterior'};
 if(p.scene!==expected[p.checkpoint]||!['interactions','storyEvents','equipment','readInfo'].every(k=>Array.isArray(p[k])&&p[k].every(v=>typeof v==='string')))return null;
 const out={...newProgress(),...p,legacy:{...newProgress().legacy,...p.legacy}};
 if(p.dayData){out.dayData=normalizeDay(p.dayData);if(!out.dayData)return null;}else if(p.checkpoint.startsWith('day1'))out.dayData=newDay();
 return out;
}
export class SaveSystem {
 constructor(storage=localStorage){this.storage=storage;}
 load(){try{return validateSave(JSON.parse(this.storage.getItem(SAVE_KEY)));}catch{return null;}}
 save(progress,checkpoint){const snapshot=structuredClone({...progress,checkpoint});if(!validateSave({version:1,progress:snapshot}))return false;try{this.storage.setItem(SAVE_KEY,JSON.stringify({version:1,progress:snapshot}));return true;}catch{return false;}}
 clear(){try{this.storage.removeItem(SAVE_KEY);}catch{}}
}
