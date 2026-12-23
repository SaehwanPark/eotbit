import { Howl, Howler } from 'howler';
import { cueLevel, Score, type Track } from './score';
import type { World } from '../../simulation/worldRuntime';

// 한 곡마다 재생 위치를 하나만 보존한다. 음량이 0인 채로 디코딩을 마쳐도 스스로 재생하지 않는다.
class Loop {
  readonly sound: Howl;
  private id: number | undefined;
  private gain = 0;
  constructor(track: Track) {
    this.sound = new Howl({
      src: ['/highland/' + track + '.ogg'],
      format: ['opus'],
      loop: true,
      volume: 0,
      pool: 1,
    });
  }
  pause(reset = false) {
    if (this.id !== undefined) {
      if (reset) {
        this.sound.stop(this.id);
        this.id = undefined;
      } else if (this.sound.playing(this.id)) this.sound.pause(this.id);
    }
    this.gain = 0;
  }
  update(target: number, fast: boolean) {
    if (this.sound.state() !== 'loaded') return;
    if (this.gain === target) return;
    this.gain += (target - this.gain) * (fast ? 0.34 : 0.055);
    if (Math.abs(this.gain - target) < 0.001) this.gain = target;
    if (!this.gain) {
      this.pause();
      return;
    }
    this.sound.volume(this.gain);
    if (this.id === undefined || !this.sound.playing(this.id)) this.id = this.sound.play(this.id);
  }
}

export function music() {
  const score = new Score();
  const loops = new Map<Track, Loop>();
  function stop(reset = false) {
    for (const [name, loop] of loops) loop.pause(reset && (name === 'pillar' || name === 'umbra'));
  }
  function sync(world: World, bgm: number, effects: number) {
    if (!world.field || (Howler.usingWebAudio && Howler.ctx.state !== 'running')) return;
    const mix = score.mix(world);
    if (mix && !loops.has(mix.track)) loops.set(mix.track, new Loop(mix.track));
    for (const [name, loop] of loops) {
      const level = name === mix?.track ? mix.level : 0;
      const gain = name === 'wind' ? effects * 0.55 : bgm * 0.37;
      loop.update(
        level * gain,
        !mix || mix.level === 0 || mix.track === 'wind' || mix.level === cueLevel || gain === 0,
      );
    }
  }
  return { score, stop, sync };
}
