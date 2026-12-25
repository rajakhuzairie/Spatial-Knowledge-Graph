# Cartography, map design and symbology

[Open the Cartography Studio](cartography/index.html)

Cartography is part of the Spatial Knowledge Graph: a map has a purpose, a layer portrays a feature class, and a style explains how attributes become symbols. The workbench connects these concepts to an ArcGIS map preview, generated GeoServer SLD, an entity diagram and inspectable map-type suggestions.

## Browse from map to symbol

Use the folder hierarchy **Cartography → Map → Layers → Class**, with **Scale**, **CRS** and **Symbology** available for each relevant layer or class. Selecting a node should explain its definition, properties and relationships rather than only offering a file download.

The folder tree is a navigation aid. The knowledge graph records the more precise relationships:

| Subject | Relationship | Object | Meaning |
| --- | --- | --- | --- |
| Map design | has layer | Map layer | A composition contains ordered display layers. |
| Map layer | portrays | Feature class | The layer represents a geographic concept such as River. |
| Map layer | uses source | Source dataset | Display configuration points to geographic data. |
| Map layer | has style | Style | A style controls its visual appearance. |
| Style | has rule | Portrayal rule | A rule selects features and their symbols. |
| Rule | uses symbolizer | Point, line, polygon or text symbolizer | The symbolizer describes a drawing instruction. |
| Rule | applies at | Scale range | The rule is meaningful within a denominator interval. |
| Map design | uses display CRS | Coordinate reference system | The map coordinates have an explicit reference. |
| Source dataset | uses source CRS | Coordinate reference system | Stored data can have a different reference. |
| Recommendation | based on rule | Reasoning rule | A suggestion retains its conditions and explanation. |

These are **project-authored draft concepts**. A supporting standards link does not assert formal equivalence, certification or a completed conformance assessment.

A feature class and a rendering class also have different meanings. **River** is a feature class. **Perennial** and **intermittent** may be attribute categories within a river style. One geographic feature class can support several styles and appear in many maps.

## The implemented rendering subset

The initial portable subset covers vector points, lines and polygons, using a single symbol, explicit categories or explicit numeric breaks. It includes marker size, fill and stroke colours, line widths, supported dash patterns, optional attribute labels and layer scale ranges.

| Output or capability | Purpose and scope |
| --- | --- |
| SKG style JSON | The editable project definition from which target configurations are generated. |
| ArcGIS SDK configuration | Renderer and layer settings intended for the ArcGIS Maps SDK for JavaScript. |
| GeoServer SLD 1.0 | XML style instructions for a matching published GeoServer layer. |
| Map preview | Immediate visual inspection with the supplied illustrative vector data. |
| Entity structure | Inspection of map, layer, class, rule, scale, CRS and provenance relationships. |
| Map-type suggestions | Deterministic design rules that explain why a technique may suit the supplied data. |

The demonstration data and example styles are illustrative. They are not official geographic records, national symbol definitions or evidence of standards compliance. Exporting the cartography model produces a specification and its style encodings; it does not create a verified graph of real geographic instances.

Raster symbolizers are represented in the knowledge model for future extension. Raster processing, terrain rendering, advanced geometric effects, arbitrary label expressions, complex multi-pass styles and general projection conversion are outside the implemented subset.

## How standards fit together

### Portrayal concepts: ISO 19117

[ISO 19117:2012](https://www.iso.org/standard/46226.html) describes a conceptual schema for portrayal. It helps separate geographic feature data from symbols and the rules that select them. In this module it informs the distinction between a portrayal catalogue, style, rule and symbolizer. It does not supply a mandatory universal collection of map icons.

### Exchange and GeoServer: SLD and SE

[OGC Styled Layer Descriptor](https://www.ogc.org/standards/sld/) and [OGC Symbology Encoding](https://www.ogc.org/standards/se/) are related but different references. The later specifications separate reusable symbolization from the WMS-specific mechanisms that apply styles to maps.

This module exports **SLD 1.0.0**. GeoServer documents SLD 1.0 support and partial implementation of the later SE/WMS-SLD 1.1 specifications. An SLD 1.0 export is not an SE 1.1 export. The supported XML subset is limited to the vector and label capabilities implemented here. See the [GeoServer SLD reference](https://docs.geoserver.org/stable/en/user/styling/sld/reference/index.html).

### ArcGIS configuration is a target-specific representation

The ArcGIS output is **SDK constructor/autocast configuration**. For example, SDK renderer types include `simple`, `unique-value` and `class-breaks`. This is distinct from an ArcGIS REST renderer object. The SDK's `jsonUtils.fromJSON()` is intended for the ArcGIS REST/`toJSON()` representation, so do not pass the workbench's constructor configuration to it indiscriminately. See [renderer jsonUtils](https://developers.arcgis.com/javascript/latest/references/core/renderers/support/jsonUtils/), [SimpleRenderer](https://developers.arcgis.com/javascript/latest/references/core/renderers/SimpleRenderer/), [UniqueValueRenderer](https://developers.arcgis.com/javascript/latest/references/core/renderers/UniqueValueRenderer/) and [ClassBreaksRenderer](https://developers.arcgis.com/javascript/latest/references/core/renderers/ClassBreaksRenderer/).

One logical style can generate both outputs, but identical-looking parameters do not guarantee identical pixels. Fonts, label placement, symbol units, class boundaries and engine-specific effects need visual review.

### Catalogue services: OGC API – Styles

The retrieved official [OGC API – Styles](https://ogcapi.ogc.org/styles/) page describes a draft specification. It is a useful future reference for style discovery and management. This release neither implements that API nor claims conformance to it.

## Malaysian references: distinguish classification, metadata and symbols

| Reference | Appropriate use in this graph |
| --- | --- |
| **MS 1759:2015 — Feature and attribute codes** | Feature classification and attribute coding. |
| **MS 2647:2023 — Geospatial Metadata – Fundamental and Implementation Schema** | Dataset and related metadata description. |
| **MyGeoTranslator Standard Symbol module** | Discovery of agency-coordinated symbols and colours. |

This corrects the earlier description of **MS 1759 as a metadata standard**. The official [MS 1759 application page](https://www.mygeoportal.gov.my/en/ms-1759) describes feature and attribute coding. The [geospatial metadata page](https://www.mygeoportal.gov.my/en/applications/geospatial-metadata) identifies MS 2647:2023. [MyGeoTranslator](https://www.mygeoportal.gov.my/en/node/1904) lists metadata and standard symbols as separate modules.

A record should carry the exact catalogue identifier, issuing authority, edition and source URL before it is marked as an official symbol. The workbench's generic blue water lines or coloured thematic fills are illustrative cartographic choices. No complete licensed standard or official symbol catalogue is reproduced.

## Scale and CRS need explicit semantics

Use numeric **scale denominators** in the portable model. A denominator of 10,000 means a scale of 1:10,000.

For an intended interval from 1:10,000 up to 1:250,000:

| Representation | Near bound | Far bound |
| --- | --- | --- |
| Canonical denominator interval | `minDenominator = 10000` | `maxDenominator = 250000` |
| SLD | `MinScaleDenominator = 10000` | `MaxScaleDenominator = 250000` |
| ArcGIS layer settings | `maxScale = 10000` | `minScale = 250000` |

SLD's lower denominator bound is inclusive and upper bound is exclusive. ArcGIS uses the terms minimum and maximum scale in the cartographic sense, so the property names reverse the numeric-denominator ordering. Exact threshold behavior should be checked in the target engine. References: [GeoServer rules](https://docs.geoserver.org/latest/en/user/styling/sld/reference/rules/) and [ArcGIS FeatureLayer](https://developers.arcgis.com/javascript/latest/references/core/layers/FeatureLayer/).

The source CRS, map display CRS and WMS request CRS are separate choices. Recording an EPSG identifier does not perform or validate a coordinate transformation. This workbench uses a fixed, documented preview coordinate setup; it does not claim to convert arbitrary projected datasets.

## GeoServer preview and deployment

To preview through GeoServer, supply an accessible **WMS endpoint** and an existing **published layer name**, including its workspace prefix when required. The SLD layer name must match that service layer. The geometry and attribute names must also agree with the data stored on the server.

The preview request uses **WMS 1.1.1**, `SRS=EPSG:4326` and a longitude–latitude bounding box. This avoids silently applying WMS 1.3.0 axis-order conventions to the request. The generated SLD can be included through `SLD_BODY`; the server must allow externally supplied styles. GeoServer documents these mechanisms in [Working with SLD](https://docs.geoserver.org/stable/en/user/styling/sld/working/) and its [WMS reference](https://docs.geoserver.org/latest/en/user/services/wms/reference/).

An endpoint must be reachable from the browser and compatible with the site's HTTPS and access policy. A failed request may return an OGC exception document rather than an image. It should be reported as an error, not a successful render.

GET previews display the returned image directly. Large style definitions can exceed a server's URL-length limit; the Studio also offers a GeoServer POST option using form-encoded WMS parameters. POST requires the server to allow this wiki's origin through CORS. It sends no stored credentials. Neither transport installs a style or uploads the sample features.

This static site does not contain GeoServer administrator credentials and does not publish or overwrite server styles. Export the SLD for controlled installation on the user's server. Server-side legends can use `GetLegendGraphic` with the same style and scale context; see [GeoServer legend documentation](https://docs.geoserver.org/stable/en/user/services/wms/get_legend_graphic/).

## Explain why a map type is suggested

The recommendation graph makes the proposed map type traceable to the inputs that triggered a rule.

| Data and question | Candidate map type | Review condition |
| --- | --- | --- |
| Named categories such as land use or flow regime | Categorical map | Preserve class meanings and distinguish ordinal from nominal values. |
| Polygon rates, percentages or densities | Choropleth map | Check comparability, units, aggregation and the denominator. |
| Raw polygon totals | Review normalization or symbol alternatives | Area or population size can dominate the pattern. |
| Point quantities | Graduated symbol map | Define the treatment of negative, zero and missing values. |
| Transport or drainage lines | Network or reference map | Verify connectivity and direction separately from portrayal. |
| Elevation contours with vertical reference | Hypsographic map | Confirm vertical datum and units; styling does not generate terrain. |

These are project-authored design suggestions, not observations or authoritative decisions. The module does not calculate flood risk, infer legal boundaries, certify survey accuracy or choose a CRS solely from the map title. The choropleth rules follow the general distinction between totals and normalized values discussed in [Esri's normalization guidance](https://www.esri.com/arcgis-blog/products/arcgis-online/mapping/normalization-for-choropleth-maps).

Each suggestion should retain its matched input facts, rule identifier, explanation, limitations and source references. Style conversions and review activities can be recorded using the provenance concepts described by [W3C PROV-O](https://www.w3.org/TR/prov-o/).

## Knowledge model and reuse

The [cartography knowledge definition](cartography/knowledge.json) contains the local classes, properties, relationship predicates, map types, reasoning rules and source catalogue used by this module. The interactive Studio presents those records in context; the JSON remains available for software integration and review. A generated [RDF/OWL Turtle export](cartography/cartography.ttl) supports graph tools, and the [canonical style schema](cartography/style.schema.json) describes the portable styling profile.

All classes use the project's proposed cartography namespace. Their cardinalities describe this draft application model and should not be mistaken for cardinalities prescribed by ISO, OGC, Esri or Malaysian standards. A later reviewed mapping can connect local definitions to published external terms while preserving those distinctions.
