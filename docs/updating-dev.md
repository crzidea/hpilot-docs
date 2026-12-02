---
title: Updating `hpilot` (Developer Reference)
---

# Updating `hpilot` (Developer Reference)

> **Audience: Developers** — Contributors updating checkouts and publishing releases.

## Update The Repo During Development

If you are contributing to `hpilot`, update your checkout and then run the standard verification commands:

```bash
uv sync
uv run mypy --strict src/
uv run pytest
```

`uv sync` installs the versions recorded in `uv.lock`; it does not check for newer SDK releases on every run. To refresh the AI coding SDK snapshots, run `uv lock --upgrade-package claude-agent-sdk --upgrade-package openai-codex --upgrade-package cursor-sdk`, then `uv sync` and the adapter tests. hpilot's package requirements use minimum versions, so published installs can select newer compatible SDKs without waiting for a lockfile update.

## Publish A New `hpilot` Release

If you are preparing a new package release, use the repo helper from the repository root:

```bash
./scripts/publish.sh patch
```

The release workflow tests the CLI, builds the source distribution and wheel, and publishes them through PyPI trusted publishing. Configure the `hpilot` PyPI project to trust the renamed GitHub repository and its release workflow before tagging the first release.
