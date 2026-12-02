---
title: hpilot (Harness Pilot) Documentation
---

# hpilot (Harness Pilot) Documentation

> **Audience: All** — New and experienced users, operators, and contributors.

This directory contains all user-facing and contributor-facing documentation for `hpilot`. Each document declares its audience at the top (Users, Developers, or All).

## Web documentation site

These Markdown files are the canonical source for the public docs site built from the workspace `hpilot-docs/` project. Edit files here, then run `npm run sync` in `hpilot-docs/` to refresh the site. See `hpilot-docs/README.md` for local preview, build, and Cloudflare Workers deployment.

## New Users — Start Here

1. Read the [project README](https://github.com/crzidea/hpilot) for a high-level overview, installation, and quick start.
2. Follow the [Getting Started](/getting-started.html) tutorial for a guided first run.
3. If something goes wrong, check [Troubleshooting](/troubleshooting/index.html).

## Architecture Overview

For the repository layout and package structure, see [Development](/development.html). For component-specific runtime details:

- CLI commands, daemon usage, and skill management: [Runtime and Daemon — User Guide](/runtime-user.html)
- Pipeline internals, adapter details, and generated artifacts: [Runtime and Daemon — Developer Reference](/runtime-internals.html)
- Daemon WebSocket protocol and message schema: [WebSocket Protocol](/websocket-protocol.html)
- Pipeline stages, contracts, and routing design: [Pipeline Authoring Guide](/pipeline-authoring.html)
- [Testing](/testing.html) covers smoke tests and demos. The [testing reference](/testing-dev.html) covers developer fixtures.

## User Guides

| Document | What it covers |
|----------|---------------|
| [Getting Started](/getting-started.html) | Step-by-step tutorial from install to first pipeline run |
| [Configuration Reference](/configuration.html) | `hpilot.yaml`, `~/.hpilot/config.yaml`, global/verifier settings, and CLI commands |
| [Stage Configuration Reference](/stage-configuration.html) | Per-stage model/effort overrides, contracts, goal mode, and runtime fields |
| [Pipeline Authoring Guide](/pipeline-authoring.html) | Designing stages, contracts, routing, and stage prompts |
| [Runtime and Daemon — User Guide](/runtime-user.html) | Daemon commands, client interaction, live stderr output, native session discovery, skill disable/restore, signals |
| [Batch Submission](/batch-submit.html) | Directory-based `submit --path`, atomic readiness checks, and batch boundaries |
| [OAuth-Protected Workspace MCP Server](/mcp-server.html) | OAuth 2.1 Streamable HTTP access to workspace file and command tools for remote clients |
| [Updating](/updating.html) | Install, upgrade, and migration workflows |
| [Shell Completions](/completions.html) | Bash tab completion setup and comparison |
| [Local Usage Metrics](/usage-metrics.html) | Private task history, filters, grouping, and token coverage |
| [Troubleshooting](/troubleshooting/index.html) | Common issues and resolutions |
| [Testing](/testing.html) | Mock harness, demo pipelines, and Unix daemon checks |
| [Claude Code Harness Guide](/agents/claude.html) | Claude Code adapter SDK configuration, autonomous operation, and permission enforcement |
| [Cursor Harness Guide](/agents/cursor.html) | Cursor adapter configuration, SDK integration, and auth |
| [OpenCode Harness Guide](/agents/opencode.html) | OpenCode adapter serve mode, configuration injection, and timeouts |
| [Antigravity Harness Guide](/agents/antigravity.html) | Official `agy` CLI setup, authentication, permissions, and troubleshooting |
| [Codex Harness Guide](/agents/codex.html) | Official SDK runtime, autonomous continuation, and Git-backed enforcement |

## Developer Guides

| Document | What it covers |
|----------|---------------|
| [Agent Architecture Reference](/agent-architecture.html) | Stage execution lifecycle, verifier gates, adapter overview, and stage fields |
| [Runtime and Daemon — Developer Reference](/runtime-internals.html) | Pipeline lifecycle, adapter compatibility, generated artifacts |
| [Native Session Verification Report](/native-session-verification.html) | Metadata-only evidence for native session persistence and discovery boundaries |
| [OpenCode V2 Verification](/opencode-v2-verification.html) | Developer evidence and opt-in smoke tests |
| [Testing Reference](/testing-dev.html) | Unit tests, the mock API server, and daemon fixtures |
| [Updating — Developer Reference](/updating-dev.html) | Repo update and release publishing |
| [Development](/development.html) | Repository layout, local setup, tests, and release workflow |
| [Adding an Adapter](/contributing/adding-an-adapter.html) | Maintainer contract for new harness adapters |
| [WebSocket Protocol](/websocket-protocol.html) | Daemon message schema, connection lifecycle, chunking |
