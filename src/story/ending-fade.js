export const ESCAPE_PULLBACK=Object.freeze({start:27,duration:18,titleDelay:.8});
export function escapeWhiteOut(time){
 const t=Math.max(0,Math.min(1,(time-ESCAPE_PULLBACK.start)/ESCAPE_PULLBACK.duration));
 return t*t*(3-2*t);
}
