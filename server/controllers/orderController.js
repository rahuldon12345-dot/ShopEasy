const { run, get, all, transaction } = require('../database');
const { notFound, badRequest, conflict } = require('../middleware/errors');
const { requiredString, email, idParam, throwIfErrors } = require('../middleware/validate');

const money = (n) => Math.round(n * 100) / 100;

async function loadOrder(id) {
  const order = await get('SELECT * FROM orders WHERE id = ?', [id]);
  if (!order) return null;
  const items = await all(
    `SELECT book_id, title, unit_price, quantity, ROUND(unit_price * quantity, 2) AS line_total
     FROM order_items WHERE order_id = ? ORDER BY id`,
    [id]
  );
  return { ...order, items };
}

// POST /api/orders  { customer_name, customer_email }
// Turns the current cart into an order. Stock check, stock decrement, order creation
// and cart clearing happen in ONE transaction, so a failure leaves nothing half-done.
async function createOrder(req, res) {
  const errors = [];
  const customerName = requiredString(req.body.customer_name, 'customer_name', errors, 100);
  const customerEmail = email(req.body.customer_email, 'customer_email', errors);
  throwIfErrors(errors);

  const orderId = await transaction(async () => {
    const lines = await all(`
      SELECT c.id AS cart_id, c.quantity, b.id AS book_id, b.title, b.price, b.stock
      FROM cart c JOIN books b ON b.id = c.book_id
    `);
    if (lines.length === 0) throw badRequest('Cart is empty');

    const short = lines.filter((l) => l.quantity > l.stock);
    if (short.length) {
      throw conflict(
        'Insufficient stock for one or more books',
        short.map((l) => `"${l.title}": requested ${l.quantity}, available ${l.stock}`)
      );
    }

    const total = money(lines.reduce((sum, l) => sum + l.price * l.quantity, 0));
    const order = await run(
      'INSERT INTO orders (customer_name, customer_email, total) VALUES (?, ?, ?)',
      [customerName, customerEmail, total]
    );
    for (const l of lines) {
      // Price is snapshotted so later price changes never alter past orders
      await run(
        'INSERT INTO order_items (order_id, book_id, title, unit_price, quantity) VALUES (?, ?, ?, ?, ?)',
        [order.id, l.book_id, l.title, l.price, l.quantity]
      );
      await run('UPDATE books SET stock = stock - ? WHERE id = ?', [l.quantity, l.book_id]);
    }
    await run('DELETE FROM cart');
    return order.id;
  });

  res.status(201).json(await loadOrder(orderId));
}

// GET /api/orders
async function listOrders(req, res) {
  const data = await all('SELECT * FROM orders ORDER BY id DESC');
  res.json({ data });
}

// GET /api/orders/:id
async function getOrder(req, res) {
  const id = idParam(req.params.id);
  const order = await loadOrder(id);
  if (!order) throw notFound(`Order ${id} not found`);
  res.json(order);
}

module.exports = { createOrder, listOrders, getOrder };
