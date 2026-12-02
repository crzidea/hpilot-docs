# Contracts and routing

> **Audience: Users**

A contract defines how a harness stage reports its outcome. You define the allowed statuses and the fields each needs. The harness writes one YAML result. Harness Pilot reads it locally and follows the route for the selected status.

## Define two outcomes

In this pipeline, Review either finishes the run or sends findings to Revise. The prompt describes the review itself. The contract supplies the instructions for writing the result.

```yaml
stages:
  - name: Review
    prompt: Check whether the installation instructions in README.md work.
    contract:
      required_tasks:
        - Check the installation steps
      fields:
        Findings:
          description: What failed and how to reproduce it.
          example: The setup step refers to install.sh, which is missing.
      routes:
        APPROVED:
          description: The documented steps work as written.
        NEEDS_REVISION:
          description: A reader would get stuck following the instructions.
          next_stage: Revise
          injections: [Findings]
  - name: Revise
    prompt: Correct the installation instructions using the review findings.
    contract:
      routes:
        UPDATED:
          description: The instructions have been corrected.
```

After choosing `NEEDS_REVISION`, the harness would write this to `.hpilot/contracts/artifacts/Review.yaml`.

```yaml
Status: NEEDS_REVISION
Completed Tasks:
  - Check the installation steps
Findings: The setup step refers to install.sh, which is missing.
```

Harness Pilot adds `Findings` to the Revise prompt under `Messages from previous stage:`. On the `APPROVED` route the artifact would include only `Status` and `Completed Tasks`. A route with no destination ends the pipeline.

```mermaid
flowchart LR
    R[Review] --> A{Valid result?}
    A -->|No| C[Send correction within retry budget]
    C --> R
    A -->|APPROVED| E[Finish]
    A -->|NEEDS_REVISION and Findings| V[Revise] --> E
```

## Result fields

| Key | Where it goes | Meaning |
| --- | --- | --- |
| `routes` | Contract | Maps each accepted status to its outcome. |
| `description` | Route | Explains when the harness should select this outcome. Keep it specific to the status. |
| `next_stage` | Route | Case-sensitive name of the next stage. An absent or null destination ends the run. |
| `injections` | Route | Ordered field names to pass to the next stage. A selected field needs a value in the result. |
| `ignore_max_iterations` | Route | Set to the YAML boolean `true` to keep this route on a limiting visit. |
| `fields` or `field_definitions` | Contract | Maps field names to descriptions and example values. Supply `description` and `example` or `examples` for each injected field. `field_descriptions` also accepts a name-to-description mapping. |
| `required_tasks` | Contract | A checklist the harness must complete for every status. |

Use capitalized `Status` in the artifact and spell the configured route key exactly. Include only the selected route’s fields and, when configured, `Completed Tasks`. Unknown keys, missing values, or an unrecognized status trigger a correction that identifies the path and the fields to repair. Routed fields are also available as prompt variables, for example `{latest_contract_findings}` for `Findings`.

## Required tasks

Each entry in `required_tasks` is a nonempty string. Surrounding whitespace is trimmed and duplicate tasks are removed in order. In the artifact, `Completed Tasks` must be a YAML list containing every configured task with the same wording. Order can vary and extra completed tasks are allowed. The checklist stays with the artifact. Only fields listed in `injections` are passed to the next stage.

If tasks are missing, the harness receives their names together with any status or field corrections. A completed repair turn uses a slot from the stage’s `max_retries` budget. Review the evaluation log to see why a result was rejected. [Run logs](../operations/run-a-pipeline.md#read-the-run-logs)

## Review loops

Use a loop when the work itself changes during review. This stage reviews again after making an edit. On the third successful visit, the runner advances to Verify even if the reviewer selected `EDITED`.

```yaml
stages:
  - name: Review
    prompt: Check the documentation. Fix any mistakes and review the revised text on another pass.
    max_iterations: 3
    max_iterations_next_stage: Verify
    contract:
      routes:
        READY:
          description: The documentation passed review as written.
          next_stage: Verify
        EDITED:
          description: This pass changed the documentation.
          next_stage: Review
  - name: Verify
    command: test -s README.md
```

Strict validation requires a positive `max_iterations` for a contract route that points directly back to its own stage. On reaching the limit, Harness Pilot uses the forced destination or advances in list order if none is configured. A route with `ignore_max_iterations: true` can still leave the stage or finish with its injections intact. It cannot route back to itself. For loops involving several stages, choose limits that lead out of the whole loop. [Visits and retries](stages.md#visits-and-retries)

Run `hpilot validate --show-guidance` after changing statuses or fields. It renders status-specific examples and checks that each injected field has an example. Keep any status references in your own prompt aligned with the route names.
