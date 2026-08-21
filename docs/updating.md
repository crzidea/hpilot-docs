---
title: Updating `cybervisor`
---

# Updating `cybervisor`

> **Audience: Users** — Pipeline operators upgrading installations.

Use the update path that matches how `cybervisor` was installed.

## Automatic Background Upgrades

When you run `cybervisor run`, `cybervisor serve`, or `cybervisor sandbox`, cybervisor automatically checks PyPI for a newer version in a background thread. If a newer version is found, it logs an info-level notice suggesting the manual upgrade command. No pip subprocess is spawned — the upgrade takes effect on the **next** run.

Example log output when an upgrade is available:
```
Newer version available: X.Y.Z (current: A.B.C). Run `uv tool upgrade cybervisor` or `pip install --upgrade cybervisor` to update.
```

Key behavior:
- The check runs entirely in a daemon thread and never blocks the main process. Network timeouts (10 seconds) are swallowed silently.
- For `sandbox`, the upgrade check runs before privileged filesystem setup; the daemon uses the same installed host version.
- The current version is logged at startup as `cybervisor CLI X.Y.Z` for `run` and `cybervisor daemon X.Y.Z` for `serve`, including the daemon launched by `sandbox`.
- To upgrade, run `uv tool upgrade cybervisor` (or `pip install --upgrade cybervisor`).

## Release note: Linux filesystem sandbox cutover

The Docker-image sandbox runtime was removed. `cybervisor sandbox` is now Linux-only and uses a private mount namespace, OverlayFS, and `chroot` against the installed host filesystem. The `--image`, `--no-pull`, `--name`, and `--group-add` flags and the published sandbox image pipeline were removed; update automation to use `--mount` persistence carve-outs and ensure privileged setup is available. `--docker` now exposes only the opt-in host Unix socket and can bypass filesystem write protection.

## Update A Released Install

If you installed `cybervisor` from PyPI with `uv tool install cybervisor`, upgrade it in place:

```bash
uv tool upgrade cybervisor
cybervisor --version
```

This keeps your existing global configuration in `~/.cybervisor/config.yaml`.

If `cybervisor` is not installed yet, use:

```bash
uv tool install cybervisor
```

## Update An Editable Local Install

If you installed from a local checkout for development, reinstall the tool from the repo root so the executable points at the current source tree:

```bash
uv tool install -e . --force
cybervisor --version
```

Then refresh the project environment if dependencies changed:

```bash
uv sync
```

## Migration: `protected_paths` → `read_only_paths`

The top-level `protected_paths` key and the previous top-level `read_only_paths` key are no longer accepted in `cybervisor.yaml`. If your config contains either key, you will see a validation error with a migration hint at startup.

To migrate, move `read_only_paths` (or `protected_paths`) from the top level into individual stage definitions:

**Before (deprecated):**
```yaml
read_only_paths:
  - "src/**"
  - "tests/**"

stages:
  - name: Spec
  - name: Implement
```

**After (current):**
```yaml
stages:
  - name: Spec
    read_only_paths:
      - "src/**"
      - "tests/**"
  - name: Implement
```

The per-stage approach allows different write-protection patterns for different stages (e.g., design stages protect source code while implementation stages allow full write access).

## Migration: `hook` → `verifier`

The singular `hook` configuration key was renamed to `verifier`. Update any existing `cybervisor.yaml` before running the upgraded CLI:

```yaml
# Before
hook: {}

# Current
verifier: {}
```

The plural `hooks` key still configures trusted `before_stage` and `after_stage` lifecycle commands in `cybervisor.yaml`. The active global configuration now accepts the same mapping as user-level defaults. Pipeline phase strings replace those defaults and phase-level `null` disables them. Verifier settings remain under `llm` in `~/.cybervisor/config.yaml`.

Older releases could leave `.cybervisor/hooks/`, `hook_config.json`, snapshot files, or `.cybervisor/hook-events.sock` behind. The current release does not create or migrate these files. If they remain from an older run, remove them manually after confirming no older Cybervisor process is using them.
