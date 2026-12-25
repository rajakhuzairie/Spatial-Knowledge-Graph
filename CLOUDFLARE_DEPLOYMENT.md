# Cloudflare Pages Deployment

Repository: rajakhuzairie/Spatial-Knowledge-Graph

1. Create a Cloudflare Pages project connected to this GitHub repository.
2. Production branch: main.
3. Framework preset: None.
4. Build command: pip install -r requirements-docs.txt && python -m mkdocs build --strict
5. Output directory: site.
6. Environment variable: PYTHON_VERSION=3.12.
7. Add wiki.geoai.my under Pages → Custom domains and follow Cloudflare DNS verification.

The hostname must be pointed to the assigned Cloudflare Pages project, not an arbitrary IP. A successful GitHub push does not establish that Cloudflare Pages is live.
