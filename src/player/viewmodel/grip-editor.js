import {GRIP_PRESETS,DEFAULT_GRIPS,validateGrip} from './grips.js';
import {VIEWMODELS,COMMON_CLIPS} from './config.js';
const KEY='for-content.grips.dev.v1';
const names={crowbar:'撬棍',knife:'菜刀',pistol:'手枪',camera:'摄像机',phone:'手机（3D 预览）',flashlight:'手电筒（扩展预览）'};
// Imported only by the development/debug branch. No gameplay events or saves
// are fired by animation previews; presets are separate from story storage.
export function mountGripEditor(g){
 const panel=document.createElement('section');panel.id='grip-editor';panel.hidden=true;document.body.append(panel);
 panel.innerHTML='<h3>第一人称握持 · F6</h3><select id="grip-item"></select><div id="grip-fields"></div><label>手指三节骨骼 XYZ 旋转（弧度）<textarea id="grip-fingers"></textarea></label><label>动画预览<select id="grip-animation"><option>Idle</option><option>Walk</option><option>Sprint</option><option>Attack</option><option>Equip</option><option>Unequip</option><option>Reload</option><option>Heal</option></select></label><button id="grip-play">播放</button><label>画面<select id="grip-vision"><option value="normal">普通视角</option><option value="camera">摄像机普通视角</option><option value="night">摄像机夜视</option></select></label><button id="grip-save">保存本机预设</button><button id="grip-load">读取本机预设</button><button id="grip-export">导出 JSON</button><label>导入 JSON<input id="grip-import" type="file" accept=".json,application/json"></label><button id="grip-reset">恢复此物品默认</button><button id="grip-close">关闭</button><p id="grip-result" role="status"></p>';
 const $=id=>panel.querySelector('#'+id),select=$('grip-item');let before,revision=0;
 for(const [id,name]of Object.entries(names)){const option=document.createElement('option');option.value=id;option.textContent=name;select.append(option);}
 const report=text=>$('grip-result').textContent=text;
 const apply=async preset=>{const token=++revision;try{await g.viewmodels.applyGrip(select.value,preset);if(token===revision)report('预设已应用；剧情和战斗数值不变');}catch(e){report(e.message);}};
 const fields=()=>{
  const id=select.value,p=GRIP_PRESETS[id],box=$('grip-fields');box.replaceChildren();
  for(const [group,key,label]of [['hand','position','手部位置'],['hand','rotation','手部旋转'],['hand','wrist','手腕姿态'],['hand','scale','手部比例'],['weapon','position','武器相对位置'],['weapon','rotation','武器相对旋转'],['weapon','scale','武器比例'],['anchor','position','握持锚点'],['anchor','rotation','锚点旋转'],['view','position','显示位置 / Z 观察距离'],['view','rotation','显示旋转'],['view','fov','持有物 FOV'],['animation','position','攻击位置偏移'],['animation','rotation','攻击旋转偏移'],[null,'pivot','武器旋转中心']]){
   const row=document.createElement('label');row.textContent=label;const value=group?p[group][key]:p[key],array=Array.isArray(value);
   for(let i=0;i<(array?3:1);i++){const input=document.createElement('input');input.type='number';input.step=key==='fov'?'1':'.005';input.value=array?value[i]:value;input.setAttribute('aria-label',label+(array?' XYZ'[i+1]:''));input.oninput=()=>{if(!Number.isFinite(input.valueAsNumber))return;const next=structuredClone(GRIP_PRESETS[id]),target=group?next[group]:next;if(array)target[key][i]=input.valueAsNumber;else target[key]=input.valueAsNumber;apply(next);};row.append(input);}box.append(row);
  }
  $('grip-fingers').value=JSON.stringify(p.hand.fingers,null,2);
 };
 const preview=async()=>{g.viewmodels.cancelAction();g.viewmodels.previewId=select.value;g.viewmodels.previewMotion='Idle';await apply(GRIP_PRESETS[select.value]);g.viewmodels.display(select.value);fields();};
 select.onchange=preview;
 $('grip-fingers').oninput=()=>{try{const p=structuredClone(GRIP_PRESETS[select.value]);p.hand.fingers=JSON.parse($('grip-fingers').value);apply(p);}catch(e){report('手指 JSON：'+e.message);}};
 $('grip-play').onclick=()=>{const v=g.viewmodels,type=$('grip-animation').value;v.cancelAction();v.previewMotion=['Idle','Walk','Sprint'].includes(type)?type:'Idle';if(v.previewMotion===type)return;const cfg=VIEWMODELS[select.value],clip=type==='Attack'?cfg.clips.Attack?.[0]:type==='Reload'?cfg.clips.Reload:COMMON_CLIPS[type];if(!clip){report('此物品没有该动画');return;}v.animator.play(type,clip);};
 $('grip-vision').onchange=()=>{const mode=$('grip-vision').value;g.nightVision.enabled=mode!=='camera';g.setCameraMode(mode!=='normal');};
 $('grip-save').onclick=()=>{try{localStorage.setItem(KEY,JSON.stringify({version:1,presets:GRIP_PRESETS}));report('已保存本机开发预设（与游戏存档分开）');}catch(e){report(e.message);}};
 const load=async value=>{if(value.version!==1||!value.presets)throw Error('预设文件版本无效');const valid=Object.entries(value.presets).map(([id,p])=>[id,validateGrip(p,id)]);for(const [id,p]of valid)await g.viewmodels.applyGrip(id,p);await preview();};
 $('grip-load').onclick=async()=>{try{const raw=localStorage.getItem(KEY);if(!raw)throw Error('本机尚未保存预设');await load(JSON.parse(raw));report('已读取本机预设');}catch(e){report(e.message);}};
 $('grip-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({version:1,presets:GRIP_PRESETS},null,2)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='for-content-grips.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 $('grip-import').onchange=async e=>{try{const file=e.target.files[0];if(file.size>500000)throw Error('文件过大');await load(JSON.parse(await file.text()));report('已导入预设；可保存至本机');}catch(err){report(err.message);}};
 $('grip-reset').onclick=async()=>{await apply(structuredClone(DEFAULT_GRIPS[select.value]));fields();};
 const close=({pointer=true}={})=>{if(panel.hidden)return;panel.hidden=true;const v=g.viewmodels;v.cancelAction();v.previewId=null;v.previewMotion=null;v.display(null);const phone=v.assets.get('phone');v.assets.delete('phone');phone?.userData.handMaterials?.forEach(m=>m.dispose());phone?.userData.handGeometries?.forEach(m=>m.dispose());g.nightVision.enabled=before.enabled;g.setCameraMode(before.camera);g.recordingTime=before.time;g.cameraRig.set(before.camera,{instant:true});g.gate.unlock('grip-editor');g.input.keys.clear();if(pointer)g.requestPointer();};
 const open=async()=>{if(!g.session||g.paused||g.timeline.running||g.gate.reasons.size)return;before={camera:g.cameraView,enabled:g.nightVision.enabled,time:g.recordingTime};g.gate.lock('grip-editor');g.releasePointer();g.input.keys.clear();panel.hidden=false;$('grip-vision').value=g.cameraView?(g.nightVision.enabled?'night':'camera'):'normal';await preview();};
 $('grip-close').onclick=close;window.addEventListener('keydown',e=>{if(e.code==='F6'){e.preventDefault();panel.hidden?open():close();}});
 const button=document.createElement('button');button.id='open-grip-editor';button.textContent='握持 F6';button.onclick=open;document.querySelector('#house-debug')?.append(button);
 return {panel,open,close};
}


