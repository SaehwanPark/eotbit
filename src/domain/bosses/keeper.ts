export type KeeperStage=2|3|4|5|6;
export function hasChain(stage:number):stage is KeeperStage{
 return stage>=2&&stage<=6;
}
export const keeperCycles={2:720,3:450,4:420,5:480,6:420} as const;
export const keeperPatterns={2:'연속 파도',3:'재돌진',4:'교대 파동',5:'지연 돌격',6:'겹돌풍'} as const;

// 체력 비율로 전환해도 이전 돌격을 쳐낸 2.5초는 모두 돌려준다.
export function chainStart(stage:KeeperStage, tick:number,groggyUntil:number,clockAge:number){
 const first=Math.max(tick,groggyUntil);
 if(stage!==5)return first;
 const age=clockAge+first-tick;
 return first+(120-age%240+240)%240;
}
