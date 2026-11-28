import {CHECKPOINTS,newProgress} from '../story/config.js';
export const SAVE_KEY='for-content.progress.v2';
export function validateSave(data){
 const p=data?.progress;if(data?.version!==2||!p||!CHECKPOINTS.includes(p.checkpoint))return null;
 const expected={seated:'rental',phone_done:'rental',exterior_arrival:'exterior',equipped:'exterior',house_entered:'house'};
 if(p.scene!==expected[p.checkpoint]||!['interactions','storyEvents','equipment','readInfo'].every(k=>Array.isArray(p[k])&&p[k].every(v=>typeof v==='string')))return null;
 const out={...newProgress(),...p};
 return out;
}
export class SaveSystem {
 constructor(storage=localStorage){this.storage=storage;}
 load(){try{return validateSave(JSON.parse(this.storage.getItem(SAVE_KEY)));}catch{return null;}}
 save(progress,checkpoint){const snapshot=structuredClone({...progress,checkpoint});if(!validateSave({version:2,progress:snapshot}))return false;try{this.storage.setItem(SAVE_KEY,JSON.stringify({version:2,progress:snapshot}));return true;}catch{return false;}}
 clear(){try{this.storage.removeItem(SAVE_KEY);}catch{}}
}
