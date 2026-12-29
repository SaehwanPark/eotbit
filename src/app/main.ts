import { difficulties } from '../domain/progression/difficulty';
import { pollMenuPad } from '../shell/engine/menuPad';
import { duels } from '../domain/progression/practice';
import { newJourney } from '../domain/progression/journey';
import { referenceSeed } from '../domain/world/graph';
import '../shell/ui/game.css';
import { playFocus } from '../shell/engine/playFocus';
import { connectInput } from '../shell/engine/inputAdapter';
import { fieldPad } from '../shell/engine/fieldPad';
import { createView } from '../shell/engine/renderer';
import { control, Controls } from '../simulation/controls';
import { createFixedLoop, HitStop } from '../simulation/fixedLoop';
import { World, type GameEvent } from '../simulation/worldRuntime';
import { GameSave } from '../shell/storage/gameSave';
import { soundDirector } from '../shell/audio/soundDirector';
import { createLoading } from '../shell/ui/loading';
import { connectGuide } from '../shell/ui/guide';
import { consumeSkipTitle, createTitleMenu, setSkipTitle } from '../shell/ui/title';

const loading = createLoading();
loading.wait('게임 기록 확인 중');
const canvas = document.querySelector('canvas');
if (!canvas) throw new Error('게임 화면을 찾지 못했습니다.');

const params = new URLSearchParams(location.search);
const quality = params.get('quality') === 'low' ? 'low' : 'high';
let reloading = false;
function changeMode(mode: 'training' | 'field') {
  if (reloading) return;
  reloading = true;
  loading.wait(mode === 'training' ? '훈련장을 불러오는 중' : '바람마루를 불러오는 중');
  location.assign('?' + mode + (quality === 'low' ? '&quality=low' : ''));
}
const manual = import.meta.env.DEV && params.has('playtest');
const profiling = import.meta.env.DEV && !manual && params.has('stress');
const profile = profiling ? params.get('stress') || 'play' : null;
const segment = profiling && params.has('segment');
const automatic =
  profile === 'play' || (profile === 'field' && !segment && !params.has('external'));
const diagnostic = profile === 'diagnostic-shots' || profile === 'diagnostic-duel';
if (automatic && quality !== 'high') throw Error('실전 측정에는 High 화질이 필요합니다.');
if (profiling && !automatic && !diagnostic && profile !== 'field')
  throw Error('지원하지 않는 측정 장면입니다. 기본 실전은 ?stress로 시작하세요.');
const training = profiling
  ? diagnostic
  : params.has('training') || (!manual && import.meta.env.DEV && params.has('tune'));
const seed =
  !automatic && (manual || segment) && params.has('seed')
    ? Number(params.get('seed')) >>> 0
    : referenceSeed;
const saveKey = manual ? 'eotbit.dev.' + seed : profiling ? 'eotbit.profile.' + seed : undefined;
const save = training
  ? null
  : new GameSave(() => (automatic ? window.sessionStorage : window.localStorage), saveKey);
const scene =
  !training && (manual || segment) && !automatic ? (params.get('scene') ?? 'rated') : null;
const episode = !scene || scene === 'episode' || scene === 'rated';
const stored = save?.read();
const previous =
  automatic || (manual && !params.has('field') && !params.has('scene')) ? null : stored;
// 주소의 결투 번호는 한 번만 소비한다. 연습 중 새로고침하면 원래 비석에서 이어간다.
const request = /^#duel-([0-9]+)(?:-(easy|normal|hard))?$/.exec(location.hash);
const duel = request && previous?.completions ? duels[Number(request[1])] : undefined;
if (request) history.replaceState(history.state, '', location.pathname + location.search);
const skipTitle = manual || profiling || training || duel ? null : consumeSkipTitle();
const startingNew = skipTitle === 'new';
const activePrevious = startingNew ? undefined : previous;
const showTitle = !manual && !profiling && !training && !duel && skipTitle === null;
const saved =
  (activePrevious && duel
    ? {
        ...activePrevious,
        rating: {
          ...activePrevious.rating,
          difficulty:
            difficulties.find((d) => d === request?.[2]) ?? activePrevious.rating.difficulty,
        },
      }
    : activePrevious) ??
  (episode && !training
    ? newJourney(seed)
    : import.meta.env.DEV && scene
      ? (await import('./playScenes')).sceneJourney(scene, seed)
      : undefined);
const input = new Controls();
const events: GameEvent[] = [];
const impact = manual ? undefined : new HitStop();
const { playSound, stop, sustain } = soundDirector(manual);
const world = new World(
  saved?.seed ?? seed,
  (event) => {
    if (manual || automatic) events.push(event);
    impact?.register(event);
    playSound(event, world);
    onEvent(event);
  },
  training ? 'training' : 'field',
  saved,
  duel,
);
const choose = profiling
  ? automatic || params.has('choose')
  : !activePrevious && episode && (!manual || scene === 'rated');
if (world.campaign && choose && !save?.warning) {
  world.campaign.choice = 'start';
  world.campaign.opening = false;
}
const pollPad = pollMenuPad(input);
const pollFieldPad = fieldPad(input);
function showSaveWarning() {
  const label = document.getElementById('save-status');
  if (!label || !save?.warning) return;
  label.hidden = false;
  label.textContent =
    save.warning === 'incompatible'
      ? '기존 기록을 읽지 못해 보존했습니다. 이번 진행은 저장되지 않습니다.'
      : save.warning === 'conflict'
        ? '다른 탭에서 저장했습니다. 이 탭의 저장을 중지합니다.'
        : '저장 실패 · V로 다시 저장';
}
showSaveWarning();
loading.wait('그래픽 준비 중');
const { render, onEvent, memory, updateActor, inspect } = await createView(
  canvas,
  world,
  quality,
  loading.completed,
);
const stress = profiling
  ? (await import('./stress')).stressScene(world, memory, diagnostic ? profile : 'field')
  : undefined;
function finishEntry(playing = false) {
  if (!reloading) loading.ready(playing);
}
const focus =
  manual || profiling
    ? undefined
    : playFocus(canvas, input, stop, { entering: loading.entering, ready: finishEntry });
function reload(label = '다음 장면을 불러오는 중') {
  reloading = true;
  loading.wait(label);
  location.reload();
}
const needsMenu = () => {
  const c = world.campaign;
  return !!c && !!(c.choice || c.opening || c.menu || c.showingExit || c.finaleAt !== null);
};
const step = () => {
  if (reloading) return;
  if (focus && !focus.active) return;
  if (stress?.waiting) return;
  stress?.beforeStep?.();
  if (
    !world.practice &&
    save?.warning === 'unavailable' &&
    world.campaign &&
    input.pressed & control.dodge
  ) {
    input.clear();
    if (save.retry(world.campaign.snapshot())) {
      document.getElementById('save-status')!.hidden = true;
      if (world.campaign.transit && !manual) reload();
    } else showSaveWarning();
    return;
  }
  const c = world.campaign;
  pollPad(!!c && !!(c.choice || c.opening || c.menu || c.showingExit));
  if (focus?.mouse && !needsMenu())
    pollFieldPad(navigator.getGamepads?.().find((pad) => pad?.mapping === 'standard'));
  world.advance(input);
  const coolingStarted = updateActor();
  sustain(world, coolingStarted);
  focus?.menu(needsMenu());
  if (world.practice) {
    if (world.practice.returning && !manual) {
      setSkipTitle('1');
      reload();
    }
    return;
  }
  if (world.campaign?.practiceRequest != null) {
    const index = world.campaign.practiceRequest;
    world.campaign.practiceRequest = null;
    if (save?.warning) {
      world.campaign.message = '저장 상태를 확인하세요.';
      world.campaign.practiceIndex = null;
      return;
    }
    history.replaceState(
      history.state,
      '',
      '#duel-' + index + '-' + world.campaign.practiceDifficulty,
    );
    if (manual) reloading = true;
    else {
      setSkipTitle('1');
      reload();
    }
    return;
  }
  if (save && world.campaign?.dirty) {
    world.campaign.dirty = false;
    if (!save.warning) {
      if (!save.write(world.campaign.snapshot())) showSaveWarning();
      else if (
        !manual &&
        (world.campaign.transit ||
          world.field?.layout.generatorVersion !== world.campaign.data.generatorVersion)
      ) {
        setSkipTitle('1');
        reload();
      }
    }
  }
  stress?.tickShots();
};
if (import.meta.env.DEV && stress) {
  // 측정 전에도 동일 입력을 고정 틱으로 모두 재생한다. 건너뛴 렌더 프레임은 표본에서 제외한다.
  stress.seek = (ticks) => {
    stress.waiting = false;
    while (world.tick < ticks) {
      const before = world.tick;
      step();
      if (world.tick === before) throw new Error('재생이 중단된 틱 ' + before);
      impact?.consume();
    }
    stress.waiting = true;
    render();
  };
}
connectInput(canvas, input, focus);
if (import.meta.env.DEV && !manual && !profiling && params.has('tune')) {
  const { Pane } = await import('tweakpane');
  const pane = new Pane({ title: '훈련장 설정' });
  pane.addBinding(world.tuning, 'walkSpeed', { label: '이동 속도', min: 2, max: 7, step: 0.1 });
  pane.addBinding(world.tuning, 'reach', { label: '사거리', min: 1.5, max: 4, step: 0.1 });
  pane.addBinding(world.tuning, 'sensitivity', {
    label: '시점 감도',
    min: 0.001,
    max: 0.012,
    step: 0.001,
  });
}

if (import.meta.env.DEV && scene && !previous && !episode)
  (await import('./playScenes')).setupScene(world, scene);
if (stress && (segment || automatic)) {
  stress.waiting = true;
  updateActor();
}
if (import.meta.env.DEV && automatic && stress) {
  const { fieldReplay } = await import('./fieldReplay');
  await fieldReplay(stress, world, events, params.has('hold'));
}
if (manual) {
  const { exposeSession } = await import('./playtest');
  updateActor();
  if (inspect) exposeSession(world, events, step, render, inspect);
} else {
  const guide = connectGuide(input, focus?.pause);
  const title = showTitle
    ? createTitleMenu({
        root: document.getElementById('game')!,
        saved: activePrevious ?? undefined,
        guideOpen: () => guide.open,
        onContinue: () => {
          if (needsMenu()) {
            loading.wait('메뉴 준비 중');
            focus?.enterMenu();
          }
        },
        onNewGame: (replaceExisting) => {
          if (replaceExisting) {
            setSkipTitle('new');
            reload('새 게임을 불러오는 중');
            return;
          }
          loading.wait('난이도 선택 화면 준비 중');
          if (world.campaign) {
            world.campaign.choice = 'start';
            world.campaign.opening = false;
          }
          focus?.enterMenu();
        },
        onTraining: () => {
          setSkipTitle('1');
          changeMode('training');
        },
      })
    : undefined;
  if (!showTitle && needsMenu()) focus?.enterMenu();
  window.addEventListener('keydown', (event) => {
    if (
      !title?.open &&
      !guide.open &&
      event.code === 'KeyT' &&
      !event.altKey &&
      !event.metaKey &&
      !event.ctrlKey &&
      !event.repeat
    ) {
      setSkipTitle('1');
      changeMode(training ? 'field' : 'training');
    }
  });
  if (title?.open) render();
  const advance = createFixedLoop(step, impact);
  let last = performance.now();
  function frame(now: number) {
    const delta = now - last;
    last = now;
    if (!title?.open && !guide.open && (!focus || focus.active)) {
      const record = stress?.returned;
      const entered = record ? performance.now() : 0;
      advance((focus?.elapsed(delta) ?? delta) / 1000);
      const stepped = record ? performance.now() : 0;
      const draws = render();
      record?.(now, entered, stepped, performance.now(), draws);
      finishEntry(focus?.mouse);
      stress?.rendered(draws);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// createView has drawn the actor, and the title (if any) is mounted.
loading.ready();
