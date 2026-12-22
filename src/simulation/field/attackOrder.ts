import { hazards } from '../../domain/combat/constants';
import { HZ } from '../fixedLoop';
import type { World } from '../worldRuntime';
import type { FieldEnemy } from './fieldEnemy';

const spacing = Math.round(hazards.crowdAttackSpacing * HZ);

// 세 트리오 이상 모인 구역에서만 공격 시작을 나눈다. 진행 중인 빔과 돌격은 그대로 끝낸다.
export class AttackOrder {
  private next = 0;
  private candidate: FieldEnemy | null = null;
  private due = 0;
  private aim = 0;

  reserve(tick: number, enemy: FieldEnemy, due: number, aim: number) {
    if (tick < this.next) return false;
    // 준비된 시각이 같을 때만 스폰 순서를 쓴다. 뒤쪽 무리도 차례를 받는다.
    if (!this.candidate || due < this.due) {
      this.candidate = enemy;
      this.due = due;
      this.aim = aim;
    }
    return true;
  }

  fire(world: World) {
    if (!this.candidate) return;
    this.candidate.attack(world, this.aim);
    this.candidate = null;
    this.next = world.tick + spacing;
  }

  reset() {
    this.next = 0;
    this.candidate = null;
  }
}
