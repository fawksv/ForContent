import {ItemInspector} from './item-inspector.js';
import {normalizeInspectionConfig,normalizeInspectionRecords,LIVE_WORLD_POLICY} from './inspection-config.js';
import {CONFIG} from '../config.js';

// Registry, lifecycle and persisted inspection records. Existing story flags
// remain the responsibility of their original interaction handlers.
export class ItemInspectionSystem {
 constructor(game,{onEnd=()=>{},onViewChange=()=>{}}={}){this.game=game;this.inspector=new ItemInspector(game.camera);this.items=new Map();this.active=null;this.mode='inspect';this.onEnd=onEnd;this.onViewChange=onViewChange;this.elapsed=0;this.lastFlip=-1;}
 register(config){const item=normalizeInspectionConfig(config);if(this.items.has(item.id))throw new Error(`重复检视物品 ID: ${item.id}`);this.items.set(item.id,item);if(this.world)this.world.maxInteractionDistance=Math.max(this.world.maxInteractionDistance||CONFIG.interactionDistance,item.interactionRange);return item;}
 unregister(id){if(this.active?.id===id)this.cancel('unregistered');const removed=this.items.delete(id);if(this.world)this.world.maxInteractionDistance=Math.max(CONFIG.interactionDistance,...[...this.items.values()].map(item=>item.interactionRange));return removed;}
 bindWorld(world){this.cancel('scene_change');this.items=new Map();this.world=world;world.inspectionDefinitions=this.items;world.maxInteractionDistance=CONFIG.interactionDistance;world.getInteractionRange=id=>this.items.get(id)?.interactionRange??CONFIG.interactionDistance;for(const item of world.inspectionItems||[])this.register(item);}
 get policy(){return this.active?.worldPolicy||LIVE_WORLD_POLICY;}
 record(id){const state=this.game.state;if(!state)return null;state.inspectionRecords??={};return state.inspectionRecords[id]??=(normalizeInspectionRecords({[id]:{}})[id]);}
 context(item,reason){return {id:item.id,type:item.type,game:this.game,record:this.record(item.id),reason};}
 discover(id){const item=this.items.get(id),record=item&&this.record(id);if(!record||record.discovered)return;record.discovered=true;item.onDiscover?.(this.context(item,'discovered'));}
 canBegin(item){const g=this.game;return !!item&&!!g.state&&!this.active&&g.session&&!g.paused&&!g.menuVisible&&g.gate.mode==='free'&&g.gate.act&&!g.timeline.running&&!g.recording&&!g.viewmodels?.gameplayBusy&&g.world.assetStatus!=='loading'&&g.world.assetStatus!=='error'&&(!item.canInspect||item.canInspect(g));}
 begin(id){
  const item=this.items.get(id);if(!this.canBegin(item))return false;
  if(!this.inspector.open(item.model,{...item,onReturn:()=>this.end('returned')}))return false;
  this.active=item;this.mode='inspect';this.elapsed=0;this.lastFlip=-1;
  const g=this.game;g.viewmodels?.suspend('inspection');g.gate.lock('reading');g.input.keys.clear();g.releasePointer();this.discover(id);
  const record=this.record(id),first=!record.inspected;record.inspected=true;record.inspectCount++;
  this.sound('pickup');if(first){item.onFirstInspect?.(this.context(item,'first_inspection'));if(item.isStoryClue)this.sound('clue');}else item.onRepeatInspect?.(this.context(item,'repeat_inspection'));
  return true;
 }
 sound(event){const item=this.active;if(item)this.game.audio.playInspection?.(item.sounds[event]??(event==='clue'?'clueFound':null),{id:item.id,type:item.type});}
 rotate(dx,dy){if(this.mode==='inspect'&&this.inspector.rotate(dx,dy)&&this.elapsed-this.lastFlip>.2){this.sound('flip');this.lastFlip=this.elapsed;}}
 zoom(factor){if(this.mode==='inspect')this.inspector.scaleBy(factor);}
 resetView(){if(this.mode==='inspect')this.inspector.resetView();}
 enterReading(){if(!this.active?.allowReading||this.inspector.state!=='holding'||this.mode==='reading')return false;this.mode='reading';this.record(this.active.id).readCount++;this.sound('flip');this.active.onRead?.(this.context(this.active,'reading'));this.onViewChange();return true;}
 leaveReading(){if(this.mode!=='reading'||!this.active)return false;this.mode='inspect';const record=this.record(this.active.id);if(!record.readComplete){record.readComplete=true;this.active.onReadComplete?.(this.context(this.active,'read_complete'));}this.onViewChange();return true;}
 toggleReading(){return this.mode==='reading'?this.leaveReading():this.enterReading();}
 escape(){if(this.mode==='reading')return this.leaveReading();return this.close();}
 close(){if(!this.active)return false;if(this.mode==='reading')this.leaveReading();if(!this.inspector.close())return false;this.sound('putdown');return true;}
 end(reason){const item=this.active;if(!item)return;this.active=null;this.mode='inspect';const record=this.record(item.id);if(record)record.exitCount++;try{item.onExit?.(this.context(item,reason));}finally{this.game.viewmodels?.resume('inspection');this.onEnd(reason,item);}}
 cancel(reason='cancelled'){if(!this.active){this.inspector.cancel();return;}this.inspector.cancel();this.end(reason);}
 update(dt){this.elapsed+=dt;this.inspector.update(dt);}
 render(renderer){this.inspector.render(renderer);}
}
