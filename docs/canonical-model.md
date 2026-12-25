# Canonical Entity and Relationship Model

See the machine-readable schemas in [ontology/core](https://github.com/rajakhuzairie/Spatial-Knowledge-Graph/tree/main/ontology/core).

## Entity fields

| Field | Purpose |
| --- | --- |
| id | Stable identifier |
| types | One or more class IDs |
| label | Human-readable name |
| properties | Typed attributes |
| geometry | Geometry and CRS, if applicable |
| temporal | Observation and validity |
| provenance | Source references |
| status | Observed, reported, interpreted, inferred or hypothetical |

Relationships have subject, predicate and object. Give relationships independent identifiers when provenance, temporal validity or confidence needs to be tracked.

The core namespace is provisional until a persistent URI policy is published.
