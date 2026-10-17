---
title: Codex Harness Guide
---

# Codex Harness Guide

> **Audience: Users** - Operators configuring or troubleshooting the Codex harness adapter.

The Codex adapter uses the official `openai-codex` Python SDK and explicitly directs it to a standalone `codex` executable that must be on `PATH`. The Linux filesystem sandbox reuses the host Codex CLI installation through its copy-on-write view, so sandboxed and non-sandboxed runs never drift apart.

Cybervisor passes any normalized explicit effort to each SDK turn and sends nothing when effort is omitted. The installed SDK and selected model decide which values are valid. An explicit SDK rejection ends the stage on its first attempt with the SDK diagnosis rather than silently using the Codex default or repeating an unrepairable retry.

## Native persisted goals

Set `goal: true` in a Codex stage override or iteration threshold to opt into one native persisted goal operation. Goal mode requires an SDK exposing the native goal protocol and standalone `codex-cli` 0.158.0 or newer; startup and `cybervisor doctor` reject a missing protocol surface or older CLI without retrying or falling back to ordinary turns. Install the current CLI with `npm install -g @openai/codex@latest`, verify it with `codex --version`, and use `uv sync` for the SDK. A repository checkout follows `uv.lock`; run `uv lock --upgrade-package openai-codex` before `uv sync` to select a newer SDK release. Explicit false disables an inherited true, omission inherits, and any effective true on another harness is invalid. Model, effort, workspace, full-access SDK sandbox, autonomous deny-all approval mode and complete instructions are applied before activation so automatic turns inherit the same runtime.

Configure the opt-in in the active global config (`~/.cybervisor/config.yaml` or workspace-local `.cybervisor/config.yaml`) using exact case-sensitive stage names:

```yaml
stage_overrides:
  Implement:
    harness: codex
    goal: true
  Review Code:
    iterations:
      2:
        goal: true
      4:
        goal: false
```

Command stages ignore `goal` because they do not resolve agent runtimes. Use explicit `goal: false` to disable an inherited true value for later visits without affecting other fields, and see the [Configuration Reference](../configuration.md#global-harness-and-per-stage-runtime-overrides) for cumulative iteration semantics and `cybervisor use` preservation. For version, harness, state, or unconfirmed-stop failures, see [Pipeline Execution Troubleshooting](../troubleshooting/execution.md#harness-configuration-is-rejected-on-the-first-attempt).

Cybervisor atomically publishes the full rendered instructions to `.cybervisor/goal.md` whenever a native goal attempt starts, including retries and explicit resume. The native objective is a short stable reference to the Markdown file, and current correction feedback is appended so the instructions remain accessible after native compaction. Resume does not require a pre-existing goal file.

```mermaid
flowchart TD
    R[Resolve stage runtime] --> G{goal enabled?}
    G -->|No| O[Ordinary SDK turn loop]
    G -->|Yes| S[Validate private instruction reference]
    S --> N[Subscribe before native activation or resume]
    N --> P[Observe physical turns and guard checks]
    P -->|Goal active| P
    P -->|Terminal plus quiescent| E[One Cybervisor evaluation debit]
    E -->|Accepted| A[Validate artifact and route]
    E -->|Blocked| F[Fail closed without resetting native allowance]
    P -->|Cancel or error| X[Pause, interrupt, reconcile and close]
```

Physical turn endings are progress while the goal is active. Cybervisor evaluates only after a terminal `complete` state and thread quiescence, preserves the actual final parent reply, records physical turn identifiers without treating them as attempts, and revalidates contract artifacts before routing. A terminal goal rejected by the contract or verifier fails explicitly because the qualified protocol cannot prove preservation of remaining allowance across replacement; Cybervisor never clears or recreates it to bypass token, time, usage or budget limits.

An active goal can remain quiet while a command or sleep tool runs. Cybervisor polls the goal notification queue for cancellation without treating an empty poll as a stage failure; goal status, transport errors and explicit cancellation determine whether it stops waiting.

Cancellation and exceptional exits pause the owned goal before interrupting the current physical turn, reconcile rollover, run the Git-backed guard at physical boundaries and close subscriptions, followers and the client. An unconfirmed stop is an explicit failure and prevents stage advancement or overlapping replacement. This remains detect-only filesystem enforcement, not preventive isolation. Native goal diagnostics and raw events appear in the ordinary console, daemon output and stage JSONL; parent usage is derived from cumulative native snapshots, replay is not double-counted and observed child usage is not added separately.

The 2026-09-29 release qualification used SDK 0.144.4, CLI 0.158.0 and automatic effort `medium`. Authenticated thread `01a0e913-1d5e-70b0-96d2-ff91dde90a47` completed in two physical turns; native state reported `complete`, 12,670 tokens and 21 seconds, and both requested phase files matched. A separate active goal was paused and read back as `paused` for real cancellation evidence. SDK 0.158.0 passed the deterministic adapter suite and an isolated `thread/goal/get` protocol probe, but its authenticated goal lifecycle remains unverified. The runtime did not expose a separate child-usage total, and terminal verifier correction remains an explicit unsupported path rather than an allowance reset.

## Runtime

- Cybervisor starts a new SDK thread for a fresh stage attempt and reopens the captured thread for retry continuation or explicit `--resume`.
- “Selected model is at capacity” and a `responseStreamDisconnected` failure after Codex exhausts its own reconnects are temporary failures handled inside the Codex adapter. Cybervisor preserves the structured error details, translates the terminal failure into the SDK's typed retryable error, and passes the same captured turn operation to `retry_on_overload()` in three-attempt batches. It sends the unchanged original prompt, never generates a retry-continuation prompt, waits 30 seconds after the first exhausted batch and 60 seconds after later batches, retries indefinitely without consuming the stage's `max_retries` budget, and remains cancellable during the inter-batch waits.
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

## Subagent logs

Codex subagents run as separate native threads. Cybervisor follows only threads explicitly referenced by collaboration or subagent-activity events and merges their observable activity into the stage stream without changing delegation, scheduling, or prompts. Direct and nested descendants are followed; each descendant uses one compact prefix rather than a chain of ancestor prefixes. Whether a stage spawns subagents is decided by the model; a run without a `[subagent:<label>]` line is normal when the model handles the task directly. No extra configuration is required beyond the normal Codex prerequisites (`codex` on `PATH`, authenticated, `multi_agent` enabled by default), and extraction ignores the collaboration tool, status, and activity kind values so newer runtimes remain observable with an older SDK. Subagent lines appear in both `cybervisor run` stderr and daemon task output (`cybervisor submit`, `cybervisor attach`, `cybervisor logs`) and in the per-stage JSONL file under `.cybervisor/logs/stages/<Stage>.jsonl`.

A child line uses `[<stage>][codex][subagent:<label>]`, where `<label>` is the nickname reported by Codex or the last eight alphanumeric characters of the thread ID when no nickname is available. Child reasoning, replies, shell activity, file changes, MCP calls, web searches, collaboration calls, and failures use the same canonical rendering as the parent, and multiline `tool call:` blocks are written atomically so they are never torn by concurrent output from the parent or another child. Successful child turn completions are quiet, and a child reply never becomes the stage's final response or contributes to the parent's partial reply.

When children exchange messages or reply to an ancestor, Cybervisor follows new activity without repeatedly processing unchanged past exchanges. This avoids an observation loop that can keep both Cybervisor and Codex busy after the children finish. Ordinary turns and native goals share this behavior.

Example interleaved stderr (truncated IDs):

```text
[Spec][codex] tool call: Collab
  tool: spawnAgent
  receiverThreadIds: ["018f8a9b-..."]
[Spec][codex][subagent:Dalton] thinking: reviewing workspace files
[Spec][codex][subagent:Dalton] tool call: Bash
  command: rg --files
[Spec][codex] thinking: waiting for subagents
```

Cybervisor attaches to an active child turn when possible, so its lines can appear live and interleaved with parent activity without blocking the parent turn stream. A fast child may finish before attachment; Cybervisor then reconstructs its items from native thread history during a bounded final reconciliation before normal stage shutdown (skipped when cancelled). Live and reconstructed events share item IDs and are deduplicated, so overlap does not produce duplicate lines, and no periodic polling is used — reads occur only on discovery, repeated references, live-subscription boundaries, and that final pass. Only turns from the current attempt are emitted (in-progress turns or turns started at or after attempt start minus 2 seconds for clock skew), so a resumed parent does not replay older history. A nested child's structured metadata names its immediate parent and depth even though stderr keeps the single compact child suffix.

```mermaid
flowchart TD
    P[Parent reports a child reference] --> R[Read child thread history]
    R --> H[Render unseen history items]
    R --> A{Turn still active?}
    A -->|Yes| L[Follow live notifications]
    A -->|No| D[History is complete]
    L --> N[Discover nested child references]
    N --> R2[Read nested thread history]
    L --> F[Final history reconciliation]
    H --> F
```

Parent JSONL records remain raw Codex notifications (previously dropped notifications with empty `params` now render with their preserved payload, for example `tool call: Collab` for a `followupTask` call). Each child record is an envelope with `source`, `origin`, and `notification`: `source.kind` is `subagent` and includes the full `thread_id`, `parent_thread_id`, `depth`, and any reported `agent_nickname`, `agent_role`, or `agent_path`; `origin` is `live` or `history`; and `notification` preserves the normalized Codex method and params. This hierarchy lets log consumers reconstruct the descendant tree, and replaying a stage log through the Codex line parser unwraps child envelopes into canonical events without falling back to plain text.

Child envelope example (truncated IDs):

```json
{"source":{"kind":"subagent","thread_id":"018f8a9b-c123-7d00-8000-abc123456789","parent_thread_id":"0190a1b2-d234-7d00-8000-def987654321","depth":1,"agent_nickname":"Dalton"},"origin":"live","notification":{"method":"item/completed","params":{"threadId":"018f8a9b-c123-7d00-8000-abc123456789","turnId":"turn_abc123","item":{"id":"msg_abc123","type":"agentMessage","text":"done"}}}}
```

Constraints: this observation is Codex-only and does not change when subagents are spawned, what they are asked to do, or how they are scheduled; it does not add child usage to `cybervisor usage`; at most eight child turns are followed live concurrently with history covering the remainder; and fast children that finish before attachment appear as `history` only, which is expected.

Following does not add child token-usage notifications to Cybervisor's usage snapshots. The parent turn's SDK counters remain the sole reported total, so whether those native counters aggregate descendant work is provider-defined and is not adjusted by Cybervisor. The opt-in smoke test reports whether it observed a live child envelope, the parent-reported token total, and the descendant event count; deterministic automated coverage also confirms that the follower leaves usage snapshots unchanged. An authenticated Codex CLI 0.154.0 implementation smoke observed four live child envelopes with no duplicate item keys and a parent-reported total of 34,805 tokens, but exposed no separate descendant token total with which to confirm native aggregation.

If Cybervisor cannot read or follow a child, it writes one warning such as `[<stage>][codex] subagent log warning: <reason>` per child and failure category. The warning affects observability only and does not change the stage result. Check `codex --version`, authentication, and the stage JSONL for the preserved protocol payload. Confirm that delegation is available with `codex features list` and that `multi_agent` is enabled; without that feature, Codex will not create native subagent threads. History-only envelopes are expected for very fast children, but a repeatable absence of every `origin: live` envelope during longer delegated work indicates that live attachment is unavailable and should be investigated while history reconstruction continues to provide completion coverage.

```mermaid
flowchart TD
    A{Captured thread selected?} -->|Yes| R[Resume SDK thread]
    A -->|No| S[Start SDK thread]
    R --> B[Run turn]
    S --> B
    B --> C[Capture baseline and validate protected paths]
    C --> D[Evaluate contract or verifier]
    D -->|Approve| E[Return final response]
    D -->|Block| F[Create continuation prompt]
    F -->|Same thread, under 25 turns| B
    F -->|Limit reached| G[Fail stage attempt]
```

## Resume and retries

Codex supports both automatic retry continuation and explicit resumed stage continuation:

```bash
cybervisor run "task" --start-from Implement --resume
cybervisor submit "task" --start-from Implement --resume
```

`--resume` reopens the Codex thread recorded in `.cybervisor/latest-session.json` when the saved metadata matches the selected stage, persisted stage visit, harness, workspace, model, effort and goal mode. Goal mode regenerates `.cybervisor/goal.md` from the current rendered stage instructions before reopening the thread. A blocked or paused native goal is reactivated in place, preserving its objective, history, token usage, elapsed time and budget; retry continuation uses the same behavior. Completed, usage-limited and budget-limited goals remain terminal and are not reactivated. Use the same `CODEX_HOME` as the original run so Codex can find its stored history. `--start-from` without `--resume` starts a fresh thread.

Automatic retries reopen the thread captured by the previous failed attempt and send feedback about the failure. Both paths apply the current stage's model, effort, workspace, and autonomous permissions. If Codex rejects reopening the thread, that attempt fails with the SDK diagnosis and follows the normal pipeline failure policy; the adapter does not silently create a replacement thread within that attempt.

### Resuming a session opened in the Codex app

On Unix hosts, retry continuation and explicit `--resume` can reuse the writer of a thread already loaded by the Codex app's local server. Cybervisor finds the control socket in the same `CODEX_HOME`, confirms that the server has the requested thread loaded, and connects the official Codex SDK to that server. The stage log reports `reusing existing app-server writer`. Fresh stage attempts continue to use a separate server; a missing, inaccessible, or stale socket, or a server that does not own the requested thread, falls back to the separate-server connection before any thread is resumed.

An idle loaded thread can be resumed immediately. If the thread has a running turn, Cybervisor stops the attempt with an actionable diagnosis instead of sending work into that turn. If another Codex process owns the thread and its server cannot be reached, Cybervisor reports the ownership conflict without consuming stage retries. Release that thread in Codex before resuming; simply switching to another chat may leave it loaded. Shared connections use the owning server's environment and configuration; ordinary stage turns explicitly apply the selected model, effort, workspace and autonomous permissions. For native goals, the loaded server must already have matching model, workspace, permissions and any explicit effort because automatic turns cannot apply those overrides individually; a mismatch fails before the goal is reactivated.

```mermaid
flowchart TD
    R[Resume captured thread] --> S{Reachable local server owns thread?}
    S -->|Yes| C[Connect SDK to existing writer]
    S -->|No| P[Start separate SDK server]
    C --> I{Thread idle?}
    I -->|Yes| T[Continue stage in same thread]
    I -->|No| E[Report running turn]
    P --> W{Writer available?}
    W -->|Yes| T
    W -->|No| O[Report ownership conflict]
```

Host writers are never reused from inside a Cybervisor sandbox: their commands would execute outside its filesystem and process namespaces. Release a host-owned session before resuming it inside the sandbox. A shared server also retains the loaded thread after Cybervisor disconnects; disconnecting does not unload the desktop session or shut down its server.

## Cancellation

`cybervisor cancel`, SIGINT, and SIGTERM interrupt the active Codex turn. In goal mode Cybervisor first pauses the active persisted goal, then checks the read-only guard, interrupts and reconciles any rollover; outside goal mode it interrupts the active turn directly. If shutdown does not finish within the bounded cancellation window, Cybervisor closes the SDK transport. A shared connection closes only Cybervisor's client connection and leaves the owning server and other chats running. An interrupted stage exits with code `130`, persists the captured session for explicit resume, retains native history and partial output, and does not start a verifier continuation.

## Read-Only Paths

Codex cannot express selected protected paths in its SDK sandbox. Cybervisor therefore captures a Git-backed baseline for `read_only_paths`, checks after every turn outcome, and reports created, modified, or deleted protected files without restoring them. Any detected protected-path change fails the stage attempt after detection.

This is Git-backed detect-only enforcement: it does not prevent the write before it occurs. Use an outer read-only filesystem boundary when data must never be writable. Git administration and ignored files are outside the guard's Git-visible scope.

## Troubleshooting

Run `cybervisor doctor`. If the SDK is unavailable, reinstall Cybervisor with its locked dependencies, such as with `uv sync`, and verify the import with `python -c "import openai_codex"`. If the CLI is unavailable, install the latest npm release with `npm install -g @openai/codex@latest`, then verify it with `codex --version`.

### Subagent logs are missing or show a warning

A single `[<stage>][codex] subagent log warning: <reason>` line per child and failure category means observation failed for that child only; the stage outcome, final response, retry routing, and usage are unaffected. Confirm `codex --version`, authentication, and that `multi_agent` is enabled with `codex features list`; without that feature Codex does not create native subagent threads. Inspect the stage JSONL under `.cybervisor/logs/stages/<Stage>.jsonl` for the preserved `notification` payload and `source` hierarchy. `history`-only envelopes are expected for very fast children, but a repeatable absence of every `origin: live` envelope during longer delegated work indicates that live attachment is unavailable while history reconstruction continues to provide completion coverage. Cancellation skips the final reconciliation and never interrupts children directly, so a cancelled stage may show partial history only.

## Native session discovery

Cybervisor leaves `CODEX_HOME` exactly as inherited, so sessions remain in the normal Codex home rather than a temporary directory. Cybervisor does not copy Codex files or change your `auth.json` or `config.toml`; the active workspace is trusted for the stage without persisting a new trust entry.

Use `codex resume --all --include-non-interactive` for reliable discovery of Cybervisor SDK sessions, then use `codex resume <session-id>` for deterministic access. An isolated Codex 0.144.1 smoke containing only the generated SDK session confirmed the native row survived teardown and direct resume accepted the exact identifier. That CLI also showed the row in the plain picker, but picker filtering can vary by version, and a row may present a title rather than the raw identifier, so `.cybervisor/latest-session.json` remains the deterministic correlation source. Use Ctrl+C to quit the verified resume picker without starting or resuming a conversation; Esc starts a new conversation in that picker.

Native inspection uses the same standalone Codex CLI selected by the SDK. Run it with the same `CODEX_HOME` that Cybervisor used, or leave both unset to use `~/.codex`, and verify the CLI with `codex --version`.
