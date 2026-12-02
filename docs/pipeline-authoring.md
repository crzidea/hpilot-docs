# Pipeline Authoring Guide

> **Audience: Users**

A pipeline is an ordered list of jobs in `hpilot.yaml`. Use a shell command for a check the computer can make directly. Use a coding harness for work that needs judgment. Start with one path through the stages, then add routes for the outcomes that need different work.

## Start with a pipeline you can run

Save the following as `checks.yaml` in a spare directory. Prepare writes a file. Check fails if the file is empty. This example needs only Harness Pilot and a Unix shell.

```yaml
stages:
  - name: Prepare
    command: "echo ready > result.txt"
  - name: Check
    command: test -s result.txt
```

```bash
hpilot validate checks.yaml
hpilot run --config checks.yaml
cat result.txt
```

You should see `ready` in the file. The stages ran in list order. Each successful command exited with status zero.

## Add a review stage

For a project with a configured coding harness, append these two entries to the same `stages` list. Review checks the file and reports the outcome. Fix runs only when Review asks for a correction.

```yaml
  - name: Review
    prompt: Read result.txt and check that it contains the word ready.
    contract:
      required_tasks:
        - Check the contents of result.txt
      routes:
        APPROVED:
          description: The file contains the expected word.
        NEEDS_FIX:
          description: The file needs a correction.
          next_stage: Fix
  - name: Fix
    prompt: Read result.txt and correct its contents to the single word ready.
    contract:
      required_tasks:
        - Correct result.txt
      routes:
        FIXED:
          description: The file has been corrected.
```

```mermaid
flowchart LR
    P[Prepare] --> C[Check] --> R[Review]
    R -->|APPROVED| E[Finish]
    R -->|NEEDS_FIX| F[Fix]
    F -->|FIXED| E
```

Here `APPROVED` ends the pipeline even though another stage follows in the file. A contract route ends the run when it omits `next_stage`. Preview the generated instructions before running the edited file.

```bash
hpilot validate --show-guidance checks.yaml
```

On a run, look in `.hpilot/contracts/artifacts/Review.yaml` for the selected `Status`. The harness also records the exact required task under `Completed Tasks`. Harness Pilot validates this artifact locally. A production harness stage without a contract instead needs a configured verifier. [Verifier settings](configuration.md#verifier)

## Write prompts and routes

- Give each stage an observable result, such as a written plan, a reviewed diff, or a passing test. Use `{objective}` when the stage needs the request supplied to `hpilot run` or `hpilot submit`.
- Put shared instructions at the top of the pipeline. Put the work for one stage in its `prompt`. A `command` stage has its own set of allowed fields. [Stage settings](pipelines/stages.md) · [Commands and hooks](pipelines/commands-and-hooks.md)
- Put status meanings, routing decisions, artifact fields, and examples in `contract`. Harness Pilot generates writing instructions from that schema. If a prompt has a behavioral rule about a named status, update it whenever you rename that status.
- To pass a finding into the next prompt, declare a field, give it a realistic example, and name it in the route’s `injections`. A review that can route to itself needs a positive `max_iterations`. Choose what should happen when it reaches the limit. [Contracts and routing](pipelines/contracts.md)
- In a Spec Kit workflow, use the project’s discovery scripts to find the active feature files. In a standalone workflow, pass short findings or paths between stages. Keep durable project guidance in tracked files that future runs can read.
