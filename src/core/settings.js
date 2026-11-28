export const DEFAULT_SETTINGS = Object.freeze({volume:.35,sensitivity:1,brightness:1,reducedEffects:true,interact:'KeyE',camera:'KeyC',flashlight:'KeyF'});
export const BINDING_ACTIONS = ['interact','camera','flashlight'];
export const SETTINGS_KEY='for-content.settings.v2';
const blocked=new Set(['KeyW','KeyA','KeyS','KeyD','Escape','Tab','MetaLeft','MetaRight','ControlLeft','ControlRight','AltLeft','AltRight','ShiftLeft','ShiftRight']);
export function validBinding(code, other){const occupied=Array.isArray(other)?other:[other];return /^(Key[A-Z]|Digit[0-9]|Space|Enter|Backspace|Arrow(Up|Down|Left|Right)|Mouse[012])$/.test(code)&&!blocked.has(code)&&!occupied.includes(code);}
export function bindingName(code){return ({Mouse0:'鼠标左键',Mouse1:'鼠标中键',Mouse2:'鼠标右键',Space:'空格',Enter:'回车',Backspace:'退格',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'})[code]||code.replace(/^Key|^Digit/,'');}
export function normalizeSettings(data){
 const s={...DEFAULT_SETTINGS};for(const [key,min,max] of [['volume',0,1],['sensitivity',.2,3],['brightness',.5,1.8]])if(Number.isFinite(data?.[key]))s[key]=Math.min(max,Math.max(min,data[key]));if(typeof data?.reducedEffects==='boolean')s.reducedEffects=data.reducedEffects;
 const used=new Set();
 // Preserve existing custom bindings first, including older saves that used F.
 for(const action of BINDING_ACTIONS){if(validBinding(data?.[action],[...used])){s[action]=data[action];used.add(s[action]);}else s[action]=null;}
 for(const action of BINDING_ACTIONS){if(!s[action]){s[action]=[DEFAULT_SETTINGS[action],'KeyV','KeyC','KeyQ','KeyF','KeyL','Mouse1'].find(code=>validBinding(code,[...used]));used.add(s[action]);}}
 return s;
}
export class Settings {
 constructor(storage=localStorage){this.storage=storage;try{let data=JSON.parse(storage.getItem(SETTINGS_KEY));if(!data){data=JSON.parse(storage.getItem('for-content.settings.v1'));if(data){data={...data,camera:data.cameraView||(['Mouse2','KeyF'].includes(data.camera)?'KeyC':data.camera)};delete data.cameraView;}}this.value=normalizeSettings(data);}catch{this.value={...DEFAULT_SETTINGS};}}
 set(key,value){this.value=normalizeSettings({...this.value,[key]:value});this.persist();}
 persist(){try{this.storage.setItem(SETTINGS_KEY,JSON.stringify(this.value));}catch{}}
 reset(){this.value={...DEFAULT_SETTINGS};this.persist();}
}




