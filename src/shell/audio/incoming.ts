import { Howler } from 'howler';
import { mulberry32 } from '../../domain/shared/prng';
import type { World } from '../../simulation/worldRuntime';
import { approachingShot } from '../approach';
import { panFrom } from './voices';

// 접근하는 한 발은 좁은 바람 소리로, 몸에 닿은 빔은 저역이 떨리는 마찰음으로 읽는다.
export function incomingSound() {
  let noise: AudioBuffer | undefined;
  let active: ReturnType<typeof start> | undefined;

  function start(ctx: AudioContext, frequency: number, base: number) {
    if (!noise) {
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const samples = noise.getChannelData(0);
      const random = mulberry32(247);
      for (let i = 0; i < samples.length; i++) samples[i] = random() * 2 - 1;
    }
    const air = ctx.createBufferSource();
    air.buffer = noise;
    air.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = base ? 'lowpass' : 'bandpass';
    filter.Q.value = base ? 1 : 2.4;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    const pan = ctx.createStereoPanner();
    air.connect(filter).connect(gain).connect(pan).connect(Howler.masterGain);
    const grit = base ? ctx.createOscillator() : undefined;
    if (grit) {
      const weight = ctx.createGain();
      weight.gain.value = 0.22;
      grit.type = 'sawtooth';
      grit.frequency.value = base;
      grit.connect(weight).connect(filter);
      grit.start();
    }
    air.start();
    return { air, filter, gain, pan, grit };
  }

  function stop(immediate = true) {
    if (!active) return;
    const { air, grit, gain, pan } = active;
    active = undefined;
    const now = air.context.currentTime;
    const end = now + (immediate ? 0 : 0.006);
    if (immediate) pan.disconnect();
    else {
      gain.gain.cancelAndHoldAtTime(now);
      gain.gain.linearRampToValueAtTime(0, end);
      air.onended = () => pan.disconnect();
    }
    air.stop(end);
    grit?.stop(end);
  }

  function sync(world: World, level: number) {
    if (
      !level ||
      world.fighter.hp <= 0 ||
      world.campaign?.menu ||
      world.practice?.result ||
      !Howler.usingWebAudio ||
      Howler.ctx.state !== 'running'
    )
      return stop();
    const beam = world.barrage.pressingBeam;
    const shot = beam ? undefined : approachingShot(world);
    const source = beam ?? shot;
    if (!source) return stop(false);
    const ctx = Howler.ctx,
      now = ctx.currentTime;
    const near = shot?.near ?? 0;
    const base = beam ? (beam.color === 'white' ? 83 : 62) : 0;
    const frequency = beam
      ? beam.contact === 'PIERCE'
        ? 450
        : 270
      : (shot?.black ? 310 : 540) * (1 + 1.8 * near);
    // 관통 첫머리의 거친 결만 빠르게 가라앉힌다. 접촉 중에는 같은 음원을 유지한다.
    if (!active || !!active.grit !== !!beam) {
      stop(false);
      active = start(ctx, beam ? frequency * 4 : frequency, base);
    }
    const { filter, pan, gain, grit } = active;
    grit?.frequency.setTargetAtTime(base + 1.8 * Math.sin(world.tick * 0.53), now, 0.012);
    filter.frequency.setTargetAtTime(frequency, now, 0.026);
    pan.pan.setTargetAtTime(panFrom(source, world), now, 0.018);
    gain.gain.setTargetAtTime(level * (beam ? 0.18 : 0.025 + 0.19 * near ** 2), now, 0.009);
  }
  return { sync, stop };
}
