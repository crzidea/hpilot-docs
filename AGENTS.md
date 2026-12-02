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

- Use Harness Pilot in titles, navigation, and prose. Write `hpilot` when showing the CLI command. Use harness for the coding tool and adapter for its integration in Harness Pilot.
- Edit Markdown only in `../hpilot/docs/`.
- Never edit generated files under `hpilot-docs/docs/`; they are overwritten by `npm run sync`, then committed for isolated deployments.
- When adding or renaming pages under `hpilot/docs/`, update navigation in `.vitepress/config.mjs` and record moved URLs in `public/_redirects`.

## Documentation

- `README.md` covers first-run setup, the sync workflow, link rewriting, Wrangler deployment, and the production domains.
- `scripts/sync-docs.js`: Copies source docs, removes stale copies, and rewrites links to Markdown outside the source docs. VitePress includes site-owned assets from `public/` in the build output.

## Rules

- Do not change canonical Harness Pilot product documentation in `hpilot/docs/` unless the task requires it for site compatibility.
- Keep deployment configuration inside this subproject; do not add root-level CI or Wrangler config.
- Maintain the production custom domains in `wrangler.toml`.
