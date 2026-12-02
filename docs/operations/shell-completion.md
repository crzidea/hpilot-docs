# Bash completion

> **Audience: Users**

To complete commands and flags such as `--start-from` in Bash, load the built-in script.

```bash
source <(hpilot completion bash)
```

Put that line in `~/.bashrc` to load it in new terminals.

## Complete stage and harness names

For suggestions that depend on your project, install the completion extra and use `argcomplete`.

```bash
uv tool install --with-executables-from argcomplete 'hpilot[completions]'
eval "$(register-python-argcomplete hpilot)"
```

Use the `eval` line in `~/.bashrc` for this mode. Stage suggestions are read from the current directory’s `hpilot.yaml`.

| Completion | Built-in script | With argcomplete |
| --- | --- | --- |
| Commands, flags, and template choices | Yes | Yes |
| Stage names for start and stop boundaries | — | Yes |
| Harness names for `hpilot use` | — | Yes |
| Document names for `hpilot docs` | — | Yes |
