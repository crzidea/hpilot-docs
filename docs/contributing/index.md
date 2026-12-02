# Contribute to Harness Pilot

> **Audience: Developers**

The Python repository contains the CLI, daemon, harness adapters, and the canonical Markdown guides. Release tags publish the Python package. The sibling `hpilot-docs` repository builds and hosts the documentation site.

## Set up a checkout

Read the repository’s [contributor conventions](https://github.com/crzidea/hpilot/blob/main/AGENTS.md). From the CLI repository, install the locked dependencies and run the same checks you’ll use after a change.

```bash
uv sync
uv run ruff check src/
uv run mypy --strict src/
uv run pytest
```

Test pipelines in a disposable workspace. The scaffold demo creates one and prints the commands to use there. For verify-stage tests, use the isolated smoke script. [Test Harness Pilot](testing.md)

## Find the right reference

| Work area | Start here |
| --- | --- |
| CLI entry points, service boundaries, and the source tree | [Architecture](architecture.md) |
| Attempt lifecycle, continuation, cancellation, and logging | [Pipeline runtime](runtime.md) |
| Implementing a coding harness integration | [Add a harness adapter](adding-an-adapter.md) |
| Building a client for the daemon or workspace MCP service | [Daemon WebSocket protocol](websocket-protocol.md) · [Workspace MCP protocol](mcp-protocol.md) |
| Reproducing harness behavior with a native tool | [Native session verification](native-sessions.md) · [OpenCode V2 verification](opencode-verification.md) |
| Refreshing SDK dependencies or publishing a package | [Release the CLI](releases.md) |

## Edit documentation

Edit `docs/` in the CLI repository. Put user workflows and configuration in the relevant guide, and reflect changes to the first-run experience in the README. Use `Harness Pilot` for the product, `hpilot` for its command, and **harness** for a coding tool the pipeline runs. An **adapter** is the code that integrates one harness. Preserve native commands, SDK names, and protocol fields when quoting them.

When moving a page, update its links, `src/hpilot/cli/docs.py`, and the wheel data directories in `pyproject.toml` if the directory is new. In the sibling `hpilot-docs` checkout, update the navigation in `.vitepress/config.mjs` and the public redirects for moved URLs. Run `npm run build` there to refresh the tracked site snapshot and check the rendered site. Each repository tracks its own changes.
