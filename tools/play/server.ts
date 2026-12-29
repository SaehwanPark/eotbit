import { viewport } from './display';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { sceneSchema, inputSchema, seedSchema, stepsSchema, modeSchema } from './protocol';
import { PlaySession } from './session';

const server = new McpServer({ name: 'eotbit-play', version: '1.0.0' });
const session = new PlaySession(viewport);

// 한 세션에 동시 요청이 와도 입력 → 진행 → 관찰 순서가 섞이지 않게 한다.
let pending = Promise.resolve();
function queue<T>(task: () => Promise<T>) {
  const result = pending.then(task);
  pending = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
async function respond(task: () => Promise<unknown>) {
  const result = await queue(task);
  return { content: [{ type: 'text' as const, text: JSON.stringify(result) }] };
}

server.registerTool(
  'game_start',
  {
    description:
      '기본은 현행 바람마루의 난이도 선택입니다. 훈련장은 training을 명시합니다. 포인터 초기 위치는 (640,360)입니다.',
    inputSchema: {
      seed: seedSchema,
      mode: modeSchema.optional(),
      scene: sceneSchema.optional(),
      initialSave: z.string().max(65536).optional(),
    },
  },
  ({ seed, mode, scene, initialSave }) =>
    respond(() => session.start(seed, mode, scene, initialSave)),
);

server.registerTool(
  'game_reset',
  {
    description: '입력과 이벤트를 지우고 초기화합니다. 시드 생략 시 같은 시드를 씁니다.',
    inputSchema: { seed: seedSchema.optional() },
  },
  ({ seed }) => respond(() => session.reset(seed)),
);

server.registerTool(
  'game_reload',
  {
    description: '브라우저 저장 기록을 유지한 채 같은 페이지를 새로고침합니다.',
    inputSchema: {},
  },
  () => respond(() => session.reload()),
);

server.registerTool(
  'game_input',
  {
    description:
      '다음 틱 전에 실제 키·버튼·포인터 입력을 차례대로 보냅니다. 누른 키와 버튼은 해제할 때까지 유지됩니다.',
    inputSchema: { events: z.array(inputSchema).min(1).max(32) },
  },
  ({ events }) =>
    respond(() =>
      session.input(
        events.map((e) =>
          e.kind === 'pointer'
            ? { ...e, x: e.x + viewport.width / 2 - 640, y: e.y + viewport.height / 2 - 360 }
            : e,
        ),
      ),
    ),
);

server.registerTool(
  'game_step',
  {
    description:
      '60Hz 고정 틱으로 진행합니다. brief가 참이면 틱 번호만, 기본은 상태와 전체 이벤트를 반환합니다. cloudOffset은 이 화면의 구름 그림자만 지정한 틱만큼 앞당깁니다.',
    inputSchema: {
      ticks: stepsSchema,
      brief: z.boolean().optional(),
      cloudOffset: z.int().min(0).max(1799).optional(),
    },
  },
  ({ ticks, brief, cloudOffset }) => respond(() => session.observe(ticks, brief, cloudOffset)),
);

server.registerTool(
  'game_observe',
  { description: '시간을 진행하지 않고 현재 상태와 이벤트를 조회합니다.' },
  () => respond(() => session.observe()),
);

server.registerTool(
  'game_capture',
  { description: '현재 렌더 버퍼 크기의 PNG를 반환합니다.' },
  () =>
    queue(async () => ({
      content: [
        {
          type: 'image' as const,
          mimeType: 'image/png',
          data: (await session.page.screenshot()).toString('base64'),
        },
      ],
    })),
);

server.registerTool(
  'game_stop',
  { description: '테스트 브라우저와 로컬 개발 서버를 종료합니다.' },
  () => respond(() => session.stop()),
);

async function shutdown() {
  await queue(() => session.stop());
  await server.close();
}

process.stdin.once('end', shutdown);
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
await server.connect(new StdioServerTransport());
