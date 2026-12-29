import { checkModels } from './models';
import type { Browser, Page } from 'playwright-core';
import { openPlayBrowser } from './browser';
import { createServer, type ViteDevServer } from 'vite';
import { GameSave } from '../../src/shell/storage/gameSave';
import { quality, qualityQuery } from './display';
import type { DeviceInput } from './protocol';
import type { GameMode } from '../../src/simulation/worldRuntime';

export async function sendInput({ keyboard, mouse }: Page, event: DeviceInput) {
  switch (event.kind) {
    case 'key':
      if (event.down) await keyboard.down(event.code);
      else await keyboard.up(event.code);
      break;
    case 'button':
      if (event.down) await mouse.down({ button: event.button });
      else await mouse.up({ button: event.button });
      break;
    case 'pointer':
      await mouse.move(event.x, event.y);
      break;
  }
}

export class PlaySession {
  // Older pixel probes use a fixed coordinate space. MCP, replay and profiles supply the actual target.
  constructor(private readonly viewport = { width: 1280, height: 720 }) {}

  private browser?: Browser;
  private server?: ViteDevServer;
  private active: Page | undefined;
  private faults: string[] = [];
  private scene: string | undefined;
  private initialSave: string | undefined;
  private readonly releases = new Map<string, DeviceInput>();
  private seed = 0;
  private mode: GameMode = 'field';

  async start(seed: number, mode: GameMode = 'field', scene?: string, initialSave?: string) {
    await this.stop();
    this.mode = mode;
    this.scene = scene;
    this.initialSave = initialSave;
    try {
      this.server = await createServer({
        logLevel: 'silent',
        server: { host: '127.0.0.1', port: 0, hmr: false, open: false },
      });
      await this.server.listen();
      this.browser = await openPlayBrowser();
      return await this.reset(seed);
    } catch (error) {
      await this.stop();
      throw error;
    }
  }

  async reset(seed = this.seed) {
    const address = this.server?.httpServer?.address();
    if (!this.browser || !address || typeof address === 'string')
      throw new Error('game_start가 필요합니다.');
    // 키와 마우스의 누름 상태도 분리하기 위해 새 컨텍스트로 초기화한다.
    this.releases.clear();
    await this.active?.close();
    this.seed = seed;
    const page = await this.browser.newPage({
      viewport: this.viewport,
      deviceScaleFactor: 1,
    });
    this.active = page;
    // 시작 기록은 game_reset 때만 복사한다. game_reload에서는 실제 플레이로 저장된 값을 유지한다.
    const raw = this.initialSave;
    if (raw !== undefined) {
      const saved = new GameSave(() => ({ getItem: () => raw, setItem: () => {} })).read();
      if (!saved || saved.seed !== seed || this.mode !== 'field' || this.scene)
        throw Error('초기 저장과 필드 시드를 확인하세요.');
      await page.addInitScript(
        ({ key, raw }) => {
          if (localStorage.getItem(key) === null) localStorage.setItem(key, raw);
        },
        { key: 'eotbit.dev.' + seed, raw },
      );
    }
    this.faults = [];
    page.on('pageerror', (error) => this.faults.push(error.message));
    // 첫 화면의 셰이더 컴파일 실패는 pageerror 없이 콘솔에만 남을 수 있다.
    page.on('console', (message) => {
      if (
        (message.type() === 'error' && message.text().includes('WebGLProgram: Shader Error')) ||
        message.text().startsWith('[model] ')
      )
        this.faults.push(message.text());
    });
    await page.goto(
      `http://127.0.0.1:${address.port}/?playtest&seed=${seed}&${this.mode}${this.scene ? '&scene=' + encodeURIComponent(this.scene) : ''}${qualityQuery}`,
    );
    return this.waitForGame(
      !this.initialSave && (!this.scene || this.scene === 'rated' || this.scene === 'episode'),
    );
  }

  async reload() {
    // 새 문서는 눌린 키를 모르지만 Chrome은 같은 키의 다음 keydown을 자동 반복으로 분류한다.
    await this.input([...this.releases.values()]);
    await this.page.reload();
    return this.waitForGame();
  }

  private async waitForGame(fresh = false) {
    const page = this.page;
    await checkModels(page, this.mode === 'training' ? 'training' : fresh ? 'windgap' : undefined);
    await page
      .waitForFunction(() => !!window.__EOTBIT_PLAY__, undefined, { timeout: 10000 })
      .catch((error: unknown) => {
        throw this.faults.length ? new Error(this.faults.join('\n')) : error;
      });
    const size = await page.evaluate(() => {
      const gl = document.querySelector('canvas')!.getContext('webgl2')!;
      return [gl.drawingBufferWidth, gl.drawingBufferHeight, devicePixelRatio];
    });
    if (size[0] !== this.viewport.width || size[1] !== this.viewport.height || size[2] !== 1)
      throw Error('실제 렌더 크기 불일치 ' + size.join('×'));
    const actual = await page.locator('canvas').getAttribute('data-quality');
    if (actual !== quality) throw Error('품질 설정 불일치');
    // Chrome은 새 문서에서 처음 수신한 좌표부터 movementX/Y를 계산한다.
    await page.mouse.move(this.viewport.width / 2, this.viewport.height / 2);
    return this.observe();
  }

  get page() {
    if (!this.active || this.active.isClosed()) throw new Error('game_start가 필요합니다.');
    if (this.faults.length) throw new Error(this.faults.join('\n'));
    return this.active;
  }

  async input(events: DeviceInput[]) {
    for (const event of events) {
      if (event.kind !== 'pointer') {
        const key = event.kind === 'key' ? event.code : event.button;
        if (event.down) this.releases.set(key, { ...event, down: false });
        else this.releases.delete(key);
      }
      await sendInput(this.page, event);
    }
    return { accepted: events.length };
  }

  async observe(ticks = 0, brief = false, cloudOffset = 0) {
    return this.page.evaluate(
      ({ steps, brief, cloudOffset }) => {
        const session = window.__EOTBIT_PLAY__;
        if (!session) throw new Error('개발 전용 제어기를 찾을 수 없습니다.');
        const state = steps ? session.advance(steps, cloudOffset) : session.observe();
        return brief ? { tick: state.tick } : state;
      },
      { steps: ticks, brief, cloudOffset },
    );
  }

  async stop() {
    const browser = this.browser;
    const server = this.server;
    delete this.browser;
    delete this.server;
    this.active = undefined;
    try {
      await browser?.close();
    } finally {
      await server?.close();
    }
    return { stopped: true };
  }
}
