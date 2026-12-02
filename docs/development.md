---
title: Development
---

# Development

> **Audience: Developers** — Contributors modifying the Harness Pilot source code.

If you are contributing to Harness Pilot:

User-facing workflow or specification changes should be documented in tracked files under `docs/` and, when relevant, the README. Do not leave those changes only in local working directories such as `specs/` or `.hpilot/artifacts/`, because they are not part of the committed project history.

To preview or publish the browser documentation site, use the sibling `hpilot-docs/` project in the workspace: run `npm run sync` there after editing files in this `docs/` directory, then `npm run dev` or `npm run build`. When you add or rename a doc page, update the VitePress sidebar in `hpilot-docs/.vitepress/config.mjs`. See `hpilot-docs/README.md` for deploy steps.

```bash
uv sync
uv run ruff check src/
uv run mypy --strict src/
uv run pytest
```

## Deferred adapter cleanup

The effort-passthrough work intentionally leaves these focused follow-ups:

- classify Cursor missing-key failures only after the SDK exposes stable structured evidence;
- remove Antigravity's redundant result override after all consumers use the generic handle error channel;
- replace the six-element stage-result tuple with a typed result object;
- remove the dead, test-only stage usage helper.

For self-hosted E2E or verify-stage smoke tests, do not run from the repository root when the goal is to simulate a generated project. Create an isolated demo workspace first, typically with:

```bash
./scripts/e2e-demo-simple-project.sh
```

For a fast smoke test that exercises `Review Plan` through `Verify` using a minimal feature prompt and mock LLM API:

```bash
./scripts/e2e-verify-smoke.sh
./scripts/e2e-verify-smoke.sh --harness claude   # use Claude Code adapter instead of mock
```

Both modes route all LLM calls (post-run verifier and harness-backed stage) through the bundled mock API server, so no real API keys are needed.

Release helper:

```bash
./scripts/publish.sh patch  # or minor, major
```

The script requires a clean git working tree, bumps the package version, refreshes `uv.lock`, creates a release commit and annotated git tag like `v0.7.1`, and pushes the commit and tag. The tag triggers the repository's release workflow, which runs CI and publishes the Python package.

## Test Coverage

Run coverage with:

```bash
uv run pytest --cov
```

The following source modules currently lack direct test coverage (no test file exercises their logic in isolation):

- `adapters/codex/_app_helpers.py`
- `client/commands.py`
- `client/rendering.py`
- `client/streaming.py`
- `cli/_standalone_cmds.py`
- `pipeline/_interrupt.py`
- `server/_path.py`
- `server/_task_exec.py`
- `server/_daemon_config.py`

If `uv` fails with a cache permission error, set a writable cache directory:

```bash
export UV_CACHE_DIR=/tmp/uv-cache
uv run pytest --cov
```

## Adding a New Adapter

See [Adding an Adapter](/contributing/adding-an-adapter.html) for the full maintainer contract, required interface members, event spec, and validation checklist.

## Repository Layout

```text
src/hpilot/        Core CLI package (split into focused subpackages)
  cli/                 CLI entry point (commands, parser, daemon/standalone adapters and settings import)
  client/              Endpoint-aware daemon WebSocket client (commands, connection, rendering, streaming)
  pipeline/            Pipeline execution (runner, _agent_attempt, _command_attempt, _command_stage, _execution, _continuation, _pipeline_hooks, _session_metadata, _resume_reporting, _cleanup, _interrupt, _routing, artifacts, contract, and internal runtime/usage helpers)
  server/              Unix/TCP WebSocket daemon, stable lifecycle locks, conservative socket ownership, handlers, tasks, and cleanup
  evaluation/          Context-driven contracts, verifier client, decisions, events, and reply evaluation
  adapters/            Harness adapter registry and tool-specific adapters (claude, codex, opencode, cursor, antigravity, mock)
    codex/             Codex SDK adapter (adapter, _handle, _sdk_wrapper, _app_helpers)
    claude/            Claude adapter (adapter, _handle, _sdk_wrapper, stream)
    opencode/          OpenCode V2 adapter (adapter, _preflight, _model_config, _model_selection, _permissions, _turn, serve_client, serve_transport, _serve_handle_base, _serve_continuation, _v2_events, stream, _owned_server, _usage, _native, _diagnostics, _probe_process, _serve_output, tool_mapping; see src/hpilot/adapters/opencode/README.md)
    cursor/            Cursor adapter (adapter, _handle, _sdk_wrapper, stream, tool_mapping)
    antigravity/       ACP client, capability probe, event translation, and process handle
    mock/              Mock adapter (adapter)
  config/              Configuration package (_types, _parsing, _stage_parsing; re-exports through __init__)
  cli.py, client.py,   Thin backward-compatible re-exports
  pipeline.py, server.py
  preflight.py         Dependency pre-check
  signals.py           Signal handler
  logging.py           Structured logging
  init.py              Scaffold installer (`hpilot init`)
  doctor.py            Verifier readiness check (`hpilot doctor`)
  global_config.py     ~/.hpilot/config.yaml loader
  skills.py            Project-local skill disable/restore
  upgrade.py           Background version-check
assets/verifier/       Stage-completion verifier prompt assets
scripts/               Demo and utility scripts
tests/                 Unit and integration coverage
.specify/              Constitution and repo-specific scripts
AGENTS.md              Symlink to constitution
GEMINI.md              Symlink to AGENTS.md
CLAUDE.md              Symlink to AGENTS.md
.hpilot/           Runtime state (instance.lock, daemon.lock, logs/, contracts/, artifacts/)
```
