import { Howler } from 'howler';
import type { Polarity } from '../../domain/combat/polarity';

// 두 근접한 배음의 맥놀이. 지속시간을 미리 예약하지 않고 접촉이 끝난 틱에 끊는다.
export function resonance() {
  let active: Polarity | null = null;
  let gain: GainNode | undefined;
  let current = -1;
  const tones: OscillatorNode[] = [];
  function stop() {
    for (const tone of tones) {
      tone.stop();
      tone.disconnect();
    }
    tones.length = 0;
    gain?.disconnect();
    gain = undefined;
    current = -1;
    active = null;
  }
  function sync(color: Polarity | null, warning: boolean, level = 1) {
    if (color !== active) stop();
    if (!color || !Howler.usingWebAudio || Howler.ctx.state !== 'running') return;
    const ctx = Howler.ctx;
    if (!gain) {
      active = color;
      gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(Howler.masterGain);
      const base = color === 'white' ? 294 : 110;
      for (const hz of [base, base + 3, base * 1.5]) {
        const tone = ctx.createOscillator();
        tone.frequency.value = hz;
        tone.connect(gain);
        tone.start();
        tones.push(tone);
      }
    }
    const target = level * (warning ? 0.005 : 0.017);
    if (target === current) return;
    current = target;
    gain.gain.setTargetAtTime(target, ctx.currentTime, 0.024);
  }
  return { sync, stop };
}
