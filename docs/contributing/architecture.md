# Harness Pilot architecture

> **Audience: Developers**

The CLI and daemon both run pipelines through the same Python runner. The runner owns stage order, attempt budgets, and routing. A harness adapter translates a stage request into the native coding tool’s operations. A command stage goes directly to a shell.

```mermaid
flowchart TD
    R[hpilot run] --> P[Pipeline runner]
    S[hpilot submit] --> D[Workspace daemon] --> P
    P --> E{Stage executor}
    E -->|Prompt| A[Harness adapter] --> H[Native coding harness]
    H -->|Stage result| A
    A --> V[Evaluate result]
    E -->|Command| C[Workspace shell] --> X[Exit status]
    V --> N[Retry, route, or finish]
    X --> N
    N -->|Next attempt or stage| P
    D --> M[Optional workspace MCP listener]
```

## Follow a request through the source

| Package under `src/hpilot/` | Responsibility |
| --- | --- |
| `cli/`, `client/` | Parse commands and objectives, check local ownership, or send WebSocket requests to the selected daemon. |
| `server/` | Own the daemon endpoint, serialize task execution, buffer events, and handle attach, cancellation, and stop boundaries. |
| `config/`, `global_config.py` | Load the project stage graph and the active runtime settings. Resolve field defaults, model settings, contracts, and routes. |
| `pipeline/` | Start runs, manage stage visits, prepare attempts, run hooks and executors, preserve session metadata, and route accepted results. |
| `adapters/` | Describe each harness’s capabilities and implement launch, streaming, continuation, and cancellation. |
| `evaluation/` | Validate contract artifacts locally or obtain a structured verifier decision for a stage without a contract. Send corrections within the attempt budget. |
| `mcp/` | Serve the optional OAuth-protected HTTP endpoint and its workspace file and shell tools. |
| `usage/` | Record tasks, stage attempts, timing, and reported token counts for later queries. |

## What owns each state

- **The project** owns `hpilot.yaml`, its stage instructions, and the artifacts named in the workflow. An active run uses the stage graph it loaded at startup.
- **The runtime settings file** supplies the effective harness, model, effort, and hooks. The runner rereads it at attempt boundaries. [Harness and model overrides](../pipelines/runtime-overrides.md)
- **The runner** owns attempts and visits. It checks contracts and file-preservation requirements before routing. A recoverable error can resume a supported harness session. A command’s exit status goes straight back to the runner. [Pipeline runtime](runtime.md)
- **The coding harness** owns its conversation store. Harness Pilot saves a pointer in `.hpilot/latest-session.json` for explicit resume and keeps per-stage diagnostic logs. Native discovery and direct resume depend on the harness. [Native session verification](native-sessions.md)
- **The daemon** owns its workspace socket and task registry. A reconnecting client can replay retained events by task ID and sequence. Persistent service logs survive the cleanup of run logs. [Daemon WebSocket protocol](websocket-protocol.md)

## Extend a harness

Start in the adapter registry and the owning adapter’s README. Claude and Codex wrap their SDKs and standalone CLIs. Cursor wraps the synchronous SDK on a worker thread. OpenCode owns a loopback V2 server. Antigravity speaks ACP to an owned `agy acp` process. The built-in mock provides deterministic results for tests. Put harness-specific behavior in its adapter and keep routing policy in the runner. [Add a harness adapter](adding-an-adapter.md)
