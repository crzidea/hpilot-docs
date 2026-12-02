# Codex

> **Audience: Users**

Harness Pilot uses the Codex SDK bundled with its Python package and a standalone `codex` CLI. Stages run in the project workspace and keep their conversations in the usual Codex home.

## Set up

Install the Codex CLI if needed, sign in using Codex, and select it as your harness.

```bash
npm install -g @openai/codex
codex --version
hpilot use codex
hpilot doctor
```

Set `stage_overrides.<stage>.model` or `effort` to request a particular model or reasoning effort. Without overrides, Codex supplies the defaults. A rejected setting is reported on the first attempt. [Harness and model overrides](../pipelines/runtime-overrides.md)

## Shared Codex server

On Unix, Harness Pilot can use an existing Codex server in the same `CODEX_HOME`. A chat can be closed in the app and still be available to resume. The stage log reports `using shared app-server` when it connects. If the socket is unavailable at startup, Harness Pilot can launch a standalone server. An explicit rejection from the shared server stops the attempt and reports its reason.

| Situation | Permissions for the stage |
| --- | --- |
| New shared chat | The server’s workspace settings, including **Approve for me** or **Full access**. If none are configured, Harness Pilot defaults to Full access. |
| Resume a shared chat | The existing chat’s sandbox, approval policy, and reviewer |
| Standalone server | Harness Pilot’s Full access default |

A shared chat must be idle when a stage takes it over. If there is a running turn, finish it through its owner before resuming. If saved permissions cannot be read, open the chat in Codex and retry. Cancelling a stage interrupts its active turn and closes the stage connection. Other clients can continue using the shared server.

## Resume and retries

```bash
hpilot run "Add a word counter" --start-from Implement --resume
```

Use the same workspace, `CODEX_HOME`, and effective runtime. A matching `.hpilot/latest-session.json` lets Harness Pilot reopen the captured thread. For native inspection, use `codex resume --all --include-non-interactive` or `codex resume <session-id>`. [Restart at a stage](../operations/run-a-pipeline.md#restart-at-a-stage)

Ordinary stage retries can reopen the prior conversation with feedback. A temporary model-capacity error or a response-stream disconnect that exhausts Codex’s own reconnects gets special handling. Harness Pilot retries the original turn, or reactivates the same native goal, in batches of three within the current attempt. The first inter-batch pause is 30 seconds and later pauses are 60 seconds. These waits are cancellable. They leave the stage retry budget and hooks untouched.

## Native persisted goals

Enable a native goal when one stage should keep working across Codex’s automatic turns. This requires an SDK with the native goal protocol and `codex-cli` 0.158.0 or newer. The harness check reports missing support before launch.

```yaml
stage_overrides:
  Implement:
    harness: codex
    goal: true
```

Harness Pilot writes the rendered stage instructions to `.hpilot/goal.md`. Codex works toward the goal over one or more physical turns. Harness Pilot waits for completion and for the active turn to finish before evaluating the result. The contract or verifier can still ask for a correction.

```mermaid
flowchart LR
    S[Start or resume goal] --> T[Codex automatic turns] --> E[Evaluate completed result]
    E -->|Accepted| R[Route to next stage]
    E -->|Correction and budget left| F[Send feedback to same thread] --> S
```

A correction can reactivate the same completed goal and uses a stage attempt. Resuming preserves the objective, conversation, elapsed time, and token accounting. Explicit stage resume refreshes `.hpilot/goal.md` from the current stage instructions. Blocked, paused, or completed goals with remaining allowance can resume. Usage-limited or budget-limited goals remain terminal. Harness Pilot reports an error if it cannot confirm the goal state, preserve its accounting, or stop the owned work.

## Subagent logs

When Codex delegates work, child replies, thinking summaries, and tool calls appear alongside the parent’s output with a `[subagent:<label>]` suffix. A stage can also complete entirely in the parent thread. Fast children can appear through history replay. The stage log records the child and parent thread IDs and whether an event came from live output or history.

A `subagent log warning` describes an observation failure for one child. The parent’s final answer still determines the stage outcome. `hpilot usage` uses the parent’s reported counters. A cancellation can leave partial child history. For the recorded event format and qualified native behavior, see the [Codex adapter reference](https://github.com/crzidea/hpilot/blob/main/src/hpilot/adapters/codex/README.md).

Protected paths use Git-backed change detection after turns. A change to a protected file fails the attempt and stays in the working tree. [Protect files](../pipelines/stages.md#protect-files)
