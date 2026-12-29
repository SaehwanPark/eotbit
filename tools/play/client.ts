import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import {
  StdioClientTransport,
  getDefaultEnvironment,
} from '@modelcontextprotocol/sdk/client/stdio.js';
import { z } from 'zod';

export class GameClient {
  private readonly client = new Client({ name: 'eotbit-local', version: '1.0.0' });

  async connect() {
    const env = getDefaultEnvironment();
    const executable = process.env['EOTBIT_CHROMIUM'];
    if (executable) env['EOTBIT_CHROMIUM'] = executable;
    const quality = process.env['EOTBIT_QUALITY'];
    if (quality) env['EOTBIT_QUALITY'] = quality;
    const height = process.env['EOTBIT_HEIGHT'];
    if (height) env['EOTBIT_HEIGHT'] = height;
    const transport = new StdioClientTransport({
      command: process.execPath,
      args: ['--import', 'tsx', 'tools/play/server.ts'],
      env,
    });
    await this.client.connect(transport);
    return (await this.client.listTools()).tools.map((tool) => tool.name);
  }

  private async call(name: string, args: Record<string, unknown>) {
    const result = await this.client.callTool({ name, arguments: args });
    const content = z
      .array(
        z.object({ type: z.string(), text: z.string().optional(), data: z.string().optional() }),
      )
      .parse(result.content);
    const block = content[0];
    if (!block || result.isError) throw new Error(block?.text ?? name);
    return block;
  }

  async run(name: string, args: Record<string, unknown> = {}) {
    const block = await this.call(name, args);
    if (block.type !== 'text' || !block.text) throw new Error('MCP 상태 응답이 필요합니다.');
    return z.record(z.string(), z.json()).parse(JSON.parse(block.text));
  }

  async capture() {
    const block = await this.call('game_capture', {});
    if (block.type !== 'image' || !block.data) throw new Error('화면이 없습니다.');
    return Buffer.from(block.data, 'base64');
  }

  async close() {
    try {
      await this.run('game_stop');
    } finally {
      await this.client.close();
    }
  }
}
