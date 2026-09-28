---
title: Daemon and Process Troubleshooting
---

# Daemon and Process Troubleshooting

> **Audience: Users** — Pipeline operators experiencing issues with daemon, sandbox, process cleanup, or batch runs.

---

## Daemon Mode

### `Daemon not reachable at unix:///.../.cybervisor/run/daemon.sock`

The command selected the canonical current workspace and no Cybervisor WebSocket daemon answered at its Unix socket. Start it from that workspace with `cybervisor serve` or `cybervisor sandbox`. A client in a sibling or subdirectory intentionally does not discover a parent daemon; change to the daemon workspace or pass its absolute `--socket` path.

For explicit TCP migration, configure `server.transport: tcp` or supply a TCP flag to every participating command:

```bash
cybervisor serve --host 127.0.0.1 --port 9000
cybervisor status --host 127.0.0.1 --port 9000
```

There is no Unix-to-TCP fallback or dual listener. For `path is ... encoded bytes`, create a shorter private `0700` directory and pass `--socket`, or use explicit TCP. For a missing custom parent, create exactly that directory as the invoking user with mode `0700`. For unsafe permissions, foreign ownership, a symlink, a regular file, an unrecorded socket, or an active service, correct the named conflict rather than deleting runtime ownership records. After an owned crash, restart normally: Cybervisor reclaims only a matching recorded inactive socket while holding both lifecycle locks.

### Accepted task stream reports unknown status

After `run_accepted`, Cybervisor makes three bounded cursor-based resume attempts. If all fail, `submit` reports that the named task status is unknown and exits non-zero without a traceback. Do not resubmit immediately: the original task may still be running. Restore daemon connectivity and use `cybervisor status --task-id <id>` or `cybervisor attach <id>`; inspect `.cybervisor/logs/services/daemon.jsonl` for connection context. A batch leaves the current and later plans pending in this state.

### `nested_task_rejected` when submitting

You submitted a new task from a directory that already has a running daemon task. Submit from a different directory, or cancel the existing task first.

### Filesystem sandbox does not start

Run `cybervisor sandbox --help` first to confirm the Linux filesystem-sandbox surface. Startup validates the selected daemon endpoint and the MCP port before privileged setup, then validates Linux, OverlayFS, writable scratch space, `sudo`, mount carve-outs, and an optional Docker socket. Failures use filesystem-sandbox wording and name the failed step; follow the named failure rather than installing Docker as a fallback — there is no container fallback or `--backend` flag.

Common remediations:

- **Unsupported platform or missing OverlayFS:** `cybervisor sandbox` is Linux-only. On other platforms it exits with an unsupported-platform message. On Linux, enable the kernel `overlay` filesystem.
- **Privileged setup unavailable:** Run `sudo -v` interactively. Background startup must be able to execute privileged setup without an invisible password prompt; foreground startup may prompt once.
- **Writable layer full:** The COW layer is bounded. Free space under `/tmp`, reduce COW-heavy work such as large package caches, or add a focused read-write `sandbox.mounts` entry for a cache that may persist; use `--mount` only for an ad-hoc run. Exhaustion reports an explicit writable-layer-full error.
- **Configured mount source does not exist:** `cybervisor validate` intentionally does not inspect host paths, but sandbox startup resolves `~` and config-relative sources, then names both the authored source and resolved path when it is missing. Create the source, correct `sandbox.mounts[index].source`, or remove the entry; relative sources are based on the directory containing `cybervisor.yaml`.
- **Configured mount schema is rejected:** Follow the reported `sandbox.mounts[index].field` path. Each item accepts only a required non-empty string `source`, optional absolute string `target`, and optional `mode` of `ro` or `rw`; `sandbox` accepts only `mounts`, and normalized targets must be unique.
- **Mount target is reserved:** Do not target the workspace itself, the automatic usage database, an automatic harness-state path, or the resolved Docker socket under `--docker`, because replacing those sandbox-owned binds would make persistence ambiguous. Choose a nested or different absolute target; using a reserved path as the host `source` remains valid.
- **Config edit has no effect on a running sandbox:** Mounts are captured at startup. Run `cybervisor sandbox --stop` from the workspace and start it again; `sandbox exec` always inherits the running plan and never reloads `cybervisor.yaml`.
- **Background service is stale:** From the same workspace run `cybervisor sandbox --stop`, then start again. Runtime metadata and logs are under `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/` on the host.
- **Exec reports `No running sandbox found`:** Start the selected workspace's sandbox with `cybervisor sandbox` or `cybervisor sandbox --background`, then retry from the same resolved workspace. Exec attaches only; it never creates a sandbox or launch spec.
- **Exec reports stale runtime state:** The recorded supervisor PID, process start time, workspace, uid, or namespace identity no longer matches. Start the sandbox again; Cybervisor refuses to attach by PID alone and never falls back to a new sandbox.
- **Exec reports that the sandbox stopped while attaching:** The supervisor exited during namespace attachment. Restart the sandbox and retry; no request file, mount, or replacement instance should remain.
- **Exec reports a mount namespace or PID namespace attachment failure:** Follow the named stage and underlying kernel or permission error. Run `sudo -v` if authorization expired, confirm the recorded supervisor is still running, and retry; the host exec path does not inspect `scratch/merged`.
- **Exec reports `Cannot use \`cybervisor sandbox exec\` from inside a sandbox`:** You are already inside the sandbox's mount and PID namespace; run the command directly instead of through `cybervisor sandbox exec`, which is a host-side attachment operation.
- **Exec reports ``sandbox exec requires a command argv; use `cybervisor sandbox exec -- <argv...>` .``:** Pass a command to exec, for example `cybervisor sandbox exec -- <command> [args...]` or `cybervisor sandbox exec opencode`; use `sh -c '...'` when shell syntax such as pipes or redirects is required, and an empty argv is always a usage error with exit `1`.
- **Exec with concurrent commands fails or reports busy/locked:** Concurrent `cybervisor sandbox exec` invocations against one sandbox are supported and must not contend on creation-only state; each uses a uniquely named `exec-request-*.json` transport, so run them in parallel and retry only for unrelated privileged-setup failures (run `sudo -v` if needed).
- **Exec child is terminated when the sandbox stops or `Ctrl-C` behaves unexpectedly:** Stopping the sandbox with `cybervisor sandbox --stop` terminates any running exec children; terminal `SIGINT` (`Ctrl-C`) interrupts the child and `SIGTERM` sent to the CLI is forwarded, while the child's exit code propagates as `128 + signal`, `127` when not found, and `126` when not executable.
- **Prune reports a live sandbox:** This is expected skip behavior. Plain `cybervisor sandbox prune` scans every canonical instance for the invoking user and never resolves the current directory implicitly, reports each running sandbox at info level as `skipped-live` with its pid, leaves its state and logs untouched, continues garbage collection for stopped siblings, and exits `0` unless a genuine failure occurs. `--workspace PATH` limits the same behavior to one workspace; it does not turn a live instance into an error. A mutation-boundary race where an instance becomes live between discovery and deletion is also reported as `skipped-live`, never `failed`.
- **Prune reports `unrecognized arguments: --all`:** The `--all` flag was removed; plain `cybervisor sandbox prune` already garbage-collects every canonical instance for the invoking uid and never resolves the current directory implicitly, while `--workspace PATH` is the only scope filter. Remove `--all` from scripts and use plain prune or `--workspace`; passing `--all` exits `1` with a parser error and no mutation.
- **Prune reports permission denied:** Inspect first with `cybervisor sandbox prune --dry-run` and run the exact printed `--sudo` retry command. The `failed` detail names the offending path, states the leftover is owned by another user, and prints the exact `cybervisor sandbox prune --sudo` retry; escalated pruning may prompt only at an interactive terminal and uses a strictly validated owner-only spec, so in automation cache credentials with `sudo -v` first because Cybervisor uses `sudo -n` and fails instead of prompting invisibly. Escalation remains limited to validated canonical 12-hex instance paths for the invoking uid. Use `--logs` only when retained diagnostics (`stdout.log`, `stderr.log`, `service-logs/`) and their emptied instance directory should also be deleted; without `--logs` they are always preserved.
- **A moved or deleted workspace left an orphaned instance:** Instances are keyed by a hash of the workspace path, so a renamed, moved, or deleted workspace becomes unreachable via `--workspace`. Run `cybervisor sandbox prune --dry-run` to preview every canonical instance for your uid without mutation—the report shows each `unknown` or recorded workspace label, state, and estimated reclaimable bytes—then run `cybervisor sandbox prune` to remove stopped disposable state that can no longer be selected by workspace path; add `--logs` only to also remove retained diagnostics and emptied directories for stopped instances.
- **Prune refuses a mounted path:** Unmount the reported path before retrying. Cybervisor never crosses or removes a mount point during cleanup, even with `--sudo`, and reports the intersecting mount point.
- **Prune `--older-than` or `--json` behaves unexpectedly:** Plain prune scans all canonical instances for the invoking user, while `--workspace PATH` optionally limits the selection. `--older-than` accepts only `<N>s|<N>m|<N>h|<N>d` (e.g. `30m`, `2h`, `7d`), filters stopped candidates by most recent modification time, reports too-young instances as `already-clean` without modification, and never age-filters a live instance before reporting `skipped-live`. Invalid durations are rejected before any deletion. `--json` writes one JSON object to stdout with `instances` and `summary` (`total`, `pruned`, `skipped`, `failed`, `bytes`, `dry_run`) while human output stays on stderr so stdout remains parseable; `--dry-run` renders the identical shape with intended actions.
- **Exec command arguments are parsed unexpectedly:** A bare command works (`cybervisor sandbox exec opencode`), and `cybervisor sandbox exec -- <argv...>` remains available as an explicit separator. Cybervisor executes the argv vector directly and preserves the child exit status; use `sh -c '...'` explicitly for pipelines, redirects, or other shell syntax. Configure `--mount` and `--docker` only when starting `cybervisor sandbox`, not on exec.
- **Custom external daemon socket is rejected:** Share only the existing private parent read-write at the identical absolute path, for example `--socket /run/user/1000/cv/daemon.sock --mount /run/user/1000/cv:/run/user/1000/cv:rw`. Read-only, remapped, COW-only, or broader shadowing mounts are rejected.
- **Invalid `--mount` spec:** Each host path must already exist and be absolute after `~` expansion; bare `HOST` and `HOST:SANDBOX` default to `rw`. `--mount` is the ad-hoc override for project-defined `sandbox.mounts`, and its last value for a matching target wins for that startup. An invalid spec fails before any privileged setup and never uses Docker volume wording. Mount targets that overlap the private `/run/cybervisor/sandbox` supervisor runtime are rejected after symlink resolution; mount a specific socket or subpath outside that runtime instead of all of `/var/run`, which resolves to `/run` on standard Linux systems. Without `--docker`, no Docker socket is exposed.
- **Harness state disappears after teardown:** Cybervisor automatically persists the native Codex, Claude, OpenCode, and Antigravity stores, while Cursor project transcripts persist with the workspace. If a harness uses a nonstandard store, set its supported environment override before launch or add a narrow same-path `--mount` carve-out.
- **Sandbox task usage is missing on the host:** Restart the sandbox after upgrading so its launch-time mount plan includes the resolved `$CYBERVISOR_USAGE_DB` path or the default `~/.cybervisor/usage.sqlite3`. The database is an automatic read-write file carve-out; a path inside the workspace is already persistent.
- **Docker socket error:** `--docker` honors `unix://` `DOCKER_HOST` or the default socket path, but accepts only an accessible Unix socket and rejects a missing path, a non-socket file, or permission denial with distinct errors. It is opt-in and grants a path around filesystem write protection.
- **Write protection is not a security boundary:** The sandbox uses private mount and PID namespaces with a PID-1 supervisor but reuses the host kernel and network; it does not prevent reads, network access, privileged `chroot` escape, kernel attacks, host IPC access, read confidentiality, resource exhaustion, or `sudo`/root usability. Do not use it for untrusted workloads. Unrelated host `/run` sockets stay hidden, host mount tables show no sandbox mounts, and daemons that must read sandbox-only configuration must be started or restarted with `cybervisor sandbox-service` rather than a host service manager.

The sandbox daemon uses the same installed Cybervisor package as the host, so there is no container-image version to pull or compare.

### `cybervisor sandbox-service` reports `Not running inside a Cybervisor sandbox`

The control socket lives only in the sandbox's private `/run` at `/run/cybervisor/sandbox/supervisor.sock` and is reachable only from inside that sandbox's mount and PID namespace. Run the command from a shell, agent, or `cybervisor submit` task that is already inside the sandbox; running it from the host always produces this error and never contacts host `systemd`.

### `Sandbox service 'NAME' is already running` or `has no known start command`

- `start` fails if the named service is already in `starting` or `running` state; use `status` to inspect, then `stop` or `restart`.
- `restart` without a stored definition and without `-- ARGV...` fails with `has no known start command`; supply a command or `start` the service first. Cybervisor never guesses a start command.
- Service names must start with a letter or digit and may contain letters, digits, `.`, `_`, or `-` up to 64 characters; other names produce an invalid-name error.

### `Sandbox service 'NAME' failed to start` or `did not stop`

Inside the sandbox, `stdout:` and `stderr:` point under `/run/cybervisor/sandbox/service-logs/`; the corresponding host files are `/tmp/cybervisor-sandbox-<uid>/<workspace-hash>/service-logs/NAME.stdout.log` and `NAME.stderr.log`, and remain readable after teardown until temporary storage is cleaned. A startup failure surfaces the daemon's real stderr, including address-in-use on port conflicts on the shared host network. A stop failure indicates the graceful period expired and a forced termination was required; the error still names the service and its logs, and `status` confirms the final state. Alternate-user requests are rejected as unsupported and port conflicts are normal startup failures, not port remapping.

---

## Process Cleanup

### Agent subprocess hangs

- **OpenCode serve** starts an isolated `opencode serve` process per stage. Cybervisor shuts it down via `POST /instance/dispose` when available, otherwise with the same `terminate_process()` sequence (SIGTERM, then SIGKILL). Startup failures and cancellations also terminate the serve process group.
- **Codex** runs synchronously through the SDK. Cancellation is a no-op until the active turn returns; SDK resources then close normally.
- **In-process adapters (Claude and Cursor)** use cooperative SDK cancellation.
- **Antigravity** sends SIGINT to the `agy` process group, waits briefly for an interrupted result, then applies bounded SIGTERM/SIGKILL escalation.
- If any agent subprocess persists beyond 12 seconds after stage completion, the pipeline-level process sweep should still catch it.

### Agent-spawned processes remain after pipeline finishes

cybervisor terminates descendant processes at two points: after each stage (process group kill plus individual PID fallback) and after the full pipeline (process-tree sweep). If a process survives both:

- Check disposable `.cybervisor/logs/cybervisor.log.jsonl` for entries with `"status": "Cleanup"` — these show which PIDs were targeted and whether SIGTERM/SIGKILL was sent.
- A process that called `setpgid` or `setsid` to leave the agent's process group and was then reparented to init (because its parent exited) may not be discoverable by the pipeline-level sweep. This is a known limitation.
- To check for remaining processes: `ps aux | grep -E 'vite|npm|node'` or use `psutil` to walk the process tree from the cybervisor process.

### Cleanup logs show "already exited" messages

This is normal and expected. When a process exits between discovery and termination, cybervisor logs a warning and continues. These messages confirm best-effort cleanup is working correctly.

---

## Batch Submit (`--path`)

### Batch stops after one file fails

This is expected behavior. `--path` stops on the first non-zero exit code so you can inspect and fix the problem before continuing.

- The failing plan stays at the top level.
- Plans already queued or still being written remain untouched.
- Files already moved to `completed/` are skipped on re-run.
- A recovery invocation builds a new queue from the remaining ready plans.

```bash
# Fix the issue, then re-run the same command
cybervisor submit --path prompts/
```

### Later plans in a batch ignore `--start-from`

This is intended. `--start-from` and `--resume` apply only to the first plan submitted in the current invocation.

- A recovery run can continue the first remaining plan at the selected stage.
- Every later plan runs from the first configured stage with a fresh session.
- `--end-after` and `--end-before` still apply to every plan in the batch until cleared.

### Operator `end` stops the whole batch

While `submit --path` is running, `cybervisor end --after <stage>` or `cybervisor end --before <stage>` is an operator halt, not a per-plan boundary. The current plan remains in the source directory, later plans are not submitted, and the batch exits successfully with status `0`. Re-run the batch when you want to process the retained plan.

If the active task has already passed the requested stage, it cannot reach that stage boundary. Cybervisor lets the task finish, moves its completed plan to `completed/`, and carries the boundary into the next submitted task. Thus `cybervisor end --before Plan` during Commit finishes the current Commit task, creates task 2, and halts task 2 before its Plan stage executes; the second plan stays pending in the source directory.

Submit-time `submit --end-after` and `submit --end-before` boundaries also stop the batch when reached, leaving the current and later plans pending. Run `cybervisor end --clear` before the runner commits the boundary decision to let the current task complete and move to `completed/`, then drop the boundary for later plans in that batch process. The clear is best-effort near a stage boundary and does not change flags for a new `submit --path` invocation.

### `--path` directory has no `.md` files

The initial discovery must find at least one ready `.md` file at the top level. Non-`.md` files are ignored, and subdirectories such as `completed/` are not searched recursively.

```bash
ls prompts/*.md   # confirm .md files exist at the top level
```

If a Markdown plan exists but the command still reports no ready files, it may have changed during the approximately 0.5-second readiness interval. Finish writing the file, wait briefly, and invoke the command again. For automation, write a temporary file and atomically rename it to its final `.md` name.

### A changing plan was deferred

A deferral message means the plan's size or modification time changed, or the file disappeared, between the two readiness observations. Cybervisor does not read or queue that candidate. It can join a later scan after it becomes stable.

When the active queue is exhausted, only one final bounded scan is required. If the file is still unstable then, the command exits normally rather than watching forever. Run `submit --path` again after the file is complete.

### A plan added after completion was not submitted

The command stops after its queue is empty and a final readiness scan finds no new ready plan. A file published after `No pending plans remain` or after process exit belongs to the next invocation. Dynamic discovery is limited to an active batch; it is not a persistent directory watcher.

### Files are processed in the wrong order

The initial ready group is sorted lexicographically. Each later discovery group is also sorted, then appended behind every plan already waiting. A later plan never jumps ahead of the existing queue. Use zero-padded names for predictable ordering:

```
01-first-task.md    # processed first
02-second-task.md
10-tenth-task.md    # not between 01 and 02
```

### Concurrent batch runs against the same directory

No locking is applied to the prompt directory. Running two `--path` submissions against the same directory concurrently may cause race conditions (e.g., both trying to move the same file to `completed/`). Use separate directories or run batches sequentially.
