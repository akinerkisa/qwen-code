/**
 * @license
 * Copyright 2026 Qwen Team
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { reply, systemText, userText } from './helpers/fake-model.js';
import {
  SHELL_SCRIPT,
  newSandbox,
  runQwen,
  shellRan,
} from './helpers/run-qwen.js';

const TWO_MODELS = {
  providers: {
    fake: { models: [{ model: 'fake-model' }, { model: 'other-model' }] },
  },
};

describe('model', () => {
  it.each([['-m'], ['--model']])(
    '[H-ARG-model] %s selects the model',
    async (flag) => {
      const r = await runQwen({
        args: [flag, 'other-model', '-p', 'say hi'],
        settings: TWO_MODELS,
        model: [reply('hi')],
      });
      expect(r.exitCode).toBe(0);
      expect(r.model.requests[0]?.model).toBe('other-model');
    },
  );
});

describe('approval mode', () => {
  it('headless without an approval flag does not run the shell', async () => {
    const r = await runQwen({ args: ['-p', 'go'], model: SHELL_SCRIPT });
    expect(shellRan(r)).toBe(false);
  });

  it.fails.each([['default'], ['plan'], ['auto-edit'], ['auto'], ['yolo']])(
    '[H-ARG-approval-mode] --approval-mode %s is accepted',
    async (mode) => {
      const r = await runQwen({
        args: ['--approval-mode', mode, '-p', 'say hi'],
        model: [reply('hi')],
      });
      expect(r.exitCode).toBe(0);
      expect(r.stdout).toBe('hi\n');
    },
  );

  it.fails(
    '[H-ARG-approval-mode] --approval-mode yolo runs the shell',
    async () => {
      const r = await runQwen({
        args: ['--approval-mode', 'yolo', '-p', 'go'],
        model: SHELL_SCRIPT,
      });
      expect(r.exitCode).toBe(0);
      expect(shellRan(r)).toBe(true);
    },
  );

  it.fails(
    '[H-ARG-approval-mode] --approval-mode plan does not run the shell',
    async () => {
      const r = await runQwen({
        args: ['--approval-mode', 'plan', '-p', 'go'],
        model: SHELL_SCRIPT,
      });
      expect(r.exitCode).toBe(0);
      expect(shellRan(r)).toBe(false);
    },
  );

  it('[H-ARG-yolo] --yolo runs the shell', async () => {
    const r = await runQwen({
      args: ['--yolo', '-p', 'go'],
      model: SHELL_SCRIPT,
    });
    expect(r.exitCode).toBe(0);
    expect(shellRan(r)).toBe(true);
  });

  it.fails(
    '[H-ARG-yolo] -y runs the shell and stays out of the prompt',
    async () => {
      const r = await runQwen({
        args: ['-y', '-p', 'go'],
        model: SHELL_SCRIPT,
      });
      expect(r.exitCode).toBe(0);
      expect(shellRan(r)).toBe(true);
      expect(userText(r.model.requests[0]!)).not.toContain('-y');
    },
  );
});

describe('channel', () => {
  it.fails.each([
    ['CI'],
    ['VSCode'],
    ['ACP'],
    ['desktop'],
    ['daemon'],
    ['managed'],
  ])(
    '[H-ARG-channel] --channel=%s is accepted and ignored',
    async (channel) => {
      const r = await runQwen({
        args: [`--channel=${channel}`, '-p', 'say hi'],
        model: [reply('hi')],
      });
      expect(r.exitCode).toBe(0);
      expect(r.stdout).toBe('hi\n');
    },
  );
});

describe('system prompt', () => {
  it('[H-ARG-system-prompt] --system-prompt reaches the model', async () => {
    const r = await runQwen({
      args: ['--system-prompt', 'SYSTEM-MARK', '-p', 'say hi'],
      model: [reply('hi')],
    });
    expect(r.exitCode).toBe(0);
    expect(systemText(r.model.requests[0]!)).toContain('SYSTEM-MARK');
  });

  it('[H-ARG-append-system-prompt] --append-system-prompt reaches the model', async () => {
    const r = await runQwen({
      args: ['--append-system-prompt', 'APPEND-MARK', '-p', 'say hi'],
      model: [reply('hi')],
    });
    expect(r.exitCode).toBe(0);
    expect(systemText(r.model.requests[0]!)).toContain('APPEND-MARK');
  });
});

describe('workspace', () => {
  it.fails(
    '[H-ARG-include-directories] --include-directories adds a directory',
    async () => {
      const sandbox = await newSandbox();
      const extra = path.join(sandbox.root, 'extra-dir');
      await fs.mkdir(extra);
      const r = await runQwen({
        sandbox,
        args: ['--include-directories', extra, '-p', 'say hi'],
        model: [reply('hi')],
      });
      expect(r.exitCode).toBe(0);
      const request = r.model.requests[0]!;
      expect(`${systemText(request)}\n${userText(request)}`).toContain(extra);
    },
  );
});

describe('version', () => {
  it('[H-ARG-version] --version prints the version', async () => {
    const r = await runQwen({ args: ['--version'] });
    expect(r.exitCode).toBe(0);
    expect(r.stdout).toMatch(/^\d+\.\d+\.\d+\S*\n$/);
    expect(r.model.requests).toHaveLength(0);
  });
});
