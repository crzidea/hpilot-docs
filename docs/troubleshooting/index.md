# Troubleshooting

> **Audience: Users**

Start with the symptom you can see. For a failed run, capture the last stage name and its message before starting another run, which replaces the run logs.

| Symptom | Where to look |
| --- | --- |
| The shell cannot find `hpilot`, credentials are missing, or `doctor` reports a problem | [Installation and sign-in](installation.md) |
| A stage fails, retries keep starting fresh, a contract is rejected, or `validate` finds an invalid route | [Pipeline failures](execution.md) |
| `status` cannot reach the daemon, a connection drops, or a batch leaves plans pending | [Daemon and batch problems](daemon.md) |
| An MCP client cannot connect, get a token, or read a file | [Diagnose an MCP connection](../operations/workspace-mcp.md#diagnose-a-connection) |
| One coding tool fails to launch or resume a session | [Find your harness](../index.md#choose-a-harness) |

Use `hpilot validate --show-guidance` to inspect a pipeline before running it. Use `hpilot doctor` for harness and verifier readiness. To find the result, retries, and tool output for a completed attempt, see [Read the run logs](../operations/run-a-pipeline.md#read-the-run-logs).
