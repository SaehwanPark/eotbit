import { music } from './music';
import { resonance } from './resonance';
import { incomingSound } from './incoming';
import { Howl, Howler } from 'howler';
import type { GameEvent, World } from '../../simulation/worldRuntime';
import { cueFor, isSaberCue, saberCues, spriteMap, type Cue, type SaberCue } from './cues';
import { saberHum } from './saberHum';
import { panFrom, Voices } from './voices';

const legacyMuteKey = 'eotbit.muted';
const bgmMuteKey = 'eotbit.bgmMuted';
const effectsMuteKey = 'eotbit.effectsMuted';
const humMuteKey = 'eotbit.humMuted';
type Voice = { sound: Howl; id: number; cue: Cue; fading: boolean };

function readStoredFlag(key: string, fallback = false) {
  try {
    const stored = localStorage.getItem(key);
    if (stored === '1') return true;
    if (stored === '0') return false;
    return fallback;
  } catch {
    return false;
  }
}

function slider(id: string, change: (level: number) => void) {
  const input = document.querySelector<HTMLInputElement>('#' + id)!;
  const key = 'eotbit.' + id;
  try {
    const stored = localStorage.getItem(key);
    if (stored !== null && /^([0-9]{1,2}|100)$/.test(stored)) input.value = stored;
  } catch {
    /* 이 탭에서만 유지 */
  }
  const update = () => {
    input.nextElementSibling!.textContent = input.value + '%';
    change(input.valueAsNumber / 100);
  };
  update();
  input.addEventListener('input', () => {
    update();
    try {
      localStorage.setItem(key, input.value);
    } catch {
      /* 이 탭에서만 유지 */
    }
  });
}

export function soundDirector(manual: boolean) {
  const bgmStatus = document.getElementById('bgm-state')!;
  const effectsStatus = document.getElementById('effects-state')!;
  const bgmToggle = document.querySelector<HTMLInputElement>('#bgm-mute');
  const effectsToggle = document.querySelector<HTMLInputElement>('#effects-mute');
  const humToggle = document.querySelector<HTMLInputElement>('#hum-mute');
  const hum = resonance();
  const incoming = incomingSound();
  const voices = new Voices();
  const channels: Howl[] = [];
  const soundtrack = music();
  const bell = new Howl({ src: ['/highland/bell.ogg'], format: ['opus'], volume: 0.5 });
  const blade = saberHum();
  const samples = new Map<SaberCue, Howl>();
  const playing: (Voice | undefined)[] = [];
  let pairAt = -1;
  // 종료 콜백이 교체보다 늦게 도착해도 새 소리를 지우지 않는다.
  function ended(id: number) {
    const slot = playing.findIndex((voice) => voice?.id === id);
    if (slot < 0) return;
    const voice = playing[slot]!;
    if (voice.fading && voice.sound.playing(id)) voice.sound.stop(id);
    playing[slot] = undefined;
    voices.release(slot);
  }
  for (const cue of Object.keys(saberCues) as SaberCue[]) {
    samples.set(
      cue,
      new Howl({ src: [`/saber/${cue}.wav`], volume: 0, pool: 1, onend: ended, onfade: ended }),
    );
  }
  let bgm = 0,
    effects = 0;
  slider('bgm', (level) => {
    bgm = level;
  });
  slider('effects', (level) => {
    effects = level;
    for (const sound of channels) sound?.volume(0.56 * level);
    for (const [cue, sound] of samples) sound.volume(saberCues[cue][3] * level);
    if (!level) {
      blade.stop();
      incoming.stop();
    }
  });
  // 이전 단일 음소거 설정만 남아 있는 저장이나 스크립트와 호환한다.
  const legacyMuted = readStoredFlag(legacyMuteKey);
  let bgmMuted = manual || readStoredFlag(bgmMuteKey, legacyMuted);
  let effectsMuted = manual || readStoredFlag(effectsMuteKey, legacyMuted);
  let humMuted = !manual && readStoredFlag(humMuteKey);
  let failed = false;
  const show = () => {
    bgmStatus.textContent = bgmMuted ? '배경음 켜기' : '배경음 끄기';
    bgmStatus.parentElement?.classList.toggle('muted', bgmMuted);
    effectsStatus.textContent = failed ? '소리 없음' : effectsMuted ? '효과음 켜기' : '효과음 끄기';
    effectsStatus.parentElement?.classList.toggle('muted', effectsMuted || failed);
    if (bgmToggle) bgmToggle.checked = bgmMuted;
    if (effectsToggle) effectsToggle.checked = effectsMuted;
    if (humToggle) humToggle.checked = humMuted;
  };
  function channel() {
    return new Howl({
      src: ['/highland/resonance.wav'],
      format: ['wav'],
      volume: 0.56 * effects,
      pool: 1,
      sprite: spriteMap(),
      onend: ended,
      onfade: ended,
      onloaderror: () => {
        failed = true;
        show();
      },
    });
  }
  const bank = channel();
  channels.push(bank);
  show();
  function stopEffects(reset = false) {
    pairAt = -1;
    bell.stop();
    soundtrack.stop(reset, 'effects');
    for (const voice of playing) voice?.sound.stop(voice.id);
    playing.length = 0;
    blade.stop();
    hum.stop();
    incoming.stop();
    voices.clear();
  }
  function stop(reset = false) {
    soundtrack.stop(reset, 'bgm');
    stopEffects(reset);
  }
  function saveMuted() {
    if (manual) return;
    try {
      // 한쪽만 변경해도 다른 쪽이 이전 단일 음소거 키를 다시 참조하지 않게 둘 다 저장한다.
      localStorage.setItem(bgmMuteKey, bgmMuted ? '1' : '0');
      localStorage.setItem(effectsMuteKey, effectsMuted ? '1' : '0');
    } catch {
      /* 이 탭에서만 유지 */
    }
  }
  function unlock() {
    if ((!bgmMuted || !effectsMuted) && Howler.ctx?.state === 'suspended')
      void Howler.ctx.resume().catch(() => {});
  }
  function setBgmMuted(next: boolean) {
    bgmMuted = next;
    if (bgmMuted) {
      soundtrack.score.finishVictory();
      soundtrack.stop(false, 'bgm');
    }
    saveMuted();
    show();
    unlock();
  }
  function setEffectsMuted(next: boolean) {
    effectsMuted = next;
    if (effectsMuted) stopEffects();
    saveMuted();
    show();
    unlock();
  }
  function setHumMuted(next: boolean) {
    humMuted = next;
    if (humMuted) blade.stop();
    if (!manual) {
      try {
        localStorage.setItem(humMuteKey, humMuted ? '1' : '0');
      } catch {
        /* 이 탭에서만 유지 */
      }
    }
    show();
    unlock();
  }
  bgmToggle?.addEventListener('change', () => setBgmMuted(bgmToggle.checked));
  effectsToggle?.addEventListener('change', () => setEffectsMuted(effectsToggle.checked));
  humToggle?.addEventListener('change', () => setHumMuted(humToggle.checked));
  window.addEventListener('pointerdown', unlock);
  window.addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat) return;
    if (event.code === 'KeyM') setBgmMuted(!bgmMuted);
    else if (event.code === 'KeyN') setEffectsMuted(!effectsMuted);
    else unlock();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  function fadeTail(voice: Voice) {
    const { sound, id, cue } = voice;
    if (voice.fading || !sound.playing(id)) return;
    const gain = isSaberCue(cue) ? saberCues[cue][3] : 0.56;
    voice.fading = true;
    sound.fade(gain * effects, 0, cue === 'plungeDraw' ? 14 : 45, id);
  }
  function playSound(event: GameEvent, world: World) {
    if (event.type !== 'BOSS_DEFEATED' || (!bgmMuted && !document.hidden && bgm > 0))
      soundtrack.score.cue(event);
    if (event.type === 'RESTART') {
      stop(true);
      return;
    }
    if (effectsMuted || failed || document.hidden || bank.state() !== 'loaded') return;
    // 이전 틱의 소리를 재생 가능 시점까지 줄 세우지 않는다.
    if (Howler.usingWebAudio && Howler.ctx.state !== 'running') return;
    if (
      (event.type === 'HIT' || event.type === 'BLOCK' || event.type === 'PIERCE') &&
      (world.fighter.reaction?.tick !== event.tick || world.fighter.reaction.kind !== event.type)
    )
      return;
    const { action } = world.fighter;
    const cue = cueFor(event, action.kind === 'ATTACK' && action.aerial);
    if (!cue) return;
    // 타격음의 첫머리는 비워 둔다. 함께 쓰러진 적으로 콤보가 완성되면 예고를 생략한다.
    if (cue === 'pair') {
      if (effects && world.rewards.lastTriple !== event.tick) pairAt = event.tick + 12;
      return;
    }
    if (cue === 'triple') pairAt = -1;
    const pan = panFrom(event, world);
    if (event.type === 'POLARITY_SWITCHED') {
      for (const voice of playing)
        if (voice?.cue === 'cool' || voice?.cue === 'burst') fadeTail(voice);
    }
    emit(cue, event.tick, pan);
    if (
      event.type === 'MELEE_HIT' &&
      event.first &&
      event.comboStep === 3 &&
      action.kind === 'ATTACK' &&
      !action.aerial
    )
      emit('burst', event.tick, pan);
    if (
      (event.type === 'MELEE_HIT' || event.type === 'SLASH_HIT') &&
      event.first &&
      event.target === world.field?.monolith.id
    )
      emit('stone', event.tick, pan);
  }
  function emit(cue: Cue, tick: number, pan: number) {
    if (!effects || effectsMuted) return;
    const sample = isSaberCue(cue) ? samples.get(cue) : undefined;
    if (sample && sample.state() !== 'loaded') return;
    const slot = voices.take(cue, tick);
    if (slot === -1) return;
    // 디코딩한 버퍼는 공유한다. 채널별로 재생 전에 방향을 정해야 첫 프레임이 반복되지 않는다.
    const sound = sample ?? (channels[slot] ??= channel());
    if (sound.state() !== 'loaded') return voices.release(slot);
    const old = playing[slot];
    if (old?.sound.playing(old.id)) old.sound.stop(old.id);
    if (Howler.usingWebAudio) sound.stereo(pan);
    const id = sample ? sound.play() : sound.play(cue);
    playing[slot] = { sound, id, cue, fading: false };
  }
  function sustain(world: World, coolingStarted: boolean) {
    const activeBgm = bgmMuted ? 0 : bgm;
    const activeEffects = effectsMuted ? 0 : effects;
    if ((!bgmMuted || !effectsMuted) && !document.hidden) {
      if (world.campaign?.opening) {
        if (world.tick === 1 && world.campaign.data.stageId === 1 && activeEffects) {
          bell.volume(activeEffects * 0.65);
          bell.play();
        }
      } else {
        if (world.field?.clockwork?.soundedAt === world.tick && activeEffects) {
          bell.stop();
          bell.volume(activeEffects * 0.34);
          bell.play();
        } else if (!world.field?.clockwork?.zone && bell.playing()) bell.stop();
        soundtrack.sync(world, activeBgm, activeEffects);
      }
    }
    const audible = activeEffects > 0 && !failed && !document.hidden;
    if (!audible) {
      blade.stop();
      hum.stop();
      incoming.stop();
      return;
    }
    const { action } = world.fighter;
    if (!Howler.usingWebAudio || Howler.ctx.state === 'running') {
      // 착지와 타격 검사가 모두 끝난 뒤에만 바람을 풀어 준다. 접촉음의 첫머리는 비운다.
      if (world.fighter.interruptedPlungeAt === world.tick) {
        for (const voice of playing) if (voice?.cue === 'plungeDraw') fadeTail(voice);
        emit('plungeFold', world.tick, 0);
      } else if (
        action.kind === 'ATTACK' &&
        action.aerial &&
        action.activeAt === world.tick &&
        action.firstHit === null
      ) {
        emit('swing', world.tick, 0);
      }
      if (world.tick === pairAt && world.rewards.combo.count === 2 && world.fighter.hp > 0)
        emit('pair', world.tick, 0);
      if (world.gait.brakedAt === world.tick) emit('brake', world.tick, 0);
      if (coolingStarted) emit('cool', world.tick, 0);
    }
    const warning =
      world.pattern.charge === 'warning' ||
      world.field?.boss?.charge === 'warning' ||
      world.field?.enemies.some((e) => e.mode === 'warning');
    const beam = world.barrage.absorbing;
    const duck = !!warning || voices.shouldDuck(world.tick);
    const cooling = action.kind === 'ATTACK' && action.comboStep === 3;
    for (let i = 0; i < playing.length; i++) {
      const voice = playing[i];
      if (voice && ((!cooling && voice.cue === 'cool') || (duck && voices.isTail(i, world.tick))))
        fadeTail(voice);
    }
    if (humMuted) blade.stop();
    else
      blade.sync(
        world,
        activeEffects * (duck ? 0.18 : beam || world.barrage.pressingBeam ? 0.36 : 1),
      );
    hum.sync(beam ? world.fighter.polarity : null, duck, activeEffects);
    incoming.sync(world, activeEffects * (duck ? 0.22 : beam ? 0.52 : 1));
  }
  return { playSound, stop, sustain };
}
