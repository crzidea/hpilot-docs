# Read usage history

> **Audience: Users**

Run `hpilot usage` in a workspace to see how much time its stages took and how many tokens each harness reported. The command reads local records for both standalone runs and daemon tasks. You can use it while the daemon is stopped.

```bash
hpilot usage
hpilot usage --task-id TASK_ID --group-by task
hpilot usage --all-workspaces --group-by workspace
```

## Filter the report

By default the report includes all recorded time for the current workspace and groups harness-backed attempts by stage and harness. A task ID searches across workspaces unless you also give `--workspace`.

```bash
hpilot usage --stage Implement --stage Verify
hpilot usage --harness codex --executor agent
hpilot usage --effort high --group-by model
hpilot usage --executor command
hpilot usage --from 2026-07-01 --to 2026-07-31 --group-by date --period week
```

Repeated values for the same filter match any of those values. Different filters all have to match. `--executor agent` is the CLI spelling for harness-backed stages. Use `--executor command` for shell stages, which have no model, harness, or effort to filter on.

Group by workspace, stage, harness, model, effort, a supported stage pair, task, or date. Date grouping accepts day, ISO week starting Monday, or month. Date-only `--from` and `--to` include whole local dates. A timestamp with an explicit offset uses that offset.

## Understand the totals

- **Time** is the sum of the matching attempt durations, including hooks and retries. For a daemon task, recording starts when the task gets its execution slot. Time spent waiting in the queue is excluded.
- **Tokens** are normalized into uncached input, output, cache reads, and cache writes. The total is the sum of those four. Reasoning is reported separately as part of output. Older records can retain the provider convention used when they were collected.
- **Coverage** tells you how many harness attempts reported a value. `unknown` means the field was unavailable, and `(partial)` means only some attempts supplied it. A total requires all its components. Shell stages have zero token usage.
- **Native counters** come from the harness. For OpenCode, the change in session counters includes the root and its children, with native reasoning included in output. Antigravity uses completed prompt counters. Its context-window meter measures a different quantity. Native OpenCode USD estimates appear in the stage log.

## Where records live

```mermaid
flowchart LR
    A[Standalone run or daemon task] --> S[Task and stage attempts] --> D[(Local SQLite database)]
    D --> Q[hpilot usage] --> R[Filtered report]
```

The default database is `~/.hpilot/usage.sqlite3`. Set `HPILOT_USAGE_DB` to use a different file. Records contain identifiers, workspace paths, timestamps, status, effective settings, and available usage. Prompts, replies, and credentials are excluded. Older databases migrate automatically, and previously unrecorded effort appears under `default`.

To stop adding rows, put the following in the active runtime settings. You can still query the history already recorded.

```yaml
usage_recording:
  enabled: false
```

Optional Elasticsearch reporting is configured independently. A local or remote recording failure produces a diagnostic and the task continues. [Usage reporting](../configuration.md#usage-reporting)

To erase local history, wait for every process using this database to finish, then remove the database and any SQLite companion files ending in `-wal` and `-shm`. Disabling recording alone keeps the existing rows.
