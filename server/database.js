const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

// DB_PATH can be overridden (":memory:" is used by the test suite)
const dbPath = process.env.DB_PATH || path.join(__dirname, 'data', 'bookstore.db');

if (dbPath !== ':memory:') {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
  } else if (process.env.NODE_ENV !== 'test') {
    console.log('Connected to SQLite database:', dbPath);
  }
});

// Promisified helpers (always use bound parameters, never string concatenation)
const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });

const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });

const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
  });

// A single SQLite connection is shared by all requests, so transactions are
// queued to stop two requests interleaving statements inside one transaction.
let txQueue = Promise.resolve();
const transaction = (fn) => {
  const result = txQueue.then(async () => {
    await run('BEGIN IMMEDIATE');
    try {
      const value = await fn();
      await run('COMMIT');
      return value;
    } catch (err) {
      await run('ROLLBACK');
      throw err;
    }
  });
  txQueue = result.catch(() => {});
  return result;
};

const initialize = async () => {
  await run('PRAGMA foreign_keys = ON');

  await run(`
    CREATE TABLE IF NOT EXISTS books (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      author TEXT NOT NULL,
      isbn TEXT NOT NULL UNIQUE,
      genre TEXT NOT NULL,
      description TEXT,
      price REAL NOT NULL CHECK (price >= 0),
      stock INTEGER NOT NULL CHECK (stock >= 0),
      cover_image TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  await run('CREATE INDEX IF NOT EXISTS idx_books_genre ON books(genre)');
  await run('CREATE INDEX IF NOT EXISTS idx_books_author ON books(author)');

  // Backward compatibility migration for existing db files missing cover_image
  try {
    const tableInfo = await all('PRAGMA table_info(books)');
    if (!tableInfo.some((col) => col.name === 'cover_image')) {
      await run('ALTER TABLE books ADD COLUMN cover_image TEXT');
      await run('UPDATE books SET cover_image = ? || isbn || ?', [
        'https://covers.openlibrary.org/b/isbn/',
        '-M.jpg',
      ]);
    }
  } catch (err) {
    // Ignore migration error if table is new
  }

  await run(`
    CREATE TABLE IF NOT EXISTS reviews (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL,
      author TEXT NOT NULL,
      rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
      comment TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS cart (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      book_id INTEGER NOT NULL UNIQUE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (book_id) REFERENCES books(id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_name TEXT NOT NULL,
      customer_email TEXT NOT NULL,
      total REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'confirmed',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      book_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      FOREIGN KEY (order_id) REFERENCES orders(id),
      FOREIGN KEY (book_id) REFERENCES books(id)
    )
  `);

  const { count } = await get('SELECT COUNT(*) AS count FROM books');
  if (count === 0 && process.env.SEED_DATA !== 'false') {
    await seedSampleData();
  }

  if (process.env.NODE_ENV !== 'test') {
    console.log('Database initialized successfully');
  }
};

const BOOKS = [
  ['1984', 'George Orwell', '9780451524935', 'Classics', 'A dystopian novel about surveillance and totalitarian control.', 9.99, 40, 'https://covers.openlibrary.org/b/isbn/9780451524935-M.jpg'],
  ['To Kill a Mockingbird', 'Harper Lee', '9780061120084', 'Classics', 'A story of racial injustice and childhood in the American South.', 10.99, 35, 'https://covers.openlibrary.org/b/isbn/9780061120084-M.jpg'],
  ['The Great Gatsby', 'F. Scott Fitzgerald', '9780743273565', 'Classics', 'Jazz Age tragedy of wealth, love and the American dream.', 8.99, 50, 'https://covers.openlibrary.org/b/isbn/9780743273565-M.jpg'],
  ['Pride and Prejudice', 'Jane Austen', '9780141439518', 'Classics', 'A witty romance of manners, marriage and misjudgment.', 7.99, 45, 'https://covers.openlibrary.org/b/isbn/9780141439518-M.jpg'],
  ['The Catcher in the Rye', 'J.D. Salinger', '9780316769488', 'Classics', 'A teenager narrates a few days of alienation in New York.', 9.49, 30, 'https://covers.openlibrary.org/b/isbn/9780316769488-M.jpg'],
  ['Brave New World', 'Aldous Huxley', '9780060850524', 'Science Fiction', 'A future society engineered for stability at the cost of freedom.', 10.49, 38, 'https://covers.openlibrary.org/b/isbn/9780060850524-M.jpg'],
  ['Dune', 'Frank Herbert', '9780441172719', 'Science Fiction', 'Epic of politics, religion and ecology on the desert planet Arrakis.', 12.99, 25, 'https://covers.openlibrary.org/b/isbn/9780441172719-M.jpg'],
  ['The Martian', 'Andy Weir', '9780553418026', 'Science Fiction', 'An astronaut stranded on Mars improvises his way to survival.', 11.99, 42, 'https://covers.openlibrary.org/b/isbn/9780553418026-M.jpg'],
  ['The Hobbit', 'J.R.R. Tolkien', '9780547928227', 'Fantasy', 'Bilbo Baggins joins a company of dwarves on a quest for treasure.', 11.49, 55, 'https://covers.openlibrary.org/b/isbn/9780547928227-M.jpg'],
  ["Harry Potter and the Sorcerer's Stone", 'J.K. Rowling', '9780590353427', 'Fantasy', 'A boy discovers he is a wizard and starts at Hogwarts.', 12.49, 60, 'https://covers.openlibrary.org/b/isbn/9780590353427-M.jpg'],
  ['The Alchemist', 'Paulo Coelho', '9780062315007', 'Fiction', 'A shepherd travels in search of his personal legend.', 9.99, 48, 'https://covers.openlibrary.org/b/isbn/9780062315007-M.jpg'],
  ['Gone Girl', 'Gillian Flynn', '9780307588371', 'Mystery', 'A wife disappears and her husband becomes the prime suspect.', 10.99, 33, 'https://covers.openlibrary.org/b/isbn/9780307588371-M.jpg'],
  ['The Da Vinci Code', 'Dan Brown', '9780307474278', 'Mystery', 'A symbologist chases clues across Europe in a race against time.', 9.99, 37, 'https://covers.openlibrary.org/b/isbn/9780307474278-M.jpg'],
  ['Clean Code', 'Robert C. Martin', '9780132350884', 'Technology', 'A handbook of agile software craftsmanship.', 39.99, 20, 'https://covers.openlibrary.org/b/isbn/9780132350884-M.jpg'],
  ['The Pragmatic Programmer', 'Andrew Hunt and David Thomas', '9780135957059', 'Technology', 'Practical advice for working programmers.', 44.99, 18, 'https://covers.openlibrary.org/b/isbn/9780135957059-M.jpg'],
  ['Design Patterns', 'Erich Gamma et al.', '9780201633610', 'Technology', 'Elements of reusable object-oriented software.', 49.99, 15, 'https://covers.openlibrary.org/b/isbn/9780201633610-M.jpg'],
  ['Sapiens', 'Yuval Noah Harari', '9780062316110', 'Non-Fiction', 'A brief history of humankind.', 14.99, 44, 'https://covers.openlibrary.org/b/isbn/9780062316110-M.jpg'],
  ['Educated', 'Tara Westover', '9780399590504', 'Non-Fiction', 'A memoir of growing up in a survivalist family and seeking education.', 13.99, 28, 'https://covers.openlibrary.org/b/isbn/9780399590504-M.jpg'],
  ['Thinking, Fast and Slow', 'Daniel Kahneman', '9780374533557', 'Non-Fiction', 'How two systems of thought shape our judgments and choices.', 14.49, 26, 'https://covers.openlibrary.org/b/isbn/9780374533557-M.jpg'],
  ['Atomic Habits', 'James Clear', '9780735211292', 'Self-Help', 'Small changes that compound into remarkable results.', 16.99, 70, 'https://covers.openlibrary.org/b/isbn/9780735211292-M.jpg'],
];

const REVIEWS = [
  [1, 'Asha', 5, 'Still chillingly relevant.'],
  [1, 'Ben', 4, 'Bleak but brilliant.'],
  [7, 'Chen', 5, 'World-building at its best.'],
  [9, 'Dara', 5, 'A perfect adventure.'],
  [14, 'Elena', 5, 'Changed how I write code.'],
  [20, 'Farid', 4, 'Practical and easy to apply.'],
];

const seedSampleData = async () => {
  for (const b of BOOKS) {
    await run(
      'INSERT INTO books (title, author, isbn, genre, description, price, stock, cover_image) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      b
    );
  }
  for (const r of REVIEWS) {
    await run('INSERT INTO reviews (book_id, author, rating, comment) VALUES (?, ?, ?, ?)', r);
  }
  if (process.env.NODE_ENV !== 'test') {
    console.log(`Seeded ${BOOKS.length} books`);
  }
};

const close = () =>
  new Promise((resolve, reject) => db.close((err) => (err ? reject(err) : resolve())));

module.exports = { db, run, get, all, transaction, initialize, close };
