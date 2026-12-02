# Pipeline runtime

> **Audience: Developers**

Start in `pipeline/runner.py` to follow a task after the CLI or daemon accepts it. The same runner owns stage visits, attempt accounting, cleanup, and routing for both entry points. The harness adapters own their native connections and turns. [Architecture](architecture.md)

## Follow one attempt

```mermaid
flowchart TD
    V[Enter stage visit] --> R[Reload runtime settings and resolve hooks]
    R --> P[Render input and emit stage start] --> C[Configured cleanup] --> B[Before hook]
    B --> E{Executor}
    E -->|Shell| X[Command exit status]
    E -->|Harness| H[Run turn with evaluation context]
    H --> K{Has contract?}
    K -->|Yes| L[Validate local YAML]
    K -->|No| M[Evaluate reply under verifier policy]
    L -->|Repair needed and budget available| H
    M -->|Repair needed and budget available| H
    L --> F[Finalize attempt]
    M --> F
    X --> F
    F --> A[After hook if applicable]
    A -->|Success| S[Back up artifacts and resolve route]
    A -->|Recoverable failure| T{Budget left?}
    T -->|Yes| R
    T -->|No| Z[Abort]
```

- **Before a visit**, preflight checks the effective stage slice and configured harness settings. The pipeline restores any project skills left by earlier runs and moves configured skills for the selected harnesses. A command-only slice needs no harness instance.
- **Before each attempt**, the runner reads the active runtime settings and captures an effective hook pair. It resolves harness, model, effort, and goal only for a harness-backed stage. A changed runtime invalidates retry continuation. Render or configuration errors are reported before cleanup or hook execution.
- **During a harness turn**, a `HarnessLaunchRequest` carries an immutable `StageEvaluationContext`. The shared evaluator checks a configured contract locally. For a stage without a contract, it can request a structured `approve` or `block` from the configured verifier. Its final-attempt policy permits a nonempty reply to stop on the last allowed turn. A missing or invalid contract still blocks on that turn.
- **During a command**, the shell runs in the task workspace with closed stdin and combined output. The running handle owns the shell process group. Exit status and launch errors determine the result. Shell output goes directly to the stage log.
- **At completion**, the runner validates the final artifact and retained paths where applicable. A successful after hook permits backup and routing. A failed before hook skips the executor and after hook. An interrupted attempt or deterministic harness configuration rejection also bypasses the after hook.
- **On exit**, the pipeline restores moved skills and releases the handles and locks it owns. The standalone CLI performs a final descendant cleanup. The daemon uses per-stage cleanup so other accepted tasks can proceed.

## Visits, attempts, and continuation

The visit counter advances when routing enters a stage again. Retries within a visit reuse its count. `max_retries` budgets completed logical turns across fresh launches, resumed launches, and same-session repairs. A failed launch that completed no turn costs one slot. A command launch costs one slot. The stage can still route back after it succeeds. [Routing rules](../pipelines/contracts.md#review-loops)

`stage_overrides.<stage>.iterations` resolves cumulative thresholds against the current visit before launch. Startup preflight enumerates distinct effective runtimes, including thresholds above the configured visit limit. Explicit `--resume` restores the saved visit before comparing the requested stage, workspace, harness, model, effort, and goal to the captured metadata. During that initial visit, a fresh fallback preserves the original pointer. Later routed visits record their own latest session.

The native conversation stays in the harness’s store. `NativeSessionBehavior` on an adapter descriptor documents observed behavior. `HarnessCapabilities` declares the operations the runner can use. Verification exercises the native listing or direct-resume command separately. [Native session verification](native-sessions.md)

## Harness boundaries

| Harness | Turn handling | Cancellation |
| --- | --- | --- |
| Claude Code | The SDK runs on a background event loop. A blocked evaluation can continue the live session. | Cancel the worker task and unwind the SDK iterator. |
| Codex | Ordinary turns use the captured thread. Native goal mode coalesces its physical turns into one logical completion. Some temporary provider errors retry within the same attempt and keep the same goal or prompt. | Pause an owned goal, interrupt the turn, and close the transport on timeout. A shared server keeps serving other clients. |
| OpenCode | An authenticated, owned V2 server runs the native session. On reconnect the adapter reobserves admitted work. A restarted server can load the persisted session. | Interrupt the session and shut down the owned server and verified descendants. |
| Cursor | The synchronous SDK runs on a worker thread. A repair can reuse the live session. A new attempt starts a fresh session. | Signal cancellation, request SDK cancellation, and join the worker with a bounded wait. |
| Antigravity | An owned `agy acp` process negotiates ACP v1. Repairs use the live session. Later attempts can reopen the captured ID. | Send `session/cancel` before bounded cleanup of the process tree. |

## Protected paths

For Claude, Codex, Cursor, and Antigravity, the read-only guard captures a Git-backed baseline for the visit. It resolves the static prefix of each workspace pattern to the owning repository, discovers applicable nested repositories, and compares Git status and dirty-path hashes. Matching changes fail the attempt and remain in the working tree. An uncovered or ignored prefix produces a warning. OpenCode uses its native permission rules and checks supported MCP writes against the actual path. [Stage settings](../pipelines/stages.md#protect-files)

## Logs and task ownership

`stream_logging.py` renders canonical reply, thinking, and tool events. The adapters translate native events and preserve their original tool arguments. The terminal can select familiar display labels while the stage log retains native information. For Codex, child events carry thread hierarchy and live/history provenance. Usage remains attributed to the parent’s reported counters. [Codex output](../harnesses/codex.md#subagent-logs)

Standalone startup checks the daemon for active work in the workspace and acquires the instance lock. A daemon holds its workspace lock for its lifetime. The Unix endpoint has its own ownership record and lock. Socket recovery requires the expected identity and both locks. Use task cancellation or the owning execution handle when checking lifecycle behavior.

`log_paths.py` defines the disposable run log, evaluation log, and stage log directory. `log_cleanup.py` clears those locations at daemon startup, standalone startup, and daemon-task start. Service diagnostics append separately under `.hpilot/logs/services/`. Daemon clients use stable per-task sequence numbers to replay buffered events after reconnecting. [Daemon WebSocket protocol](websocket-protocol.md)

For adapter entry points, native permission handling, and the acceptance checks for a new harness, see the [adapter guide](adding-an-adapter.md) and the [adapter package overview](https://github.com/crzidea/hpilot/blob/main/src/hpilot/adapters/README.md).
