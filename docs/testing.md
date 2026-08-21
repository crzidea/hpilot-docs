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

`cybervisor sandbox` starts the daemon inside a private Linux mount namespace with an OverlayFS copy-on-write view of the host filesystem. The current workspace and explicit persistent bind carve-outs stay writable on the host at the same absolute paths; other ordinary writes go to a bounded temporary layer that is discarded at teardown.

This feature is filesystem write protection, not a security boundary. The sandbox reuses the host kernel, processes, network, binaries, libraries, and user configuration. It does not prevent reads, network access, `chroot` escape by privileged code, kernel attacks, process/PID/IPC isolation, read confidentiality, resource quotas, `sudo`/root usability inside the sandbox, or an explicitly exposed Docker daemon from changing the host. Do not use it to contain untrusted or privileged workloads.

### Requirements and caveats

- Linux with kernel OverlayFS support. On other platforms `cybervisor sandbox` exits non-zero with an unsupported-platform message and never falls back to Docker; there is no `--backend` flag or container runtime.
- `sudo` or an equivalent root invocation for mount namespace, OverlayFS, and `chroot` setup. Foreground startup may prompt; background startup requires cached passwordless credentials and never prompts invisibly — run `sudo -v` first if background startup reports missing authorization.
- Enough space under `/tmp/cybervisor-sandbox-<uid>/` for the writable layer. Cybervisor prefers a bounded tmpfs and falls back to disk-backed scratch when tmpfs cannot serve as an OverlayFS upper layer. The layer is bounded and its exhaustion produces an explicit writable-layer-full diagnostic rather than opaque agent failures.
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
| Network | Host network behavior, including outbound and localhost access; no network namespace |
| `/proc`, `/dev`, `/sys` | Fresh `proc`, recursive `/dev` bind, read-only `/sys` bind |
| `/run` | Fresh tmpfs with only `/run/user/<uid>`, resolver configuration needed by `/etc/resolv.conf`, and an optional Docker socket exposed; unrelated host `/run` service sockets stay hidden |
| Host mount table | No sandbox mounts appear in the host mount namespace; all mounts are removed at teardown even after abnormal exit |
| Writable layer | Bounded tmpfs (with disk-backed fallback) for the COW upper layer; exhaustion reports an explicit writable-layer-full diagnostic |

The daemon runs with the invoking UID, GID, and supplementary groups; `id` inside the sandbox reports the host identity and created workspace files keep normal host ownership. `HOME`, `USER`, `LOGNAME`, `SHELL`, `PATH`, harness credentials, provider variables, and the captured CWD retain host-user semantics, so workspace artifacts have normal ownership rather than root ownership.

```mermaid
flowchart TD
    A[cybervisor sandbox] --> B[Validate workspace, MCP, ports, Linux, OverlayFS, scratch, sudo]
    B -->|failure| C[Exit without daemon or host mounts]
    B --> D[Build topology-aware mount plan]
    D --> E[Privileged helper reads launch spec from stdin]
    E --> F[Unshare private mount namespace and make mounts private]
    F --> G[Mount COW root, nested host filesystems, proc dev sys run]
    G --> H[Bind workspace and explicit carve-outs last]
    H --> I[Fork, chroot, restore UID GID groups and environment]
    I --> J[Exec cybervisor serve]
    J --> K[Ctrl-C or cybervisor sandbox --stop]
    K --> L[Forward signal, unmount, delete scratch]
    L --> M[Workspace and rw carve-outs remain; COW writes disappear]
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

# Persistent read-write and read-only carve-outs
cybervisor sandbox --mount ~/.codex
cybervisor sandbox --mount /data/project:/data/project:rw
cybervisor sandbox --mount /data/reference:/reference:ro

# Optional authenticated MCP listener
cybervisor sandbox --mcp --mcp-port 8766

# Opt in to the host Docker socket
cybervisor sandbox --docker
```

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

The removed `--image`, `--no-pull`, `--name`, and `--group-add` flags are rejected. The filesystem sandbox uses the installed host checkout and preserves the invoking user's real supplementary groups automatically.

### Persistent harness state

Writes to harness session databases, refreshed tokens, and caches under the home directory are disposable unless explicitly carved out. Preserve only the state a workflow needs, for example `cybervisor sandbox --mount ~/.codex` or `cybervisor sandbox --mount ~/.claude`. A read-write carve-out deliberately allows those paths to change on the host.

OAuth client credentials for `--mcp` remain in the host home configuration and travel through the filesystem view, not process arguments. See [OAuth-Protected Workspace MCP Server](/mcp-server.html) for listener security and client setup.

### Optional host Docker socket

`--docker` honors a `unix://` `DOCKER_HOST` override or resolves the default `/var/run/docker.sock` to its real path, commonly `/run/docker.sock`. Startup rejects a missing path, a non-socket path, a non-Unix `DOCKER_HOST`, or a socket the invoking identity cannot access. Only the socket and its minimal parent path are exposed; unrelated host `/run` sockets remain hidden. Without `--docker`, the sandbox exposes no Docker socket and `docker ps` inside the sandbox fails.

> **Warning:** Access to the host Docker daemon can bypass all filesystem write protection by launching containers with arbitrary host binds. Use `--docker` only when the task is trusted to control the host daemon.

### Lifecycle and diagnostics

Foreground mode streams output and forwards SIGINT and SIGTERM, returning `130` after an interruption. Background mode stores `metadata.json`, `pid`, `stdout.log`, and `stderr.log` under `~/.cybervisor/services/sandbox/<instance>/`; stop it from the same workspace with `cybervisor sandbox --stop`. Startup logs a filesystem-sandbox banner naming the workspace, the persistent paths, and the write-protection scope, sweeps stale runtime markers, and private-namespace death removes mounts even after an abnormal payload exit and leaves no host-visible sandbox mounts.

Capability and mount errors use filesystem-sandbox wording and name the failed step such as privileged setup, COW mount, workspace mount, runtime path setup, identity drop, Docker socket, port, daemon startup, or teardown. Port and MCP configuration checks run before privileged setup, and an invalid `--mount` spec (including a missing host path or non-absolute sandbox path) fails before any daemon starts without Docker volume wording. Sandbox mounts never appear in the host mount namespace.

### Setup steps

1. `cd` to the project directory that should persist — this becomes the persistent workspace and must be an existing directory whose absolute path is preserved inside the sandbox.
2. Confirm `sudo -v` works and that OverlayFS is available (`grep overlay /proc/filesystems`).
3. Run `cybervisor sandbox` or `cybervisor sandbox --background` with any `--mount` carve-outs (each host path must already exist and be absolute after `~` expansion; an invalid spec fails before any privileged setup) and, only if needed, `--docker`.
4. Submit tasks as usual; when finished use Ctrl-C or `cybervisor sandbox --stop` from the same workspace directory to discard the COW layer.

### Troubleshooting quick reference

- Unsupported platform, missing OverlayFS, no `sudo`, occupied port, invalid `--mount` spec (including a missing host path), or invalid MCP config produce a clear preflight error before any privileged setup and no daemon starts.
- Background startup with uncached credentials reports actionable guidance instead of hanging — run `sudo -v` interactively first.
- A writable-layer-full condition reports an explicit out-of-space diagnostic; free space under `/tmp`, reduce heavy cache writes, or add a focused `--mount` carve-out for a cache directory.
- Without `--docker`, no Docker socket is exposed inside the sandbox; without a valid `--mount` carve-out, writes outside the workspace are discarded at teardown.
