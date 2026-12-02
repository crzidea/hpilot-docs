# Configuration

> **Audience: Users**

Harness Pilot reads a project’s workflow and your runtime settings from different files. If a setting seems to have no effect, first check which file you edited.

| File | What belongs here | When Harness Pilot reads it |
| --- | --- | --- |
| `hpilot.yaml` in the project | Stage order, prompts, routes, artifact rules, skills, and project hooks | At the start of a task. Use `--config PATH` to select another pipeline. |
| `~/.hpilot/config.yaml` | Your default harness, credentials, stage overrides, server settings, hooks, and usage preferences | By default, including before each stage attempt for settings that can change mid-run |
| `.hpilot/config.yaml` in the workspace | A complete set of runtime settings for this workspace | When present, this file replaces the home settings for the project. The MCP client credentials always come from the home file. |

For daemon tasks the workspace settings belong to the submitted working directory. Creating, editing, or removing the local file takes effect at the next stage attempt. The running task keeps its stage list, and a running daemon keeps its listening address. [Harness and model overrides](pipelines/runtime-overrides.md#when-settings-take-effect)

## Select a harness

```bash
hpilot use claude
```

Choose `claude`, `codex`, `opencode`, `cursor`, `antigravity`, or `mock`. The command updates `harness` in the active settings file and preserves your other settings. Harness Pilot creates private settings files with owner-only permissions. See the [harness setup guides](index.md#choose-a-harness) for sign-in and prerequisites.

Here is an example of a settings file for someone who usually runs Claude and wants Codex for the Implement stage.

```yaml
harness: claude
stage_overrides:
  Implement:
    harness: codex
```

## Verifier

A **verifier** is the model that judges the final reply when a harness stage has no contract. It needs an OpenAI-compatible endpoint and a key for that endpoint. Add the following block to the active settings file and substitute values from your provider.

```yaml
llm:
  base_url: https://api.openai.com/v1
  model: your-verifier-model
  api_key: your-verifier-key
```

| Stage or operation | How Harness Pilot checks it | Verifier key |
| --- | --- | --- |
| Harness stage with a contract | Validates the stage’s YAML result locally | Unnecessary |
| Production harness stage without a contract | Asks the configured model to evaluate the reply | Required |
| Shell command stage | Checks its exit status | Unnecessary |
| Start the workspace daemon | Checks task requirements when a task arrives | Unnecessary for startup |

The requirement applies to the stages selected for this run. Harness credentials are separate. For example, Cursor reads `harnesses.cursor.api_key` even when every stage has a contract. Use `hpilot doctor` to check the harness and probe the verifier. Doctor reports verifier readiness separately, including when you only intend to run contract stages.

An optional `verifier: {}` in `hpilot.yaml` declares the pipeline verifier. Its endpoint, key, and model belong under `llm` in the active runtime settings file.

## Server settings

The daemon listens on one endpoint. The default is a private Unix socket in the workspace. Use a `server` block to change the transport or event retention.

| Field under `server` | Default | Meaning |
| --- | --- | --- |
| `transport` | `unix` | Set `tcp` to select a TCP listener. |
| `socket` | `.hpilot/run/daemon.sock` | Relative paths resolve from the daemon workspace. |
| `host`, `port` | `127.0.0.1`, `8765` | TCP bind or connection address. Use an integer for the port. |
| `reconnect_ttl_seconds` | `300.0` | How long inactive completed tasks are available for replay, in seconds. |
| `max_event_buffer` | `1000` | Maximum buffered events per task. The oldest events are evicted first. |

Endpoint flags override the saved settings. The optional MCP HTTP listener has its own flags and OAuth credentials. [Daemon endpoints](operations/daemon.md#select-an-endpoint) · [Workspace MCP setup](operations/workspace-mcp.md)

## Usage reporting

Harness Pilot records task and stage history locally by default. Set `usage_recording.enabled: false` to stop recording new rows. Existing rows remain available to `hpilot usage`. [Read usage history](operations/usage.md)

To send one record per finalized stage attempt to Elasticsearch, add this optional block. Remote reporting is off by default.

```yaml
usage_reporting:
  enabled: true
  endpoint: https://elasticsearch.example.com
  api_key: your-reporting-key
  index: hpilot-usage
  user: alice
```

`index` defaults to `hpilot-usage` and `user` defaults to the local account name. Reports include the workspace, effective harness and model, status, duration, and available token counts. A delivery failure produces a warning and the pipeline continues.

## Project settings

Start with `hpilot init` to create the simple template, or `hpilot init --template speckit` for the Spec Kit template. An existing pipeline file with an empty or omitted `stages` list uses five built-in stages in order: Spec, Review Spec, Implement, Review Code, and Verify.

| Key in `hpilot.yaml` | Purpose |
| --- | --- |
| `stages` | Define jobs and their order. [Stage settings](pipelines/stages.md) |
| `instructions`, `disabled_skills` | Give all harness stages shared instructions or temporarily disable project skills. [Pipeline instructions](pipelines/stages.md#pipeline-instructions) |
| `hooks` | Run trusted commands before or after each attempt. The same key in your runtime settings supplies your defaults. [Commands and hooks](pipelines/commands-and-hooks.md) |
| `verifier` | Optional empty mapping. Supply credentials in your runtime settings. |

Run `hpilot validate` after editing the workflow. Add `--show-guidance` to see the instructions the harness will receive for each contract. Validation exits with status `0` on success or `2` for an invalid configuration.
