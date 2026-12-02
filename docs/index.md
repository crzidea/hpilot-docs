# Harness Pilot documentation

> **Audience: Users and contributors**

Harness Pilot runs a pipeline in your project. A **stage** is one job, such as writing a plan, reviewing a change, or running tests. A **harness** is the coding tool that follows a stage’s prompt. The pipeline checks each result before choosing the next stage.

**New here?** Install the CLI, run the Plan stage, and open the plan it wrote. If you want to try the mechanics without a model account, use the mock harness. [Run your first pipeline](getting-started.md) · [Try the mock harness](harnesses/mock.md)

From a terminal, use `hpilot docs index` to read this guide with your installed version. Open a topic by name, for example `hpilot docs contracts`.

## Work on a pipeline

| I want to… | Guide |
| --- | --- |
| Write the stages and try them in a small project | [Write a pipeline](pipeline-authoring.md) |
| Look up a stage field, protect files, or keep an artifact | [Stage settings](pipelines/stages.md) |
| Send review findings to the next stage or repeat a review | [Contracts and routing](pipelines/contracts.md) |
| Run a test command or a script before each attempt | [Commands and hooks](pipelines/commands-and-hooks.md) |
| Set credentials, choose a settings file, or configure the verifier | [Configuration](configuration.md) |
| Change the harness or model on later visits to a stage | [Harness and model overrides](pipelines/runtime-overrides.md) |

## Run and inspect work

| I want to… | Guide |
| --- | --- |
| Stop at a stage, resume work, or read a log | [Run a pipeline](operations/run-a-pipeline.md) |
| Submit, follow, or cancel a task from another terminal | [Use the workspace daemon](operations/daemon.md) |
| Process a directory of Markdown plans in order | [Submit a batch](operations/batch-submission.md) |
| See time and token usage for earlier runs | [Read usage history](operations/usage.md) |
| Connect an MCP client to a project | [Connect a workspace over MCP](operations/workspace-mcp.md) |
| Set up Bash completion or upgrade the CLI | [Shell completion](operations/shell-completion.md) · [Updating Harness Pilot](updating.md) |
| Diagnose an error during setup or a run | [Troubleshooting](troubleshooting/index.md) |

## Choose a harness

| Harness | What you need |
| --- | --- |
| [Claude Code](harnesses/claude.md) | The `claude` CLI and the credentials you normally use with Claude Code |
| [Codex](harnesses/codex.md) | The `codex` CLI and a signed-in Codex environment |
| [OpenCode](harnesses/opencode.md) | An OpenCode V2 CLI, a configured provider, and `uvx` |
| [Cursor](harnesses/cursor.md) | A supported Cursor SDK platform and a Cursor API key in the active Harness Pilot settings file |
| [Antigravity](harnesses/antigravity.md) | The `agy` CLI with ACP support and an Antigravity login |
| [Mock](harnesses/mock.md) | A small test pipeline. The built-in mock supplies a fixed reply. |

## Contribute

Set up a checkout, run the tests, and find the code that owns a feature. The contributor guide also links to the WebSocket protocol, adapter authoring instructions, and dated verification reports. [Contribute to Harness Pilot](contributing/index.md)
