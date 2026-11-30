/**
 * A shipping quote for an order: zone and total weight; free for now.
 * @param {{ zone: string, weightGrams: number }} order
 * @returns {{ zone: string, cents: number }}
 */
function quoteShipping(order) {
  return { zone: order.zone, cents: 0 };
}

module.exports = { quoteShipping };
