# Cloudflare Workers deployment

This repository builds the static wiki for the existing Worker `spatial-knowledge-graph`. Workers Builds connects GitHub pushes to its build and deployment process.

## Production settings

Open **Workers & Pages → spatial-knowledge-graph → Settings → Build/Builds**.

| Setting | Value |
| --- | --- |
| Git repository | `rajakhuzairie/Spatial-Knowledge-Graph` |
| Production branch | `main` |
| Root directory | `/` (repository root) |
| Build watch paths: include | `*` |
| Build watch paths: exclude | Empty |
| Disable builds | Off |
| Python version | `3.12`, declared in `.python-version` |

**Build command**

```bash
pip install -r requirements-docs.txt && python -m mkdocs build --strict
```

**Production deploy command**

```bash
npx wrangler deploy --assets ./site
```

`wrangler.jsonc` sets the Worker name, compatibility date and assets directory. `npx wrangler deploy` also works because the assets directory is already configured as `./site`.

**Version command for the existing nonproduction workflow**

```bash
npx wrangler versions upload --assets ./site
```

This uploads a version without promoting it to the active production deployment. `wrangler dev` starts a local development server and is not a build deployment command.

## Custom domain

`wiki.geoai.my` is attached to this Worker as a **Custom Domain**. Manage the attachment in the Worker's **Domains** tab (or **Settings → Domains & Routes** in the older dashboard). Cloudflare manages its DNS record and certificate.

## Verify automatic deployment

1. Push a source change to `main` and note the Git commit SHA.
2. Open the Worker's **Deployments** tab and select the **Build** link for the new activity. Check that the build uses that same commit and branch.
3. Confirm both the build and deploy commands succeed, then identify the resulting Worker version.
4. Confirm that version is the **Active Deployment** serving the custom domain.
5. Open [the wiki](https://wiki.geoai.my/), [the explorer](https://wiki.geoai.my/explorer/), [the schema studio](https://wiki.geoai.my/studio/) and [Cartography Studio](https://wiki.geoai.my/cartography/). Check that the expected navigation and content are present.

A GitHub push, a completed build, or an uploaded version alone does not prove that production updated. Confirm the active deployment and live pages.

## If automatic deployments stop

Check the Git repository connection under **Settings → Build/Builds**. If Cloudflare reports that the project is disconnected, use **Manage** to inspect the existing **Cloudflare Workers & Pages** GitHub App installation. Sign into the repository owner's account, confirm the app is active and this repository is selected, and preserve access for any other selected repositories.

App installation and personal GitHub authorization are separate. Complete Cloudflare's authorization flow if requested, then return to this existing Worker and refresh its connection status. If the warning persists, follow the official GitHub integration recovery guidance linked below.

Once connected, verify the production branch, watch paths and commands above, then trigger and inspect a build for the intended commit. A manual asset upload can update the site without restoring automatic Git deployments.

## Official guidance

- [Workers Builds and build history](https://developers.cloudflare.com/workers/ci-cd/builds/)
- [Build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/)
- [GitHub integration and recovery](https://developers.cloudflare.com/workers/ci-cd/builds/git-integration/github-integration/)
- [Build watch paths](https://developers.cloudflare.com/workers/ci-cd/builds/build-watch-paths/)
- [Worker Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/)
