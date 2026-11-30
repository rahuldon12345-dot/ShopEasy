const { get, all } = require('../database');
const { notFound } = require('../middleware/errors');
const { positiveInt, idParam, throwIfErrors } = require('../middleware/validate');

const SORTABLE = { title: 'title', author: 'author', price: 'price', newest: 'created_at' };

// GET /api/books?search=&genre=&author=&minPrice=&maxPrice=&inStock=&sort=&order=&page=&limit=
async function listBooks(req, res) {
  const { search, genre, author, minPrice, maxPrice, inStock, sort = 'title', order = 'asc' } = req.query;
  const errors = [];

  let page = 1;
  let limit = 20;
  if (req.query.page !== undefined) page = positiveInt(req.query.page, 'page', errors);
  if (req.query.limit !== undefined) limit = positiveInt(req.query.limit, 'limit', errors);
  if (limit > 100) errors.push('limit must be at most 100');
  if (!SORTABLE[sort]) errors.push(`sort must be one of: ${Object.keys(SORTABLE).join(', ')}`);
  if (!['asc', 'desc'].includes(order)) errors.push('order must be asc or desc');

  const where = [];
  const params = [];
  if (search) {
    where.push('(title LIKE ? OR author LIKE ? OR isbn LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  if (genre) {
    where.push('genre = ? COLLATE NOCASE');
    params.push(genre);
  }
  if (author) {
    where.push('author LIKE ?');
    params.push(`%${author}%`);
  }
  for (const [name, value, op] of [['minPrice', minPrice, '>='], ['maxPrice', maxPrice, '<=']]) {
    if (value === undefined) continue;
    const n = Number(value);
    if (value === '' || Number.isNaN(n) || n < 0) errors.push(`${name} must be a non-negative number`);
    else {
      where.push(`price ${op} ?`);
      params.push(n);
    }
  }
  if (inStock === 'true') where.push('stock > 0');
  throwIfErrors(errors);

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const { total } = await get(`SELECT COUNT(*) AS total FROM books ${clause}`, params);
  // sort/order are whitelisted above, so interpolating them is safe
  const data = await all(
    `SELECT * FROM books ${clause} ORDER BY ${SORTABLE[sort]} ${order.toUpperCase()}, id LIMIT ? OFFSET ?`,
    [...params, limit, (page - 1) * limit]
  );

  res.json({ data, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
}

// GET /api/books/genres
async function listGenres(req, res) {
  const rows = await all('SELECT genre, COUNT(*) AS count FROM books GROUP BY genre ORDER BY genre');
  res.json({ data: rows });
}

// GET /api/books/:id  (includes reviews and rating summary)
async function getBook(req, res) {
  const id = idParam(req.params.id);
  const book = await get('SELECT * FROM books WHERE id = ?', [id]);
  if (!book) throw notFound(`Book ${id} not found`);

  const reviews = await all('SELECT * FROM reviews WHERE book_id = ? ORDER BY created_at DESC, id DESC', [id]);
  const average_rating = reviews.length
    ? Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 10) / 10
    : null;

  res.json({ ...book, average_rating, review_count: reviews.length, reviews });
}

module.exports = { listBooks, listGenres, getBook };
