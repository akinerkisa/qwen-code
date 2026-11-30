# Headless compatibility tests

These tests check that the 0.28 headless usages we promise to keep still work on this CLI, and that the usages we drop fail loudly. They run only the new CLI and assert the contract directly; they do not compare output with 0.28.

```bash
npm run build                          # from the repository root
cd packages/qwen && npm run test:e2e
```

Each run gets its own temporary HOME, project and git config, an OpenAI-compatible fake model that replays a script in request order, and a black-hole proxy. Nothing from the developer's environment reaches the CLI except `PATH` and locale.

## Conventions

- A test name starts with the ledger ids it covers, for example `[H-OUT-json]`.
- A compatibility item that is not implemented yet is written as `it.fails`. When the item lands, the test starts failing; change it to `it`.
- Accepted differences (exit code numbers, extra stream-json frames, hook payload fields, and so on) belong in the release note, not here.
