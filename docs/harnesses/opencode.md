# OpenCode

> **Audience: Users**

Each OpenCode stage uses its own authenticated V2 server on loopback. It can reopen a saved conversation from OpenCode’s native store. You need a compatible `opencode` CLI, a configured provider, and `uvx` for the shell tools.

## Set up

Configure provider access in OpenCode. Then check that its standalone commands and `uvx` work in the same environment where you’ll run Harness Pilot.

```bash
opencode --version
opencode debug config --standalone >/dev/null
uvx --version
hpilot use opencode
hpilot doctor
```

The CLI must provide V2 session APIs and ordered permissions. Startup checks capabilities, so newer compatible releases can be used. `--standalone` belongs on client commands such as `session list` and `debug config`. The owned `opencode serve` process starts separately.

## Model and effort

Use an exact `provider/model` and, optionally, an advertised variant. You can use `provider/model#variant` or set `effort` to the variant in a stage override. An effort-only override applies to OpenCode’s configured or server-default model. Check the provider’s enabled model list if the stage rejects either value.

```yaml
harness: opencode
stage_overrides:
  Implement:
    model: your-provider/your-model
    effort: your-advertised-variant
```

OpenCode reads its native configuration, including project JSON/JSONC and XDG settings. Harness Pilot applies per-stage settings through a temporary overlay. The interactive picker’s last choice can differ from the server’s default.

## Unattended permissions and tools

Harness Pilot starts `uvx mcp-yieldshell` for shell access. Missing or disabled yieldshell stops the stage before it submits work. OpenCode’s interactive question and built-in shell tools are denied for an unattended stage.

Native permission rules retain explicit denies. For supported MCP file writes and edits, the destination is checked against the stage’s protected paths before a decision. A conflicting policy is reported during setup. Shell commands retain the filesystem permissions of the process that runs them. [Protect files](../pipelines/stages.md#protect-files)

## Execution, progress, and recovery

```mermaid
flowchart LR
    S[Start owned server] --> N[Create or reopen session] --> P[Submit stage prompt]
    P --> O[Observe session] --> E[Evaluate completed reply]
    E -->|Repair needed| N
    E -->|Accepted| D[Stop owned server]
```

A ready turn shows completed replies and tool calls in the stage log. After a stream disconnect, Harness Pilot makes up to three attempts to observe the same turn again. If prompt acceptance is uncertain, inspect native history before repeating work with side effects. A silent session fails after the default 600-second idle window. Activity from the session, its known children, or server heartbeats refreshes that timer.

A slow first start can spend up to 60 seconds per capability command, 120 seconds waiting for the owned server, and another 120 seconds for cold location setup. Yieldshell readiness also has a bounded cold-start allowance. If the harness still fails, check `uvx`, provider access, and native MCP policies. Look for `sse_transport_reconnected` or `idle_timeout_failed` in the stage log.

Use `hpilot cancel TASK_ID` for a daemon task or Ctrl+C in the foreground terminal. Harness Pilot interrupts the native session and shuts down the server and descendants it owns.

## Resume and inspect history

```bash
opencode session list --standalone --format json
hpilot run "Continue the task" --start-from Implement --resume
```

Use the original account, workspace, and XDG data directories. The native database is normally under `~/.local/share/opencode/`. A new owned server can load the saved session by ID. A confirmed missing session can start fresh. Authentication and transport failures are reported. For a private transcript export, redirect `opencode session export --standalone <session-id>` to a file you control.

Usage comes from changes in OpenCode’s native counters for the session and its children. The stage log may include per-turn USD estimates. See the [usage guide](../operations/usage.md) and [OpenCode V2 verification report](../contributing/opencode-verification.md) for accounting details and the tested native behavior.
