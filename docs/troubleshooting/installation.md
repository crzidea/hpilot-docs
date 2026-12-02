# Installation and sign-in

> **Audience: Users**

## The shell cannot find hpilot

Check where `uv` puts its tool executables, then check whether that directory is on your shell’s `PATH`.

```bash
uv tool dir --bin
uv tool list
```

If Harness Pilot is missing, install it with `uv tool install hpilot`. Use `uv tool update-shell` if the tool directory is missing from `PATH`. Open a new terminal and run `hpilot --version`.

## Doctor reports a blocked verifier

Check the active settings file. A workspace-local `.hpilot/config.yaml` replaces `~/.hpilot/config.yaml`. Add `llm.api_key`, the endpoint’s `llm.base_url`, and a supported `llm.model` in that file. Edit the existing file so other settings are preserved. [Verifier settings](../configuration.md#verifier)

A stage with a contract checks its result locally. If every selected stage has a contract or runs a command, you can run that workflow with no verifier key. `doctor` still reports the verifier’s readiness separately.

## Doctor reports that the verifier needs attention

Read the status and remediation in the message. An unauthorized response points to an invalid or expired key. A forbidden response can mean the account lacks access to the selected model. For a timeout or endpoint error, check the configured base URL and whether the service is reachable from the machine running Harness Pilot.

## The coding harness cannot start or sign in

Look for the `Doctor: harness` line. The login or key for the coding harness is separate from the verifier configuration. Use the setup guide for the harness named in the error. [Choose a harness](../index.md#choose-a-harness)

For Cursor, a normal supported installation includes the SDK and bridge. If the key is missing, set `harnesses.cursor.api_key` in the active settings file. For Claude, Codex, OpenCode, or Antigravity, check that the required CLI is available to the process that runs the pipeline.

## Usage reporting emits a warning

A failed Elasticsearch request produces a warning and the stage continues. Check `usage_reporting.endpoint`, the target index, and the key’s permission to write to it. The optional remote reporter and the local usage database operate independently. [Usage reporting](../configuration.md#usage-reporting)
