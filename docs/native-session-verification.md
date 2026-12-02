---
title: Native Session Verification Report
---

# Native Session Verification Report

> **Audience: Developers** — Reviewers evaluating historical native harness persistence evidence and November 2026 OpenCode V2 and Antigravity ACP checks.

This report intentionally contains only session identifiers, native surfaces, boolean outcomes, and unverified reasons. It excludes prompts, replies, transcript bodies, authentication data, and picker screen contents.

| Harness | Session identifier | Store outcome | Native surface outcome |
|---|---|---|---|
| Codex | `019fbb96-fcfe-7c23-adf8-72e62f0a1944` | Session JSONL survived SDK client teardown in the configured `CODEX_HOME`; `auth.json` and `config.toml` were byte-identical | Write audit passed |
| Codex | `019fbba1-92fe-74e1-b5fb-3263c93fe888` | Exact identifier was the only session in the isolated normal store | `codex resume --all --include-non-interactive`: row present; `codex resume <session-id>`: exact identifier accepted |
| Claude | `bf11af3a-2bcb-4544-9d6a-2407cac3e93c` | Live Harness Pilot adapter transcript survived under the isolated native project store | Own-project picker: absent; all-projects picker: absent; `claude --resume <session-id>` accepted the exact identifier |
| OpenCode V2 (2026-11-10) | `ses_e3a3afcadffexYHH531A0wyokR` | Dedicated native SQLite retained history after owned-server shutdown, before fixture cleanup | `opencode session list --standalone --format json`: present; `opencode session export --standalone <session-id>`: actual assistant history verified |
| Cursor | `agent-e36e3487-470a-4cc6-abb9-e9d6ea2fc993` | Transcript remained under Cursor's normal project `agent-transcripts` store | `cursor-agent ls`: absent; `cursor-agent --resume <session-id>` accepted the exact identifier |
| Antigravity print CLI (historical) | `85e201a4-0696-4e49-9d6f-ff2157fb9064` | Matching database remained in the normal Antigravity conversation store | `agy --conversation <session-id>` accepted the exact identifier |
| Antigravity ACP 1.5.17 (2026-11-25) | `3b5db715-c7e5-412f-b57d-1973cfd5c6c5` | Session and assistant history survived shutdown of the first ACP process | A new `agy acp` process returned the exact ID in a workspace-filtered `session/list`. `session/load` replayed the original marker and a follow-up prompt recalled it. |
| Antigravity ACP adapter and standalone CLI (2026-11-25) | `a6c32b90-76b1-4f79-b2db-046be944711c` | The adapter reopened its exact native session in a new ACP process, recalled the saved marker, and recorded usage | Standalone `agy --conversation <id> -p ...` recalled the same marker. The passive terminal UI check did not display it within 12 seconds. |

The [OpenCode report](/opencode-v2-verification.html) records real-provider, controlled protocol, and explicit CLI resume checks. Claude and Cursor support exact-ID access in the tested configurations. Their listing limitations are recorded above. The mock harness has no native history.

## Reproduce the authenticated Antigravity adapter check

From the Harness Pilot Python project, run the following with a home directory that contains the Antigravity test account’s login. The native test sends two short prompts in a temporary workspace, with a process restart between them.

```bash
HPILOT_NATIVE_ANTIGRAVITY_LIVE=1 HPILOT_NATIVE_HOME="$HOME" uv run pytest --run-integration tests/integration/test_native_session_smoke.py::test_antigravity_acp_live_restart
```

For standalone CLI verification against an existing test conversation, set `HPILOT_NATIVE_SESSION_SMOKE=1`, `HPILOT_NATIVE_ANTIGRAVITY_LIVE=1`, `HPILOT_NATIVE_HOME`, `HPILOT_NATIVE_WORKSPACE`, `HPILOT_NATIVE_ANTIGRAVITY_SESSION_ID`, and `HPILOT_NATIVE_ANTIGRAVITY_MARKER`. Run `test_antigravity_direct_conversation_recognition` in the same module. It sends one short readback prompt and checks that standalone Antigravity returns the marker.
