import assert from 'node:assert/strict';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const scene = await readScenario('tools/play/scenarios/saber-eclipse.json');
for (const [width, height] of [
  [1280, 720],
  [960, 540],
  [800, 450],
  [640, 360],
  [568, 320],
] as const) {
  const game = new PlaySession({ width, height });
  try {
    await game.start(scene.seed, scene.mode, scene.scene, JSON.stringify(scene.initialSave));
    let tick = 0,
      checked = false;
    for (const step of scene.steps) {
      if (step.input) await game.input(step.input);
      const frame = await game.observe(step.ticks);
      if (step.expect) assert.partialDeepStrictEqual(frame, step.expect);
      tick += step.ticks;
      if (tick !== 1670) continue;
      const hud = await game.page.evaluate(() => {
        const cue = document.getElementById('cue')!;
        const warning = document.getElementById('boss-alert')!;
        const hp = document.getElementById('health-value')!;
        const text = document.createRange();
        text.selectNodeContents(warning);
        const header = text.getBoundingClientRect().left - hp.getBoundingClientRect().right;
        text.selectNodeContents(cue);
        const rear = document.querySelector('.threats i.black:not([hidden])')!;
        // 회전된 표식의 전체 사각형에 바깥으로 튀어나오는 마름모 길이까지 더한다.
        const tip =
          rear.getBoundingClientRect().bottom - parseFloat(getComputedStyle(rear, '::after').top);
        return {
          warning: warning.textContent,
          cue: cue.textContent,
          header,
          footer: text.getBoundingClientRect().top - tip,
        };
      });
      checked = true;
      assert.match(hud.warning ?? '', /쳐내기/);
      assert.match(hud.cue ?? '', /전환 성공.*\+12/);
      assert(hud.header > 0 && hud.footer > 0, JSON.stringify(hud));
      console.log(
        width + '×' + height,
        '체력·쳐내기, 후방 흑탄·전환 최소 간격(px)',
        hud.header.toFixed(1),
        hud.footer.toFixed(1),
      );
    }
    assert(checked, '1670틱 후방 흑탄과 돌격을 확인하지 못했습니다.');
  } finally {
    await game.stop();
  }
}
