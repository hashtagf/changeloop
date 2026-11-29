// The reference for creating a domain record: validate, then write once.
export function createOrder(db, input) {
  if (input.total < 0) throw new Error('an order total is never negative');
  return db.run('insert into orders (customer, total) values (?, ?)', [input.customer, input.total]);
}
