# Submit a batch of plans

> **Audience: Users**

A batch turns a directory of Markdown plans into a series of daemon tasks. The contents of each file become one task’s prompt. Start the workspace daemon, put at least one finished plan in `prompts/`, then run the following from the project.

```bash
hpilot submit --path prompts/
```

For a predictable order, use filenames like `01-update-readme.md` and `02-check-examples.md`. On success, a processed plan moves to `prompts/completed/`.

## How plans enter the queue

```mermaid
flowchart TD
    S[Scan top-level Markdown files] --> Q[Append stable files in filename order]
    Q --> N{Ready plan?}
    N -->|Yes| T[Submit the next plan]
    T -->|Completed| M[Move plan to completed] --> S
    T -->|Failed, unknown, or halted| X[Keep pending plans and exit]
    N -->|No after final scan| E[Finish batch]
```

- Only top-level `.md` files are candidates. The batch checks size and modification time twice, about half a second apart. Publish a complete plan by renaming a temporary file to its final `.md` name.
- The first ready group is sorted by filename. After each successful task, the batch rescans and appends newly ready files behind the waiting ones. A changing file can join a later scan.
- Each source path is accepted once per invocation. When the queue empties, one last scan picks up recently published plans. Files added after exit wait for another invocation.
- A successful move replaces a same-named file in `completed/`. If the task itself already moved or removed its plan, the batch continues. Run one batch process per input directory to avoid competing moves.

## Stop a batch

| What happens | Where the plan goes | What happens next |
| --- | --- | --- |
| Task finishes normally | `completed/` | Submit the next ready plan. |
| Task fails or its outcome is unknown | Stays in the source directory | Stop and return a nonzero status. Check the task ID before resubmitting an unknown outcome. |
| Runner reaches `--end-after` or `--end-before` | Stays in the source directory | Stop the whole batch with exit status `0`. |
| Operator selects a stage the task has already passed and the task finishes normally | `completed/` | Carry the boundary into the next task. |

You can set the boundary on `submit` or change it with `hpilot end` while the batch is running. A timely `hpilot end --clear` removes it from the active task and later submissions in that batch process. Boundary changes take effect when the runner checks the next stage. [Change a running task](daemon.md#change-a-running-task)

## Recover a partial batch

After fixing a failure, rerun `hpilot submit --path prompts/`. Files in `completed/` are skipped. To resume the first remaining plan at a particular stage, use the following command.

```bash
hpilot submit --path prompts/ --start-from Implement --resume
```

`--start-from` and `--resume` apply to the first plan of that invocation. Later plans start at the beginning with fresh sessions. To identify the whole batch, supply `--task-id batch` and the daemon receives IDs such as `batch_1` and `batch_2`. `--path` supplies the prompt itself and is mutually exclusive with a positional prompt.
