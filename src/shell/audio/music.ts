import { Howl, Howler } from 'howler';
import { cueLevel, Score, type Track } from './score';
import type { World } from '../../simulation/worldRuntime';

// 한 곡마다 재생 위치를 하나만 보존한다. 음량이 0인 채로 디코딩을 마쳐도 스스로 재생하지 않는다.
class Playback {
  readonly sound: Howl;
  private id: number | undefined;
  private gain = 0;
  constructor(track: Track, stage: number, onend: () => void) {
    this.sound = new Howl({
      src: [
        (stage >= 2 && stage <= 7 && track !== 'wind' ? '/episode/' + stage + '/' : '/highland/') +
          track +
          '.ogg',
      ],
      format: ['opus'],
      loop: track !== 'victory',
      onend,
      onplayerror: onend,
      onloaderror: onend,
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
  const tracks = new Map<Track, Playback>();
  function prepare(name: Track, stage: number) {
    if (tracks.has(name)) return;
    tracks.set(
      name,
      new Playback(name, stage, () => {
        if (name === 'victory') score.finishVictory();
      }),
    );
  }
  function stop(reset = false, channel: 'all' | 'bgm' | 'effects' = 'all') {
    for (const [name, track] of tracks) {
      const isWind = name === 'wind';
      if (channel === 'bgm' && isWind) continue;
      if (channel === 'effects' && !isWind) continue;
      track.pause(reset && name !== 'ridge');
    }
  }
  function sync(world: World, bgm: number, effects: number) {
    if (!world.field || (Howler.usingWebAudio && Howler.ctx.state !== 'running')) return;
    const mix = score.mix(world);
    if (mix) prepare(mix.track, world.field.layout.stageId);
    if (mix?.track === 'duel') prepare('victory', world.field.layout.stageId);
    for (const [name, track] of tracks) {
      const active = name === mix?.track;
      const gain = name === 'wind' ? effects * 0.55 : bgm * 0.37;
      if (name === 'victory' && (!active || !gain || track.sound.state() === 'unloaded')) {
        track.pause(true);
        if (active) score.finishVictory();
        continue;
      }
      track.update(
        active ? mix.level * gain : 0,
        !mix || mix.track === 'victory' || mix.level === cueLevel || gain === 0,
      );
    }
  }
  return { score, stop, sync };
}
