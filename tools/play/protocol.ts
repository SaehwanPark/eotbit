import { z } from 'zod';

export const sceneSchema = z.enum([
  'counter-pack',
  'retry-2',
  'retry-3',
  'retry-4',
  'retry-5',
  'retry-6',
  'retry-7',
  'complete',
  'rift',
  'twins',
  'noon',
  'night',
  'sky',
  'stair',
  'summit',
  'capital',
  'guard',
  'clock',
  'snow',
  'ice',
  'horn',
  'mine',
  'furnace',
  'episode',
  'cliff',
  'shelf',
  'ruins',
  'cover',
  'flat',
]);
export const seedSchema = z.number().int().min(0).max(0xffffffff);
export const modeSchema = z.enum(['training', 'field']);
export const stepsSchema = z.number().int().min(1).max(3600);
export const inputSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('key'),
    code: z.enum([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ShiftLeft',
      'Space',
      'ControlLeft',
      'ControlRight',
      'KeyV',
      'Tab',
      'KeyE',
      'KeyF',
      'KeyR',
      'KeyC',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'KeyQ',
      'KeyH',
      'Enter',
      'Escape',
    ]),
    down: z.boolean(),
  }),
  z.object({
    kind: z.literal('button'),
    button: z.enum(['left', 'middle', 'right']),
    down: z.boolean(),
  }),
  z.object({ kind: z.literal('pointer'), x: z.int().min(0).max(1279), y: z.int().min(0).max(719) }),
]);

export type DeviceInput = z.infer<typeof inputSchema>;
