/**
 * Unit prices in cents by SKU.
 * @type {Record<string, number>}
 */
const PRICES = { pen: 150, notebook: 499, stapler: 1299 };

/**
 * The unit price of a SKU in cents.
 * @param {string} sku
 * @returns {number}
 */
function unitPriceCents(sku) {
  if (!(sku in PRICES)) throw new Error(`unknown sku ${sku}`);
  return PRICES[sku];
}

module.exports = { unitPriceCents };
