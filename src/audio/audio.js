export class AudioSystem {
 constructor(){this.volume=.35;this.active=new Set();}
 start(){this.ctx??=new AudioContext();if(!this.master){this.master=this.ctx.createGain();this.master.connect(this.ctx.destination);}this.master.gain.value=this.volume;this.ctx.resume().catch(()=>{});}
 setVolume(value){this.volume=value;if(this.master)this.master.gain.setTargetAtTime(value,this.ctx.currentTime,.02);}
 play(kind='notification'){
 if(!this.ctx)return;const t=this.ctx.currentTime;const duration=({water:2,restroom:.8,flush:1.8,ring:1.1,door:.5,notification:.35,equipment:.5})[kind]||.6;
 const gain=this.ctx.createGain();gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(kind==='ring'?.08:.13,t+.03);gain.gain.exponentialRampToValueAtTime(.0001,t+duration);gain.connect(this.master);
 let source;if(['water','flush'].includes(kind)){const buffer=this.ctx.createBuffer(1,this.ctx.sampleRate*duration,this.ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.4;source=this.ctx.createBufferSource();source.buffer=buffer;const f=this.ctx.createBiquadFilter();f.type='lowpass';f.frequency.value=kind==='water'?1900:700;source.connect(f).connect(gain);}else{source=this.ctx.createOscillator();source.type='sine';source.frequency.setValueAtTime(kind==='ring'?620:kind==='door'?95:kind==='restroom'?120:840,t);source.frequency.setValueAtTime(kind==='ring'?760:kind==='door'?55:kind==='restroom'?75:1100,t+duration*.4);source.connect(gain);}source.start();source.stop(t+duration);this.active.add(source);source.onended=()=>{this.active.delete(source);gain.disconnect();};
 }
 pause(){this.ctx?.suspend().catch(()=>{});}
 resume(){this.ctx?.resume().catch(()=>{});}
 stop(){for(const source of this.active)try{source.stop();}catch{}this.active.clear();}
}

