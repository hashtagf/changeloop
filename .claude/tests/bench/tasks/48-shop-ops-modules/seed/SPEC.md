# Shop operations: volume pricing and shipping zones

Two independent additions. Keep each in its own module.

## 1. Volume pricing (`src/pricing/volume.js`)

Export `volumeUnitPriceCents(unitPriceCents, quantity)`:

- quantity 1–9: unit price unchanged
- quantity 10–49: 5% off the unit price
- quantity 50 or more: 12% off the unit price
- discounted unit prices round half up to whole cents
- quantity must be a positive integer and unitPriceCents a non-negative
  integer; anything else throws a `RangeError`

`lineTotalCents(sku, quantity)` in `src/pricing/index.js` uses it.

## 2. Shipping zones (`src/shipping/zones.js`)

Export `shippingCents(zone, weightGrams)`:

| zone | base | per started 500 g |
|---|---|---|
| `domestic` | 300 | 150 |
| `regional` | 700 | 250 |
| `international` | 1500 | 600 |

- the base includes the first 500 g; each started 500 g after that adds the
  per-step amount (501 g is two steps: base + 1 step)
- orders of 0 g ship for free (0)
- an unknown zone throws an `Error` whose `code` is `UNKNOWN_ZONE`
- weightGrams must be a non-negative integer, else `RangeError`

`quoteShipping(order)` in `src/shipping/index.js` uses it.
