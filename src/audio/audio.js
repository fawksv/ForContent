export class AudioSystem {
 constructor(){this.volume=.35;this.active=new Set();this.inspectionClips=new Map();this.viewmodelClips=new Map();}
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
 const config={swing:[.16,170,.025],shoot:[.12,95,.09],empty:[.08,520,.025],reload:[.12,230,.025],'reload-out':[.13,180,.025],'reload-in':[.12,340,.025],pickup:[.12,480,.025],equip:[.12,290,.02],'hit-monster':[.16,80,.05],'hit-environment':[.12,620,.04],'monster-stagger':[.2,70,.02],'monster-down':[.3,50,.03],heal:[.2,190,.018]}[event];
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
 const t=this.ctx.currentTime,duration=.13,level=kind==='run'?.055:.022,gain=this.ctx.createGain(),filter=this.ctx.createBiquadFilter(),source=this.ctx.createBufferSource(),buffer=this.ctx.createBuffer(1,Math.ceil(this.ctx.sampleRate*duration),this.ctx.sampleRate),data=buffer.getChannelData(0);
 for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length);source.buffer=buffer;filter.type='lowpass';filter.frequency.value=kind==='run'?500:340;source.connect(filter).connect(gain).connect(this.master);gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();filter.disconnect();gain.disconnect();};return true;
 }
 play(kind='notification'){
 if(!this.ctx)return;const t=this.ctx.currentTime;const duration=({water:2,restroom:.8,flush:1.8,ring:1.1,door:.5,notification:.35,equipment:.5})[kind]||.6;
 const gain=this.ctx.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(kind==='ring'?.08:.13,t+.03);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);gain.connect(this.master);
 let source;if(['water','flush'].includes(kind)){const buffer=this.ctx.createBuffer(1,this.ctx.sampleRate*duration,this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.4;source=this.ctx.createBufferSource();source.buffer=buffer;const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=kind==='water'?1900:700;source.connect(f).connect(gain);}else{source=this.ctx.createOscillator();source.type='sine';source.frequency.setValueAtTime(kind==='ring'?620:kind==='door'?95:kind==='restroom'?120:840,t);source.frequency.setValueAtTime(kind==='ring'?760:kind==='door'?55:kind==='restroom'?75:1100,t+duration*.4);source.connect(gain);}source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);gain.disconnect();};
 }
 pause(){this.ctx?.suspend().catch(()=>{});}
 resume(){this.ctx?.resume().catch(()=>{});}
 stop(){for(const source of this.active)try{source.stop();}catch{}this.active.clear();}
}

