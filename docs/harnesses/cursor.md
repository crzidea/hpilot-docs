# Cursor

> **Audience: Users**

The Cursor harness uses the Cursor SDK included with Harness Pilot. Its supported platform wheels include the bridge needed to run it. You need a Cursor API key.

## Set up

Add the following to your active settings file. If the project has `.hpilot/config.yaml`, edit that file. Otherwise edit `~/.hpilot/config.yaml`.

```yaml
harness: cursor
harnesses:
  cursor:
    api_key: your-cursor-api-key
```

Run `hpilot doctor` to check the SDK and key. Cursor reads `harnesses.cursor.api_key` from this file. A Cursor CLI login or `CURSOR_API_KEY` in the shell cannot supply this credential. For a stage without a contract, set the verifier’s separate `llm` credentials as well. [Configuration](../configuration.md#verifier)

## Model and effort

Cursor defaults to `composer-2.5` unless you set a stage model. Cursor has no effort channel. Remove explicit effort for stages that resolve to Cursor, including an inherited `model_effort`. [Harness and model overrides](../pipelines/runtime-overrides.md)

## Sessions and output

Cursor can address a contract or verifier correction within the live session. Each completed turn uses a slot in the stage’s attempt budget. A new attempt, including an explicit Harness Pilot `--resume`, starts a fresh Cursor session.

The terminal shows replies, thinking when provided, tool activity, and nested task results when Cursor supplies them. Missing tool arguments can produce a label-only line. The session identifier is available in `.hpilot/latest-session.json` when captured. An authenticated `cursor-agent --resume <session-id>` can open a stored session even when `cursor-agent ls` omits it. [Native session verification](../contributing/native-sessions.md)

## Troubleshooting

- **SDK missing or bridge launch fails.** Check that the Harness Pilot installation has a supported `cursor-sdk` platform wheel. The wheel bundles its bridge. Reinstall or upgrade Harness Pilot in the environment that runs the CLI.
- **The key is missing.** Check which settings file the stage loaded. A workspace-local file replaces the home file, including its key.
- **A protected file changed.** Cursor checks Git-visible files after the turn. The stage fails and the changes remain available for inspection. [Protect files](../pipelines/stages.md#protect-files)
- **A run ends with a Cursor error.** Check the run ID, account usage, and model access. If the service suggests “Auto”, choose an exact model ID available to the SDK. The stage log keeps the last reported token snapshot. Missing usage values stay unknown in the local report. [Run logs](../operations/run-a-pipeline.md#read-the-run-logs)
