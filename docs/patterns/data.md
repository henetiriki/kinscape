---
paths:
  - 'data/**'
  - 'server/boundaries/app-data.ts'
  - 'app/map/polities.geojson/route.ts'
---

# Reference data patterns

| Pattern                                                                                                                                                                                                                                                                                     | Where                                                                         | Enforced by                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------- |
| **Reference data is files, validated.** `validate:boundaries` stops bad data. `/map/polities.geojson` is static and public. The licence list of a `source` is `LICENCES`. A row only in `cites` can also have a licence of `CITED_LICENCES`. Both are in `scripts/validate-boundaries.mts`. | `data/`, `server/boundaries/app-data.ts`, `app/map/polities.geojson/route.ts` | `npm run validate:boundaries` |
