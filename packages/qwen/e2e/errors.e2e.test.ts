/**
 * @license
 * Copyright 2026 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, expect, it } from 'vitest';
import { reply, type Step } from './helpers/fake-model.js';
import { SHELL_SCRIPT, runQwen, type Observation } from './helpers/run-qwen.js';

// The contract is only "non-zero exit, error on stderr, nothing on stdout";
// the specific 0.28 exit codes (52, 53, ...) are accepted differences.
function expectFailure(r: Observation, stderrPattern: RegExp): void {
  expect(r.timedOut).toBe(false);
  expect(r.exitCode).not.toBe(0);
  expect(r.stderr).toMatch(stderrPattern);
  expect(r.stdout).toBe('');
}

describe('errors exit non-zero and go to stderr', () => {
  it.fails(
    '[H-EXIT-1] the gateway reports an error inside the stream',
    async () => {
      const r = await runQwen({
        args: ['-p', 'say hi'],
        model: [{ kind: 'stream-error', message: 'upstream boom' }],
      });
      expectFailure(r, /upstream boom/);
    },
  );

  // Enough steps for the CLI's retries.
  const repeat = (step: Step): Step[] => Array.from({ length: 10 }, () => step);

  it.fails('[H-EXIT-1] the gateway answers HTTP 500', async () => {
    const r = await runQwen({
      args: ['-p', 'say hi'],
      model: repeat({ kind: 'http-error', status: 500 }),
    });
    expectFailure(r, /500/);
  });

  it.fails('[H-EXIT-1] the stream disconnects', async () => {
    const r = await runQwen({
      args: ['-p', 'say hi'],
      model: repeat({ kind: 'disconnect' }),
    });
    expectFailure(r, /\S/);
  });

  it.fails(
    '[H-EXIT-53][H-ARG-max-session-turns] --max-session-turns is reached',
    async () => {
      const r = await runQwen({
        args: ['--yolo', '--max-session-turns', '1', '-p', 'go'],
        model: SHELL_SCRIPT,
      });
      // The model must be reached: an "unknown option" error also names turns.
      expect(r.model.requests.length).toBeGreaterThan(0);
      expectFailure(r, /turn/i);
    },
  );

  it.fails('[H-EXIT-42] there is no input', async () => {
    const r = await runQwen({ args: [], model: [reply('hi')] });
    expectFailure(r, /\S/);
    expect(r.model.requests).toHaveLength(0);
  });

  it.fails('[H-ARG-model] the model is not available', async () => {
    const r = await runQwen({
      args: ['-m', 'no-such-model', '-p', 'say hi'],
      model: [reply('hi')],
    });
    expectFailure(r, /no-such-model/);
    expect(r.model.requests).toHaveLength(0);
  });
});
