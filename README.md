# Spatial Knowledge Graph

An open, cross-sector wiki and interactive ontology workspace, progressing from universal concepts through GIS disciplines to sector applications.

**Website:** [wiki.geoai.my](https://wiki.geoai.my/)

**Repository:** [rajakhuzairie/Spatial-Knowledge-Graph](https://github.com/rajakhuzairie/Spatial-Knowledge-Graph)

## Workspaces

- **Knowledge Explorer:** browse and search ontology concepts, properties and relationships.
- **Schema-to-Ontology Studio:** inspect draft extraction from local JSON Schema and simple SQL DDL. Source profiles do not bundle official standards.
- **Cartography Studio:** a taxonomy tree for maps, layers, feature classes, scale, CRS and symbology, with map preview, entity structure, style exports and explained map-type suggestions.

Cartography supports a portable vector subset: single-symbol, categorical and explicit numeric-class styles for points, lines and polygons, with basic labels. It generates ArcGIS SDK configuration, GeoServer SLD 1.0 and the editable SKG style definition. GeoServer preview requires a reachable WMS service and an existing matching layer.

Read the [cartography guide](docs/cartography-guide.md) and [standards references](docs/standards.md). The ontology and example styles are project drafts. Generic samples are illustrative; raster rendering, arbitrary reprojection and full standards conformance are not claimed.

## Local preview

Python 3.12 and the documentation dependencies are sufficient to build the static site:

```bash
python -m pip install -r requirements-docs.txt
python -m mkdocs serve
```

The generated site includes the JavaScript modules and style data in `docs/cartography/`. ArcGIS map preview loads the SDK from its CDN; the style editing and export logic is local browser code.

## Validation

```bash
node --test tests/*.test.mjs
python scripts/build_cartography_registry.py --check
python -m mkdocs build --strict
```

After editing `docs/cartography/knowledge.json`, run `python scripts/build_cartography_registry.py` to regenerate the RDF/Turtle and registry JSON. The dependency-free script's `--check` mode verifies that those outputs remain synchronized. They are project-authored draft definitions, not certified standard ontologies.

The engine tests exercise format conversions and validation rules. A passing static build does not verify a remote GeoServer deployment or every browser's rendering behavior.

## Cloudflare Workers deployment

The existing `wrangler.jsonc` names the Worker and serves the generated `site/` directory.

**Build command**

```bash
pip install -r requirements-docs.txt && python -m mkdocs build --strict
```

**Deploy command**

```bash
npx wrangler deploy
```

The existing dashboard command `npx wrangler deploy --assets ./site` is also compatible with that assets directory. Manage `wiki.geoai.my` as a **Worker custom domain** in Cloudflare. Do not point it at an unrelated Pages hostname.

Generated `site/` output is excluded from Git. Source documentation, ontology data and application files remain in this repository.
