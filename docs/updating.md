# Updating Harness Pilot

> **Audience: Users**

Upgrade the copy installed by `uv`, then check the version.

```bash
uv tool upgrade hpilot
hpilot --version
```

Your settings and project pipeline live outside the installed package. `hpilot run` and `hpilot serve` can show a background notice when a newer release is available. If you work from an editable checkout, follow the [contributor instructions](contributing/releases.md#update-a-checkout).

## Import from Cybervisor

Before running `hpilot init` in a project you want to migrate, preview what the importer would copy. Review the output, then run the import.

```bash
hpilot import-cybervisor --workspace /path/to/project --dry-run
hpilot import-cybervisor --workspace /path/to/project
```

Omit `--workspace` to use the current directory. The importer skips missing sources and existing destinations. You can repeat it for additional projects.

| Source | Destination |
| --- | --- |
| `~/.cybervisor/config.yaml` | `~/.hpilot/config.yaml` |
| `.cybervisor/config.yaml` in the project | `.hpilot/config.yaml` |
| `cybervisor.yaml` | `hpilot.yaml` |
| Local Cybervisor usage database | `~/.hpilot/usage.sqlite3` by default |

`CYBERVISOR_USAGE_DB` and `HPILOT_USAGE_DB` override the database locations. The importer takes a consistent SQLite snapshot and creates private files. It leaves the source data in place. Keep project settings with credentials out of Git.

The imported pipeline uses Harness Pilot paths and drops the former top-level `sandbox` block. Check any external hooks or scripts that still refer to `CYBERVISOR_*` variables. Run `hpilot validate` from the imported project.

## Update an older pipeline

| Older setting | Current setting |
| --- | --- |
| Top-level `protected_paths` or `read_only_paths` | Put `read_only_paths` on each stage that should protect those paths. [Protect files](pipelines/stages.md#protect-files) |
| Singular `hook` | Use `verifier: {}` for the pipeline verifier and put its credentials under `llm` in the active runtime settings. [Verifier](configuration.md#verifier) |
| Placeholder arguments in `hooks.before_stage` or `hooks.after_stage` | Read `HPILOT_STAGE_NAME` and related environment variables inside the hook script. [Migrate hook scripts](pipelines/commands-and-hooks.md#migrating-placeholder-based-hooks) |
| Top-level `agents` in the runtime settings | Rename the credential block to `harnesses`. For per-stage runtime settings, use `stage_overrides`. [Older runtime settings](pipelines/runtime-overrides.md#older-settings-files) |

Old versions could leave `.hpilot/hooks/` or a hook socket in the workspace. Current evaluation decisions are recorded in `.hpilot/logs/evaluation-events.jsonl`.
