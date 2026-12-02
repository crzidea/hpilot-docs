# Claude Code

> **Audience: Users**

Use Claude Code as the coding harness when you want stages to run with your usual Claude login and project settings. Harness Pilot includes the Claude Agent SDK and uses the standalone `claude` command installed on your machine.

## Set up

Run these from the account that normally uses Claude Code.

```bash
claude --version
hpilot use claude
hpilot doctor
```

`doctor` checks that the SDK and CLI are available. Claude checks authentication when a stage starts. If that fails, sign in through Claude Code or configure the provider credentials you normally use. Claude reads its normal user, project, and local settings. Verifier credentials for stages without contracts belong in Harness Pilot’s `llm` settings. [Configuration](../configuration.md#verifier)

## During a stage

Claude runs unattended. Harness Pilot requests autonomous permissions and disables interactive questions and plan-mode prompts for the run. Use the account that owns the project. Claude Code can refuse autonomous permissions when run as root.

Choose the model or effort under the stage’s runtime override. An omitted setting keeps Claude’s default. A configuration rejected by the SDK ends the stage with its diagnosis. Git-backed protection reports changes to matching `read_only_paths` and leaves them available for inspection. [Harness and model overrides](../pipelines/runtime-overrides.md) · [Protect files](../pipelines/stages.md#protect-files)

The terminal shows visible output as `reply:`, summarized thinking as `thinking:` when supplied, and tool activity as `tool call:`. A contract or verifier correction can continue in the same live session while the stage has attempts left. Cancelling a daemon task interrupts the active Claude turn.

## Reopen a conversation

Run `claude --resume` in the stage workspace. Use Ctrl+A to include other projects. If the picker omits the session, read its ID from `.hpilot/latest-session.json` and open it directly with `claude --resume <session-id>`. To resume the stage under Harness Pilot’s routing and checks, use `hpilot run` with `--start-from` and `--resume`. [Restart at a stage](../operations/run-a-pipeline.md#restart-at-a-stage)
