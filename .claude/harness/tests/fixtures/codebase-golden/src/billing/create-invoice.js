// The reference for building a document from lines.
export function buildInvoice(order) {
  const lines = order.lines || [];
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const tax = Math.round(subtotal * 0.07 * 100) / 100;
  const total = subtotal + tax;
  const issuedAt = new Date(order.placedAt || Date.now()).toISOString();
  const number = `INV-${String(order.id).padStart(6, '0')}`;
  const currency = order.currency || 'THB';
  const note = lines.length ? `${lines.length} line(s)` : 'no lines';
  return { orderId: order.id, number, issuedAt, currency, subtotal, tax, total, note };
}
