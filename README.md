# Harness Pilot documentation site

> **Audience: Developers**

This repository builds the public Harness Pilot guides with VitePress. Edit the Markdown in the sibling `hpilot/docs/` checkout. The `docs/` directory here is the tracked site snapshot.

## Preview an edit

Use Node.js 22 or newer and npm. From this repository, install the locked dependencies, refresh the snapshot, and start VitePress.

```bash
npm ci
npm run sync
npm run dev
```

After editing the canonical Markdown, run `npm run sync` again. When you add or move a page, update the menus in `.vitepress/config.mjs`. Put redirects for moved public URLs in `public/_redirects`.

## Build and publish

```bash
npm run build
npm run preview
```

`build` syncs first and writes the static site to `.vitepress/dist/`. When the sibling checkout is unavailable, the sync script uses the committed snapshot. Commit the refreshed `docs/` alongside navigation changes so an isolated build has the same content.

```mermaid
flowchart LR
    C[CLI repository docs] -->|npm run sync| S[Site snapshot]
    S --> B[VitePress build]
    A[Site public assets and redirects] --> B
    B --> D[Cloudflare Workers Static Assets]
```

Relative Markdown links between guides work both in the source repository and on the site. The sync script rewrites links to Markdown outside the docs tree to the corresponding CLI repository page on GitHub. VitePress builds the local search index and turns internal links into site URLs.

Cloudflare Workers Builds deploys pushes to `master` on both custom domains in `wrangler.toml`. For local Cloudflare testing against the built files, use `npm run wrangler:dev`. An authorized manual deployment uses `npm run deploy` with a Cloudflare account that can deploy the Worker. [Production site](https://hpilot.cybervisor.cv/) · [Alternate domain](https://hpilot.crzidea.com/)
