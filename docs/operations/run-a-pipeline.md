# Run a pipeline

> **Audience: Users**

Run `hpilot run` in the project whose files you want to change. It reads `hpilot.yaml` there and shows stage progress in the terminal. A daemon is optional. [Use the workspace daemon](daemon.md)

## Supply the request

```bash
hpilot run "Add a word counter to the text editor"
hpilot run --config release.yaml "Prepare the release notes"
printf '%s\n' "Prepare the release notes" | hpilot run
```

A positional request takes precedence over stdin. The runner inserts it wherever a stage prompt uses `{objective}`. If every selected stage is a command or has a self-contained prompt, you can omit the request. Otherwise the CLI names the stages that still need one. The bare form `hpilot "your request"` also starts a run.

## Choose where to start and stop

| Option | Effect |
| --- | --- |
| `--start-from "Review Code"` | Begin this invocation at Review Code, using the files already in the workspace. |
| `--end-after "Review Code"` | Run Review Code and stop once it finishes. |
| `--end-before Verify` | Stop before Verify starts. |

Use at most one end boundary. Stage names must match your pipeline, including capitalization and spaces. A standalone run keeps its boundary for that invocation. A daemon task can receive a new boundary while it is running. [Change a daemon task](daemon.md#change-a-running-task)

## Restart at a stage

After an interruption, decide whether you need the harness’s earlier conversation. To start a fresh session at Implement, pass the same objective and start stage. To reuse the captured session, add `--resume`.

```bash
hpilot run "Add a word counter to the text editor" --start-from Implement --resume
```

Harness Pilot checks `.hpilot/latest-session.json`. The saved stage, workspace, harness, model, effort, goal mode, and stage visit must fit the new run. Explicit resume restores the visit before applying its overrides. A confirmed resume is printed in the terminal. A missing or mismatched session produces a reason and a fresh start. During that first resumed visit, a fallback preserves the original session pointer for another attempt.

```mermaid
flowchart LR
    A[Choose a start stage] --> B{Resume requested?}
    B -->|No| F[Start fresh]
    B -->|Yes| M{Matching reusable session?}
    M -->|Yes| C[Continue the captured conversation]
    M -->|No| F
```

Within a running pipeline, a failed attempt may automatically continue the same harness session. Claude, Codex, OpenCode, and Antigravity support continuation. Cursor can repair a reply within its live session, but starts fresh across attempts. Correction turns use the stage’s attempt budget. `hpilot attach` has a different purpose: it reconnects your terminal to the daemon task that is already running.

## Read the run logs

The terminal shows the stage and harness that produced a reply or tool call. Use `hpilot attach` to see that detail for a daemon task. `hpilot submit` shows the progress and result. Terminal timestamps use local time. Structured log timestamps use UTC.

| Location in the workspace | What you can find |
| --- | --- |
| `.hpilot/logs/hpilot.log.jsonl` | Stage starts, attempts, routing decisions, and failures |
| `.hpilot/logs/evaluation-events.jsonl` | Contract and verifier decisions |
| `.hpilot/logs/stages/` | Per-stage output, tool activity, and hook output |
| `.hpilot/contracts/artifacts/` | YAML results for stages with contracts |
| `.hpilot/logs/services/daemon.jsonl` and `mcp.jsonl` in the same directory | Persistent service and connection diagnostics |

Starting the daemon, a standalone run, or a new daemon task clears the main run log, evaluation log, and stage log directory. Copy those before starting another run if you need them. Service diagnostics append across runs. Use `hpilot usage` for older task and timing records. [Read usage history](usage.md)

## Open the harness session

Look up the captured session ID in `.hpilot/latest-session.json` and open the native tool from the same workspace and account. Each harness keeps its own conversation history.

| Harness | Where to look |
| --- | --- |
| [Claude](../harnesses/claude.md) | `claude --resume` for the picker, or `claude --resume <session-id>` if the picker omits the session |
| [Codex](../harnesses/codex.md) | `codex resume --all --include-non-interactive` for the picker, or `codex resume <session-id>` |
| [OpenCode](../harnesses/opencode.md) | `opencode session list --standalone --format json` with the same XDG data store |
| [Cursor](../harnesses/cursor.md) | `cursor-agent --resume <session-id>` can open a session that the listing omits |
| [Antigravity](../harnesses/antigravity.md) | `agy --conversation <session-id>` |
| [Mock](../harnesses/mock.md) | Use the stage log. The mock has no native session history. |

Use Ctrl+C in the terminal that owns a standalone run to interrupt it. Harness Pilot stops the active turn or command, cleans up its owned work, and restores any temporarily disabled project skills. A confirmed interruption exits with status `130`.
