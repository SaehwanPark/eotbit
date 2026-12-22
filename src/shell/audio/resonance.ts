import { Howler } from 'howler';
import type { Polarity } from '../../domain/combat/polarity';

// 두 근접한 배음의 맥놀이. 지속시간을 미리 예약하지 않고 접촉이 끝난 틱에 끊는다.
export function resonance() {
  let active: Polarity | null = null;
  let gain: GainNode | undefined;
  let ducked: boolean | undefined;
  const tones: OscillatorNode[] = [];
  function stop() {
    for (const tone of tones) {
      tone.stop();
      tone.disconnect();
    }
    tones.length = 0;
    gain?.disconnect();
    gain = undefined;
    ducked = undefined;
    active = null;
  }
  function sync(color: Polarity | null, warning: boolean) {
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
    if (warning === ducked) return;
    ducked = warning;
    gain.gain.setTargetAtTime(warning ? 0.005 : 0.017, ctx.currentTime, 0.024);
  }
  return { sync, stop };
}
