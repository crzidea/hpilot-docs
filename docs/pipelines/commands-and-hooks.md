# Commands and hooks

> **Audience: Users**

Use a **command stage** when running a command is the job, such as testing or packaging the project. Use a **hook** when the same action belongs before or after stage attempts, such as recording the stage name in a report. Both run from the workspace with the process’s permissions and environment.

## Command stages

```yaml
stages:
  - name: Test
    command: uv run pytest
    max_retries: 2
  - name: Package
    command: uv build
```

Exit status zero allows the pipeline to advance. A nonzero exit retries Test until its attempt budget is spent. A command-only pipeline can run with `hpilot run` and needs no coding harness or verifier credentials.

A command stage accepts `name`, `command`, `max_retries`, `next_stage`, `cleanup`, and `backup_artifacts`. Harness-only fields such as `prompt`, `contract`, `read_only_paths`, `keep_artifacts`, and the iteration settings are rejected. A command stage must be outside every routing cycle.

The shell receives the rendered command. Use placeholders such as `{stage_name}` for context, and double a literal brace. For example, <code v-pre>awk '{{print $1}}' report.txt</code> passes `awk '{print $1}' report.txt` to the shell. Treat substitutions as shell input. Use a trusted script when arguments need quoting or validation. Combined output appears in the terminal and the stage log.

## Configure hooks

Set defaults under `hooks` in your active runtime settings. Override them at the top level of `hpilot.yaml`.

```yaml
# ~/.hpilot/config.yaml or .hpilot/config.yaml
hooks:
  before_stage: scripts/stage-start.sh
  after_stage: scripts/stage-finish.sh
```

```yaml
# hpilot.yaml
hooks:
  after_stage: null
stages:
  - name: Test
    command: uv run pytest
```

Here Test inherits the start hook and disables the finish hook. Each phase is resolved independently. Omitting a phase inherits its default, a nonempty string replaces it, and an explicit `null` on a phase turns it off. Omitting the whole `hooks` block, giving it an empty mapping, or setting that whole block to `null` inherits both defaults.

## When hooks run

```mermaid
flowchart LR
    R[Reload settings and render stage] --> C[Clean configured paths] --> B[Before hook]
    B -->|Success| S[Run stage and evaluate] --> H[After hook]
    B -->|Failure| F[Fail attempt]
    H -->|Stage and hook succeeded| A[Back up artifacts and route]
    H -->|Either failed| F
```

A retry or routed revisit can run the hooks again. Keep scripts safe to repeat. A failed before hook skips the stage and after hook. A failed after hook prevents routing even when the stage succeeded. If both stage and after hook fail, the stage error is reported first. Interrupting the before hook or stage skips the after hook. A deterministic harness configuration rejection also skips it.

A single attempt uses one pair of hook commands. Changes to runtime settings take effect on the next attempt. Hook output appends to `.hpilot/logs/stages/<stage>.jsonl`.

## Hook environment

Each hook command is passed to the shell literally. Read stage information from its environment.

| Variable | Value |
| --- | --- |
| `HPILOT_HOOK_PHASE` | `before_stage` or `after_stage` |
| `HPILOT_STAGE_NAME`, `HPILOT_STAGE_EXECUTOR` | Stage name and executor |
| `HPILOT_STAGE_ATTEMPT`, `HPILOT_STAGE_MAX_RETRIES` | Attempt number and budget for this visit |
| `HPILOT_STAGE_ITERATION`, `HPILOT_STAGE_MAX_ITERATIONS` | Visit number and configured limit |
| `HPILOT_STAGE_SUCCESS`, `HPILOT_STAGE_EXIT_CODE`, `HPILOT_STAGE_ERROR` | Empty before execution. Afterward, success is `true` or `false`, with exit code and error when available. |
| `HPILOT_WORKSPACE_ROOT`, `HPILOT_OBJECTIVE` | Workspace path and stage objective |
| `HPILOT_ROUTED_CONTEXT_JSON` | Routed context as a JSON object with string values, or `{}` when empty |

## Migrating placeholder-based hooks

Change a hook such as `scripts/report.sh {stage_name}` to `scripts/report.sh` and read `HPILOT_STAGE_NAME` inside the script. Braces in a hook are literal. This hook can serve both phases.

```sh
#!/bin/sh
printf '%s %s (attempt %s)\n' "$HPILOT_HOOK_PHASE" "$HPILOT_STAGE_NAME" "$HPILOT_STAGE_ATTEMPT"
```
