# Stage settings

> **Audience: Users**

Define stages under the top-level `stages` list in `hpilot.yaml`. A stage runs a coding harness by default. Give it a `command` to run a shell job instead.

| Stage field | Applies to | What it controls |
| --- | --- | --- |
| `name` | Both | Unique, case-sensitive stage name. Spaces are allowed. Names are used in log and artifact paths, so `.`, `..`, path separators, and control characters are invalid. |
| `prompt` | Harness | Instructions for this stage. The default prompt uses the stage name and task objective. `prompt_template` is an alias. Choose one spelling. |
| `command` | Command | Nonempty shell command to run from the workspace. [Command stages](commands-and-hooks.md#command-stages) |
| `next_stage` | Both, without a contract | Stage to enter after success. Omit to advance in list order. |
| `contract` | Harness | Defines the allowed outcomes, fields, and required tasks for the stage’s YAML result. Each outcome selects a route. [Contracts and routing](contracts.md) |
| `max_retries` | Both | Total attempt budget for one visit, including the first attempt. Defaults to `3`. |
| `max_iterations`, `max_iterations_next_stage`, `reset_iterations` | Harness | Count successful route-backs separately from failed attempts and choose how to leave a loop. |
| `cleanup`, `backup_artifacts` | Both | Clear declared paths before the attempt or copy files after success. |
| `keep_artifacts`, `read_only_paths` | Harness | Require paths to exist or protect matching files during the stage. |

Harness, model, effort, and goal overrides for a stage belong in your active runtime settings. [Harness and model overrides](runtime-overrides.md)

## Visits and retries

A **visit** begins when routing enters a stage. A **retry** gives that same visit another chance after failure. For example, if Review fails once and then passes, it has used two attempts on visit 1. If a later stage sends work back to Review, that starts visit 2.

- `max_retries` counts each command launch, each completed harness turn (including repair turns), and a launch that fails before completing a turn. A deterministic harness configuration rejection ends the stage immediately. Codex handles some temporary provider failures inside the active attempt. [Codex retries](../harnesses/codex.md#resume-and-retries)
- `max_iterations` counts visits. Zero, the default, disables the cap. At the limiting successful completion, `max_iterations_next_stage` takes over. If omitted, the runner advances to the next stage in list order, or finishes at the end of the list. An unsuccessful attempt still follows its retry budget.
- A forced route skips the normal route’s injections and iteration resets. A selected contract route can set `ignore_max_iterations: true` to keep its destination and injections at the limit. Such a route must exit the current stage. [Review loops](contracts.md#review-loops)
- `reset_iterations` names other stages whose visit counters return to zero after normal success. Each name must match an existing stage. Duplicates are counted once. The next visit to a reset stage is visit 1.

## Artifacts and cleanup

| Field | When it runs | Effect |
| --- | --- | --- |
| `cleanup` | Before the before-stage hook on every attempt, after input renders | Removes a listed file or symlink, or empties a listed directory. A missing path is skipped. A deletion failure fails the attempt. |
| `keep_artifacts` | During harness-stage evaluation | Each listed path must exist inside the workspace. A directory can satisfy the check. The harness receives a correction if a required path is missing. |
| `backup_artifacts` | After success | Copies listed files into `.hpilot/backups/<stage>/<timestamp>/`. Missing or escaping sources are skipped with a diagnostic. |

Use paths relative to the task workspace. Pick individual outputs for cleanup so later stages can still read their inputs. A backup is a copy of the output. A preservation check verifies existence only.

```yaml
stages:
  - name: Write report
    prompt: Read the project README and write a summary in report.md.
    cleanup: [report.md]
    keep_artifacts: [report.md]
    backup_artifacts: [report.md]
```

## Protect files

Use `read_only_paths` on stages that should leave particular files alone. Patterns are relative to the workspace. `*` matches within one path segment and `**` spans zero or more segments. Absolute paths and `..` are rejected.

```yaml
stages:
  - name: Plan
    prompt: Write a plan for {objective}.
    read_only_paths:
      - "src/**"
      - "tests/**"
      - pyproject.toml
```

Harness Pilot lists the patterns in the prompt. Claude, Codex, Cursor, and Antigravity check Git-visible files for changes. A detected change fails the attempt and stays in the working tree for inspection. The check covers tracked files, untracked non-ignored files, and discoverable nested repositories. An ignored or uncovered prefix produces a warning. OpenCode uses native permissions and checks supported MCP write requests against the target path. [OpenCode permissions](../harnesses/opencode.md#unattended-permissions-and-tools)

## Pipeline instructions

Set the top-level `instructions` string once for a rule every harness stage needs.

```yaml
instructions: Keep user-facing text in English.
stages:
  - name: Draft
    prompt: Write a short release note for {objective}.
```

The runner prepends shared instructions, renders the stage prompt, then adds routed messages, protected paths, retry feedback, and contract guidance when applicable. Empty instructions add nothing. They guide the model’s behavior. Shell stages execute their configured command separately. `hpilot validate --show-guidance` displays the effective shared instructions and contract guidance.

## Project skills

Use `disabled_skills` at the top level of `hpilot.yaml` to suspend specific project-local skills during a run. Use exact skill directory names. Each name must be a single path component.

```yaml
disabled_skills:
  - brainstorming
  - speckit-specify
```

Harness Pilot first restores any skills left by an earlier interrupted run. For Claude it moves matching entries from `.claude/skills/`, and for Codex from `.agents/skills/`, to `.hpilot/backups/skills/<harness>/`. It restores them when the pipeline finishes or is interrupted. After a crash, run `hpilot restore-skills` from the workspace to recover them immediately. The other harnesses have no project skill directory managed by this feature.
