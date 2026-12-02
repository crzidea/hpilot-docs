# Use the workspace daemon

> **Audience: Users**

The daemon runs a pipeline on behalf of a terminal client. The task can keep running if your connection drops. Start the daemon in your project, then use another terminal in the same directory to submit or follow work.

## Start and submit

In the first terminal, run the following from the project root.

```bash
hpilot serve
```

In the second terminal, run these commands.

```bash
hpilot status
hpilot submit "Add a word counter to the text editor" --end-after Plan
```

`status` shows the listening endpoint and any active tasks. `submit` prints a task ID to stderr, streams stage progress, and returns the pipeline’s exit status when it receives the final result. Save the ID if you want to reconnect. To detach the service itself from its launching terminal, `hpilot serve --background` returns after checking the daemon is reachable.

```mermaid
sequenceDiagram
    participant T as Terminal
    participant D as Workspace daemon
    participant P as Pipeline
    T->>D: Submit request
    D-->>T: Task ID
    D->>P: Run stages
    P-->>D: Progress and result
    D-->>T: Stream progress and completion
    T->>D: Attach using the same task ID
    D-->>T: Replay buffered events
```

## Follow a task

| Command | What it does |
| --- | --- |
| `hpilot status --task-id TASK_ID` | Check whether the daemon knows about this task. |
| `hpilot attach TASK_ID` | Replay buffered events and follow live harness output until the task finishes. |
| `hpilot logs TASK_ID` | Print buffered events as JSON lines to stdout. |
| `hpilot cancel TASK_ID` | Ask the daemon to cancel the active task. |
| `hpilot submit --path prompts/` | Submit each ready Markdown plan as its own task. [Batch submission](batch-submission.md) |

`attach`, `cancel`, and `end` can infer the target when exactly one task is running in the current directory. Supply its ID for an explicit target, and select the same daemon endpoint when calling from another directory.

If a connection drops after the daemon accepts a submission, the client makes up to three reconnect attempts using the task ID and the last completed event sequence. If the replay buffer no longer covers that sequence, the task has expired, or the connection stays down, the client reports an unknown outcome. Check `status` or `attach` with the same ID before submitting the work again.

## Change a running task

Use one of the following while the task is active.

```bash
hpilot end TASK_ID --after "Review Code"
hpilot end TASK_ID --before Commit
hpilot end TASK_ID --clear
```

`--after` lets the named stage finish. `--before` stops as that stage would begin. `--clear` removes the boundary. Changes take effect at the next boundary check, so a late request can arrive after the runner has already decided to stop. Batch submissions carry their own boundary between plans. [Batch boundaries](batch-submission.md#stop-a-batch)

## Select an endpoint

The default endpoint is `.hpilot/run/daemon.sock` under the canonical workspace path. Two workspaces get distinct sockets. A terminal opened in a subdirectory selects that directory’s endpoint. To reach the project daemon, change to the project root or pass its absolute socket path.

| To use… | Server and client options |
| --- | --- |
| Workspace default | Omit endpoint flags on both sides. |
| A shorter Unix socket path | Pass `--socket /short/private/pilot.sock` on both sides. First create an owner-only parent directory (mode `0700`). |
| TCP on loopback | Use `--host 127.0.0.1 --port 8765` on both sides, or set `server.transport: tcp` in the active settings. |

The Unix socket has mode `0600`. Supplying either TCP flag selects TCP, while `--socket` selects Unix. The daemon opens one endpoint. Keep the WebSocket listener on a trusted interface because the daemon protocol has no client authentication. The optional OAuth-protected MCP listener has its own address and client setup. [Server settings](../configuration.md#server-settings) · [Workspace MCP](workspace-mcp.md)

For a connection failure, check the endpoint shown by `hpilot status` and read `.hpilot/logs/services/daemon.jsonl`. To stop a foreground daemon you started, use Ctrl+C in its owning terminal. [Daemon troubleshooting](../troubleshooting/daemon.md)
