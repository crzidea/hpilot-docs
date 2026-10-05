---
title: Testing and Sandbox Guide
---

# Testing and Sandbox Guide

> **Audience: Users** — Pipeline operators running test pipelines or using Linux filesystem write protection.

This guide covers how to run demo pipelines, configure the built-in mock agent for configuration testing, and execute the supervisor with a disposable Linux copy-on-write filesystem view.

---

## Smoke Tests and Demos

### Standalone Scaffold Demo

For a quick first run using the standalone simple scaffold, you can use:

```bash
scripts/e2e-demo-simple-project.sh
```

That script:
- Creates a fresh temporary standalone workspace under `.tmp/e2e-demo-simple/` (isolated from the `cybervisor` repository state).
- Runs `cybervisor init` inside that workspace.
- Initializes a Git repository (when available).
- Prints the exact `cd` and `cybervisor` commands to run.

---

## Mock Adapter (`harness: mock`)

When `harness: mock` is set in the active global config, the pipeline uses the built-in mock adapter instead of launching an external harness. The adapter completes every stage with a zero-exit process and:
- Emits contract artifacts for stages that have a contract with field-injection routes (e.g. `Review Plan`, `Review Code`). The status value is the first route key from the loaded config.
- Also emits contract artifacts for stages with `contract.required_tasks` even when routes have no injections, because `required_tasks` enforcement needs the artifact.
- Does **not** emit contract artifacts for routing-only stages — stages whose routes all redirect to other stages without injected fields and without `required_tasks`.
- Does **not** generate planning artifacts (spec.md, plan.md, tasks.md). Planning artifacts must be provided externally — e.g., pre-written by the smoke test script or seeded in test fixtures. On the `Plan` stage the adapter is a pass-through; contract artifacts are still emitted for downstream stages.
- Falls back gracefully when `cybervisor.yaml` is absent or malformed, skipping contract artifact emission rather than raising.

---

## Linux Filesystem Sandbox (`cybervisor sandbox`)

`cybervisor sandbox` starts a PID-1 supervisor inside private Linux mount and PID namespaces with an OverlayFS copy-on-write view of the host filesystem. The supervisor owns `cybervisor serve`, agent processes, and explicitly registered sandbox-local services. The current workspace, local usage database, narrow native harness-state stores, and project-defined persistent bind carve-outs stay host-backed; other ordinary writes go to a bounded temporary layer that is discarded at teardown.

This feature is filesystem write protection and process-lifecycle isolation, not a security boundary. The sandbox reuses the host kernel, network, binaries, libraries, and user configuration and creates no network, IPC, UTS, user, or cgroup namespace. Its PID namespace limits `/proc` visibility and makes teardown reliable, but it does not prevent reads, network access, `chroot` escape by privileged code, kernel attacks, IPC with host resources, read confidentiality, resource exhaustion, `sudo`/root usability inside the sandbox, or an explicitly exposed Docker daemon from changing the host. Do not use it to contain untrusted or privileged workloads.

### Requirements and caveats

- Linux with kernel OverlayFS and PID namespace support. On other platforms or a kernel without `CONFIG_PID_NS`, `cybervisor sandbox` exits non-zero before any daemon starts with an actionable capability message naming the failed namespace (mount or PID) and leaves no mounts, scratch, or service records behind; there is no `--backend` flag or container runtime.
- `sudo` or an equivalent root invocation for mount namespace, OverlayFS, and `chroot` setup. Foreground startup may prompt; background startup requires cached passwordless credentials and never prompts invisibly — run `sudo -v` first if background startup reports missing authorization.
- Enough space under `/tmp/cybervisor-sandbox-<uid>/` for the writable layer. Cybervisor prefers a bounded tmpfs and falls back to disk-backed scratch when tmpfs cannot serve as an OverlayFS upper layer. The layer is bounded and its exhaustion produces an explicit writable-layer-full diagnostic rather than opaque agent failures.
- Cybervisor derives a stable 12-character lowercase hexadecimal workspace hash from the resolved absolute workspace path and uses `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/` for host-side state, logs, and a private `scratch/` child containing `merged/upper/work`. The hash has no textual prefix, and the entire per-user backing root is whiteouted from the sandbox's filesystem view.
- Host filesystem topology is probed via `/proc/self/mountinfo`. Separate host filesystems such as a dedicated `/home`, btrfs subvolumes, or snap mounts remain visible: writable local filesystems get a nested COW overlay with the same discard contract, while read-only or overlay-unsupported sources such as squashfs snaps or network mounts are exposed read-only with a warning rather than appearing empty.
- The same host executables and shared libraries must remain usable after `chroot`. This is normally true because the sandbox root is a COW view of `/`, but executables that depend on paths injected only into another process namespace may not work.

### Protection and persistence contract

| Path or capability | Behavior |
|---|---|
| Invocation CWD | Persistent read-write bind at the identical absolute path; `pwd` and absolute workspace paths remain valid inside the sandbox |
| `sandbox.mounts` entry with `mode: rw` | Project-defined persistent read-write bind carve-out; `rw` is the default |
| `sandbox.mounts` entry with `mode: ro` | Project-defined persistent read-only bind carve-out |
| `--mount ...:rw` or `--mount ...:ro` | Ad-hoc one-start override or additional persistent carve-out |
| Other writable host paths | Writes land in the disposable COW upper layer and are discarded at teardown |
| Root-owned system paths | Normal Unix permissions deny writes after the invoking identity is restored |
| Host reads, binaries, `$HOME` config | Allowed unchanged through the COW view |
| Network | Host network behavior, including outbound and localhost access; no network namespace and no port remapping |
| `/proc` and process ownership | Fresh `proc` mounted from the private PID namespace; the sandbox supervisor is PID 1, only sandbox processes are listed, and the supervisor reaps orphaned children |
| `/dev`, `/sys` | Recursive `/dev` bind and read-only `/sys` bind |
| `/run` | Fresh tmpfs with only `/run/user/<uid>`, resolver configuration needed by `/etc/resolv.conf`, and an optional Docker socket exposed; unrelated host `/run` service sockets stay hidden |
| Host mount table | No sandbox mounts appear in the host mount namespace; all mounts are removed at teardown even after abnormal exit |
| Writable layer | Bounded tmpfs (with disk-backed fallback) for the COW upper layer; exhaustion reports an explicit writable-layer-full diagnostic |

The daemon runs with the invoking UID, GID, and supplementary groups; `id` inside the sandbox reports the host identity and created workspace files keep normal host ownership. `HOME`, `USER`, `LOGNAME`, `SHELL`, `PATH`, harness credentials, provider variables, and the captured CWD retain host-user semantics, so workspace artifacts have normal ownership rather than root ownership.

```mermaid
flowchart TD
    A[cybervisor sandbox] --> B[Validate and create private mount and PID namespaces]
    B --> C[Mount COW root and start PID-1 supervisor]
    C --> D[Write owner-only runtime.json v2]
    E[cybervisor sandbox exec argv] --> F[Resolve workspace and validate runtime PID plus start time]
    F --> G[Write unique owner-only exec request]
    G --> H[Privileged helper revalidates owner, supervisor, and namespace identities]
    H --> I[Open PID namespace, mount namespace, and supervisor root descriptors]
    I --> J[Enter PID namespace and fork]
    J --> K[Child enters mount namespace, chroots, restores identity, and execs argv]
    K --> L[Return child exit status; keep sandbox and COW layer running]
    D --> F
    D --> M[cybervisor sandbox --stop]
    M --> N[Stop processes, unmount, and discard COW scratch]
    N --> O[cybervisor sandbox prune removes stopped disposable state]
```

### Usage

```bash
# Foreground daemon on the workspace Unix socket
cybervisor sandbox

# Custom daemon address
cybervisor sandbox --host 0.0.0.0 --port 9000

# Background service and workspace-local stop path
cybervisor sandbox --background
cybervisor sandbox --host 127.0.0.1 --port 9000  # explicit TCP
cybervisor sandbox --stop

# Start with project-defined sandbox.mounts from cybervisor.yaml
cybervisor sandbox

# Override one configured target for this startup only
cybervisor sandbox --mount /data/alternate-reference:/reference:ro

# Optional authenticated MCP listener
cybervisor sandbox --mcp --mcp-port 8766

# Opt in to the host Docker socket
cybervisor sandbox --docker

# Attach argv to the running sandbox; repeated commands share its COW layer
cybervisor sandbox exec pytest -q
cybervisor sandbox exec -- sh -c 'exit 23'

# Persistence across execs in the same sandbox (COW upper layer)
cybervisor sandbox exec -- sh -c 'echo hello >/tmp/exec-persistence-test'
cybervisor sandbox exec -- cat /tmp/exec-persistence-test

# Concurrent execs share the same sandbox without contending on creation-only state
cybervisor sandbox exec -- sh -c 'sleep 10; echo A' & cybervisor sandbox exec -- sh -c 'sleep 10; echo B' & wait

# Garbage-collect stopped disposable overlay state for every sandbox or one workspace
cybervisor sandbox prune
cybervisor sandbox prune --workspace /data/project

# Inspect every canonical instance without changing files, then reclaim old state and logs
cybervisor sandbox prune --dry-run --json
cybervisor sandbox prune --older-than 7d --logs

# Retry root-owned state; cache credentials first in non-interactive automation
cybervisor sandbox prune --sudo
```

The command has three forms: bare `cybervisor sandbox [options]` starts the daemon and COW filesystem, `cybervisor sandbox exec [--workspace PATH] [--] <command> [args...]` attaches one direct argv vector to that existing sandbox, and `cybervisor sandbox prune [scope and filter options]` inspects or removes stopped disposable state. Exec requires a running sandbox for the resolved workspace, may prompt for the same privileged namespace attachment used at startup for each invocation (run `sudo -v` first for non-interactive use), never creates mounts, a launch spec, or a replacement instance, and rejects an empty argv with ``sandbox exec requires a command argv; use `cybervisor sandbox exec -- <argv...>` .`` and rejects use from inside the sandbox with guidance to run the command directly instead. Repeated execs share the running sandbox's COW layer, so writes outside persistent paths remain visible to later execs until `cybervisor sandbox --stop` (which also terminates any running exec children); two concurrent execs against one sandbox run independently with unique transports and without contending on creation-only state. Workspace writes remain host-persistent. `--` is optional before a bare command and remains useful when separating child options; shell operators have no implicit meaning, so request them explicitly with `sh -c`. Exec inherits stdin, stdout, and stderr for interactive use, starts at the workspace's identical absolute path, runs as the invoking identity, resolves the command through the sandbox's `PATH`, and returns the child's exit code (`128 + signal` for signal termination, `127` when not found, and `126` when not executable); terminal `SIGINT` (`Ctrl-C`) interrupts the child and `SIGTERM` is forwarded. `--workspace PATH` selects the target workspace explicitly and otherwise the current directory is resolved to an absolute real path. Project-defined and CLI mount carve-outs plus Docker exposure are fixed at sandbox startup, so editing `cybervisor.yaml` requires a stop and restart, while exec inherits the recorded plan and rejects `--mount` and `--docker` rather than changing the running sandbox.

Prune discovers every canonical 12-hex instance directory under the invoking user's `/tmp/cybervisor-sandbox-<uid>/` root by default and never resolves the current working directory implicitly; `--workspace PATH` is an optional filter that selects only that workspace's canonical instance. It derives deletion paths from validated layouts, refuses symlinked or mounted trees, re-checks liveness immediately before deletion so a concurrent start becomes `skipped-live` instead of `failed`, and never follows workspace labels from metadata as paths to delete; workspace labels in the report come from instance metadata and fall back to `unknown` when metadata is missing or unreadable. Every live candidate is reported at info level as `skipped-live` with its pid, counts as skipped, remains untouched, and does not make the run fail, so stopped siblings can still be reclaimed in the same invocation. Empty runtime roots, an empty selection, already-clean instances, and a non-Linux host produce a clear message with an empty report and exit `0`. `--dry-run` performs the same discovery, liveness checks, and apparent-size accounting but deletes nothing and renders the identical report shape with details expressed as intended actions. `--logs` additionally removes retained `service-logs/`, `stdout.log`, and `stderr.log` and the emptied instance directory for stopped instances only; without `--logs` diagnostics are always preserved. `--older-than DURATION` accepts a positive integer followed by `s`, `m`, `h`, or `d`, applies only to stopped candidates, restricts pruning to instances whose most recent modification time is older than the given age, reports newer instances as `already-clean` with a distinct age-filter detail without modification, and rejects invalid duration strings before any deletion. `--json` writes a single JSON object to stdout containing the summary (`total`, `pruned`, `skipped`, `failed`, `bytes`, `dry_run`) and per-instance records (`id`, `workspace`, `state`, `bytes`, `detail`, `pid`) while human-readable progress and errors continue to stderr so stdout stays parseable. Per-instance state is exactly `pruned`, `already-clean`, `skipped-live`, or `failed`; dry-run and age-filter details distinguish intended actions and too-young skips. Workspace files, the usage database, native harness state, explicit carve-outs, host lower layers, and non-selected instances are always outside prune's deletion set.

Reported bytes are an apparent-size estimate measured before deletion; sparse files, hard links, and filesystem allocation mean actual free-space growth can differ. Normal prune runs without elevation. If stale files became root-owned, the failed entry names the offending path, states the leftover is owned by another user, and prints the exact `--sudo` retry command; escalation reuses the strictly validated owner-only prune spec, is strictly opt-in and never implicit, may prompt only when stdin is an interactive terminal, and uses `sudo -n` so non-interactive automation fails instead of prompting invisibly. Exit code `0` means all requested work succeeded or was safely skipped/no-op, including an empty runtime root, an all-live selection, or a non-Linux host; exit code `1` means an invalid prune argument, at least one selected instance failed, explicit workspace resolution failed, or privilege escalation failed.

```mermaid
flowchart TD
    A{Explicit --workspace filter?} -->|no| B[Discover all canonical invoking-uid instances]
    A -->|yes| W[Select that workspace's canonical instance]
    W --> C{Live pid?}
    B --> C{Live pid?}
    C -->|yes| L[skipped-live; name pid; leave untouched]
    C -->|no| D{Older than filter?}
    D -->|too young| Y[already-clean; detail says age-filter skip]
    D -->|eligible| E[Validate symlinks and host mount points; measure apparent bytes]
    E -->|dry run| P[pruned; detail says would remove; mutate nothing]
    E -->|permission denied| R[failed; print exact --sudo retry]
    E -->|clean| N[already-clean]
    E -->|remove| S[Re-check liveness, remove selected state, report pruned]
```

### Options

| Flag | Default | Purpose |
|---|---|---|
| `--socket` | workspace `.cybervisor/run/daemon.sock` | Select a Unix endpoint; relative paths use the canonical workspace |
| `--host` | absent | Opt into TCP with this bind address |
| `--port` | absent | Opt into TCP with this bind port |
| `--background` | `false` | Start a detached filesystem-sandbox service |
| `--stop` | `false` | Stop the background service associated with the current workspace |
| `--mount MOUNT_SPEC` | None | Repeatable ad-hoc bind carve-out using `HOST`, `HOST:SANDBOX`, or `HOST:SANDBOX:ro|rw`; overrides a `sandbox.mounts` entry at the same target for one startup (bare forms default to `rw`; each host path must already exist) |
| `--docker` | `false` | Expose only the resolved host Docker Unix socket and set `DOCKER_HOST` (without `--docker`, no socket is exposed) |
| `--mcp` and `--mcp-*` | Disabled | Use the same authenticated MCP listener options as `cybervisor serve` |

Nested action options:

| Action | Flag | Default | Purpose |
|---|---|---|---|
| `prune` | `--workspace PATH` | none | Optionally limit garbage collection to one workspace; otherwise discover every canonical instance for the invoking uid |
|  | `--dry-run` | off | Preview without mutation; identical report shape with intended actions |
|  | `--logs` | off | Also remove `service-logs/`, `stdout.log`, `stderr.log`, and the emptied instance directory for stopped instances only (live logs are never removed) |
|  | `--older-than DURATION` | none | Only prune stopped instances at least this old; syntax `<N>s\|<N>m\|<N>h\|<N>d`; newer stopped instances are skipped as `already-clean` with no mutation, live instances are never age-filtered |
|  | `--json` | off | Write one JSON object to stdout (`instances` + `summary`); human output stays on stderr |
|  | `--sudo` | off | Escalate the same validated prune via the privileged helper using `sudo -n` when needed |
| `exec` | `--workspace PATH`, optional `--`, `<command> [args...]` | — | Attach one command to the existing sandbox and shared COW layer |

The removed `--image`, `--no-pull`, `--name`, and `--group-add` flags are rejected. The filesystem sandbox uses the installed host checkout and preserves the invoking user's real supplementary groups automatically.

### Persistent automatic state

Cybervisor automatically creates and mounts the local usage database plus only the harness-owned state paths needed to retain native sessions. These read-write carve-outs keep sandbox task metrics visible to host-side `cybervisor usage` and allow each harness to update authentication and cache files located in the same store.

| Owner | Automatically persistent read-write paths |
|---|---|
| Cybervisor usage metrics | `$CYBERVISOR_USAGE_DB`, or `~/.cybervisor/usage.sqlite3` when unset; skipped when already inside the workspace |
| Codex | `$CODEX_HOME`, or `~/.codex` when unset |
| Claude | `$CLAUDE_CONFIG_DIR`, or `~/.claude` when unset, plus `~/.claude.json` |
| OpenCode | `${XDG_DATA_HOME:-~/.local/share}/opencode` and `${XDG_STATE_HOME:-~/.local/state}/opencode` |
| Antigravity | `~/.gemini/antigravity-cli` |
| Cursor | Native project transcripts are already inside the persistent workspace |

The usage database is mounted as a file rather than exposing all of `~/.cybervisor`. Cybervisor does not mount all of `~/.local`, `~/.config`, or the home directory automatically; declare a narrow `sandbox.mounts` entry for stable project needs or use `--mount` for a one-start deviation.

OAuth client credentials for `--mcp` remain in the host home configuration and travel through the filesystem view, not process arguments. See [OAuth-Protected Workspace MCP Server](/mcp-server.html) for listener security and client setup.

### Sandbox-local services

Use `cybervisor sandbox-service` only from a command, shell, or agent running inside the sandbox. The control socket exists only in the sandbox's private `/run`, and the command fails with `Not running inside a Cybervisor sandbox` when no local supervisor is reachable. Services inherit the sandbox mount and PID namespaces, COW filesystem view, host network, invoking identity, and base environment; the default working directory is `/`, and alternate users are explicitly unsupported.

```bash
cybervisor sandbox-service start web --cwd /workspace --env APP_ENV=test -- python -m http.server 8080
cybervisor sandbox-service status web
cybervisor sandbox-service list
cybervisor sandbox-service restart web --timeout 5
cybervisor sandbox-service stop web --timeout 5
```

| Operation | Behavior |
|---|---|
| `start NAME -- ARGV...` | Register or update the definition (argv, working directory, extra environment) and start it; fails if already running or the name is invalid |
| `stop NAME` | Send graceful termination, wait the finite non-negative grace period, then force termination; definition is retained so a later `start` or `restart` can reuse it |
| `restart NAME [-- ARGV...]` | Stop as above using a finite non-negative grace period, then start the retained definition or a newly supplied one; fails with no known start command when neither exists and reports the new PID |
| `status NAME` | Report state, sandbox PID, last exit code or signal, start and stop timestamps, argv, working directory, and stdout/stderr log paths |
| `list` | Report all registered services with state and sandbox PID |

Service names must start with a letter or digit and may contain letters, digits, `.`, `_`, or `-` up to 64 characters; unknown names produce an explicit not-found error and an alternate-user request is rejected as unsupported. A missing executable, immediate exit, invalid non-finite or negative timeout, or stop timeout returns non-zero with sandbox-service wording that names the service and includes the stdout/stderr log paths when available. Termination sends a graceful signal, waits the finite non-negative grace period (default 10 seconds when `--timeout` is omitted, configurable per `stop` or `restart`), and then force-terminates the process group; an immediate-exit check at startup surfaces the daemon's real stderr instead of reporting success, and service definitions and runtime state are ephemeral to the current sandbox instance and are not restored after the sandbox exits. Services use the host network without port remapping, so a port already held by a host or sandbox process produces the daemon's normal address-in-use failure in its stderr log.

> **Warning:** Editing configuration in the sandbox does not affect an already-running host daemon. To test the edited COW configuration, start that daemon with `cybervisor sandbox-service start` or restart an already registered sandbox-local service with `cybervisor sandbox-service restart`; do not use host `systemctl` or `service` commands.

### Optional host Docker socket

`--docker` honors a `unix://` `DOCKER_HOST` override or resolves the default `/var/run/docker.sock` to its real path, commonly `/run/docker.sock`. Startup rejects a missing path, a non-socket path, a non-Unix `DOCKER_HOST`, or a socket the invoking identity cannot access. Only the socket and its minimal parent path are exposed; unrelated host `/run` sockets remain hidden. Without `--docker`, the sandbox exposes no Docker socket and `docker ps` inside the sandbox fails.

> **Warning:** Access to the host Docker daemon can bypass all filesystem write protection by launching containers with arbitrary host binds. Use `--docker` only when the task is trusted to control the host daemon.

### Lifecycle and diagnostics

Foreground daemon mode streams output and forwards SIGINT and SIGTERM, returning `130` after an interruption. Exec mode inherits the child's terminal streams without Cybervisor prefixes, keeps the controlling terminal for interactive programs, and propagates the real child status while still using PID 1 to reap orphans and tear down the process tree. Background mode stores `metadata.json`, `pid`, `stdout.log`, and `stderr.log` under `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/`, where `pid` and `supervisor_pid` identify the host-visible PID of the sandbox's PID-1 supervisor; stop it from the same workspace with `cybervisor sandbox --stop`. Per-service stdout/stderr and `service-events.jsonl` are retained under the instance's `service-logs/` child after teardown until temporary storage is cleaned, with lifecycle events recording instance, service name, argv, timestamps, sandbox and host PIDs, exit code or signal, and log locations. Inside the sandbox those logs are mounted only at `/run/cybervisor/sandbox/service-logs/`, so the host backing path remains hidden. Shutdown first closes the control socket, then stops `serve` and its agents, stops tracked services gracefully and forcefully as needed, reaps children, and exits PID 1; namespace death removes the remaining processes and mounts, and the helper removes `scratch/` plus runtime markers while retaining diagnostics.

Capability and mount errors use filesystem-sandbox wording and name the failed step such as configuration, privileged setup, COW mount, workspace mount, runtime path setup, identity drop, Docker socket, port, daemon startup, or teardown. `cybervisor validate` accepts nonexistent configured sources because validation is portable; startup names both the configured value and resolved path if a source is missing. Invalid configured targets, source preflights, reserved-target collisions, and invalid `--mount` specs fail before privileged setup and before instance state is committed. Sandbox mounts never appear in the host mount namespace.

### Setup steps

1. `cd` to the project directory that should persist — this becomes the persistent workspace and must be an existing directory whose absolute path is preserved inside the sandbox.
2. Confirm `sudo -v` works and that OverlayFS is available (`grep overlay /proc/filesystems`); each `cybervisor sandbox exec` may also prompt for `sudo` when credentials are not cached, so cache again with `sudo -v` before non-interactive execs.
3. Run `cybervisor sandbox` or `cybervisor sandbox --background` — stable project paths belong in tracked `cybervisor.yaml` under `sandbox.mounts` (relative sources resolve against the directory containing `cybervisor.yaml` independent of the invocation directory); use repeatable `--mount HOST[:SANDBOX][:ro|rw]` only for a one-start override or an extra carve-out (each host path must already exist and be absolute after `~` expansion; an invalid spec fails before any privileged setup) and, only if needed, `--docker`.
4. From the same workspace attach additional commands with `cybervisor sandbox exec [--workspace PATH] [--] <command> [args...]` — for example `cybervisor sandbox exec opencode` or `cybervisor sandbox exec -- sh -c 'echo hello >/tmp/t && cat /tmp/t'` — which share the sandbox's captured mount plan until `cybervisor sandbox --stop`; mounted paths and Docker exposure are fixed at startup and never reloaded by `exec`, concurrent execs in separate terminals are supported, use `sh -c` for shell syntax, and stopping the sandbox terminates any running exec children; when finished use `Ctrl-C` or `cybervisor sandbox --stop` from the same workspace directory to discard the COW layer.

### Troubleshooting quick reference

- Unsupported platform, missing OverlayFS, missing PID namespace support, no `sudo`, mount or PID namespace creation failure naming the failed namespace, occupied port, invalid `--mount` spec (including a missing host path), or invalid MCP config produce a clear preflight error before any privileged setup and no daemon starts.
- Background startup with uncached credentials reports actionable guidance instead of hanging — run `sudo -v` interactively first.
- A writable-layer-full condition reports an explicit out-of-space diagnostic; free space under `/tmp`, reduce heavy cache writes, or add a focused `--mount` carve-out for a cache directory.
- Without `--docker`, no Docker socket is exposed inside the sandbox; without a valid `--mount` carve-out, writes outside the workspace are discarded at teardown.

### Unix daemon and sandbox verification

Allocate short disposable workspaces with `scripts/unix-daemon-review-fixture.sh setup`, then use its recorded launch and cleanup handles as documented in [Testing and development](testing-dev.md#unix-daemon-review-fixtures). Verify that two default workspaces are simultaneously reachable through distinct `0600` sockets while an owned dummy process occupies TCP 8765, and confirm no Cybervisor TCP listener exists. Repeat command protocol cases with explicit TCP and verify there is exactly one daemon listener in either mode.

Real sandbox evidence must come from a disposable Linux host outside an enclosing Cybervisor sandbox with supported namespaces, OverlayFS, and cached `sudo -v`. Successful foreground and background startup must confirm that the host-side daemon listener accepts a connection through its configured endpoint without opening a WebSocket session. For an external socket, first confirm startup rejects the missing carve-out, then mount only its `0700` parent read-write at the same absolute host and sandbox path; verify read-only, remapped, and shadowing variants reject. Stop only through the disposable workspace's `cybervisor sandbox --stop` path, and record unavailable privileged or platform checks as unverified rather than passing them.
