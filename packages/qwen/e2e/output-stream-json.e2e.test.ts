/**
 * @license
 * Copyright 2026 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { reply } from './helpers/fake-model.js';
import { frames, runQwen } from './helpers/run-qwen.js';

describe('stream-json output', () => {
  it('[H-OUT-sj-ndjson] one JSON per line with init, assistant and result frames', async () => {
    const r = await runQwen({
      args: ['-p', 'say hi', '--output-format', 'stream-json'],
      model: [reply('hi')],
    });
    expect(r.exitCode).toBe(0);
    const all = frames(r.stdout);
    expect(
      all.some((f) => f['type'] === 'system' && f['subtype'] === 'init'),
    ).toBe(true);
    expect(all.some((f) => f['type'] === 'assistant')).toBe(true);
    const result = all.at(-1)!;
    expect(result).toMatchObject({
      type: 'result',
      subtype: 'success',
      is_error: false,
      result: 'hi',
    });
  });

  it('[H-OUT-partial] --include-partial-messages adds delta frames', async () => {
    const r = await runQwen({
      args: [
        '-p',
        'say hi',
        '--output-format',
        'stream-json',
        '--include-partial-messages',
      ],
      model: [reply('hi')],
    });
    expect(r.exitCode).toBe(0);
    expect(frames(r.stdout).some((f) => f['type'] === 'stream_event')).toBe(
      true,
    );
  });
});
