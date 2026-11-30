/**
 * @license
 * Copyright 2026 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { reply } from './helpers/fake-model.js';
import { runQwen, type Observation } from './helpers/run-qwen.js';

// Usages this version drops must fail loudly: non-zero exit, a stderr
// message naming the usage, and no model request.
function expectRejected(r: Observation, stderrPattern: RegExp): void {
  expect(r.timedOut).toBe(false);
  expect(r.exitCode).not.toBe(0);
  expect(r.stderr).toMatch(stderrPattern);
  expect(r.model.requests).toHaveLength(0);
}

const initialize = `${JSON.stringify({
  type: 'control_request',
  request_id: '1',
  request: { subtype: 'initialize' },
})}\n${JSON.stringify({
  type: 'user',
  message: { role: 'user', content: 'say hi' },
})}\n`;

describe('0.x SDKs', () => {
  it.fails(
    '[H-CTL-initialize][H-ARG-channel] the old SDK launch signature names the SDK and the 0.28 fallback',
    async () => {
      const r = await runQwen({
        args: [
          '--input-format',
          'stream-json',
          '--output-format',
          'stream-json',
          '--channel=SDK',
        ],
        stdin: initialize,
        model: [reply('hi')],
      });
      expectRejected(r, /SDK/);
      expect(r.stderr).toMatch(/0\.28/);
    },
  );

  it.fails(
    '[H-IN-sj-control] a control_request line in stream-json input is an error',
    async () => {
      const r = await runQwen({
        args: [
          '--input-format',
          'stream-json',
          '--output-format',
          'stream-json',
        ],
        stdin: initialize,
        model: [reply('hi')],
      });
      expectRejected(r, /control_request/);
    },
  );
});

describe('removed flags', () => {
  it.fails(
    '[H-ARG-sandbox] -s is rejected instead of joining the prompt',
    async () => {
      const r = await runQwen({
        args: ['-s', '-p', 'say hi'],
        model: [reply('hi')],
      });
      expectRejected(r, /-s\b/);
    },
  );

  it.each([
    ['H-ARG-sandbox', ['--sandbox']],
    ['H-ARG-max-tool-calls', ['--max-tool-calls', '5']],
    ['H-ARG-json-schema', ['--json-schema', '{}']],
    ['H-ARG-input-file', ['--input-file', 'prompt.txt']],
    ['H-ARG-safe-mode', ['--safe-mode']],
    ['H-ARG-insecure', ['--insecure']],
  ])('[%s] %j is rejected', async (_id, flag) => {
    const r = await runQwen({
      args: [...flag, '-p', 'say hi'],
      model: [reply('hi')],
    });
    expectRejected(r, new RegExp(flag[0]!));
  });
});
