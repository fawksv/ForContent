import {TRACKS,ONESHOTS,FOOTSTEP_SLICES,DOOR_SLICE,resolveTrack,isWalkerPursuing,assetUrl} from './music.js';

function copySlice(ctx,buffer,start,end,fadeIn=.006,fadeOut=.012){
 const rate=buffer.sampleRate,from=Math.max(0,Math.min(buffer.length,Math.floor(start*rate))),to=Math.max(from+1,Math.min(buffer.length,Math.floor(end*rate))),length=to-from;
 const out=ctx.createBuffer(buffer.numberOfChannels,length,rate),fadeInSamples=Math.min(length,Math.floor(fadeIn*rate)),fadeOutSamples=Math.min(length,Math.floor(fadeOut*rate));
 for(let c=0;c<buffer.numberOfChannels;c++){
  const src=buffer.getChannelData(c),dst=out.getChannelData(c);
  for(let i=0;i<length;i++){
   let g=1;if(fadeInSamples&&i<fadeInSamples)g*=i/fadeInSamples;if(fadeOutSamples&&i>=length-fadeOutSamples)g*=(length-1-i)/fadeOutSamples;
   dst[i]=src[from+i]*g;
  }
 }
 return out;
}

export class AudioSystem {
 constructor(){this.volume=.35;this.active=new Set();this.inspectionClips=new Map();this.viewmodelClips=new Map();this.buffers=new Map();this.sfxClips=new Map();this.houseFootsteps=[];this.useHouseFootsteps=false;this.footIndex=0;this.musicId=null;this.musicSource=null;this.musicGain=null;this.fading=new Set();this.pursuitKnown=null;this.ready=null;}
 setInspectionClip(event,buffer){if(buffer)this.inspectionClips.set(event,buffer);else this.inspectionClips.delete(event);}
 playInspection(event){
  if(!event||!this.ctx||this.ctx.state!=='running')return false;
  const clip=this.inspectionClips.get(event),paper=event.startsWith('paper'),device=event.startsWith('device'),clue=event==='clueFound',duration=clip?.duration??(paper ? .24 : clue ? .35 : .16),t=this.ctx.currentTime;
  const gain=this.ctx.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(paper ? .055 : .075,t+.015);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);gain.connect(this.master);
  let source,filter;
  if(clip){source=this.ctx.createBufferSource();source.buffer=clip;source.connect(gain);}
  else if(clue){source=this.ctx.createOscillator();source.type='sine';source.frequency.setValueAtTime(470,t);source.frequency.exponentialRampToValueAtTime(690,t+duration);source.connect(gain);}
  else {const buffer=this.ctx.createBuffer(1,Math.ceil(this.ctx.sampleRate*duration),this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(paper ? .45 : .3);source=this.ctx.createBufferSource();source.buffer=buffer;filter=this.ctx.createBiquadFilter();filter.type=paper?'bandpass':'lowpass';filter.frequency.value=paper?1800:device?480:220;source.connect(filter).connect(gain);}
  source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();filter?.disconnect();gain.disconnect();};return true;
 }
 setViewmodelClip(event,buffer){if(buffer)this.viewmodelClips.set(event,buffer);else this.viewmodelClips.delete(event);}
 playViewmodel(event){
 const config={swing:[.16,170,.025],shoot:[.12,95,.28],empty:[.08,520,.025],reload:[.12,230,.025],'reload-out':[.13,180,.025],'reload-in':[.12,340,.025],pickup:[.12,480,.025],equip:[.12,290,.02],'hit-monster':[.16,80,.05],'hit-environment':[.12,620,.04],'monster-stagger':[.2,70,.02],'monster-down':[.3,50,.03],heal:[.2,190,.018]}[event];
 if(!config||!this.ctx||this.ctx.state!=='running')return false;const clip=this.viewmodelClips.get(event),[duration,hz,level]=config,t=this.ctx.currentTime,gain=this.ctx.createGain();gain.connect(this.master);gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(level,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);let source;
 if(clip){source=this.ctx.createBufferSource();source.buffer=clip;}else if(event==='shoot'||event==='swing'){const buffer=this.ctx.createBuffer(1,Math.ceil(this.ctx.sampleRate*duration),this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.5;source=this.ctx.createBufferSource();source.buffer=buffer;}else{source=this.ctx.createOscillator();source.frequency.setValueAtTime(hz,t);source.frequency.exponentialRampToValueAtTime(hz*.6,t+duration);}
 source.connect(gain);source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};return true;
 }
 setHeartbeatClip(buffer){this.heartbeatClip=buffer||null;}
 playHeartbeat(intensity=1){
 if(!this.ctx||this.ctx.state!=='running')return false;const t=this.ctx.currentTime,gain=this.ctx.createGain();gain.connect(this.master);gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(.035+.025*intensity,t+.035);gain.gain.exponentialRampToValueAtTime(.0001,t+.26);let source;
 if(this.heartbeatClip){source=this.ctx.createBufferSource();source.buffer=this.heartbeatClip;}else{source=this.ctx.createOscillator();source.frequency.setValueAtTime(65,t);source.frequency.exponentialRampToValueAtTime(35,t+.25);}
 source.connect(gain);source.start();source.stop(t+.28);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};return true;
 }
 start(){this.ctx??=new AudioContext();if(!this.master){this.master=this.ctx.createGain();this.master.connect(this.ctx.destination);}this.master.gain.value=this.volume;this.ctx.resume().catch(()=>{});}
 setVolume(value){this.volume=value;if(this.master)this.master.gain.setTargetAtTime(value,this.ctx.currentTime,.02);}
 playFootstep(kind){
 if(!['walk','run'].includes(kind)||!this.ctx||this.ctx.state!=='running')return false;
 if(this.useHouseFootsteps&&this.houseFootsteps.length){
  const clip=this.houseFootsteps[this.footIndex++%this.houseFootsteps.length],t=this.ctx.currentTime,level=(kind==='run'?.55:.38)*(ONESHOTS.houseFootsteps.level||.42),gain=this.ctx.createGain(),source=this.ctx.createBufferSource();
  source.buffer=clip;source.playbackRate.value=kind==='run'?1.03:1+(Math.random()-.5)*.04;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(level,t+.004);gain.gain.setValueAtTime(level,t+Math.max(.05,clip.duration-.03));gain.gain.exponentialRampToValueAtTime(.0001,t+clip.duration+.01);
  source.connect(gain).connect(this.master);source.start();source.stop(t+clip.duration+.02);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};return true;
 }
 const t=this.ctx.currentTime,duration=.13,level=kind==='run'?.055:.022,gain=this.ctx.createGain(),filter=this.ctx.createBiquadFilter(),source=this.ctx.createBufferSource(),buffer=this.ctx.createBuffer(1,Math.ceil(this.ctx.sampleRate*duration),this.ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='run'?500:340;source.connect(filter).connect(gain).connect(this.master);gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();filter.disconnect();gain.disconnect();};return true;
 }
 play(kind='notification'){
 if(!this.ctx)return;const clip=this.sfxClips.get(kind),t=this.ctx.currentTime;
 if(clip){const duration=clip.duration,level=kind==='door'?(ONESHOTS.houseDoor.level||.85):.13,gain=this.ctx.createGain(),source=this.ctx.createBufferSource();source.buffer=clip;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(level,t+.012);gain.gain.setValueAtTime(level,t+Math.max(.05,duration-.08));gain.gain.exponentialRampToValueAtTime(.0001,t+duration);source.connect(gain).connect(this.master);source.start();source.stop(t+duration+.02);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};return true;}
 const duration=({water:2,restroom:.8,flush:1.8,ring:1.1,door:.5,notification:.35,equipment:.5})[kind]||.6;
 const gain=this.ctx.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(kind==='ring'?.08:.13,t+.03);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);gain.connect(this.master);
 let source;if(['water','flush'].includes(kind)){const buffer=this.ctx.createBuffer(1,this.ctx.sampleRate*duration,this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.4;source=this.ctx.createBufferSource();source.buffer=buffer;const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=kind==='water'?1900:700;source.connect(f).connect(gain);}else{source=this.ctx.createOscillator();source.type='sine';source.frequency.setValueAtTime(kind==='ring'?620:kind==='door'?95:kind==='restroom'?120:840,t);source.frequency.setValueAtTime(kind==='ring'?760:kind==='door'?55:kind==='restroom'?75:1100,t+duration*.4);source.connect(gain);}source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);gain.disconnect();};
 }
 pause(){this.ctx?.suspend().catch(()=>{});}
 resume(){this.ctx?.resume().catch(()=>{});}
 stopSfx(){for(const source of this.active)try{source.stop();}catch{}this.active.clear();}
 stopMusic(fade=0){
  const t=this.ctx?.currentTime??0,source=this.musicSource,gain=this.musicGain;
  this.musicId=null;this.musicSource=null;this.musicGain=null;
  if(!source||!gain)return;
  if(fade>0&&this.ctx){gain.gain.cancelScheduledValues(t);gain.gain.setValueAtTime(Math.max(.0001,gain.gain.value),t);gain.gain.linearRampToValueAtTime(.0001,t+fade);try{source.stop(t+fade+.05);}catch{}this.fading.add(source);source.onended=()=>{this.fading.delete(source);try{source.disconnect();gain.disconnect();}catch{};};}
  else {try{source.stop();}catch{}try{source.disconnect();gain.disconnect();}catch{}}
 }
 stop(){this.stopSfx();this.stopMusic();this.pursuitKnown=null;}
 prepare(){
  if(this.ready)return this.ready;
  this.start();
  this.ready=(async()=>{
   const catalog={...Object.fromEntries(Object.entries(TRACKS).map(([id,meta])=>[id,meta])),...ONESHOTS};
   await Promise.all(Object.entries(catalog).map(async([id,meta])=>{
    try{
     const response=await fetch(assetUrl(meta.file));
     if(!response.ok)throw Error(`${response.status} ${meta.file}`);
     const buffer=await this.ctx.decodeAudioData(await response.arrayBuffer());
     this.buffers.set(id,buffer);
    }catch(error){console.warn('[audio] failed to load',meta.file,error);}
   }));
   const steps=this.buffers.get('houseFootsteps'),door=this.buffers.get('houseDoor');
   if(steps)this.houseFootsteps=FOOTSTEP_SLICES.map(([start,end])=>copySlice(this.ctx,steps,start,end,.004,.014));
   if(door)this.buffers.set('houseDoor',copySlice(this.ctx,door,...DOOR_SLICE,.008,.04));
  })();
  return this.ready;
 }
 playOneShot(id){
  if(!this.ctx)return false;const buffer=this.buffers.get(id),meta=ONESHOTS[id];if(!buffer)return false;
  const t=this.ctx.currentTime,gain=this.ctx.createGain(),source=this.ctx.createBufferSource(),level=meta?.level??.7;
  source.buffer=buffer;gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(level,t+.01);gain.gain.setValueAtTime(level,t+Math.max(.05,buffer.duration-.08));gain.gain.exponentialRampToValueAtTime(.0001,t+buffer.duration);
  source.connect(gain).connect(this.master);source.start();source.stop(t+buffer.duration+.02);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();gain.disconnect();};return true;
 }
 playTrack(id){
  if(!this.ctx||this.musicId===id)return;const meta=TRACKS[id],buffer=id?this.buffers.get(id):null;
  if(!meta||!buffer){if(this.musicId)this.stopMusic(.7);return;}
  const t=this.ctx.currentTime,fade=.9,prevSource=this.musicSource,prevGain=this.musicGain,gain=this.ctx.createGain(),source=this.ctx.createBufferSource(),level=meta.level??.55;
  if(prevSource&&prevGain){prevGain.gain.cancelScheduledValues(t);prevGain.gain.setValueAtTime(Math.max(.0001,prevGain.gain.value),t);prevGain.gain.linearRampToValueAtTime(.0001,t+fade);try{prevSource.stop(t+fade+.05);}catch{}this.fading.add(prevSource);prevSource.onended=()=>{this.fading.delete(prevSource);try{prevSource.disconnect();prevGain.disconnect();}catch{};};}
  gain.gain.setValueAtTime(.0001,t);gain.gain.linearRampToValueAtTime(level,t+fade);source.buffer=buffer;source.loop=!!meta.loop;source.connect(gain).connect(this.master);source.start();
  this.musicSource=source;this.musicGain=gain;this.musicId=id;
  source.onended=()=>{if(this.musicSource===source){this.musicSource=null;this.musicGain=null;try{source.disconnect();gain.disconnect();}catch{}}};
 }
 sync(game){
  if(!this.ctx)return;
  this.useHouseFootsteps=!!(!game?.menuVisible&&game?.state?.scene==='house');
  const door=this.useHouseFootsteps?this.buffers.get('houseDoor'):null;
  if(door)this.sfxClips.set('door',door);else this.sfxClips.delete('door');
  const pursuing=isWalkerPursuing(game);
  if(this.pursuitKnown===null)this.pursuitKnown=pursuing;
  else if(pursuing&&!this.pursuitKnown)this.playOneShot('chaseLock');
  this.pursuitKnown=pursuing;
  this.playTrack(resolveTrack(game));
 }
}

