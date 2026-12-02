export const HURT_DURATION=.42;
// Render-only kick and settling sway. No player pose, aim or collision changes.
export function hurtView(remaining,strength=1){
 if(remaining<=0||strength<=0)return {pitch:0,roll:0,height:0};
 const left=Math.min(HURT_DURATION,remaining),t=HURT_DURATION-left,envelope=(left/HURT_DURATION)**2*strength;
 return {roll:(.6*Math.cos(t*30)+.4*Math.sin(t*53))*.047*envelope,pitch:(-.65*Math.cos(t*28)+.35*Math.sin(t*46))*.028*envelope,height:-Math.sin(t*27)*.018*envelope};
}
