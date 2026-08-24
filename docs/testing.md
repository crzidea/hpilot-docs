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

`cybervisor sandbox` starts a PID-1 supervisor inside private Linux mount and PID namespaces with an OverlayFS copy-on-write view of the host filesystem. The supervisor owns `cybervisor serve`, agent processes, and explicitly registered sandbox-local services. The current workspace, narrow native harness-state stores, and explicit persistent bind carve-outs stay writable on the host at the same absolute paths; other ordinary writes go to a bounded temporary layer that is discarded at teardown.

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
| `--mount ...:rw` | Persistent read-write bind carve-out |
| `--mount ...:ro` | Persistent read-only bind carve-out |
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
    A[cybervisor sandbox] --> A1{Action}
    A1 -->|launch| B[Validate workspace, ports, Linux, OverlayFS, PID namespaces, scratch, sudo]
    A1 -->|exec argv| B2[Validate workspace, Linux, OverlayFS, PID namespaces, scratch, sudo]
    A1 -->|prune| Q[Validate workspace layout and refuse if live]
    B2 --> D
    Q --> P
    B -->|failure| C[Exit without daemon or host mounts]
    B --> D[Build topology-aware mount plan]
    D --> E[Privileged helper reads validated launch spec]
    E --> F[Unshare private mount and PID namespaces; make mounts private]
    F --> G[Mount COW root, host filesystems, dev sys run, workspace, carve-outs, service logs]
    G --> H[Fork PID 1; mount proc; chroot; restore invoking identity]
    H --> I[Exec sandbox supervisor]
    I --> I1{Payload mode}
    I1 -->|daemon| J[Start cybervisor serve]
    I1 -->|exec| X[Run requested argv and propagate status]
    X --> O
    J --> K[sandbox-service start NAME]
    K --> L[Edit configuration in COW view]
    L --> M[sandbox-service restart NAME]
    M --> N[Stop accepting operations on Ctrl-C or sandbox --stop]
    N --> O[Stop serve, gracefully then forcefully stop services, reap children]
    O --> P[Unmount and delete scratch; persistent workspace and logs remain]
```

### Usage

```bash
# Foreground daemon on 127.0.0.1:8765
cybervisor sandbox

# Custom daemon address
cybervisor sandbox --host 0.0.0.0 --port 9000

# Background service and workspace-local stop path
cybervisor sandbox --background --port 9000
cybervisor sandbox --stop

# Additional persistent read-write and read-only carve-outs
cybervisor sandbox --mount /data/project:/data/project:rw
cybervisor sandbox --mount /data/reference:/reference:ro

# Optional authenticated MCP listener
cybervisor sandbox --mcp --mcp-port 8766

# Opt in to the host Docker socket
cybervisor sandbox --docker

# Run one argv vector in a one-shot sandbox; child exit status is preserved
cybervisor sandbox exec -- pytest -q
cybervisor sandbox exec -- sh -c 'exit 23'

# Remove stopped disposable overlay state for the current or selected workspace
cybervisor sandbox prune
cybervisor sandbox prune --workspace /data/project

# Inspect every canonical instance without changing files, then reclaim old state and logs
cybervisor sandbox prune --all --dry-run --json
cybervisor sandbox prune --all --older-than 7d --logs

# Retry root-owned state with cached credentials; this never prompts
sudo -v
cybervisor sandbox prune --all --sudo
```

The command has three forms: bare `cybervisor sandbox [options]` launches the daemon exactly as before, `cybervisor sandbox exec [options] -- <argv...>` runs one direct argv vector, and `cybervisor sandbox prune [scope and filter options]` inspects or removes stopped disposable state. Use `--` before an exec command so arguments beginning with `-` are passed to the child; shell operators have no implicit meaning, so request them explicitly with `sh -c`. Exec inherits stdin, stdout, and stderr, starts in the resolved workspace at its identical absolute path, runs as the invoking identity, and returns the child's exit code (`128 + signal` for signal termination). It is a new one-shot sandbox, not an attachment to a running daemon, and refuses when that workspace already has a live sandbox.

Prune discovers only canonical 12-hex instance directories under the invoking user's `/tmp/cybervisor-sandbox-<uid>/` root, derives deletion paths from validated layouts, refuses symlinked or mounted trees, checks liveness again immediately before deletion, and never follows workspace labels from metadata as paths to delete. The default workspace scope reports a live instance as an error; `--all` skips live instances so stopped siblings can still be reclaimed. Empty roots and already-clean instances are successful no-ops. `--dry-run` performs the same validation and byte accounting without mutation, `--logs` additionally removes retained `service-logs/`, `stdout.log`, and `stderr.log`, `--older-than` accepts positive `s`, `m`, `h`, `d`, or `w` durations, and `--json` emits per-instance `id`, `workspace`, `state`, `bytes`, `pid`, and `error` fields plus a summary. Without `--logs`, diagnostics remain retained. Workspace files, native harness state, explicit carve-outs, host lower layers, and non-selected instances are always outside prune's deletion set.

Normal prune runs without elevation. If stale files became root-owned, the failed entry recommends `sudo -v` followed by `--sudo`; this uses a strictly validated owner-only spec file and `sudo -n`, so automation fails instead of prompting. Exit code `0` means all requested work succeeded or was safely skipped/no-op, including an empty `--all` root; exit code `1` means at least one selected instance failed, workspace resolution failed, or privilege escalation failed.

### Options

| Flag | Default | Purpose |
|---|---|---|
| `--host` | `127.0.0.1` | Daemon bind address |
| `--port` | `8765` | Daemon bind port |
| `--background` | `false` | Start a detached filesystem-sandbox service |
| `--stop` | `false` | Stop the background service associated with the current workspace |
| `--mount MOUNT_SPEC` | None | Repeatable persistent bind carve-out using `HOST`, `HOST:SANDBOX`, or `HOST:SANDBOX:ro|rw` (bare `HOST` and `HOST:SANDBOX` default to `rw`; each host path must already exist) |
| `--docker` | `false` | Expose only the resolved host Docker Unix socket and set `DOCKER_HOST` (without `--docker`, no socket is exposed) |
| `--mcp` and `--mcp-*` | Disabled | Use the same authenticated MCP listener options as `cybervisor serve` |

Nested action options:

| Action | Options | Purpose |
|---|---|---|
| `prune` | mutually exclusive `--workspace PATH` / `--all`; `--dry-run`; `--logs`; `--older-than DURATION`; `--json`; `--sudo` | Inspect or prune validated stopped state, optionally including logs, with age filtering, machine output, and non-interactive escalation |
| `exec` | `--workspace PATH`, repeatable `--mount MOUNT_SPEC`, `--docker`, `-- <argv...>` | Run one command with the shared isolation and persistence contract |

The removed `--image`, `--no-pull`, `--name`, and `--group-add` flags are rejected. The filesystem sandbox uses the installed host checkout and preserves the invoking user's real supplementary groups automatically.

### Persistent harness state

Cybervisor automatically creates and mounts only the harness-owned state directories needed to retain native sessions. These read-write carve-outs also allow each harness to update authentication and cache files located in the same store.

| Harness | Automatically persistent read-write paths |
|---|---|
| Codex | `$CODEX_HOME`, or `~/.codex` when unset |
| Claude | `$CLAUDE_CONFIG_DIR`, or `~/.claude` when unset |
| OpenCode | `${XDG_DATA_HOME:-~/.local/share}/opencode` and `${XDG_STATE_HOME:-~/.local/state}/opencode` |
| Antigravity | `~/.gemini/antigravity-cli` |
| Cursor | Native project transcripts are already inside the persistent workspace |

Cybervisor does not mount all of `~/.local`, `~/.config`, or the home directory automatically; use an explicit `--mount` only when a workflow needs an additional persistent path.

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

Capability and mount errors use filesystem-sandbox wording and name the failed step such as privileged setup, COW mount, workspace mount, runtime path setup, identity drop, Docker socket, port, daemon startup, or teardown. Port and MCP configuration checks run before privileged setup, and an invalid `--mount` spec (including a missing host path or non-absolute sandbox path) fails before any daemon starts without Docker volume wording. Sandbox mounts never appear in the host mount namespace.

### Setup steps

1. `cd` to the project directory that should persist — this becomes the persistent workspace and must be an existing directory whose absolute path is preserved inside the sandbox.
2. Confirm `sudo -v` works and that OverlayFS is available (`grep overlay /proc/filesystems`).
3. Run `cybervisor sandbox` or `cybervisor sandbox --background` with any `--mount` carve-outs (each host path must already exist and be absolute after `~` expansion; an invalid spec fails before any privileged setup) and, only if needed, `--docker`.
4. Submit tasks as usual; when finished use Ctrl-C or `cybervisor sandbox --stop` from the same workspace directory to discard the COW layer.

### Troubleshooting quick reference

- Unsupported platform, missing OverlayFS, missing PID namespace support, no `sudo`, mount or PID namespace creation failure naming the failed namespace, occupied port, invalid `--mount` spec (including a missing host path), or invalid MCP config produce a clear preflight error before any privileged setup and no daemon starts.
- Background startup with uncached credentials reports actionable guidance instead of hanging — run `sudo -v` interactively first.
- A writable-layer-full condition reports an explicit out-of-space diagnostic; free space under `/tmp`, reduce heavy cache writes, or add a focused `--mount` carve-out for a cache directory.
- Without `--docker`, no Docker socket is exposed inside the sandbox; without a valid `--mount` carve-out, writes outside the workspace are discarded at teardown.
