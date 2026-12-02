// Visual state only; health/death remain owned by SurvivalState.
export class HealthPresentation {
 constructor(){this.reset(100);}
 reset(health){this.health=this.chip=health;this.wait=0;}
 update(health,dt=0){
  if(health>this.health||health===0)this.reset(health);
  else if(health<this.health){this.chip=Math.max(this.chip,this.health);this.wait=.5;this.health=health;dt=0;}
  const elapsed=Math.max(0,dt-this.wait);this.wait=Math.max(0,this.wait-dt);
  if(elapsed)this.chip=Math.max(health,this.chip-100*elapsed);
  return {health,chip:this.chip,tone:health>60?'healthy':health>30?'warning':'critical'};
 }
}
