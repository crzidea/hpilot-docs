# Release the CLI

> **Audience: Developers**

Harness Pilot publishes the `hpilot` Python package from a version tag in the CLI repository. The documentation site has a separate deployment workflow.

## Update a checkout

After updating the checkout, run `uv sync` to install the dependency versions in `uv.lock`. To refresh only the coding SDKs and test the new resolution, run the following from the CLI repository.

```bash
uv lock --upgrade-package claude-agent-sdk --upgrade-package openai-codex --upgrade-package cursor-sdk
uv sync
uv run mypy --strict src/
uv run pytest
```

Package requirements state the minimum needed capabilities. The lockfile records the versions used in the development environment. If you installed the project as an editable `uv` tool, `uv tool install -e . --force` refreshes that tool installation.

## Publish a release

From a clean CLI checkout, select a `patch`, `minor`, or `major` bump. For a patch release, run the following.

```bash
./scripts/publish.sh patch
```

The script updates the version and lockfile, creates the release commit and annotated version tag, and pushes them. The tag triggers `.github/workflows/release.yml`, which tests the CLI, builds the source distribution and wheel, and publishes through the PyPI trusted publisher.

```mermaid
flowchart LR
    C[Clean checkout] --> B[Bump version and refresh lockfile] --> T[Push commit and tag]
    T --> V[Run release checks] --> P[Build and publish Python package]
```
