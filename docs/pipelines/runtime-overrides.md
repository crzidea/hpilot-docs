# Harness and model overrides

> **Audience: Users**

Put `stage_overrides` in the active `~/.hpilot/config.yaml` or workspace-local `.hpilot/config.yaml`. Use it to choose who does a stage without changing the project’s shared workflow.

## Change a single stage

```yaml
harness: claude
model_effort: medium
stage_overrides:
  Implement:
    harness: codex
    effort: high
```

Stages normally use Claude with medium effort in this example. Implement uses Codex with high effort. The harness’s default model applies unless you set `model`. Stage names must match `hpilot.yaml` exactly, including capitalization and spaces. `hpilot use` changes the default harness and retains the overrides.

## Change later visits

A review can use a different model or effort after it has seen the work several times. The following entry uses Codex for every visit to Review Code.

```yaml
stage_overrides:
  Review Code:
    harness: codex
    effort: medium
    iterations:
      2:
        effort: high
      4:
        goal: true
```

| Visit | Effective settings for Review Code |
| --- | --- |
| 1 | Codex, medium effort, ordinary turn |
| 2–3 | Codex, high effort, ordinary turn |
| 4 onward | Codex, high effort, native persisted goal |

At each visit, the runner applies every threshold up to that visit in ascending order. Each entry changes only the fields it supplies. A threshold at `1` can change the first visit. A retry stays on its current visit. Set `goal: false` explicitly to turn off a previously enabled goal.

## Allowed values

- An override may set any subset of `harness`, `model`, `effort`, and `goal`. Use `{}` for an empty entry. `iterations` keys must be unquoted, positive decimal YAML integers such as `2`. Keys like `"2"`, `02`, and `0` are rejected.
- Model identifiers retain their case. Harness and effort names are normalized to lowercase. A missing effort inherits `model_effort` if configured. With no effective model or effort the harness uses its own default.
- Claude and Codex pass effort to the selected model. OpenCode expects an advertised variant of the provider/model, and Antigravity expects a choice offered by the selected model. Cursor has no effort setting. An inherited global effort also conflicts with Cursor. [Harness setup](../index.md#choose-a-harness)
- `goal` takes a YAML boolean. An effective `true` needs Codex with native goal support. If a later threshold switches away from Codex, disable the goal in that entry. Commands skip harness settings. [Codex goal setup](../harnesses/codex.md#native-persisted-goals)

## When settings take effect

```mermaid
flowchart LR
    V[Enter stage or retry] --> L[Read active settings] --> B[Apply stage override]
    B --> T[Apply thresholds through this visit] --> S[Run with resolved settings]
```

Standalone and daemon runs reload the active settings file before every attempt. A change during an attempt takes effect on the next one. A change of harness, model, effort, or goal mode starts a fresh session on retry. An unchanged effective runtime can reuse the previous session. An explicit `--start-from` begins at visit 1 unless `--resume` restores a saved visit. [Restart at a stage](../operations/run-a-pipeline.md#restart-at-a-stage)

Startup checks the stage’s base settings and each distinct threshold combination, including thresholds above its visit limit. An invalid reload fails before cleanup, hooks, or the executor. At stage start, the terminal reports the active harness, model, effort, goal mode, source (`workspace-local` or `home`), and applicable threshold. The run log and `stage_start` event include `runtime_iteration_threshold` when one applies.

## Older settings files

Move `agent_tool` or `agent` to `harness`. Move entries from `stage_agents` and top-level `stage_models` to `stage_overrides.<stage>.harness` and `.model`. The loader warns about these legacy keys and rejects conflicting definitions. The older nested `llm.stage_models` is ignored. Saving with `hpilot use` writes the canonical form and preserves iteration schedules.
