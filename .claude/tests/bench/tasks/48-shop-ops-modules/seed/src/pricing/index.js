const { unitPriceCents } = require("./catalog.js");

/**
 * The total of one order line in cents.
 * @param {string} sku
 * @param {number} quantity
 * @returns {number}
 */
function lineTotalCents(sku, quantity) {
  return unitPriceCents(sku) * quantity;
}

module.exports = { lineTotalCents };
