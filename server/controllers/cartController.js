const { run, get, all } = require('../database');
const { notFound, badRequest } = require('../middleware/errors');
const { positiveInt, idParam, throwIfErrors } = require('../middleware/validate');

const money = (n) => Math.round(n * 100) / 100;

async function loadCart() {
  const items = await all(`
    SELECT c.id AS cart_id, c.quantity, b.id AS book_id, b.title, b.author, b.price, b.stock, b.isbn, b.cover_image,
           ROUND(b.price * c.quantity, 2) AS line_total
    FROM cart c JOIN books b ON c.book_id = b.id
    ORDER BY c.added_at DESC, c.id DESC
  `);
  const total = money(items.reduce((sum, i) => sum + i.price * i.quantity, 0));
  const item_count = items.reduce((sum, i) => sum + i.quantity, 0);
  return { items, item_count, total };
}

// GET /api/cart
async function getCart(req, res) {
  res.json(await loadCart());
}

// POST /api/cart  { book_id, quantity }
async function addToCart(req, res) {
  const errors = [];
  const bookId = positiveInt(req.body.book_id, 'book_id', errors);
  const quantity = positiveInt(req.body.quantity, 'quantity', errors);
  throwIfErrors(errors);

  const book = await get('SELECT id, title, stock FROM books WHERE id = ?', [bookId]);
  if (!book) throw notFound(`Book ${bookId} not found`);

  const existing = await get('SELECT quantity FROM cart WHERE book_id = ?', [bookId]);
  const wanted = quantity + (existing ? existing.quantity : 0);
  if (wanted > book.stock) {
    throw badRequest(`Only ${book.stock} copies of "${book.title}" in stock`);
  }

  if (existing) await run('UPDATE cart SET quantity = ? WHERE book_id = ?', [wanted, bookId]);
  else await run('INSERT INTO cart (book_id, quantity) VALUES (?, ?)', [bookId, quantity]);

  res.status(201).json(await loadCart());
}

// PUT /api/cart/:id  { quantity }
async function updateCartItem(req, res) {
  const id = idParam(req.params.id);
  const errors = [];
  const quantity = positiveInt(req.body.quantity, 'quantity', errors);
  throwIfErrors(errors);

  const item = await get(
    'SELECT c.id, b.title, b.stock FROM cart c JOIN books b ON b.id = c.book_id WHERE c.id = ?',
    [id]
  );
  if (!item) throw notFound(`Cart item ${id} not found`);
  if (quantity > item.stock) throw badRequest(`Only ${item.stock} copies of "${item.title}" in stock`);

  await run('UPDATE cart SET quantity = ? WHERE id = ?', [quantity, id]);
  res.json(await loadCart());
}

// DELETE /api/cart/:id
async function removeCartItem(req, res) {
  const id = idParam(req.params.id);
  const { changes } = await run('DELETE FROM cart WHERE id = ?', [id]);
  if (!changes) throw notFound(`Cart item ${id} not found`);
  res.json(await loadCart());
}

module.exports = { getCart, addToCart, updateCartItem, removeCartItem, loadCart };
