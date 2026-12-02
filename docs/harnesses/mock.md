# Try the mock harness

> **Audience: Users**

The built-in mock returns a fixed reply and can write a stage result. Use it to try routing and logs on your machine without a coding CLI or a model account. The example below also runs a real shell command, so you can see where the pipeline went.

## Create a disposable workspace

With Harness Pilot installed, run the following in a Unix shell. The local settings file selects the mock for this directory.

```bash
mkdir -p hpilot-demo/.hpilot
cd hpilot-demo
printf 'harness: mock\n' > .hpilot/config.yaml
```

In this new directory, save the following as `hpilot.yaml`.

```yaml
stages:
  - name: Review
    prompt: Review the sample.
    contract:
      required_tasks:
        - Read the sample
      routes:
        READY:
          next_stage: Finish
  - name: Finish
    command: "echo Review passed > result.txt"
```

## Run it and check the result

```bash
hpilot validate
hpilot run
cat .hpilot/contracts/artifacts/Review.yaml
cat result.txt
```

Review writes `Status: READY` and lists `Read the sample` under `Completed Tasks`. The runner follows the route to Finish. The shell writes `Review passed` into `result.txt`. Both stages already have their instructions, so this example takes no prompt.

```mermaid
flowchart LR
    R[Mock runs Review] --> A[Review.yaml records READY] --> F[Shell runs Finish] --> O[result.txt]
```

## What the mock can test

The mock selects the first configured route and emits `Status` and any required task names. It skips contracts whose routes all point to a different stage with no injected fields or required tasks. It supplies no substantive review text, injected field values, or planning documents. Use a real harness to exercise a pipeline that depends on those outputs. [Choose a harness](../index.md#choose-a-harness)
