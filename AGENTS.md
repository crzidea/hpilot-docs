# Harness Pilot Documentation Site Agent Guide

## Project Overview

`hpilot-docs` builds a static VitePress site from `../hpilot/docs/` and deploys the output to Cloudflare Workers Static Assets. It does not host product logic, APIs, or dynamic Worker code.

## Development Commands

```bash
npm install
npm run sync
npm run dev
npm run build
npm run preview
npm run deploy
```

Run `npm run sync` after changing canonical docs and commit the refreshed `docs/` snapshot. Isolated builds without the sibling checkout use that committed snapshot.

## Documentation Source

- Use Harness Pilot in titles, navigation, and prose. Write `hpilot` when showing the CLI command.
- Edit Markdown only in `../hpilot/docs/`.
- Never edit generated files under `hpilot-docs/docs/`; they are overwritten by `npm run sync`, then committed for isolated deployments.
- When adding or renaming pages under `hpilot/docs/`, update navigation in `.vitepress/config.mjs` so the sidebar and top nav stay complete.

## Documentation

- `README.md` covers first-run setup, the sync workflow, link rewriting, Wrangler deployment, and the production domains.
- `scripts/sync-docs.js`: Copies source docs, removes stale copies, rewrites cross-repo links, and copies `public/` assets into the site tree.

## Rules

- Do not change canonical Harness Pilot product documentation in `hpilot/docs/` unless the task requires it for site compatibility.
- Keep deployment configuration inside this subproject; do not add root-level CI or Wrangler config.
- Maintain the production custom domains in `wrangler.toml`.
