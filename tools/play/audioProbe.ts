import type { Page } from 'playwright-core';
import { saberCues, spriteMap } from '../../src/shell/audio/cues';

type AudioProbe = {
  starts: string[];
  playing: string[];
  loops: number[];
  hums: string[];
  active: number;
  beam: number;
  incoming: number;
  outputMs: number;
};

declare global {
  interface Window {
    audioProbe: () => AudioProbe;
    indexSaberClips: () => Promise<number>;
  }
}

// Howler와 빛칼의 재생 요청이 실제로 Web Audio까지 내려갔는지 확인한다.
// 배포본에는 계측을 추가하지 않는다.
export async function installAudioProbe(page: Page) {
  await page.addInitScript(
    ({ bank, clips }) => {
      const starts: string[] = [];
      // 전환과 반발은 모두 340ms다. 실제 출력과 똑같이 디코딩한 파일에서 표본을 대조한다.
      const labels = new Map<string, string>();
      let sampleRate = 0;
      const pcm = {
        key(buffer: AudioBuffer) {
          const data = buffer.getChannelData(0);
          return [
            buffer.length,
            ...[3, 5, 7, 11].map((n) => data[Math.floor(data.length / n)]),
          ].join('/');
        },
      };
      window.indexSaberClips = async () => {
        const decoder = new OfflineAudioContext(1, 1, sampleRate);
        await Promise.all(
          clips.map(async (name) => {
            const response = await fetch('/saber/' + name + '.wav');
            const buffer = await decoder.decodeAudioData(await response.arrayBuffer());
            labels.set(pcm.key(buffer), name);
          }),
        );
        return labels.size;
      };
      const live = new Map<AudioBufferSourceNode, string>();
      // 검 험은 디코딩한 파일이다. 직접 합성한 접근음·피격음은 따로 세고 음소거 검사에 포함한다.
      const generated = new WeakSet<AudioBuffer>();
      const create = AudioContext.prototype.createBuffer;
      AudioContext.prototype.createBuffer = function (...args) {
        const buffer = create.apply(this, args);
        generated.add(buffer);
        return buffer;
      };
      const incoming = {
        sources: new Set<AudioScheduledSourceNode>(),
        track(source: AudioScheduledSourceNode) {
          this.sources.add(source);
          source.addEventListener('ended', () => this.sources.delete(source));
        },
      };
      let outputMs = 0,
        beam = 0;
      const oscillate = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        if (this.type === 'sawtooth') incoming.track(this);
        else {
          beam++;
          this.addEventListener('ended', () => beam--);
        }
        return oscillate.apply(this, args);
      };
      const play = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function (...args) {
        const buffer = this.buffer;
        if (buffer && this.loop && generated.has(buffer)) incoming.track(this);
        else if (buffer && buffer.duration > 0.01) {
          const ms = Math.round(buffer.duration * 1000);
          const offset = Math.round((args[1] ?? 0) * 1000);
          sampleRate = buffer.sampleRate;
          const label = this.loop
            ? 'hum'
            : ms > 3000
              ? Object.entries(bank).find(([, [at]]) => at === offset)?.[0]
              : pcm.key(buffer);
          starts.push(label ?? String(ms));
          live.set(this, label ?? String(ms));
          this.addEventListener('ended', () => live.delete(this));
          if (this.context instanceof AudioContext)
            outputMs = 1000 * (this.context.baseLatency + this.context.outputLatency);
        }
        return play.apply(this, args);
      };
      window.audioProbe = () => ({
        starts: starts.map((key) => labels.get(key) ?? key),
        playing: Array.from(live.values(), (key) => labels.get(key) ?? key),
        hums: Array.from(live.keys())
          .filter((source) => source.loop && source.buffer)
          .map((source) => labels.get(pcm.key(source.buffer!)) ?? '미확인'),
        active: live.size + incoming.sources.size,
        incoming: incoming.sources.size,
        beam,
        outputMs,
        loops: Array.from(live.keys())
          .filter((source) => source.loop)
          .map((source) => source.playbackRate.value),
      });
    },
    { bank: spriteMap(), clips: [...Object.keys(saberCues), 'white-hum', 'black-hum'] },
  );
}
