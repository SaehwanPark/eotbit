import { Howler } from 'howler';
import type { Polarity } from '../../domain/combat/polarity';
import type { World } from '../../simulation/worldRuntime';

type Loop = { color: Polarity; source: AudioBufferSourceNode; gain: GainNode };
const crossfade = 0.065;

// Howler의 출력과 음량을 공유하되 보폭마다 재생 시각을 다시 잡지 않고 한 루프의 속도만 바꾼다.
export function saberHum() {
  const buffers = new Map<Polarity, AudioBuffer>();
  const ctx = Howler.ctx;
  const autoSuspend = Howler.autoSuspend;
  if (Howler.usingWebAudio) {
    for (const color of ['white', 'black'] as const) {
      void fetch(`/saber/${color}-hum.wav`)
        .then((response) => response.arrayBuffer())
        .then((data) => ctx.decodeAudioData(data))
        .then((buffer) => buffers.set(color, buffer))
        .catch(() => {}); // 지속음이 없어도 전투 경고와 다른 색은 재생한다.
    }
  }
  let active: Loop | undefined;
  let tail: Loop | undefined;
  let idle = 0;
  function end(loop: Loop | undefined) {
    if (!loop) return;
    loop.source.stop();
    loop.source.disconnect();
    loop.gain.disconnect();
  }
  function stop() {
    if (active) Howler.autoSuspend = autoSuspend;
    end(active);
    end(tail);
    active = tail = undefined;
    idle = 0;
  }
  function start(color: Polarity, buffer: AudioBuffer) {
    // Howler는 직접 연결한 루프를 세지 않아 30초간 다른 효과가 없으면 출력을 멈춘다.
    Howler.autoSuspend = false;
    const now = ctx.currentTime;
    end(tail);
    tail = active;
    if (tail) {
      const fading = tail;
      fading.gain.gain.cancelAndHoldAtTime(now);
      fading.gain.gain.linearRampToValueAtTime(0, now + crossfade);
      fading.source.onended = () => {
        fading.source.disconnect();
        fading.gain.disconnect();
        if (tail === fading) tail = undefined;
      };
      fading.source.stop(now + crossfade);
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(Howler.masterGain);
    source.start();
    active = { color, source, gain };
  }
  function sync(world: World, level: number) {
    const { fighter, gait, campaign } = world;
    if (
      !level ||
      fighter.hp <= 0 ||
      campaign?.choice ||
      campaign?.opening ||
      campaign?.menu ||
      campaign?.showingExit ||
      campaign?.data.ending ||
      world.practice?.result ||
      !Howler.usingWebAudio ||
      ctx.state !== 'running'
    )
      return stop();
    const color = fighter.polarity;
    const buffer = buffers.get(color);
    if (!buffer) return stop();
    if (active?.color !== color) start(color, buffer);
    if (!active) return;
    idle = fighter.action.kind === 'LOCOMOTION' && !world.moving ? Math.min(180, idle + 1) : 0;
    const strength = (color === 'white' ? 0.23 : 0.16) * (1 - idle / 240);
    const stride = gait.swing * gait.run;
    active.gain.gain.setTargetAtTime(level * strength * (1 + 0.1 * stride), ctx.currentTime, 0.021);
    active.source.playbackRate.setTargetAtTime(1 + 0.026 * stride, ctx.currentTime, 0.027);
  }
  return { stop, sync };
}
