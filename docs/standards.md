# Standards and model references

The SKG connects local concepts to existing specifications through explicit, reviewed references. A reference link is not an assertion of semantic equivalence or certified compliance.

## Knowledge representation

| Area | Reference family | Intended role |
| --- | --- | --- |
| Semantics | W3C RDF, RDFS, OWL and SKOS | Graph representation, class definitions and vocabulary organization. |
| Spatial relationships | OGC GeoSPARQL | Spatial semantics and query concepts. |
| Time | W3C OWL-Time | Temporal descriptions. |
| Provenance | [W3C PROV-O](https://www.w3.org/TR/prov-o/) | Sources, attribution, derivation and activities. |
| Quantities | QUDT | Quantity and unit descriptions. |
| Earth science | GeoSciML, CGI vocabularies and SWEET | Domain vocabularies requiring version-specific mapping. |
| Petroleum models | PPDM, OSDU and Energistics | Source models with distinct scope, structure and access terms. |

The Schema-to-Ontology Studio profiles do not contain complete official model distributions. A profile labels the intended source; imported definitions and relationships still need review.

## Cartography and portrayal

| Reference | Role in the module | Implementation status |
| --- | --- | --- |
| [ISO 19117:2012 — Portrayal](https://www.iso.org/standard/46226.html) | Conceptual distinction between feature data, symbols and portrayal rules/catalogues. | Reference alignment; no equivalence or certification claim. |
| [OGC Styled Layer Descriptor](https://www.ogc.org/standards/sld/) | Style instructions and their application through WMS. | SLD 1.0 export for the implemented vector subset. |
| [OGC Symbology Encoding](https://www.ogc.org/standards/se/) | Reusable styling language for features and coverages. | SE 1.1 is a separate target; not emitted by the SLD 1.0 exporter. |
| [GeoServer SLD reference](https://docs.geoserver.org/stable/en/user/styling/sld/reference/index.html) | Practical styling behavior and supported symbolizers. | A user-supplied service and layer are needed for server preview. |
| [ArcGIS renderer JSON utilities](https://developers.arcgis.com/javascript/latest/references/core/renderers/support/jsonUtils/) | Distinguishes SDK configuration from ArcGIS REST JSON. | Workbench exports SDK constructor/autocast configuration. |
| [OGC API — Styles](https://ogcapi.ogc.org/styles/) | Discovery and management of styles and style metadata. | Official retrieved source describes a draft; this API is not implemented. |

See the [Cartography Guide](cartography-guide.md) for the supported subset, scale conventions, CRS roles and cross-engine limitations.

## Malaysian geospatial references

These are separate sources and should remain separate profiles in the graph:

| Reference | Meaning | Appropriate connection |
| --- | --- | --- |
| [MS 1759:2015 — Feature and attribute codes](https://www.mygeoportal.gov.my/en/ms-1759) | Classification and encoding of geographic features and attributes. | Feature class → classification code / attribute code. |
| [MS 2647:2023 — Geospatial Metadata — Fundamental and Implementation Schema](https://www.mygeoportal.gov.my/en/applications/geospatial-metadata) | The official portal identifies this as its geospatial metadata basis. | Dataset or service → metadata record. |
| [MyGeoTranslator Standard Symbol module](https://www.mygeoportal.gov.my/en/node/1904) | A separate source for agency-coordinated symbols and colours. | Style or symbol → verified catalogue entry. |

**Correction:** MS 1759 is a feature and attribute coding standard, not the Malaysian metadata standard. The generic demonstration symbols in this wiki are not presented as official Malaysian symbols. An official-symbol claim requires its authority, catalogue identifier, edition and source.

## Mapping policy

Record the local identifier, published external identifier, source, edition, mapping relationship and review status. Do not invent external IRIs or infer equivalence from matching labels. Unverified mappings remain unresolved. Use identity predicates such as `owl:sameAs` only when strict identity is justified; use an appropriate weaker mapping when the meanings merely overlap.
