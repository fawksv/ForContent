// Filenames in public/assets/audio/music are the author's cue sheet.
export const MUSIC_DIR='/assets/audio/music/';
export const TRACKS={
 home:{file:'主角在家时循环播放主菜单时也是这个.mp3',loop:true,level:.55},
 house1:{file:'凶宅一阶段循环播放.mp3',loop:true,level:.52},
 house2:{file:'凶宅二阶段循环播放.mp3',loop:true,level:.52},
 chase:{file:'被walker追击时播放可循环.mp3',loop:true,level:.58},
 escape:{file:'结局二主角成功逃脱动画开始时播放.mp3',loop:false,level:.6},
 lost:{file:'结局三主角死亡25次开始动画时播放.mp3',loop:false,level:.6}
};
export const ONESHOTS={
 chaseLock:{file:'walker锁定主角进入追击状态时播放一遍.wav',level:.7},
 houseDoor:{file:'凶宅里的门开关声.wav',level:.85},
 houseFootsteps:{file:'主角在凶宅的脚步.wav',level:.42}
};
// Three footfalls isolated from the house step take: heel-toe pairs with trailing hush.
export const FOOTSTEP_SLICES=[[0,0.185],[0.325,0.545],[0.640,0.920]];
export const DOOR_SLICE=[0.02,0.82];
// Walker close-range combat and post-attack Search must stay on the chase bed.
// Otherwise Chase starts a 0.9s crossfade, then AttackWindup immediately cancels it.
export const PURSUIT_STATES=new Set(['Chase','Alert','InspectHidingSpot','PortalTraversal','Search','AttackWindup','Attack','AttackRecovery','Stagger']);

export function isWalkerPursuing(game){
 const instances=game?.survival?.enemies?.instances;
 if(!instances)return false;
 for(const enemy of instances.values())if(enemy.type==='walker'&&PURSUIT_STATES.has(enemy.state))return true;
 return false;
}

export function resolveTrack(game){
 if(game?.endings?.active&&game.endings.kind==='escape')return 'escape';
 if(game?.endings?.active&&game.endings.kind==='lost')return 'lost';
 if(game?.menuVisible||!game?.session||!game.state)return 'home';
 if(game.state.scene==='house'){
  if(isWalkerPursuing(game))return 'chase';
  if(game.houseStory?.phase2||game.state.house?.phase2Started)return 'house2';
  return 'house1';
 }
 if(game.state.scene==='rental')return 'home';
 // Left home: the shooting-location exterior has no bed, until the house loads.
 return null;
}

// Distance-based foot plant at 3/4 of a stride, matching the camera bob trough (sin = -1).
export function crossedStridePlant(prev,next,interval,plant=interval*.75){
 if(!(interval>0)||next<=prev)return false;
 let at=Math.floor(prev/interval)*interval+plant;
 if(at<=prev)at+=interval;
 return at<=next;
}

export function assetUrl(file){return MUSIC_DIR+encodeURIComponent(file);}
