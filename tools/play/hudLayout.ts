import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, mkdtemp } from 'node:fs/promises';
import { readScenario } from './scenario';
import { PlaySession } from './session';

const extended = process.argv.includes('--journey');
const scenes: [string, number[]][] = extended
  ? [
      [
        'saber-ignite',
        [1, 11, 23, 32, 38, 41, 45, 48, 51, 57, 63, 75, 101, 122, 168, 183, 224, 252],
      ],
      ['cliff-lock', [1, 5, 10, 18, 23, 29, 36, 45, 50, 57, 61, 65]],
      [
        'homing',
        [
          340, 385, 406, 410, 413, 415, 417, 420, 423, 425, 426, 429, 434, 438, 446, 451, 458, 464,
          470,
        ],
      ],
      ['counter-pack', [15, 35, 55, 65, 75, 85, 105, 118]],
      [
        'saber-eclipse',
        [
          497, 710, 1050, 1064, 1084, 1130, 1311, 1350, 1435, 1510, 1550, 1580, 1610, 1618, 1626,
          1630, 1638, 1644, 1650, 1655, 1660, 1665, 1668, 1669, 1671, 1672, 1678, 1684, 1688,
        ],
      ],
      ['rear-mine', [1300, 1390, 1416, 1425, 1438, 1445, 1451, 1456, 1459, 1461]],
      ['rear-bridge', [1060, 1120, 1142, 1163, 1174, 1184, 1190, 1206, 1215, 1219]],
      ['saber-monolith', [3292, 3487, 3556, 3577, 3625, 3665, 3679, 3738, 3742]],
    ]
  : [
      ['saber-ignite', [35, 42, 47]],
      ['cliff-lock', [14, 41, 66]],
      ['homing', [411, 412, 427, 428, 440, 473]],
      ['counter-pack', [70]],
      ['saber-eclipse', [1071, 1628, 1670]],
      ['rear-mine', [1462]],
      ['rear-bridge', [1220]],
    ];
// 전환·반격의 중간 틱과 다른 장의 긴 경고를 확인한다. 저장을 직접 읽어 다음 장에 들어간다.
const chapters: number[][] = [
  [1, 632, 1568, 2724, 3255, 4436, 5108, 6230, 7404, 8211, 8797, 9908, 10617, 10752],
  [
    1, 95, 607, 610, 623, 632, 784, 1570, 2552, 2606, 2700, 2901, 2919, 3120, 3368, 4424, 5152,
    5520, 6504, 7559, 8627, 9173, 9517, 9698, 9911, 11312, 12721,
  ],
  [
    1, 607, 622, 632, 859, 1350, 1581, 1790, 1863, 2225, 2960, 3274, 3496, 3552, 3554, 4894, 5592,
    7033, 7986, 8163, 9136, 9722, 9741, 10270, 10822, 10943, 12312,
  ],
  [
    1, 408, 625, 1630, 1776, 2151, 2999, 3737, 5007, 5072, 5146, 5363, 5381, 5658, 5795, 6765, 9038,
    10611, 11509, 12077, 12435, 12981, 14348, 15330, 16066, 16964, 17520, 18488, 19114, 19270,
  ],
  [
    1, 305, 613, 1112, 1127, 1190, 1991, 2021, 2832, 2908, 3034, 3400, 3660, 4165, 4920, 5565, 5764,
    5768, 6085, 6941, 8157, 9048, 9634, 9940, 10164, 10244, 10284, 10772,
  ],
  [
    1, 294, 504, 978, 998, 1006, 1458, 1578, 2173, 2193, 2768, 3028, 4259, 4652, 4803, 4882, 4947,
    5438, 6605, 7327, 7840, 9000, 9686, 10985, 12933, 13105, 14372, 15506, 16584, 17709, 18788,
    19235,
  ],
  [
    1, 607, 622, 684, 924, 1487, 1880, 2291, 2394, 2995, 3429, 3511, 4150, 4795, 4938, 5733, 5794,
    6933, 7621, 9032, 9066, 9070, 9620, 11580, 11900, 12058, 12110, 12246, 14430, 15334, 15475,
    15594, 15719, 15809, 16291, 16950, 17152, 17216, 17270, 17308, 17544,
  ],
];
if (extended) scenes.push(['episode-7-2026', chapters[0]!]);
function viewports() {
  if (extended)
    return [
      [568, 320],
      [800, 450],
      [1280, 720],
      [1920, 1080],
    ] as const;
  if (process.argv.includes('--edges'))
    return [
      [480, 270],
      [560, 315],
      [600, 338],
      [760, 428],
      [761, 428],
      [900, 506],
      [901, 507],
      [1024, 576],
      [1051, 591],
      [1231, 692],
      [1351, 760],
      [1366, 768],
    ] as const;
  if (process.argv.includes('--aspects'))
    return [
      [512, 384],
      [640, 480],
      [768, 512],
      [800, 600],
      [1024, 768],
      [1280, 800],
      [1440, 900],
      [1680, 720],
    ] as const;
  return [
    [568, 320],
    [640, 360],
    [800, 450],
    [960, 540],
    [1280, 720],
    [1920, 1080],
  ] as const;
}
const sizes = viewports();
const game = new PlaySession();
const report = process.argv.includes('--report');
const dark = process.argv.includes('--dark') ? 900 : 0;
const output = process.argv.includes('--shots');
await mkdir('.playtest', { recursive: true });
const dir = output ? await mkdtemp('.playtest/hud-') : null;
if (dir) console.error(dir);

// 화면 중심을 기준으로 입력한 마우스 이동은 언제나 1280×720에서 재생한다.
// 같은 판정 시점에만 창 크기를 바꿔 글자·키 테두리·막대·실제 표식 끝의 겹침을 읽는다.
async function layout() {
  return game.page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((done) => requestAnimationFrame(() => done()));
    const hud = document.querySelector<HTMLElement>('#hud')!;
    const rects: { id: string; x: number; y: number; w: number; h: number }[] = [];
    const clipped: string[] = [];
    const box = {
      value(id: string) {
        return rects.find((r) => r.id.startsWith(id + '/'))?.id.slice(id.length + 1);
      },
      rect(id: string, b: { x: number; y: number; width: number; height: number }) {
        if (!b.width || !b.height) return;
        const { x, y, width: w, height: h } = b;
        if (x < -0.5 || y < -0.5 || x + w > innerWidth + 0.5 || y + h > innerHeight + 0.5)
          clipped.push(id);
        rects.push({ id, x, y, w, h });
      },
    };
    const range = document.createRange();
    const tree = document.createTreeWalker(hud, NodeFilter.SHOW_TEXT);
    let node: Node | null;
    while ((node = tree.nextNode())) {
      const e = node.parentElement;
      const t = node.textContent?.trim();
      if (
        !e ||
        !t ||
        e.closest('kbd') ||
        !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })
      )
        continue;
      range.selectNodeContents(node);
      for (const part of range.getClientRects())
        box.rect((e.id || e.className || e.parentElement?.className || e.tagName) + '/' + t, part);
    }
    for (const e of hud.querySelectorAll<HTMLElement>('kbd,.stat .track,#boss-bar .track')) {
      if (!e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      box.rect(
        e.tagName === 'KBD' ? 'key/' + e.innerText : 'bar/' + e.firstElementChild?.id,
        e.getBoundingClientRect(),
      );
    }
    const directions: string[] = [];
    const circle = hud.querySelector('.threats')!.getBoundingClientRect();
    for (const [i, indicator] of hud.querySelectorAll<HTMLElement>('.threats i').entries()) {
      if (indicator.hidden) continue;
      const t = (i * Math.PI) / 6,
        tip = getComputedStyle(indicator, '::after');
      // 방향표 끝은 원과 마름모의 테두리까지 포함한다. 각도는 카메라 기준 30도 간격이다.
      const size =
        parseFloat(tip.height) +
        (tip.boxSizing === 'border-box' ? 0 : 2 * parseFloat(tip.borderTopWidth));
      const r = parseFloat(getComputedStyle(indicator).height) - parseFloat(tip.top) - size / 2;
      const side = size * (indicator.matches('.black,.beam-black') ? Math.SQRT2 : 1);
      const label = 'threat/' + i + '-' + indicator.className;
      if (
        !indicator.checkVisibility({ visibilityProperty: true, opacityProperty: true }) ||
        !(side > 0 && r > 0)
      )
        throw Error(label);
      directions.push(label);
      box.rect(label, {
        x: circle.x + r * Math.sin(t) - side / 2,
        y: circle.y - r * Math.cos(t) - side / 2,
        width: side,
        height: side,
      });
    }
    // 적 체력 막대끼리는 같은 방향으로 겹칠 수 있다. 고정 HUD·한글을 덮는 경우만 분리해 센다.
    for (const enemy of hud.querySelectorAll<HTMLElement>('.enemy-gauge')) {
      if (!enemy.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const b = enemy.getBoundingClientRect();
      if (b.x + b.width <= 0 || b.y + b.height <= 0 || b.x >= innerWidth || b.y >= innerHeight)
        continue;
      box.rect('enemy', {
        x: Math.max(b.x, 0),
        y: Math.max(b.y, 0),
        width: Math.min(innerWidth, b.x + b.width) - Math.max(b.x, 0),
        height: Math.min(innerHeight, b.y + b.height) - Math.max(b.y, 0),
      });
    }
    // 고정 마름모의 바깥쪽 모서리까지 보수적으로 비운다.
    const lock = hud.querySelector<HTMLElement>('.target.locked:not([hidden])');
    if (lock) {
      const center = lock.getBoundingClientRect();
      const mark = getComputedStyle(lock, '::after');
      const m = new DOMMatrixReadOnly(mark.transform);
      const w =
        parseFloat(mark.width) +
        (mark.boxSizing === 'border-box' ? 0 : 2 * parseFloat(mark.borderLeftWidth));
      const side = Math.max(32, (Math.abs(m.a) + Math.abs(m.c)) * w);
      box.rect('lock', {
        x: center.x + parseFloat(mark.left) + (w - side) / 2,
        y: center.y + parseFloat(mark.top) + (w - side) / 2,
        width: side,
        height: side,
      });
    }
    // 발 사이 지면의 중심과 바로 앞 일부를 한글, 키, 적 체력 표시로 가리지 않는다.
    const foot = window.__EOTBIT_PLAY__!.inspect().foot;
    const half = innerHeight * 0.032;
    box.rect('foot', {
      x: foot.x - half,
      y: foot.y - half * 0.65,
      width: 2 * half,
      height: half,
    });
    const shortcuts = rects.filter((r) => r.id.startsWith('key/')).map((r) => r.id.slice(4));
    // 전투 HUD를 통째로 숨겨서 겹침 수만 줄일 수 없게 한다.
    const missing = ['Tab', 'C', 'Space', 'V', '좌클릭', '우클릭', 'Shift', 'I', 'E', 'F'].filter(
      (key) => !shortcuts.includes(key),
    );
    for (const bar of ['health', 'stamina', 'energy']) {
      if (!rects.some((r) => r.id === 'bar/' + bar && r.w >= 24 && r.h >= 3)) missing.push(bar);
    }
    const gauges = rects.filter((r) => r.id === 'enemy').length;
    const active = hud.querySelectorAll('.target:not([hidden]) .enemy-gauge:not([hidden])').length;
    if (gauges < active) missing.push('적 체력');
    // 보스 단계·거리·울림이나 해방 문구를 숨기는 경우도 실패로 센다.
    const labels = [
      'site',
      'destination',
      'distance',
      'branch',
      'resonance',
      'heals',
      'combo',
      'ready',
      'cue',
      'boss-name',
      'boss-phase',
      'boss-percent',
      'boss-alert',
      'flood',
    ];
    const values: Record<string, string> = {};
    for (const id of labels) {
      const el = document.getElementById(id);
      if (!el || el.closest('[hidden]') || !el.textContent?.trim()) continue;
      if (!box.value(id)) missing.push(id);
      else values[id] = el.textContent.trim();
    }
    if (hud.classList.contains('battling') && !values['boss-name']) missing.push('보스 이름');
    const overlaps: string[] = [];
    for (const [i, a] of rects.entries())
      for (const b of rects.slice(i + 1)) {
        if (a.id === 'enemy' && b.id === 'enemy') continue;
        const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        if (w > 1 && h > 1)
          overlaps.push(a.id + ' ~ ' + b.id + ' (' + Math.round(w) + '×' + Math.round(h) + ')');
      }
    return {
      clipped,
      overlaps,
      directions,
      stamina: box.value('stamina-value'),
      hp: box.value('health-value'),
      gauge: box.value('energy-value'),
      cue: box.value('cue'),
      alert: box.value('boss-alert'),
      flood: box.value('flood'),
      keys: shortcuts.length,
      shortcuts,
      missing,
      values,
      foot: [Math.round(foot.x), Math.round(foot.y)],
      gauges,
      controlsHeight: hud.querySelector('.controls')!.getBoundingClientRect().height,
      lockCenter: lock ? [lock.getBoundingClientRect().x, lock.getBoundingClientRect().y] : null,
      locked: !!lock,
      polarity: hud.querySelector<HTMLElement>('#polarity')!.innerText,
    };
  });
}

let failures = 0;
try {
  for (const [source, ticks] of scenes) {
    const journey = source === 'episode-7-2026';
    const input =
      journey || source.startsWith('rear-') || source === 'saber-monolith'
        ? source
        : 'tools/play/scenarios/' + source + '.json';
    let chapter = 0,
      targets = ticks;
    const last = () => !journey || chapter === chapters.length - 1;
    const { seed, mode, scene, initialSave, steps } = await readScenario(input);
    await game.start(seed, mode, scene, JSON.stringify(initialSave));
    let tick = 0,
      done = 0;
    for (const step of steps) {
      if (step.reload) {
        assert(journey && !last());
        assert.equal(done, targets.length);
        await game.reload();
        targets = chapters[++chapter]!;
        tick = done = 0;
      }
      const name = journey ? 'stage' + (chapter + 1) : source;
      if (step.input) await game.input(step.input);
      const end = tick + step.ticks;
      for (const target of [...targets.filter((t) => t > tick && t < end), end]) {
        const state = await game.page.evaluate(
          ({ delta, dark }) => window.__EOTBIT_PLAY__!.advance(delta, dark),
          { delta: target - tick, dark },
        );
        tick = target;
        if (step.expect && target === end) assert.partialDeepStrictEqual(state, step.expect);
        if (!targets.includes(tick)) continue;
        done++;
        if (journey && (await game.page.locator('#hud.finished,#hud.cinematic').count())) {
          assert.equal(await game.page.locator('#stamina-value').isVisible(), false);
          console.error('전투 HUD 숨김', name, tick);
          continue;
        }
        const digest = createHash('sha256').update(JSON.stringify(state)).digest('hex');
        for (const [width, height] of sizes) {
          await game.page.setViewportSize({ width, height });
          const data = await layout();
          const { player } = state;
          const number = (value: number) => String(Math.ceil(value - 1e-8));
          assert.equal(data.stamina, number(player.stamina));
          assert.equal(data.hp, number(player.hp));
          assert.equal(data.gauge, String(Math.floor(player.gauge + 1e-8)));
          assert.equal(data.polarity, player.polarity === 'white' ? '백' : '흑');
          assert.deepEqual(
            data.directions,
            state.threats.flatMap((kind, i) => (kind ? ['threat/' + i + '-' + kind] : [])),
          );
          // C를 누른 첫 틱에는 새 표적이 시야 밖에 있다. 돌아선 뒤 같은 대상을 다시 가리켜야 한다.
          if (!extended && player.locked !== null && !(name === 'homing' && tick === 412))
            assert(data.locked, name + ' ' + tick);
          if (
            (name === 'saber-ignite' && tick === 47) ||
            (name.startsWith('rear-') && !extended) ||
            (name === 'saber-eclipse' && tick === 1670)
          )
            assert.match(data.cue ?? '', /전환 성공.*기력.*\+/);
          if (name === 'saber-eclipse' && tick === 1670) assert.match(data.alert ?? '', /쳐내기/);
          if (name === 'rear-bridge' && !extended)
            assert.match(data.flood ?? '', /왼쪽 침수.*고정 지붕/);
          if (data.clipped.length || data.overlaps.length || data.missing.length) failures++;
          if (dir)
            await game.page.screenshot({
              path: dir + '/' + name + '-' + tick + '-' + width + '.png',
            });
          console.log(
            JSON.stringify({ name, tick, digest, width, height, target: player.locked, ...data }),
          );
        }
        await game.page.setViewportSize({ width: 1280, height: 720 });
      }
      if (last() && done === targets.length) break;
    }
    assert(last());
    assert.equal(done, targets.length);
  }
  if (!report) assert.equal(failures, 0, '글자·막대·경고·키 영역의 겹침·잘림·누락');
} finally {
  await game.stop();
}
