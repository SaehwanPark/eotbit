import assert from 'node:assert/strict';
import { initialBuild, forge, level, levelUp, type Build } from '../src/domain/progression/growth';
import type { Chapter } from '../src/domain/progression/episode';
import type { Field } from '../src/simulation/field/field';

// 본선의 각 전투장을 한 번만 돈다. 같은 색 셋을 모은 확정 결정만 쓰고
// 울림에서는 콤보 배수, 순찰대, 소환 적, 보상 상자를 전부 제외한다.
export class Income {
  private balance = 0;
  private spent = 0;
  private drops = 0;
  private build: Build = initialBuild;

  enter(stage: Chapter, field: Field) {
    this.balance += field.monolith.baseResonance;
    const stock = { ...this.build.crystals };
    const pack = field.enemies.filter((e) => e.spawn.site.kind === 'arena');
    for (const enemy of pack) this.balance += enemy.baseResonance;
    for (const color of ['white', 'black'] as const) {
      const triples = pack.filter((e) => e.polarity === color).length / 3;
      assert(Number.isInteger(triples));
      stock[color] += triples;
      this.drops += triples;
    }
    this.build = { ...this.build, crystals: stock };
    const target = [2, 3, 5, 6, 8, 9, 10][stage - 1]!;
    while (this.build.saber < target) {
      const { white, black } = this.build.crystals;
      const next = forge(this.build, white >= black ? 'white' : 'black');
      assert(next, '확정 결정으로 +' + target + ' 도달 실패');
      this.build = next;
    }
    const reach = (n: number) => {
      while (level(this.build.stats) < n) {
        const next = levelUp(this.build, 'vit', this.balance);
        assert(next, '울림으로 레벨 ' + n + ' 도달 실패');
        this.spent += this.balance - next.balance;
        this.build = next.build;
        this.balance = next.balance;
      }
    };
    // 첫 장만 그늘바람을 잡고 다음 입구에서 10레벨을 마저 올릴 수 있다.
    reach(stage === 1 ? 8 : stage * 10);
    const gross = this.spent + this.balance;
    this.balance += field.eclipse.baseResonance;
    if (stage === 1) reach(10);
    return { gross, crystals: this.drops };
  }
}
