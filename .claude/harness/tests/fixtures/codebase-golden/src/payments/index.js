import Stripe from 'stripe';

export function charge(client, invoice) {
  const stripe = client || new Stripe('key');
  return stripe.charges.create({ amount: invoice.total, idempotencyKey: invoice.number });
}
