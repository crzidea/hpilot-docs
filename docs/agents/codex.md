---
title: Codex Harness Guide
---

# Codex Harness Guide

> **Audience: Users** - Operators configuring or troubleshooting the Codex harness adapter.

The Codex adapter uses the official `openai-codex` Python SDK and explicitly directs it to a standalone `codex` executable. Each published Cybervisor container build resolves and installs npm's current `latest` Codex CLI release independently from the Python SDK version and excludes `openai-codex-cli-bin` from the Python environment.

Cybervisor passes any normalized explicit effort to each SDK turn and sends nothing when effort is omitted. The installed SDK and selected model decide which values are valid. An explicit SDK rejection ends the stage on its first attempt with the SDK diagnosis rather than silently using the Codex default or repeating an unrepairable retry.

## Runtime

- Cybervisor starts one SDK thread per stage attempt.
- The requested model and current workspace are passed to the SDK.
- Runs use full-access sandboxing and deny all interactive approvals so stages remain autonomous.
- Live SDK notifications are shown as `reply:`, `thinking:`, and `tool call:` messages.
- Reply and reasoning deltas are ignored. Complete SDK message and reasoning items are rendered once when their item lifecycle finishes.
- The SDK's final response is the authoritative stage reply.

### Shell command logs

When Codex reports a command through a recognized `bash -lc` or `zsh -lc` wrapper, Cybervisor shows the logical command separately from the shell metadata while keeping the canonical tool name `Bash`:

```text
tool call: Bash
  command: pwd
  shell: /bin/bash
  shell_args: -lc
```

Absolute and bare shell names are supported, so `/bin/zsh -lc pwd` reports `shell: /bin/zsh` and `zsh -lc pwd` reports `shell: zsh`. Safely removable outer quotes are omitted from the displayed command while inner quoting and shell syntax are preserved. Unrecognized or ambiguous command shapes remain unchanged in the `command` field and do not receive `shell` or `shell_args` fields.

This normalization affects logs only. Cybervisor does not change the command sent to Codex, protocol traffic, subprocess launch behavior, quoting, environment, login-shell behavior, working directory, or read-only-path enforcement.

```mermaid
flowchart TD
    A[Start SDK thread] --> B[Run turn]
    B --> C[Capture baseline and validate protected paths]
    C --> D[Evaluate contract or verifier]
    D -->|Approve| E[Return final response]
    D -->|Block| F[Create continuation prompt]
    F -->|Same thread, under 25 turns| B
    F -->|Limit reached| G[Fail stage attempt]
```

## Cancellation

`cybervisor cancel`, SIGINT, and SIGTERM interrupt the active Codex turn. If the turn does not finish within the bounded cancellation window, Cybervisor closes the SDK transport to terminate the standalone runtime and unblock the waiting turn. An interrupted stage exits with code `130` and does not start a verifier continuation.

## Read-Only Paths

Codex cannot express selected protected paths in its SDK sandbox. Cybervisor therefore captures a Git-backed baseline for `read_only_paths`, checks after every turn outcome, and reports created, modified, or deleted protected files without restoring them. Any detected protected-path change fails the stage attempt after detection.

This is Git-backed detect-only enforcement: it does not prevent the write before it occurs. Use an outer read-only filesystem boundary when data must never be writable. Git administration and ignored files are outside the guard's Git-visible scope.

## Troubleshooting

Run `cybervisor doctor`. If the SDK is unavailable, reinstall Cybervisor with its locked dependencies, such as with `uv sync`, and verify the import with `python -c "import openai_codex"`. If the CLI is unavailable, install the latest npm release with `npm install -g @openai/codex@latest`, then verify it with `codex --version`.

## Native session discovery

Cybervisor leaves `CODEX_HOME` exactly as inherited, so sessions remain in the normal Codex home rather than a temporary directory. Cybervisor does not copy Codex files or change your `auth.json` or `config.toml`; the active workspace is trusted for the stage without persisting a new trust entry.

Use `codex resume --all --include-non-interactive` for reliable discovery of Cybervisor SDK sessions, then use `codex resume <session-id>` for deterministic access. An isolated Codex 0.144.1 smoke containing only the generated SDK session confirmed the native row survived teardown and direct resume accepted the exact identifier. That CLI also showed the row in the plain picker, but picker filtering can vary by version, and a row may present a title rather than the raw identifier, so `.cybervisor/latest-session.json` remains the deterministic correlation source. Use Ctrl+C to quit the verified resume picker without starting or resuming a conversation; Esc starts a new conversation in that picker.

Native inspection uses the same standalone Codex CLI selected by the SDK. Run it with the same `CODEX_HOME` that Cybervisor used, or leave both unset to use `~/.codex`, and verify the CLI with `codex --version`.
