const ease=value=>{const t=Math.max(0,Math.min(1,value));return t*t*(3-2*t);};
export const ESCAPE_FALL=Object.freeze({start:4,duration:.32,settle:.26});
// Keep the established dialogue and departure times; stage only the close shots.
export function escapeStage(time){
 const run=ease(time/4),fallTime=Math.max(0,Math.min(1,(time-ESCAPE_FALL.start)/ESCAPE_FALL.duration)),fall=fallTime*fallTime,rise=ease((time-6)/2);
 const support=ease((time-5.4)/.6)*(1-ease((time-6.4)/1.6));
 const near=ease((time-5.4)/.6)*(1-ease((time-7.6)/.4));
 let z=15.25,height=1.65,roll=0;
 if(time<4){z=10.5+4.3*run;height=1.55+Math.abs(Math.sin(time*13))*.06*Math.sin(Math.PI*run);roll=Math.sin(time*13)*.025*Math.sin(Math.PI*run);}
 else if(time<5.4){z=14.8+.45*ease(fallTime);height=1.55-1.27*fall;roll=.25*ease(fallTime);}
 else if(time<8){height=.28+1.37*rise;roll=.25*(1-rise);}
 const looks=[[8,.5],[8.8,0],[10.4,0],[11.4,1],[13.4,1],[14.4,.5],[16.4,.5],[17.4,0],[19.4,0],[20.4,1],[23.2,1],[24,.5]];
 let look=looks[0][1];for(let i=1;i<looks.length;i++){const [end,b]=looks[i],[start,a]=looks[i-1];if(time<=end){look=a+(b-a)*ease((time-start)/(end-start));break;}look=b;}
 const contact=time-ESCAPE_FALL.start-ESCAPE_FALL.duration,impact=contact>=0&&contact<ESCAPE_FALL.settle?(1-contact/ESCAPE_FALL.settle)**2:0;
 height+=Math.sin(Math.max(0,contact)*55)**2*.025*impact;roll+=Math.sin(Math.max(0,contact)*48)*.07*impact;
 return {z,height,roll,near,support,look,impactPitch:impact?Math.cos(Math.max(0,contact)*60)*.08*impact:0,turn:Math.PI*ease((time-24)/2.4)};
}
