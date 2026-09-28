---
title: Testing and Filesystem Sandbox Reference
---

# Testing and Filesystem Sandbox Reference

> **Audience: Developers** — Contributors modifying or testing the `cybervisor` codebase.

This document describes the test suite layout, E2E smoke tests, the mock LLM API server, and Linux filesystem-sandbox development.

---

## Unit Test Files

Key unit test files in `tests/unit/` include:
- `test_config_parsing.py` — Configuration loading and validation
- `test_cli_commands.py` — CLI command dispatch and behavior
- `test_pipeline_stage_execution.py` — Pipeline stage execution
- `evaluation/test_contracts_events_prompts.py` — post-run contract evaluation
- `test_adapter_registry.py` — Harness adapter registry
- `test_completions.py` — Shell completion script generation and dynamic completer wiring
- `test_daemon_lock.py` — Daemon lock file management and stale-lock recovery
- `test_mcp_dispatcher.py` — bounded worker dispatch, cancellation semantics, and atomic-write completion
- `test_client_reconnect.py` and `test_daemon_replay_sequences.py` — cursor replay, repeated disconnects, exactly-once consumption, replay gaps, and handoff ordering

Run focused reliability tests while implementing:

```bash
uv run pytest tests/unit/test_mcp_dispatcher.py tests/unit/test_client_reconnect.py tests/unit/test_daemon_replay_sequences.py
uv run pytest tests/integration/test_serve_mcp_reliability.py --run-integration
```

The combined regression uses synchronized barriers rather than sleeps to hold a file worker while daemon traffic, a durable write, a submit disconnect/resume, and persistent diagnostic correlation proceed on the shared loop. It also asserts one server-side modifying-tool start so ambiguous transport loss never causes an automatic write retry.

---

## Smoke Tests

For a dedicated verify-stage smoke test that runs from `Review Plan` through `Verify` using a minimal feature prompt and the bundled mock LLM API (target runtime: under 90 seconds):

```bash
scripts/e2e-verify-smoke.sh [--harness claude]
```

This is the preferred CI smoke test for exercising cybervisor's verify-stage contract and routing infrastructure.
- By default it uses `harness: mock` (no external binaries or API keys needed).
- Pass `--harness claude` to exercise the Claude Code adapter path with all LLM calls still routed through the mock API server.
- Creates a fresh workspace under `.tmp/e2e-verify/` and points the verifier to the mock API (does not touch `~/.cybervisor/config.yaml`).
- Starts the bundled mock LLM API server (`scripts/.e2e_mock_llm_api.py`) in allow mode.
- Runs the final five simple scaffold stages (Review Plan → Implement → Review Code → Review Docs → Verify).
- Skips Plan because the required planning artifacts are pre-written.
- Asserts artifact presence, Verify contract, and minimal generated-code footprint.

---

## Mock API Server

The mock API server (`scripts/.e2e_mock_llm_api.py`) is an OpenAI-compatible HTTP server for testing. It:
- Returns deterministic `approve`/`block` decisions for verifier calls.
- Returns stage-specific responses from a JSON config file for harness-backed stage calls.

### Standalone Mock API Usage

Start the mock API server alongside a pipeline run:

```bash
python3 scripts/.e2e_mock_llm_api.py \
    --config .cybervisor/mock-stage-config.json \
    --hook-mode allow
```

The server prints its URL to stdout on startup. Point the verifier at that URL and use any string as the API key.
- The mock server's `--hook-mode allow` flag causes all verifier calls to return `approve`; use `--hook-mode block` for `block` decisions. This flag controls mock verifier responses and is unrelated to Cybervisor's removed agent-hook runtime.
- Stage-agent calls are routed by stage name extracted from the prompt. Provide a JSON config file mapping stage names to response strings.

Example config JSON:
```json
{
  "Plan": "Write the spec and plan.",
  "Review Plan": "IMPLEMENTATION_READY",
  "Implement": "# Summary\n\nDone.",
  "Review Code": "APPROVED",
  "Review Docs": "APPROVED",
  "Verify": "APPROVED",
  "_fallback": "PASS",
  "claude": {
    "Plan": "Write the spec and plan.",
    "Review Plan": "IMPLEMENTATION_READY",
    "Implement": "# Summary\n\nDone.",
    "Review Code": "APPROVED",
    "Review Docs": "APPROVED",
    "Verify": "APPROVED"
  }
}
```
The top-level entries cover all harnesses; the `"claude"` section overrides specific stage responses for Claude Code tool prompts.

---

## Filesystem Sandbox Development

The Linux filesystem sandbox implementation lives under `src/cybervisor/sandbox/`. `preparation.py` owns reusable capability, identity, workspace, mount-plan, and environment preparation for daemon startup; `usage_state.py` owns resolution, safe creation, and the narrow read-write mount for the local usage database; `cleanup.py` owns canonical low-level deletion, apparent-size byte accounting, mount and liveness safety gates, and dry-run behavior; `prune.py` owns canonical uid-scoped discovery by default, optional single-workspace filtering, live-instance skipping before stopped-only age filtering, typed report records (`pruned`/`already-clean`/`skipped-live`/`failed`) and summary with exit-code mapping, JSON rendering to stdout with human output on stderr, stale sweeping, and terminal-aware privileged transport via an owner-only spec. A live candidate or mutation-boundary liveness race is always a successful `skipped-live` result, while genuine cleanup, validation, and escalation failures map to exit code `1`. `attach.py` owns host-side running-instance validation and the owner-only `exec-request` transport, `exec_existing.py` owns the privileged `setns` attachment and `execvpe` inside the existing sandbox, and `spec.py` owns validated launch, supervisor, and `ExecRequest` specs. `namespaces.py` owns clone flags and namespace inspection, `supervisor.py` is the mode-aware unprivileged PID-1 reaper and control-loop owner, `services.py` owns service definitions, process state, and per-service log plus JSONL lifecycle events, `control.py` owns the versioned local protocol and client, `layout.py` owns stable paths, `helper.py` owns privileged mount setup plus launch, exec-request, and prune transports, and `identity.py`, `mountplan.py`, `capabilities.py`, and `lifecycle.py` own the remaining environment, topology-aware mount policy, probes, and daemon lifecycle. CLI adapters for nested actions are `cli/sandbox_prune.py` and `cli/sandbox_exec.py`. The policy builder, capability probes, cleanup safety gates, prune reporting and escalation, protocol, supervisor, attach validation, `ExecRequest` contract, and service state machine are root-free unit-test targets; private mount/PID namespaces, host-visible usage persistence, persistent COW layer shared across `sandbox exec` attachments, status and signal propagation, teardown, all-instance prune with live/stopped mixtures, host networking without port remapping, workspace visibility, and Docker-socket behavior are covered by Linux-gated integration suites. The sandbox remains Linux-only with no container fallback, no network namespace, and service definitions that are ephemeral to the current sandbox instance.

```bash
uv run pytest tests/unit/test_sandbox_cleanup.py tests/unit/test_sandbox_prune.py tests/unit/test_sandbox_prune_cli.py tests/unit/test_sandbox_cli_parser.py tests/unit/test_sandbox_exec.py tests/unit/test_sandbox_attach.py tests/unit/test_sandbox_exec_request.py tests/unit/test_sandbox_foundations.py tests/unit/test_sandbox_mountplan.py tests/unit/test_sandbox_namespaces.py tests/unit/test_sandbox_helper.py tests/unit/test_sandbox_supervisor.py tests/unit/test_sandbox_services.py tests/unit/test_sandbox_control_cli.py tests/unit/test_sandbox_lifecycle.py tests/unit/test_sandbox_background.py tests/unit/test_sandbox_docker_socket.py
uv run pytest --run-integration tests/integration/test_sandbox_prune.py tests/integration/test_sandbox_exec.py tests/integration/test_serve_sandbox.py tests/integration/test_sandbox_services.py
uv run pytest --run-e2e tests/e2e/test_mcp_sandbox.py
```

The shared `sandbox_layout_cleanup` fixture registers exact layouts and calls the production validated prune path during teardown, then removes only diagnostics created by that registered test instance. Adopt it in every test that creates `/tmp/cybervisor-sandbox-<uid>/` state. The privileged suites auto-skip when Linux, OverlayFS, non-interactive privileged setup, or a usable non-nested OverlayFS topology is unavailable. CI runs them on a Linux worker after confirming `sudo -n -- true`.

### Local development sandbox

Use the host checkout launcher:

```bash
scripts/dev-sandbox.sh
```

The script reinstalls the current checkout as a `uv` tool and starts `cybervisor sandbox` with the daemon on port `8766` and authenticated MCP on port `8767`. It does not build an image, pull a registry artifact, or replace a container. Pass a daemon port and optional MCP port as positional arguments; add `--mcp-public-url https://workspace.example.com/mcp` when an external OAuth client needs a canonical HTTPS endpoint.

For a generated-project smoke test, prepare an isolated workspace and launch the installed host checkout:

```bash
./scripts/e2e-demo-simple-project.sh --dir .tmp/e2e-demo
cd .tmp/e2e-demo
cybervisor sandbox
```

## Unix daemon review fixtures

Use `scripts/unix-daemon-review-fixture.sh setup` to allocate a short `/tmp/cvuds.*` base containing isolated workspaces `a` and `b`, a private external socket parent, deterministic two-stage, 60-second cancellation, and large-output command pipelines, and two batch plans. The fixture uses command stages and never makes paid harness calls. Record the printed base path.

Start a foreground daemon owned by the fixture with `scripts/unix-daemon-review-fixture.sh start BASE a`, or use `start-background` in place of `start` to exercise detached readiness; the script records only the exact child handle it created, waits for a real `status` health exchange, and prints the canonical workspace, Unix endpoint, and owned handle. Run the same command for workspace `b` to exercise isolation. In a workspace, use `cybervisor submit --config cybervisor.yaml`, `cybervisor submit --config long.yaml`, `cybervisor submit --config large.yaml`, and `cybervisor submit --path plans --config cybervisor.yaml` for deterministic short, long-running, multi-stage, large-output, and batch cases. Use the task IDs printed by submit for attach, logs, cancel, and end operations.

Stop a fixture with `scripts/unix-daemon-review-fixture.sh stop BASE a`. Simulate an ungraceful exit only with `scripts/unix-daemon-review-fixture.sh crash BASE a`; this sends `SIGKILL` solely to the exact PID recorded by that fixture and never scans for processes or removes a daemon lock. Restart with `start` to exercise recorded stale-socket recovery. After a crash, replacement-safe cleanup can be inspected with the focused `tests/unit/test_unix_socket_lifecycle.py` scenarios; connection loss, replay gaps, accepted-task non-resubmission, and pending batch behavior are deterministic in `tests/unit/test_client_reconnect.py` and `tests/unit/test_batch_submit.py`. Run those tests directly rather than disrupting the active workspace daemon.

Use `scripts/unix-daemon-review-fixture.sh cleanup BASE` only after all fixture-owned daemons have stopped. Cleanup consults each recorded child handle and removes only the supplied disposable base. Never point the fixture at a live project, signal PID 1 or PID 2, scan and signal Cybervisor processes, or delete `.cybervisor/daemon.lock` or sandbox runtime locks.

Focused lifecycle regressions in `tests/unit/test_unix_socket_lifecycle.py`, `tests/unit/test_sandbox_daemon_endpoint.py`, and `tests/unit/test_unix_daemon_transport.py` cover replacement sockets during failed startup, cleanup errors releasing endpoint locks, symlinked default runtime directories, workspace-local and external mount shadowing, and coordinated teardown after either listener fails. These tests use disposable paths and in-process fault injection; they do not establish real privileged sandbox reachability.
