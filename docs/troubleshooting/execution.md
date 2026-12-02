# Pipeline failures

> **Audience: Users**

Use the failing stage name to find its transcript under `.hpilot/logs/stages/`. Check `.hpilot/logs/evaluation-events.jsonl` for a contract or verifier decision. Save the relevant log before starting another run. [Read the run logs](../operations/run-a-pipeline.md#read-the-run-logs)

## A task is already running in this directory

Run `hpilot status` in the workspace. If it lists a daemon task, `hpilot attach TASK_ID` shows its progress and `hpilot cancel TASK_ID` asks its daemon to stop it. For a standalone run, use the terminal or execution handle that started it. Start the next run after the active one exits. The CLI checks stale instance ownership on startup.

## The harness exits before producing a reply

Read the preflight message and run `hpilot doctor`. Check the effective harness on the stage-start line. An override can choose a different tool from the default for this project. Verify its CLI or SDK, sign-in, and model access. [Harness setup](../index.md#choose-a-harness)

A tool call can appear with just a title if the harness supplied no arguments. The raw stage log shows what the harness actually reported. If the run was interrupted, its final reply or tool result may be incomplete.

## Harness configuration is rejected on the first attempt

A deterministic rejection ends the stage immediately. Look for the harness’s diagnosis, the stage name, and any iteration threshold. Check the active settings file for incompatible combinations, including inherited effort for Cursor, an unadvertised OpenCode variant, or `goal: true` on a harness other than Codex. Fix the setting and rerun the stage. [Harness and model overrides](../pipelines/runtime-overrides.md)

## A protected file changed

Check `read_only_paths` on this stage. Claude, Codex, Cursor, and Antigravity detect changes to matching Git-visible files and leave the changes in the working tree. Review the diff and correct the file or the stage’s scope. Git-ignored paths fall outside that check. OpenCode applies its native permission rules before supported writes. [Protect files](../pipelines/stages.md#protect-files)

## A retry starts fresh

Look for the continuation reason. A fresh retry is expected if the harness cannot reopen a session, the failed attempt captured no ID, or a settings change selected a different harness, model, effort, or goal mode. OpenCode can restart its server and reopen persisted state. Antigravity can fall back to a fresh session after a confirmed missing conversation.

For an interrupted run, use `--start-from` together with `--resume` to request the saved session. `--start-from` on its own begins a fresh session. `--resume` on its own is rejected.

```bash
hpilot run "Add a word counter" --start-from Implement --resume
```

Use the same workspace and harness home as before. Check `.hpilot/latest-session.json` for the stage, session ID, harness, runtime, and visit. `Last session not reusable` includes the failed match. During the initial resumed visit a fallback keeps the original pointer, so you can correct the mismatch and try again. [Restart at a stage](../operations/run-a-pipeline.md#restart-at-a-stage)

## A contract requests another correction

Read the correction and its artifact path. Check capitalized `Status`, the exact status name, the fields required by that route, and any `Completed Tasks` list. Remove unintended fields. A missing or invalid artifact can block a stage even after the harness reports that its own work is complete, including a completed Codex goal. Preview the required shape with `hpilot validate --show-guidance`. [Contracts and routing](../pipelines/contracts.md)

## A prompt is missing context keys

Check the placeholder named in the error. `{objective}` comes from the request supplied to `run` or `submit`. Routed fields become available after the producing stage succeeds on a route that injects them. Starting midway through a pipeline can skip that producer. Write literal braces as doubled braces in prompt or command templates. [Write a pipeline](../pipeline-authoring.md)

## The verifier keeps blocking a stage

Check the reason and the last reply in the evaluation log. Confirm that the stage produced its requested output, that the reply explains the completed work, and that `hpilot doctor` can reach the configured verifier. For a stage with a contract, correct the local YAML result. [Verifier settings](../configuration.md#verifier)

## Validation reports an invalid route

Stage names and destinations are case-sensitive. A stage with a contract needs `contract.routes`, with any `next_stage` inside its route. Give each injected field an example and cap a direct self-loop with `max_iterations`. Command stages cannot occur anywhere in a cycle. Run `hpilot validate --show-guidance` once the definitions agree.

## OpenCode stops during setup or a quiet turn

Check provider sign-in, the advertised model and variant, and `uvx` availability. An `idle_timeout_failed` event indicates a turn that exceeded the inactivity deadline. Recoverable observation interruptions can reconnect to the admitted turn. See the harness guide for startup allowances, the idle window, and the associated diagnostics. [OpenCode recovery](../harnesses/opencode.md#execution-progress-and-recovery)

## Output has broken characters

Check that your terminal and the harness process use a UTF-8 locale. Compare the terminal text with the saved stage log to see where the characters first changed.
