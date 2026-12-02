# Run your first pipeline

> **Audience: Users**

By the end of this guide, you’ll have a plan you can read before the harness starts changing your application. You’ll need Python 3.11 or newer, `uv`, Git, and a coding harness you can already use. To try a pipeline without a model account, follow the [mock harness walkthrough](harnesses/mock.md).

## Install the CLI

```bash
uv tool install hpilot
hpilot --version
```

If you’re moving a project from Cybervisor, preview the import before running `hpilot init`. [Import from Cybervisor](updating.md#import-from-cybervisor)

## Create the pipeline

Open a terminal in a Git project you can experiment with. Run the following there.

```bash
hpilot init
hpilot validate
```

Open the new `hpilot.yaml`. Its `stages` list describes what each stage will do and which files each stage can clean up. The simple template starts at Plan and ends at Commit. Review stages can send work back for another pass.

```mermaid
flowchart LR
    P[Plan] --> RP[Review Plan] --> I[Implement] --> RC[Review Code] --> RD[Review Docs] --> V[Verify] --> C[Commit]
```

`hpilot init` keeps an existing `hpilot.yaml`. Use `hpilot init --template speckit` when you want the Spec Kit workflow.

## Choose your coding harness

This example uses a Claude Code installation that is already signed in. The `use` command saves your choice in an existing project-level `.hpilot/config.yaml`, or in `~/.hpilot/config.yaml` if the project has no settings file.

```bash
claude --version
hpilot use claude
```

You can also use another coding harness. [Codex](harnesses/codex.md) · [OpenCode](harnesses/opencode.md) · [Cursor](harnesses/cursor.md) · [Antigravity](harnesses/antigravity.md)

A **contract** defines the outcomes a stage can report. Each harness stage in the simple template writes its outcome to a YAML file that Harness Pilot checks locally, so signing in to the harness is enough for this run. If you later add a harness stage without a contract, configure the separate verifier. [Verifier settings](configuration.md#verifier)

## Run just the plan

Give the harness one concrete change to plan. The boundary `--end-after Plan` lets the Plan stage finish and stops the pipeline before Review Plan.

```bash
hpilot run "Add a word counter to the text editor" --end-after Plan
```

Stage progress appears in the terminal. After a successful run, open the files in `.hpilot/artifacts/`.

| File | What to look for |
| --- | --- |
| `spec.md` | Who needs the feature and how to tell it works |
| `plan.md` | The proposed changes and their order |
| `tasks.md` | The work the implementation stage should complete |
| `verify.md` | The checks to run against the finished feature |

You can also read `.hpilot/contracts/artifacts/Plan.yaml`. A successful Plan in this template records `Status: PLAN_READY`.

## Continue from the plan

To review your plan and carry out the remaining stages, start at Review Plan in the same project with the same request.

```bash
hpilot run "Add a word counter to the text editor" --start-from "Review Plan"
```

A full run can edit the project and create local Git commits in the Commit stage. To inspect the changes before that stage, add `--end-before Commit` to the command. For an interrupted stage or a run that fails a check, see [Run a pipeline](operations/run-a-pipeline.md) or [Troubleshooting](troubleshooting/index.md).
