const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const fs = require('fs');

const dataDir = path.join(__dirname, 'data');
const dbPath = path.join(dataDir, 'shopease.db');

// Ensure data directory exists
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Database connection error:', err);
  } else {
    console.log('Connected to SQLite database:', dbPath);
  }
});

// Promisify database operations
const run = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve({ id: this.lastID, changes: this.changes });
    });
  });
};

const get = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) reject(err);
      else resolve(row);
    });
  });
};

const all = (sql, params = []) => {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) reject(err);
      else resolve(rows);
    });
  });
};

// Initialize database schema
const initialize = async () => {
  try {
    // Create products table
    await run(`
      CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        description TEXT,
        price REAL NOT NULL,
        stock INTEGER NOT NULL,
        category TEXT,
        emoji TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // Create cart table
    await run(`
      CREATE TABLE IF NOT EXISTS cart (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        quantity INTEGER NOT NULL,
        added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    // Create reviews table
    await run(`
      CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id INTEGER NOT NULL,
        author TEXT NOT NULL,
        rating INTEGER NOT NULL,
        comment TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(id)
      )
    `);

    // Seed sample data if tables are empty
    const productCount = await get('SELECT COUNT(*) as count FROM products');
    if (productCount.count === 0) {
      await seedSampleData();
    }

    console.log('Database initialized successfully');
  } catch (err) {
    console.error('Database initialization error:', err);
    throw err;
  }
};

// Seed sample products and reviews
const seedSampleData = async () => {
  const products = [
    { name: 'Wireless Headphones', price: 79.99, stock: 50, emoji: '🎧' },
    { name: 'USB-C Cable', price: 19.99, stock: 100, emoji: '🔌' },
    { name: 'Phone Case', price: 14.99, stock: 75, emoji: '📱' },
    { name: 'Screen Protector', price: 9.99, stock: 150, emoji: '🛡️' },
    { name: 'Portable Charger', price: 39.99, stock: 60, emoji: '🔋' },
    { name: 'Laptop Stand', price: 34.99, stock: 45, emoji: '💻' },
    { name: 'Mechanical Keyboard', price: 89.99, stock: 30, emoji: '⌨️' },
    { name: 'Gaming Mouse', price: 49.99, stock: 40, emoji: '🖱️' },
    { name: 'Monitor Light', price: 29.99, stock: 55, emoji: '💡' },
    { name: 'Webcam HD', price: 59.99, stock: 35, emoji: '📷' },
    { name: 'USB Hub', price: 24.99, stock: 80, emoji: '🔗' },
    { name: 'Cooling Pad', price: 34.99, stock: 50, emoji: '❄️' },
    { name: 'Document Camera', price: 99.99, stock: 20, emoji: '📄' },
    { name: 'Desk Lamp', price: 44.99, stock: 40, emoji: '🕯️' },
    { name: 'HDMI Cable', price: 12.99, stock: 120, emoji: '📺' },
    { name: 'Mouse Pad', price: 15.99, stock: 90, emoji: '🖌️' },
    { name: 'Adapter Set', price: 22.99, stock: 70, emoji: '🔄' },
    { name: 'Surge Protector', price: 34.99, stock: 65, emoji: '⚡' },
    { name: 'Bluetooth Speaker', price: 69.99, stock: 45, emoji: '🔊' },
    { name: 'Phone Stand', price: 16.99, stock: 85, emoji: '🎯' }
  ];

  for (const product of products) {
    await run(
      'INSERT INTO products (name, description, price, stock, category, emoji) VALUES (?, ?, ?, ?, ?, ?)',
      [product.name, `High-quality ${product.name.toLowerCase()}`, product.price, product.stock, 'Electronics', product.emoji]
    );
  }

  // Add sample reviews for first 5 products
  const reviews = [
    { product_id: 1, author: 'John Doe', rating: 5, comment: 'Excellent sound quality!' },
    { product_id: 1, author: 'Jane Smith', rating: 4, comment: 'Good battery life' },
    { product_id: 2, author: 'Mike Johnson', rating: 5, comment: 'Fast charging' },
    { product_id: 3, author: 'Sarah Williams', rating: 4, comment: 'Great protection' },
    { product_id: 4, author: 'Tom Brown', rating: 5, comment: 'Crystal clear' },
    { product_id: 5, author: 'Lisa Davis', rating: 5, comment: 'Reliable and affordable' },
  ];

  for (const review of reviews) {
    await run(
      'INSERT INTO reviews (product_id, author, rating, comment) VALUES (?, ?, ?, ?)',
      [review.product_id, review.author, review.rating, review.comment]
    );
  }

  console.log('Sample data seeded successfully');
};

module.exports = { db, run, get, all, initialize };
