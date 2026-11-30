const request = require('supertest');
const app = require('../app');
const db = require('../database');

beforeAll(() => db.initialize());
afterAll(() => db.close());

// Each test starts with an empty cart and untouched stock
beforeEach(async () => {
  await db.run('DELETE FROM cart');
});

const addToCart = (book_id, quantity) => request(app).post('/api/cart').send({ book_id, quantity });

describe('health and routing', () => {
  test('GET /api/health returns ok', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  test('unknown route returns 404 in the standard error shape', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('malformed JSON returns 400, not 500', async () => {
    const res = await request(app).post('/api/cart').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('books API', () => {
  test('lists seeded books with pagination metadata', async () => {
    const res = await request(app).get('/api/books?limit=5');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.pagination).toMatchObject({ page: 1, limit: 5, total: 20, pages: 4 });
  });

  test('searches by title, author and ISBN', async () => {
    const byTitle = await request(app).get('/api/books?search=dune');
    expect(byTitle.body.data.map((b) => b.title)).toEqual(['Dune']);
    const byAuthor = await request(app).get('/api/books?search=orwell');
    expect(byAuthor.body.data[0].title).toBe('1984');
    const byIsbn = await request(app).get('/api/books?search=9780441172719');
    expect(byIsbn.body.data[0].title).toBe('Dune');
  });

  test('filters by genre (case-insensitive) and price range', async () => {
    const res = await request(app).get('/api/books?genre=technology&maxPrice=45');
    expect(res.status).toBe(200);
    expect(res.body.data.map((b) => b.title).sort()).toEqual(['Clean Code', 'The Pragmatic Programmer']);
  });

  test('sorts by price descending', async () => {
    const res = await request(app).get('/api/books?sort=price&order=desc&limit=1');
    expect(res.body.data[0].title).toBe('Design Patterns');
  });

  test('rejects bad query parameters with details', async () => {
    const res = await request(app).get('/api/books?sort=hacker&limit=1000&minPrice=abc');
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBe(3);
  });

  test('SQL injection in search is treated as plain text', async () => {
    const res = await request(app).get(`/api/books?search=${encodeURIComponent("'; DROP TABLE books;--")}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
    const after = await request(app).get('/api/books');
    expect(after.body.pagination.total).toBe(20);
  });

  test('lists genres with counts', async () => {
    const res = await request(app).get('/api/books/genres');
    expect(res.body.data.find((g) => g.genre === 'Technology').count).toBe(3);
  });

  test('gets one book with reviews and average rating', async () => {
    const res = await request(app).get('/api/books/1');
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('1984');
    expect(res.body.review_count).toBe(2);
    expect(res.body.average_rating).toBe(4.5);
  });

  test('missing book is 404, invalid id is 400', async () => {
    expect((await request(app).get('/api/books/9999')).status).toBe(404);
    expect((await request(app).get('/api/books/abc')).status).toBe(400);
  });
});

describe('cart API', () => {
  test('starts empty', async () => {
    const res = await request(app).get('/api/cart');
    expect(res.body).toEqual({ items: [], item_count: 0, total: 0 });
  });

  test('adds a book and calculates the total', async () => {
    const res = await addToCart(1, 2); // 1984 @ 9.99
    expect(res.status).toBe(201);
    expect(res.body.item_count).toBe(2);
    expect(res.body.total).toBe(19.98);
  });

  test('adding the same book again merges quantities', async () => {
    await addToCart(1, 1);
    const res = await addToCart(1, 2);
    expect(res.body.items).toHaveLength(1);
    expect(res.body.items[0].quantity).toBe(3);
  });

  test('rejects invalid payloads', async () => {
    const res = await request(app).post('/api/cart').send({ book_id: 'x', quantity: 0 });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveLength(2);
  });

  test('rejects unknown book and over-stock quantity', async () => {
    expect((await addToCart(9999, 1)).status).toBe(404);
    const res = await addToCart(16, 999); // Design Patterns, stock 15
    expect(res.status).toBe(400);
    expect(res.body.error.message).toMatch(/Only 15 copies/);
  });

  test('updates and removes a cart item', async () => {
    const added = await addToCart(2, 1);
    const cartId = added.body.items[0].cart_id;

    const updated = await request(app).put(`/api/cart/${cartId}`).send({ quantity: 4 });
    expect(updated.body.items[0].quantity).toBe(4);

    const removed = await request(app).delete(`/api/cart/${cartId}`);
    expect(removed.body.items).toHaveLength(0);
    expect((await request(app).delete(`/api/cart/${cartId}`)).status).toBe(404);
  });
});

describe('orders API', () => {
  const customer = { customer_name: 'Rahul Das', customer_email: 'rahul@example.com' };

  test('cannot order with an empty cart', async () => {
    const res = await request(app).post('/api/orders').send(customer);
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Cart is empty');
  });

  test('validates customer details', async () => {
    await addToCart(1, 1);
    const res = await request(app).post('/api/orders').send({ customer_name: '', customer_email: 'nope' });
    expect(res.status).toBe(400);
    expect(res.body.error.details).toHaveLength(2);
  });

  test('places an order: snapshots prices, reduces stock, clears the cart', async () => {
    await addToCart(1, 2); // 1984  2 x 9.99
    await addToCart(7, 1); // Dune  1 x 12.99
    const before = (await request(app).get('/api/books/7')).body.stock;

    const res = await request(app).post('/api/orders').send(customer);
    expect(res.status).toBe(201);
    expect(res.body.total).toBe(32.97);
    expect(res.body.status).toBe('confirmed');
    expect(res.body.items).toHaveLength(2);

    expect((await request(app).get('/api/books/7')).body.stock).toBe(before - 1);
    expect((await request(app).get('/api/cart')).body.items).toHaveLength(0);

    const fetched = await request(app).get(`/api/orders/${res.body.id}`);
    expect(fetched.status).toBe(200);
    expect(fetched.body.customer_email).toBe('rahul@example.com');
  });

  test('stock shortage rolls back: no order, no stock change, cart kept', async () => {
    await addToCart(16, 2); // Design Patterns
    // simulate someone else buying the stock after it was carted
    await db.run('UPDATE books SET stock = 1 WHERE id = 16');

    const ordersBefore = (await request(app).get('/api/orders')).body.data.length;
    const res = await request(app).post('/api/orders').send(customer);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');

    expect((await request(app).get('/api/orders')).body.data.length).toBe(ordersBefore);
    expect((await request(app).get('/api/books/16')).body.stock).toBe(1);
    expect((await request(app).get('/api/cart')).body.items).toHaveLength(1);
    await db.run('UPDATE books SET stock = 15 WHERE id = 16');
  });

  test('unknown order is 404', async () => {
    expect((await request(app).get('/api/orders/9999')).status).toBe(404);
  });
});
