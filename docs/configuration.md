---
title: Configuration Reference
---

# Configuration Reference

> **Audience: Users** — Pipeline operators and configuration authors.

`cybervisor` is configured with a `cybervisor.yaml` file. Global harness, verifier, and lifecycle-hook defaults reside in `~/.cybervisor/config.yaml`.

## Global Flags

| Flag | Description |
|------|-------------|
| `--quiet` | Suppress non-error stderr output for all commands |
| `--help` | Show help message and exit |

## Global Configuration (`~/.cybervisor/config.yaml`)

The global config file is created with `0o600` permissions (owner read/write only) to protect API keys and other sensitive credentials from being world-readable.

Manage the default harness in the active global config with `cybervisor use <harness>`. Supported: `claude`, `codex`, `opencode`, `cursor`, `antigravity`, and `mock`. When a workspace-local config exists, the command updates that file rather than the home config.

The `llm` section is optional for configuration loading and daemon startup, so `cybervisor serve` can remain available without verifier credentials. A submitted or standalone task whose effective slice contains a non-contract agent stage fails task preflight when `llm.api_key` is absent; this task failure does not stop the daemon. Contract-enabled agent stages validate their result artifacts locally, and command stages use their exit status, so contract-only and command-only slices do not require `llm`. The selected harness may still require its own credentials independent of this setting.

## Stage executors

Use `prompt` as the preferred spelling for an harness-backed stage. The legacy `prompt_template` spelling remains supported and resolves to the same prompt. Do not define both keys, including null-valued combinations.

Stage names may contain normal text and spaces. They must not be `.` or `..` and must not contain path separators or control characters because Cybervisor uses them in generated artifact, backup, prompt, and log paths.

Use `command` for a non-empty trusted shell string. A command stage cannot also define agent-only prompt, contract, iteration, artifact-hook, or read-only fields. It may define `max_retries`, `next_stage`, `cleanup`, and `backup_artifacts`. A `next_stage` route must not create a direct or indirect routing cycle that includes a command stage because command stages cannot declare an iteration limit.

Command-only effective slices are promptless and do not resolve or construct a default coding harness. They need no harness executable. Mixed pipelines keep normal harness selection for their agent stages.

## Pipeline lifecycle hooks

The plural `hooks` mapping accepts `before_stage` and `after_stage` in both the active global configuration and root of `cybervisor.yaml`. Global hooks are user-level defaults. Pipeline values retain whether each phase was omitted, set to a command, or explicitly set to `null`.

```yaml
# ~/.cybervisor/config.yaml or .cybervisor/config.yaml
hooks:
  before_stage: scripts/user-stage-start.sh
  after_stage: scripts/user-stage-finish.sh
```

```yaml
# cybervisor.yaml
hooks:
  before_stage: scripts/project-stage-start.sh
  after_stage: null
```

Resolution is independent for each phase:

| Pipeline phase | Effective command |
| --- | --- |
| Omitted | Global command, when configured |
| Non-empty string | Pipeline command replaces the global command |
| Explicit `null` | Disabled, even when globally configured |

An omitted, empty, or whole-mapping `null` pipeline `hooks` section configures no overrides and therefore inherits available global defaults. The same shapes in global configuration supply no defaults. Commands never chain: at most one command runs for each phase.

At either surface, `hooks` must be a mapping or `null`, keys must be strings, and the only supported fields are `before_stage` and `after_stage`. Phase values must be non-empty strings or `null`; whitespace-only strings and other types are rejected. Command text is passed unchanged to the shell, so braces and text that resembles a placeholder remain literal.

Global serialization emits `hooks` only when at least one command is present and omits absent phases. Running `cybervisor use <harness>` preserves these commands unchanged. Do not place lifecycle fields on an individual stage. The root `verifier` mapping remains separate from plural lifecycle `hooks`.

## Verifier configuration

Use `verifier: {}` in `cybervisor.yaml` when explicitly documenting model-assisted post-run verification for the pipeline. Credentials and endpoint settings remain in `~/.cybervisor/config.yaml` under `llm`; placing `api_endpoint`, `api_key`, or `model` inside `verifier` is rejected. If `llm.api_key` is omitted, a task with an effective non-contract agent stage fails preflight while `cybervisor serve` continues running.

```yaml
verifier: {}
```

The former singular `hook:` key has been removed. Rename it to `verifier:`. Plural `hooks:` remains the lifecycle-command feature documented above.

Cybervisor adds these variables to both hook phases:

- `CYBERVISOR_HOOK_PHASE`, `CYBERVISOR_STAGE_NAME`, and `CYBERVISOR_STAGE_EXECUTOR`
- `CYBERVISOR_STAGE_ATTEMPT`, `CYBERVISOR_STAGE_MAX_RETRIES`, `CYBERVISOR_STAGE_ITERATION`, and `CYBERVISOR_STAGE_MAX_ITERATIONS`
- `CYBERVISOR_STAGE_SUCCESS`, `CYBERVISOR_STAGE_EXIT_CODE`, and `CYBERVISOR_STAGE_ERROR`
- `CYBERVISOR_WORKSPACE_ROOT` and `CYBERVISOR_OBJECTIVE`
- `CYBERVISOR_ROUTED_CONTEXT_JSON`

`CYBERVISOR_ROUTED_CONTEXT_JSON` is a JSON object. Its keys are routed context names and its values use Cybervisor's existing string representation. It is `{}` when no routed context is available. Before-stage result variables are empty. After-stage success is `true` or `false`; exit code and error remain empty when unavailable.

Hooks execute from the workspace once per attempt and routed visit. Retries increment `attempt` while retaining the visit's `iteration_count`. Cleanup runs before the before hook. The after hook runs after the final stage result but before backup, completion, context injection, or routing.

Pipeline lifecycle hooks execute trusted shell commands and inherit the user environment. Cybervisor's variables override inherited values with the same names. Hooks are not sandboxed and may repeat after failures. Keep them idempotent and put stage-selective behavior inside the script. See the [migration example](pipeline-authoring.md#migrating-placeholder-based-hooks) when updating a placeholder-based hook.

```yaml
harness: claude
llm:
  api_key: your-api-key
  base_url: https://api.openai.com/v1 # Optional
  model: gpt-4o                     # Optional
mcp:
  client_id: cybervisor-workspace            # Optional; required with client_secret when MCP is enabled
  client_secret: your-high-entropy-secret    # Optional; required with client_id when MCP is enabled
harnesses:
  cursor:
    api_key: your-cursor-api-key    # Required when Cursor is selected
server:
  transport: unix       # Default; use tcp only for an explicit TCP deployment
  socket: .cybervisor/run/daemon.sock  # Relative to the canonical daemon workspace
  host: 127.0.0.1       # Used only by TCP
  port: 8765             # Used only by TCP
  reconnect_ttl_seconds: 300.0   # How long completed/disconnected tasks are retained for resume
  max_event_buffer: 1000        # Maximum events buffered per task for replay
```

`harnesses` is the only credential-block key. If an existing config still has the legacy top-level `agents:` key, rename it to `harnesses:`; Cybervisor rejects the old key and reports both names so the migration is explicit.

### Server Settings

The `server` block controls the `cybervisor serve` daemon:

| Setting | Default | Purpose |
|---------|---------|---------|
| `transport` | `unix` | Select `unix` or `tcp`; saved host/port values alone do not opt into TCP |
| `socket` | `.cybervisor/run/daemon.sock` | Unix socket path; relative paths resolve against the canonical daemon workspace |
| `host` | `127.0.0.1` | TCP interface, used only when TCP is selected or a TCP CLI flag is supplied |
| `port` | `8765` | TCP port, used only when TCP is selected or a TCP CLI flag is supplied (must be an integer, not a string) |
| `reconnect_ttl_seconds` | `300.0` | Seconds a task is kept after the last activity before cleanup; also bounds how long a disconnected client can `resume` (must be a number, not a string) |
| `max_event_buffer` | `1000` | Maximum server events stored per task for `resume` replay; oldest events are evicted FIFO when the cap is hit (must be an integer, not a string) |

`--socket PATH` selects Unix and overrides configured transport/socket. Supplying `--host` or `--port` selects TCP and takes the omitted counterpart from configuration or `127.0.0.1:8765`; combining Unix and TCP flags is rejected. To preserve the former behavior, set `server.transport: tcp` or pass `cybervisor serve --host 127.0.0.1 --port 8765`.

The optional OAuth-protected workspace MCP listener is controlled by `serve` and `sandbox` command-line flags rather than the `server` configuration block. Its fixed confidential OAuth client comes from `mcp.client_id` and `mcp.client_secret` in `~/.cybervisor/config.yaml`. Unlike other active global settings, these values never come from workspace-local `.cybervisor/config.yaml`, environment variables, or command-line arguments, which keeps the command-execution credentials out of project configuration and process arguments. Remote deployments also set the canonical HTTPS resource and issuer origin with `--mcp-public-url`. See [OAuth-Protected Workspace MCP Server](/mcp-server.html) for OAuth discovery, automatic approval, proxy routing, and ChatGPT and Gemini Spark setup.

### Linux Filesystem Sandbox (`cybervisor sandbox`)

Launch the daemon with private Linux mount and PID namespaces, a PID-1 supervisor, and an OverlayFS copy-on-write root. The current workspace (must be an existing directory), local usage database, narrow native harness-state stores, and project-defined `sandbox.mounts` carve-outs persist; other writes are discarded at teardown. The supervisor, daemon, agents, and sandbox-local services share the mount/PID namespace and fresh `/proc`; the sandbox creates no network namespace, so localhost, outbound connections, and port conflicts use the host network unchanged. The invoking UID/GID, supplementary groups, and `HOME`/`USER`/`LOGNAME`/`SHELL`/`PATH` remain intact. This is not a security boundary and does not prevent reads, host networking, privileged `chroot` escape, kernel attacks, host IPC access, read confidentiality, resource exhaustion, or `sudo`/root usability. See [Linux Filesystem Sandbox](testing.md#linux-filesystem-sandbox-cybervisor-sandbox) for the full protection contract and lifecycle.

Declare stable persistent carve-outs in the workspace's tracked `cybervisor.yaml`:

```yaml
sandbox:
  mounts:
    - source: /srv/reference-data
      target: /reference
      mode: ro
    - source: ./fixtures
      target: /workspace-fixtures
      mode: ro
    - source: ~/.cache/my-tool
```

| Field | Required | Default | Behavior |
| --- | --- | --- | --- |
| `sandbox.mounts[].source` | Yes | None | Host file or directory; accepts an absolute path, a `~`-prefixed path, or a path relative to the directory containing `cybervisor.yaml` |
| `sandbox.mounts[].target` | No | Resolved absolute `source` | Absolute POSIX path exposed inside the sandbox |
| `sandbox.mounts[].mode` | No | `rw` | `rw` persists writes directly to the host source; `ro` blocks writes through this carve-out |

`cybervisor validate` checks the schema, absolute targets, modes, unknown keys, and duplicate normalized targets without requiring sources to exist. The `sandbox` block accepts only `mounts`, and each mount item accepts only `source`, `target`, and `mode`; any other key fails validation with a `sandbox.mounts[i].field` path. A missing `sandbox` block, an empty `mounts` list, or a missing `cybervisor.yaml` yields no configured mounts and behaves exactly as before.

Sandbox startup expands `~`, resolves relative sources against the directory containing `cybervisor.yaml` independent of the process working directory or invocation directory, follows the same `Path.expanduser()` and `Path.resolve()` normalization as the CLI so symlinked sources normalize identically, and then requires every source to exist before privileged setup and before instance state is committed. A missing source fails startup with an error naming both the configured `source` value and the resolved absolute host path. A source-only entry therefore exposes the resolved host path at that same absolute path in `rw` mode.

Configured mounts are the normal project-level approach. Repeatable `--mount HOST[:SANDBOX][:ro|rw]` values are ad-hoc overrides for one startup: a CLI entry replaces a configured entry with the same normalized target, new targets append, and the last repeated CLI entry for one target wins so exactly one mount operation is emitted per target. Exact targets owned by the sandbox—the workspace, automatic usage-database and harness-state paths, and the Docker socket target under `--docker`—are rejected rather than shadowed; nested targets remain valid. Targets that are ancestors or descendants of the private `/run/cybervisor/sandbox` supervisor runtime are also rejected after symlink resolution, so a source-only `/var/run` mount normalizes to `/run` and fails before privileged setup instead of replacing the sandbox's private runtime directory.

Mount configuration is captured when the sandbox starts. Editing `cybervisor.yaml` does not alter a running sandbox: stop and restart it to apply changes. `cybervisor sandbox exec` inherits the running mount plan and never reloads, adds, or changes mounts. Startup logging reports one merged effective persistent-path list. An unrelated invalid `stages`, `verifier`, or global-config section does not block sandbox startup; only an unreadable YAML root or an invalid `sandbox` block fails the start. An `rw` carve-out bypasses the disposable layer for that path, while `ro` is write protection only and does not make host data confidential or turn the sandbox into a security boundary.

```bash
cybervisor sandbox                                  # Foreground, workspace Unix socket
cybervisor sandbox --host 0.0.0.0 --port 9000
cybervisor sandbox --background
cybervisor sandbox --stop                          # Stop this workspace's background service
cybervisor sandbox --mount /alternate:/reference:ro # One-start override of sandbox.mounts target
cybervisor sandbox --docker                         # Opt-in host socket; can bypass write protection

cybervisor sandbox-service start web --cwd /workspace --env APP_ENV=test -- python -m http.server 8080
cybervisor sandbox-service status web
cybervisor sandbox-service restart web --timeout 5
cybervisor sandbox-service stop web
cybervisor sandbox-service list
```

The command is Linux-only and exits with an unsupported-platform error on other platforms with no container fallback or `--backend` flag; it requires `sudo`, validates OverlayFS, PID namespace support, scratch space, the selected endpoint, conditional TCP ports, and MCP config before privileged setup, keeps `--socket`, `--host`, `--port`, `--background`, `--stop`, `--mount`, `--docker`, and the MCP options, and describes repeatable `--mount` as ad-hoc persistent bind carve-outs (`HOST`, `HOST:SANDBOX`, or `HOST:SANDBOX:ro|rw` with bare forms defaulting to `rw` and each host path required to already exist), never as Docker volumes. `--image`, `--no-pull`, `--name`, and `--group-add` were removed and are rejected by the parser and absent from completions and help. `cybervisor sandbox exec [--workspace PATH] [--] <command> [args...]` attaches to the existing sandbox for the selected workspace, never creates or prunes state, shares the COW layer across concurrent execs, rejects startup-only `--mount`/`--docker`, requires a command argv, rejects use from inside the sandbox, and propagates child exit codes and terminal signals (each exec may prompt for `sudo` when credentials are not cached). `cybervisor sandbox prune [--workspace PATH]` garbage-collects stopped disposable state across every canonical instance for the invoking user by default and never resolves the current working directory implicitly; the optional workspace argument is only a filter, and every running sandbox is reported at `INFO` as `skipped-live` with its pid, left untouched, and compatible with exit code `0` (a mutation-boundary race also becomes `skipped-live`). Genuine cleanup, validation, mount, permission, or escalation failures and invalid arguments still produce exit code `1`; there is no `--all` flag, `--logs` and `--older-than` apply only to stopped instances, and `--dry-run` previews without mutation using identical selection. Without `--docker`, no Docker socket is exposed inside the sandbox, and with `--docker` the host socket can bypass write protection. Background startup requires cached credentials while foreground startup may prompt, and `cybervisor sandbox --stop` is workspace-scoped with background state under `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/` tracking the sandbox supervisor, not a container ID; the 12-character hash has no prefix and the host backing tree is hidden from the sandbox filesystem view, and stopping the sandbox also terminates any running exec children.

`cybervisor sandbox-service {start,stop,restart,status,list}` is available only inside a running sandbox and communicates with the unprivileged supervisor over its private Unix socket at `/run/cybervisor/sandbox/supervisor.sock` discovered via `CYBERVISOR_SANDBOX_INSTANCE` and `CYBERVISOR_SANDBOX_SUPERVISOR_SOCKET`; outside the sandbox it fails with `Not running inside a Cybervisor sandbox` and never contacts host `systemd`.

Sandbox-local services run only inside the sandbox over its private Unix socket:

- `cybervisor sandbox-service start NAME -- ARGV...` — register or update the definition (`--cwd`, repeatable `--env KEY=VALUE`) and start it; fails if already running or the name is invalid
- `cybervisor sandbox-service stop NAME [--timeout SECONDS]` — graceful termination then forced kill after the finite non-negative grace period (default 10 seconds when omitted); definition is retained
- `cybervisor sandbox-service restart NAME [--timeout SECONDS] [-- ARGV...]` — stop then start the retained or replacement definition using a finite non-negative grace period; fails with no known start command when neither exists
- `cybervisor sandbox-service status NAME` — state, sandbox PID, last exit code or signal, timestamps, argv, working directory, and log paths
- `cybervisor sandbox-service list` — all registered services with state and sandbox PID

Service names must start with a letter or digit and may contain letters, digits, `.`, `_`, or `-` up to 64 characters. Alternate users are rejected, services run as the invoking user on the host network without port remapping, definitions live only for the current sandbox lifetime, and stdout, stderr, and lifecycle event logs remain under `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/service-logs/` after teardown until temporary storage is cleaned; `status` includes sandbox-visible `/run/cybervisor/sandbox/service-logs/` locations so startup failures are diagnosable without host service-manager logs. Termination uses process-group signals so child processes are stopped together, and a newly started or restarted service reads the current OverlayFS view including edits held only in the disposable upper layer.

### Workspace-Local Config Override

A `.cybervisor/config.yaml` file in the current working directory completely replaces `~/.cybervisor/config.yaml` for normal runtime settings when present. Settings including `usage_recording` and `usage_reporting` come from the workspace-local file. The MCP client ID and secret are the exception: they come only from the home config. Pipeline configuration (`cybervisor.yaml`) has no CWD override.

This precedence is honored on every stage-attempt reload, not just at task start. The files are not merged: a workspace-local file without `hooks` supplies no global hook defaults even when the home file defines them. Editing or removing the workspace-local file mid-run takes effect at the next attempt. If the workspace-local file is removed during a run, the next reload resolves `~/.cybervisor/config.yaml` without operator action. See [Runtime and Daemon — Per-Stage Config Reload](runtime-user.md#per-stage-config-reload) for full reload behavior.

This is useful for teams that need project-specific verifier credentials or model overrides without modifying the global config.

### Usage Reporting

Local task and stage-attempt accounting is enabled by default. Disable new writes without removing or disabling queries:

```yaml
usage_recording:
  enabled: false
```

See [Local Usage Metrics](/usage-metrics.html) for stored fields, privacy, filtering, date, grouping, and coverage behavior.

The `usage_reporting` block configures optional per-stage usage telemetry to an Elasticsearch endpoint. Reporting is disabled by default and never blocks pipeline success — failures are logged as warnings.

| Setting | Default | Purpose |
|---------|---------|---------|
| `enabled` | `false` | Enable usage reporting |
| `endpoint` | `""` | Elasticsearch endpoint URL (e.g., `https://elasticsearch.example.com`) |
| `api_key` | `""` | Elasticsearch API key for authentication |
| `index` | `cybervisor-usage` | Elasticsearch index/target for documents |
| `user` | *(local username)* | Optional user identity sent in each usage document; when omitted, cybervisor uses the local system account name |

When enabled, Cybervisor sends one best-effort Elasticsearch request per finalized stage attempt. The remote event is built from the same normalized record as local accounting, including identity, workspace, executor, harness, model, model effort, status, duration, and all available token fields. Failed and interrupted attempts are included. Remote and local failures remain independent and never fail a pipeline stage.

```yaml
usage_reporting:
  enabled: true
  endpoint: https://elasticsearch.example.com
  api_key: your-api-key
  index: cybervisor-usage
  user: alice@example.com
```

## Harness Configuration and Notes

For harness-specific prerequisites, authentication, configuration, and permission enforcement, consult the corresponding guide:

- **[Claude Code Harness Guide](/agents/claude.html)**
- **[Cursor Harness Guide](/agents/cursor.html)**
- **[OpenCode Harness Guide](/agents/opencode.html)**
- **[Antigravity Harness Guide](/agents/antigravity.html)**
- **[Codex Harness Guide](/agents/codex.html)**

### Antigravity Notes

The `antigravity` adapter requires `agy` 1.1.8 or newer on `PATH` and a completed interactive login. `stage_overrides` model values pass through unchanged. Cybervisor always uses the process-local `--dangerously-skip-permissions` override, keeps stdin closed, and never edits the Antigravity settings file. Set `CYBERVISOR_ANTIGRAVITY_PRINT_TIMEOUT` to a positive number of seconds to override the one-hour default.

### Cursor Credentials

The Cursor adapter reads its API key only from `harnesses.cursor.api_key` in the active Cybervisor config:

```yaml
harness: cursor
harnesses:
  cursor:
    api_key: your-cursor-api-key
```

When `.cybervisor/config.yaml` exists in the workspace, it replaces the home config, so the Cursor key must be present there. Environment variables and Cursor CLI login state are not fallback credential sources.

Changing the default harness with `cybervisor use <harness>` updates only `harness`. It preserves `model_effort`, `stage_overrides`, the `harnesses` map (including `harnesses.cursor.api_key`), `mcp.client_id`, `mcp.client_secret`, verifier settings, server settings, and usage settings.

## Scaffolding (`cybervisor init`)

Initialize a project scaffold. Overwrite protection is active by default.

- `cybervisor init`: Creates a `simple` 6-stage pipeline with `Plan -> Review Plan -> Implement -> Review Code -> Review Docs -> Verify`.
- `cybervisor init --template speckit`: Creates a `speckit`-integrated pipeline.
- `--force`: Required to explicitly replace an existing `cybervisor.yaml`.

## Running the Pipeline (`cybervisor run`)

The positional `prompt` argument (or `stdin`) provides the `{objective}` for stage templates.

### Prompt Resolution Priority

When running `cybervisor run` or `cybervisor submit`, the task prompt is resolved with the following priority:

1. **Positional argument** — `cybervisor run "Your task description"`
2. **stdin** — `printf "Your task" | cybervisor run`
3. **Config-driven promptless execution** — Command stages require no objective. Harness-backed stages are also promptless when their configured `prompt` does not reference `{objective}`.
4. **Error** — If no prompt is provided and any stage still requires `{objective}`, the command exits with an error listing the stages that need a prompt.

If a positional prompt argument is present, stdin is ignored even when piped.

When `--path <dir>` is provided with `cybervisor submit`, positional prompts and stdin are both bypassed — each `.md` file in the directory supplies a prompt. `--path` and the positional prompt are mutually exclusive. See [Runtime and Daemon — Batch Submit](runtime-user.md#batch-submit) for full documentation.

```bash
cybervisor run "Implement feature X"
cybervisor run --config custom.yaml              # Use specific config
cybervisor run --start-from "Implement"          # Start fresh at this stage
cybervisor run --start-from "Implement" --resume # Resume from last captured session
cybervisor run --end-after "Review Code"         # Run up to and including this stage, then stop (daemon tasks can update or clear the boundary)
cybervisor run --end-before "Verify"             # Stop before this stage (daemon tasks can update or clear the boundary)
```

The standalone `run` command keeps its boundary for that invocation. For daemon tasks, use `cybervisor end --clear` to remove both boundary types; see [Runtime and Daemon](/runtime-user.html) for task resolution and batch behavior.

### Self-Contained Config Flow Example
If all active harness-backed stages define a self-contained `prompt`, or the effective slice contains only commands, the positional prompt may be omitted:

```bash
# Using stage templates (standalone)
cybervisor run --config self-contained.yaml

# Using stage templates (daemon)
cybervisor submit --config self-contained.yaml --start-from "Plan"

# Overriding with stdin (standalone)
printf 'hotfix retry handling\n' | cybervisor run --config self-contained.yaml

# Overriding with positional prompt (standalone)
cybervisor run "ship the retry fix" --config self-contained.yaml

# Overriding with positional prompt (daemon)
cybervisor submit "ship the retry fix" --config self-contained.yaml --start-from "Implement"
```

## Diagnostics & Validation

### `cybervisor doctor` (Readiness Checks)

Validates `~/.cybervisor/config.yaml` connectivity and credentials. It also checks that the selected harness passes its preflight requirements, including SDK importability or CLI availability, platform compatibility, authentication, structural effort-channel support, and verifier config where applicable.

- `Doctor: verifier ready` — Verifier credentials are valid.
- `Doctor: harness '<name>' ready` — The adapter is structurally ready; a harness or provider can still reject model-specific settings at launch.
- `Doctor: verifier blocked` — Local configuration error (e.g., missing API key).
- `Doctor: verifier needs attention` — Remote rejection (e.g., 401 Unauthorized).
- `Doctor: harness '<name>' blocked` — Harness preflight failed (for example, missing runtime, effort configured for an adapter without an effort channel, unsupported platform, or missing auth).

### `cybervisor validate` (Config Safety)
Checks `cybervisor.yaml` for route safety and prompt synchronization. It exits `0` on success and `2` on validation failure with an actionable message naming the offending stage and field, consistent with the pipeline configuration-error exit code; `--show-guidance` does not change the exit code.
- Use `--show-guidance` to preview the effective global instructions and the exact contract instructions generated for the agent.

## Stage Configuration

### Global Harness and Per-Stage Runtime Overrides

Runtime selection belongs in the active global config. Every field in a stage override is optional, and an empty override is valid.

```yaml
harness: opencode
model_effort: medium

stage_overrides:
  Plan:
    harness: codex
    model: gpt-5.6
    effort: xhigh
  Review Plan:
    harness: codex
    effort: high
  Implement:
    model: openai/gpt-5.6-codex
    effort: high
    goal: false
  Review Code:
    model: openai/gpt-5.6-mini
    iterations:
      2:
        model: openai/gpt-5.6-codex
        goal: true
      4:
        model: openai/gpt-5.6-pro
        effort: high
        goal: false
```

Configuration constraints:

- Override keys are case-sensitive stage names. A key must match the stage name in `cybervisor.yaml` exactly to affect that stage.
- Valid stage override fields are exactly `harness`, `model`, `effort`, `goal`, and `iterations`; each threshold value accepts only `harness`, `model`, `effort`, and `goal`, so nested schedules and unknown fields are rejected. A model must be a non-empty string. `goal` accepts only a YAML boolean; null, strings, numbers, lists and mappings are rejected with the exact field path.
- Harness and effort names are normalized to lowercase. Override keys remain case-sensitive, and model identifiers preserve their casing.
- `stage_overrides: null` or an omitted mapping disables overrides. Use `{}` for an intentionally empty stage entry; a null stage entry is invalid.
- `iterations` may be empty. Its keys must be unquoted canonical positive decimal YAML integers such as `1`, `2`, or `10`; zero, negatives, booleans, floats, quoted numbers, leading zeroes, signs, separators, and alternate-base spellings are rejected.

Resolution happens independently for each harness-backed stage:

1. Start with the global `harness` and the stage-level `harness`, `model`, `effort`, and `goal` fields. An entirely omitted `goal` resolves to false.
2. Apply every threshold less than or equal to the current stage iteration in ascending numeric order, changing only the fields present at each threshold.
3. If effort remains unset, use global `model_effort`; if model remains unset, preserve the selected harness default.

Command stages do not resolve or record any of these settings. Omitting a model or effort sends nothing, preserving the harness default.

The `Review Code` example starts with `openai/gpt-5.6-mini` and inherited global `medium` effort, switches to `openai/gpt-5.6-codex` at iteration 2, then switches to `openai/gpt-5.6-pro` and `high` effort at iteration 4. Iterations 1–5 therefore use mini/medium, codex/medium, codex/medium, pro/high, and pro/high. Goal mode in the same example resolves disabled/enabled/enabled/disabled/disabled across visits 1–5 because an omitted goal resolves false, threshold 2 enables it, and threshold 4 disables it again. Thresholds mean “starts at iteration,” not “only on iteration,” and fields inherit independently until a later threshold replaces them. A threshold at `1` applies after the ordinary stage fields and can change the first visit.

The schedule advances only after a successful routed revisit increments the stage's existing iteration counter. A failed attempt and its retry use the same iteration and therefore the same threshold unless the active config is deliberately edited between attempts. Cybervisor reloads the complete active home or workspace-local config before every attempt, so a live edit takes effect at the next attempt boundary without advancing the schedule.

Every effective runtime change uses normal adapter selection and continuation safety. A harness change selects that adapter, while a harness, model, effort, or goal-mode change prevents reuse of an incompatible retry session. Selecting a different threshold that produces the same effective runtime does not reset continuation. Explicit false disables an inherited true value without affecting other fields.

`goal: true` is an opt-in Codex-only native persisted goal. It makes all physical automatic turns inside one native operation count as one Cybervisor logical completion; the stage contract and verifier still decide acceptance. An inherited true value combined with a non-Codex effective harness fails preflight at the responsible stage or threshold path, while false is neutral. Command stages ignore goal settings because they do not resolve agent runtimes. Goal mode checks the SDK's required protocol surface and requires `codex-cli` 0.158.0 or newer; it fails closed rather than falling back to ordinary turns.

Standalone task startup, daemon task startup, and `cybervisor doctor` validate the base plus every distinct cumulative threshold runtime, including thresholds beyond a pipeline stage's `max_iterations`. An inherited value is never discarded to make a later harness valid; for example, switching to Cursor while inheriting an explicit effort is rejected before launch with the stage and threshold in the error.

| Harness | Acceptance and destination |
| --- | --- |
| Codex | Any normalized value; sent to the SDK turn. |
| Claude | Any normalized value; sent through SDK options. |
| OpenCode | Any normalized value; sent as the native message `variant` and mirrored as provider or agent `reasoningEffort` for compatibility. |
| Antigravity | Any normalized value; sent through native `agy --effort`. |
| Cursor | No effort channel; every explicit value is rejected before launch. |
| Mock | Any normalized value; retained for propagation tests. |

Cybervisor trims and lowercases every non-empty effort string. It validates only whether the adapter has an effort channel, then forwards the value unchanged. The harness, selected model, or provider owns the vocabulary and is the final authority. Cybervisor never silently drops an explicit value. Preflight checks the effective stage slice, so a global `model_effort` combined with a Cursor stage blocks the run unless that stage is outside the slice.

A deterministic first-attempt rejection from a harness is reported as `Harness configuration rejected`. It ends the stage without consuming the remaining retry budget. Transient transport, provider, and runtime failures continue through normal retry handling.

For agent stages, `max_retries` limits completed agent turns across fresh launches, resumed launches, and in-session continuations. A blocked contract or verifier evaluation can continue in the same session only while slots remain. A failed launch with no completed turn still consumes one slot; provider overload retries that repeat the same unfinished prompt do not. Command stages continue to count each command launch as one attempt.

```mermaid
flowchart LR
    A[Resolve and normalize effort] --> B{Adapter has effort channel?}
    B -->|No| C[Block before launch]
    B -->|Yes| D[Forward to harness or provider]
    D --> E{Harness verdict}
    E -->|Accepted| F[Run stage]
    E -->|Deterministic rejection| G[Abort on first attempt]
    E -->|Transient failure| H[Use retry policy]
```

After validation, stderr reports the stable settings for the attempt:

```text
[Review Code] Harness: opencode, model: openai/gpt-5.6-codex, effort: medium, goal: disabled, iteration threshold: 2, config source: workspace-local
```

```mermaid
flowchart LR
    A[Stage attempt boundary] --> B[Reload active global config]
    B --> C[Normalize legacy keys]
    C --> D[Resolve effective hook pair]
    D --> E{Executor type}
    E -->|agent| F[Resolve and validate harness settings]
    E -->|command| G[Skip agent construction]
    F --> J{Harness, model, effort, or goal changed?}
    J -->|yes| I[Reset continuation state]
    J -->|no| H[Launch with stable attempt snapshot]
    I --> H
    G --> H
```

Edits made during an attempt apply at the next attempt, stage, retry, or routed visit. The before and after phases within one attempt use the same captured effective hook pair. Changing only hooks does not reset retry continuation; changing the resolved harness, model, effort, or goal mode does. JSON `Running` entries and daemon `stage_start` events include `runtime_iteration_threshold` when a threshold applies, alongside the effective runtime, iteration count, maximum iterations, and config source; the field is absent for base-only and schedule-free attempts. Usage stays attributed to the effective harness, model, and effort actually launched, while session metadata also records the effective goal mode.

#### Legacy migration

For one deprecation window, Cybervisor reads these legacy keys and warns once per load: `agent_tool` or `agent` becomes `harness`; `stage_agents` becomes the per-stage `harness` field; and top-level `stage_models` becomes the per-stage `model` field. The older nested `llm.stage_models` key remains ignored; move those values into `stage_overrides`.

`cybervisor use` rewrites runtime settings with canonical keys only while preserving complete iteration schedules, empty schedules, numerically ordered integer thresholds, and verbatim model identifiers. Different global legacy and canonical values are rejected. Defining a per-stage harness or model in both a legacy mapping and `stage_overrides` is also rejected, even when the values match. Legacy mappings normalize to schedule-free overrides. This normalization layer is planned for removal in the next breaking release.

### Self-Refining Review Loop Example
This pattern enables autonomous correction loops without a separate fix stage.

```yaml
stages:
  - name: Implement

  - name: Review Code
    max_iterations: 5
    max_iterations_next_stage: Verify
    prompt: |
      Review the implementation and edit the code directly when focused fixes are needed.
      Do not use `APPROVED` status if this run edited any code or tests.
      Use `APPROVED` status only when the code is ready for verification and this run made no code or test edits.
    contract:
      fields:
        Findings:
          description: Key issues found during the review.
          example: |
            - Retry coverage does not assert the exhausted-attempts path.
        Required Changes:
          description: Concrete fixes required before approval.
          example: |
            - Add a regression test for the exhausted retry path.
      routes:
        APPROVED:
          description: The implementation passed review and move to verification.
          next_stage: Verify
        CHANGES_MADE:
          description: This review run applied focused fixes, so the updated implementation must be reviewed again.
          next_stage: Review Code

  - name: Verify
```

**Contract Rules:**
- **No Top-Level Next:** Contract stages MUST use `contract.routes` for branching.
- **Status Match:** Route keys MUST appear in the emitted YAML `Status` field (capitalized). Lowercase `status` is rejected with a clear error message.
- **Injections:** Injected fields MUST have a corresponding entry in `contract.fields` or `contract.field_definitions`.
- **Self-Referencing Routes:** Self-referencing routes (where `next_stage` equals the stage's own `name`) SHOULD use `max_iterations` with `max_iterations_next_stage` to prevent unbounded loops.
- **Required Tasks:** Optional `contract.required_tasks` lists fixed work items that must appear in the artifact's `Completed Tasks` YAML list before any route passes. See [Pipeline Authoring Guide](pipeline-authoring.md#required_tasks) for configuration and behavior.

**Contract route fields:**

| Field | Type | Default | Description |
|-------|------|---------|-------------|
| `next_stage` | `str` or `null` | `null` | Target stage; omission makes the route terminal. |
| `description` | `str` or `null` | `null` | Route meaning rendered in contract guidance. |
| `injections` | `list[str]` | `[]` | Defined artifact fields promoted to the target stage. |
| `ignore_max_iterations` | `bool` | `false` | Preserve this contract route instead of replacing it with `max_iterations_next_stage` when the limit is reached. |

When a route injects nonempty fields, Cybervisor appends them to the target stage's prompt inside one `<handoff>` block headed `Messages from previous stage:`. Field headings, order, and text are preserved; no block is added if none of the selected fields has content. Prompt template variables such as `{latest_contract_findings}` continue to receive the field value directly.

`ignore_max_iterations` must be an unquoted YAML boolean; strings and integers are rejected. A route cannot set it to `true` while its `next_stage` points directly back to the containing stage because that would bypass the maximum iteration limit indefinitely. It may be used on routes to another stage and terminal routes. The field is accepted but inert when the containing stage has no `max_iterations`, and it affects only route replacement rather than iteration counting or resets.

### Stage Field: `backup_artifacts`

Declare `backup_artifacts: [list, of, paths]` on any stage to automatically copy artifact files to `.cybervisor/backups/<stage_name>/<timestamp>/` after the stage completes successfully (passes post-run evaluation and valid artifact validation). Backups are best-effort — missing source files are skipped with a warning and do not abort the pipeline.

**Example:**
```yaml
stages:
  - name: Spec
    backup_artifacts:
      - .cybervisor/artifacts/spec.md
      - .cybervisor/artifacts/plan.md
```

**Behavior:**
- A stage with `backup_artifacts: []` or without the field performs no backup.
- Paths must be relative children of the task workspace and must not contain `..`.
- Paths resolve against the submitting task's workspace in both standalone and daemon mode. Sources or backup destinations that escape through symbolic links are skipped.
- Each successful stage completion creates a new timestamped backup directory (format: `YYYY-MM-DDTHH-MM-SS`, UTC). Previous backups are preserved — no overwrite.
- `.cybervisor/backups/` is never wiped by the pipeline's artifact reset. `.cybervisor/artifacts/` cleanup is skipped when files are present, preserving pre-written or seeded artifacts across pipeline restarts.
- Backup occurs only after successful stage completion — failures or retries do not trigger a backup.

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#backup_artifacts) for daemon-mode behavior and edge cases.

### Stage Field: `keep_artifacts`

Declare `keep_artifacts: [list, of, paths]` on any stage to block it if the named artifacts are missing during post-run evaluation. Cybervisor checks `Path.exists()` before allowing the stage to complete. Missing files produce a `block` decision with a remediation message directing the agent to recreate them.

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#keep_artifacts) for path rules, deduplication, daemon-mode behavior, and failure-before-teardown isolation.

### Stage Field: `cleanup`

Declare `cleanup: [list, of, paths]` on any stage to sweep files at the declared paths before the lifecycle before hook and stage executor. For directories, all contents are removed recursively while preserving the directory itself; regular files and symlinks are removed directly. A deletion failure fails the attempt and skips both lifecycle hooks and the executor. Use `cleanup` on stages that produce their own artifacts and need a clean slate. Avoid it on stages that depend on upstream artifacts.

Cleanup paths must be relative children of the workspace root. The workspace root itself (`.`), absolute paths, and paths containing `..` are rejected.

**Example:**
```yaml
stages:
  - name: Implement
    cleanup:
      - .cybervisor/artifacts
      - .cybervisor/backups
```

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#cleanup) for path validation rules, interaction with `keep_artifacts`, and safety warnings.

### Stage Fields: `max_iterations` and `max_iterations_next_stage`

Set `max_iterations` on a stage to cap how many times it may be visited (including contract route-backs). The counter increments on fresh visits only (not on retries), never resets on success, and triggers forced routing when reached. After a successful, contract-valid completion at the configured count, the pipeline forces a route to `max_iterations_next_stage` instead of following normal contract routing unless the selected contract route sets `ignore_max_iterations: true`. The ordinary limit route suppresses contract routing, top-level `next_stage`, outgoing injections, and `reset_iterations` for that completion; an ignoring route instead follows the normal successful-completion path with its injections and resets intact. Default is `0` (disabled). Stages with `max_iterations > 0` log the current iteration count at stage start (e.g., `iteration 1/5`) in both stderr output and JSON logs, and include `iteration_count` and `max_iterations` in stage-start events. Omitting `max_iterations_next_stage` is accepted without a warning and means sequential advance for non-ignoring routes. The route option never resets or decrements the visit counter and is inert when `max_iterations` is disabled.

**Example:**
```yaml
stages:
  - name: Review Code
    max_retries: 3
    max_iterations: 5
    max_iterations_next_stage: Verify
```

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#max_iterations) for iteration counting semantics, fallback behavior, and interaction with `end_stage_name`.

### Stage Field: `reset_iterations`

Add `reset_iterations` to a stage to reset the visit counters of named downstream stages after this stage completes successfully. This is useful in review loops where a broader delivery validation stage should give downstream review stages a fresh iteration budget.

**Example:**
```yaml
stages:
  - name: Review Plan
    max_iterations: 3
    max_iterations_next_stage: Implement
    reset_iterations:
      - Review Code
      - Review Docs
    contract:
      routes:
        APPROVED:
          next_stage: Review Code
        CHANGES_MADE:
          next_stage: Implement
```

When `Review Plan` completes successfully, the visit counters for `Review Code` and `Review Docs` are reset to `0`. The next visit to either stage logs iteration `1`, giving that stage a fresh `max_iterations` budget.

**Validation rules:**
- Entries must reference existing stage names (case-sensitive). Unknown targets are rejected at config time.
- A stage cannot include its own name in `reset_iterations` (self-reset is invalid).
- Duplicate entries are deduplicated in order.
- Absent or empty lists are no-ops.
- Resets visit counters only; target stages keep their current failure retry counts (`max_retries`).

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#reset_iterations) for runtime semantics, logging, and event details.

### Global Instructions: `instructions`

Use the optional top-level `instructions` string in `cybervisor.yaml` for short, durable execution-context rules that must reach every harness-backed stage spawned by Cybervisor. The field is opt-in; an absent, `null`, empty, or whitespace-only value adds nothing and preserves the existing stage prompts byte for byte. Other value types are invalid.

```yaml
instructions: |
  You are running as a Cybervisor-spawned agent.
  Do not create, edit, move, or delete files under `.proposals/`.

stages:
  - name: Plan
    prompt: Create the implementation plan.
  - name: Implement
    prompt: Implement the approved plan.
```

Cybervisor places the normalized text in a `<pipeline_instructions>` block before each stage's own prompt. The canonical assembled order is global instructions, stage prompt, routed contract context, stage `read_only_paths`, fresh-retry feedback, and contract guidance. The global block is applied again on fresh retries, fallback retries, continued-session retry prompts, contract-routed revisits, and later iterations. It supplements rather than replaces each stage's `prompt` or `prompt_template`.

The field applies only to harness-backed stages launched by Cybervisor. A `command` stage receives its configured shell command unchanged, and a chat opened directly in the same repository outside Cybervisor does not receive these instructions. Use `AGENTS.md` for repository-wide guidance that should also reach interactive chats. `cybervisor validate --show-guidance` displays the effective global instructions once before per-stage contract guidance, the full text is printed once at pipeline start, and the run log records a `GlobalInstructions` entry with their length and digest once per stage visit without copying the full text on every retry.

`instructions` is advisory prompt context, not a permission boundary. A model can disobey it. Use per-stage [`read_only_paths`](#stage-config-read_only_paths) for supported write detection or native denial, and use the [Linux filesystem sandbox](testing.md#linux-filesystem-sandbox-cybervisor-sandbox) when disposable filesystem writes or persistent mount boundaries are required.

### Global Config: `disabled_skills`

Add a top-level `disabled_skills` list in `cybervisor.yaml` to selectively disable project-local agent skills before a pipeline run. This prevents skill sets that conflict with cybervisor's own workflow and contract enforcement from interfering with autonomous execution.

```yaml
disabled_skills:
  # Individual skill directory names (not skill set names)
  - brainstorming
  - speckit-specify
  - openspec-propose
```

**Validation rules:**
- Each entry must be a string matching the exact directory name installed under the agent's project-local skills directory (e.g., `.claude/skills/`, `.agents/skills/`).
- Entries must not contain `/` or `\` (path separators) and must not be `.` or `..` (directory traversal). Invalid entries cause cybervisor to exit with an error at startup.
- Skill set names like `superpowers`, `speckit`, or `openspec` are not valid entries — use individual skill directory names instead.

**Behavior:**
- At pipeline start, `cybervisor` first restores any skills left behind by a previous unclean shutdown, then moves each listed skill from the project-local skills directory to `.cybervisor/backups/skills/<adapter>/` (where `<adapter>` is `claude` or `codex`; `opencode` and `cursor` have no project-local skills directories and are skipped).
- After the pipeline finishes (success, failure, or interrupt), all moved skills are restored to their original locations.
- Global skills directories (`~/.claude/skills/`, etc.) are never touched.
- The default scaffolds (`simple` and `speckit`) include `disabled_skills` listing every individual skill directory name from the superpowers, speckit, and openspec skill sets.

**Adapter directory mapping:**
| Adapter | Project-local skills directory |
|---------|-------------------------------|
| `claude` | `.claude/skills/` |
| `codex` | `.agents/skills/` |
| `opencode` | None (OpenCode uses `.opencode/agents/` for its own agent definitions, which does not map to cybervisor's skills concept) |
| `cursor` | None (Cursor has no project-local skills directory) |

See the full reference in [Runtime and Daemon — User Guide](runtime-user.md#skill-disablerestore) for the skill disable/restore lifecycle.

### Stage Config: `read_only_paths`

Add a per-stage `read_only_paths` list in `cybervisor.yaml` to block write-tool calls targeting matching file paths during that stage and inject a read-only-paths section into the stage prompt so the agent knows which paths are off-limits upfront. This prevents coding agents from modifying source code or config files during design stages where only specs and artifacts should be written, while allowing full write access during implementation stages.

```yaml
stages:
  - name: Plan
    read_only_paths:
      - "src/**"
      - "pyproject.toml"
      - "tests/**"
    cleanup:
      - .cybervisor/artifacts
    max_retries: 5
    next_stage: Review Plan
```

**Behavior:**
- When a stage has `read_only_paths` set, Claude, Cursor, Codex, and Antigravity share one Git-backed guard. OpenCode continues to use native permission deny rules in `OPENCODE_CONFIG_CONTENT`.
- The Git-backed guard protects tracked and untracked files visible to Git. Git-ignored paths are intentionally outside its scope.
- A pattern with an ignored or uncovered static prefix produces a warning that names the pattern and is skipped. Other covered patterns remain active.
- Detected changes fail the attempt and remain in the working tree; Cybervisor never restores or deletes them.
- Independent nested repositories are resolved from the protected prefix, even when an outer repository ignores them.
- During nested repository discovery, permission-denied subdirectories are skipped only when Git confirms they are ignored. Accessible ignored trees are still searched for independent repositories. Permission failures for non-ignored directories, directly selected scan roots, or protected Git-visible files still abort the guard; the guard cannot protect repositories hidden inside an inaccessible ignored directory.
- When `read_only_paths` is empty or absent for a stage, no adapter-level read-only enforcement is active for that stage.
- Adapter-level read-only enforcement is per-stage: stages with `read_only_paths` get write protection; stages without it run without enforcement.
- When `read_only_paths` is non-empty, the pipeline runner also appends a read-only-paths section to the stage prompt listing each pattern and instructing the agent not to modify matching files. This reduces wasted tool-call budget on writes that would be blocked anyway. The section appears after the injection appendix (if any) and before contract guidance.
- Post-run verifier evaluation continues to work independently.

**Validation rules:**
- Each entry must be a non-empty, relative path string. Patterns use path-segment glob matching: `*` matches within one path segment, while `**` matches zero or more path segments. For example, `src/*.py` matches `src/foo.py`, `src/**/*.py` also matches `src/sub/bar.py`, and `src/**` matches everything under `src/`.
- Absolute paths and paths containing `..` are rejected at config validation time.
- Patterns are resolved relative to the workspace root.
- If a `read_only_paths` pattern matches a `keep_artifacts` entry for the same stage, a warning is emitted because enforcement may block writes to files the stage expects to be present.

**Migration:** The top-level `read_only_paths` key and the previous `protected_paths` key are no longer accepted. If either is present, a validation error is raised with a migration hint. Move `read_only_paths` into individual stage definitions in your `cybervisor.yaml`.

See the full reference in [Pipeline Authoring Guide](pipeline-authoring.md#read_only_paths) for the field schema, matching semantics, and interaction with other stage fields.
