import { buildInvoice } from './create-invoice.js';
import { charge } from '../payments/index.js';

export function invoiceOrder(db, payments, order) {
  const invoice = buildInvoice(order);
  db.run('insert into invoices (order_id, total) values (?, ?)', [invoice.orderId, invoice.total]);
  return charge(payments, invoice);
}
