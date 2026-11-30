export const DEFAULT_SETTINGS = Object.freeze({volume:.35,sensitivity:1,brightness:1,reducedEffects:true,interact:'KeyE',camera:'KeyC',backpack:'KeyB',heal:'KeyQ',reload:'KeyR',attack:'Mouse0',sprint:'ShiftLeft',crouch:'ControlLeft',crosshair:true,crosshairColor:'white'});
export const BINDING_ACTIONS = ['interact','camera','backpack','heal','reload','attack','sprint','crouch'];
export const SETTINGS_KEY='for-content.settings.v2';
export const CROSSHAIR_COLORS = Object.freeze({red:'#e24b4b',yellow:'#e6c84a',green:'#5dcc63',white:'#e8ebe4'});
const blocked=new Set(['KeyW','KeyA','KeyS','KeyD','Escape','Tab','MetaLeft','MetaRight','ControlLeft','ControlRight','AltLeft','AltRight','ShiftLeft','ShiftRight']);
export function validBinding(code, other,action){const occupied=Array.isArray(other)?other:[other];return ((action==='sprint'&&['ShiftLeft','ShiftRight'].includes(code)||action==='crouch'&&['ControlLeft','ControlRight'].includes(code))&&!occupied.includes(code))||/^(Key[A-Z]|Digit[0-9]|Space|Enter|Backspace|Arrow(Up|Down|Left|Right)|Mouse[012])$/.test(code)&&!blocked.has(code)&&!occupied.includes(code);}
export function bindingName(code){return ({ControlLeft:'左 Ctrl',ControlRight:'右 Ctrl',ShiftLeft:'左 Shift',ShiftRight:'右 Shift',Mouse0:'鼠标左键',Mouse1:'鼠标中键',Mouse2:'鼠标右键',Space:'空格',Enter:'回车',Backspace:'退格',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→'})[code]||code.replace(/^Key|^Digit/,'');}
export function normalizeSettings(data){
 const s={...DEFAULT_SETTINGS};for(const [key,min,max] of [['volume',0,1],['sensitivity',.2,3],['brightness',.5,1.8]])if(Number.isFinite(data?.[key]))s[key]=Math.min(max,Math.max(min,data[key]));if(typeof data?.reducedEffects==='boolean')s.reducedEffects=data.reducedEffects;
 if(typeof data?.crosshair==='boolean')s.crosshair=data.crosshair;
 if(data?.crosshairColor in CROSSHAIR_COLORS)s.crosshairColor=data.crosshairColor;
 const used=new Set();
 // Preserve existing custom bindings first, including older saves that used F.
 for(const action of BINDING_ACTIONS){if(validBinding(data?.[action],[...used],action)){s[action]=data[action];used.add(s[action]);}else s[action]=null;}
 for(const action of BINDING_ACTIONS){if(!s[action]){s[action]=[DEFAULT_SETTINGS[action],'KeyV','KeyC','KeyF','KeyL','Mouse1'].find(code=>validBinding(code,[...used],action));used.add(s[action]);}}
 return s;
}
export class Settings {
 constructor(storage=localStorage){this.storage=storage;try{let data=JSON.parse(storage.getItem(SETTINGS_KEY));if(!data){data=JSON.parse(storage.getItem('for-content.settings.v1'));if(data){data={...data,camera:data.cameraView||(['Mouse2','KeyF'].includes(data.camera)?'KeyC':data.camera)};delete data.cameraView;}}this.value=normalizeSettings(data);}catch{this.value={...DEFAULT_SETTINGS};}}
 set(key,value){this.value=normalizeSettings({...this.value,[key]:value});this.persist();}
 persist(){try{this.storage.setItem(SETTINGS_KEY,JSON.stringify(this.value));}catch{}}
 reset(){this.value={...DEFAULT_SETTINGS};this.persist();}
}
