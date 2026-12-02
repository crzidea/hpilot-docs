# Daemon and batch problems

> **Audience: Users**

## The daemon is unreachable

Look at the endpoint in `hpilot status`. Run it in the same workspace as `hpilot serve`, or pass the same absolute `--socket` path to both commands. A client in a subdirectory looks for a different socket. For TCP, pass matching connection flags or configure `server.transport: tcp`.

```bash
hpilot status --host 127.0.0.1 --port 8765
```

For an overlong Unix socket path, choose a short private parent directory (mode `0700`) and pass `--socket` on both sides. For a permission or ownership error, correct the directory or choose another private path. Leave the daemon’s lock, socket, and ownership record under its control. On restart the daemon can reclaim a recorded, matching inactive socket. [Select an endpoint](../operations/daemon.md#select-an-endpoint)

## Submit reports an unknown outcome

The daemon previously accepted the task, but the client could not recover the event stream. Restore connectivity and look up the ID printed by `submit`. The original task might still be running.

```bash
hpilot status --task-id TASK_ID
hpilot attach TASK_ID
```

The daemon keeps a bounded sequence of events per task and expires completed tasks after the configured retention period. Inspect `.hpilot/logs/services/daemon.jsonl` for connection diagnostics if replay is unavailable. A batch leaves its current and later plans pending when the outcome is unknown.

## A submission is rejected or a process keeps running

`nested_task_rejected` means the submitted workspace already has an active task. Follow it with `hpilot attach`, wait for completion, or cancel that task explicitly. For a standalone run, use its owning terminal handle.

If a child process persists after a run, inspect the `Cleanup` records in `.hpilot/logs/hpilot.log.jsonl` for the processes Harness Pilot owned and tried to stop. A process that both detached and was reparented can escape that cleanup. Use the service’s own stop mechanism or its original launch handle. An “already exited” cleanup entry means the child stopped between discovery and cleanup.

## A plan stays in the batch directory

| Symptom | Why it happens and what to do |
| --- | --- |
| The batch exits nonzero after one plan | The task failed or its outcome is unknown. Resolve the current task, then rerun `hpilot submit --path prompts/`. Completed files are already under `completed/`. |
| The batch exits successfully before finishing a plan | The runner reached a stop boundary. The current plan stays pending so it can be processed in full later. |
| A file is present but no ready plans were found | Use a top-level `.md` file with stable size and modification time across both readiness checks. Publish it by renaming a completed temporary file. |
| Later plans ignore `--start-from` | The starting stage and `--resume` apply only to the first plan in that invocation. |
| New files appear out of order or after exit | Each new group is sorted and appended after the existing queue. Start another batch for plans published after the final scan. |

An operator-set boundary for a stage already passed can carry into the next task after the current plan completes. A timely `hpilot end --clear` removes the boundary from the active task and subsequent plans in that batch process. [Batch boundaries and recovery](../operations/batch-submission.md#stop-a-batch)
