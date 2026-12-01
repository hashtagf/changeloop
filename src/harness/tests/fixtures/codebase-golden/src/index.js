import { createOrder } from './orders/index.js';
import { invoiceOrder } from './billing/index.js';

export function placeOrder(db, payments, input) {
  const order = createOrder(db, input);
  return invoiceOrder(db, payments, order);
}
