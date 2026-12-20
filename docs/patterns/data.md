---
paths:
  - 'data/**'
  - 'server/boundaries/app-data.ts'
  - 'app/map/polities.geojson/route.ts'
---

# Reference data patterns

| Pattern                                                                                                                                                                                          | Where                                                                         | Enforced by                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- | ----------------------------- |
| **Reference data is files, validated.** `validate:boundaries` stops bad data. `/map/polities.geojson` is static and public. The licence list is `LICENCES` in `scripts/validate-boundaries.mts`. | `data/`, `server/boundaries/app-data.ts`, `app/map/polities.geojson/route.ts` | `npm run validate:boundaries` |
