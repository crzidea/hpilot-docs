# hpilot-docs Agent Guide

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

- Edit Markdown only in `../hpilot/docs/`.
- Never edit generated files under `hpilot-docs/docs/`; they are overwritten by `npm run sync`, then committed for isolated deployments.
- When adding or renaming pages under `hpilot/docs/`, update navigation in `.vitepress/config.mjs` so the sidebar and top nav stay complete.

## Documentation

- `README.md`: First-run setup, sync workflow, link rewriting, Wrangler deploy, and optional custom domain.
- `scripts/sync-docs.js`: Copies source docs, removes stale copies, rewrites cross-repo links, and copies `public/` assets into the site tree.

## Rules

- Do not change canonical hpilot product documentation in `hpilot/docs/` unless the task requires it for site compatibility.
- Keep deployment configuration inside this subproject; do not add root-level CI or Wrangler config.
- Leave the example custom-domain route disabled in `wrangler.toml` until DNS and Cloudflare zone ownership are confirmed.
