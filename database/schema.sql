-- ShopEasy E-Commerce Database Schema
-- SQLite/MySQL compatible SQL schema

-- Products Table
CREATE TABLE IF NOT EXISTS products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  description TEXT,
  price REAL NOT NULL,
  stock INTEGER NOT NULL,
  category TEXT,
  emoji TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Shopping Cart Table
CREATE TABLE IF NOT EXISTS cart (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  added_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Reviews Table
CREATE TABLE IF NOT EXISTS reviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  product_id INTEGER NOT NULL,
  author TEXT NOT NULL,
  rating INTEGER NOT NULL,
  comment TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

-- Indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_cart_product_id ON cart(product_id);
CREATE INDEX IF NOT EXISTS idx_reviews_product_id ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

-- Sample data insertion (20 products)
INSERT INTO products (name, description, price, stock, category, emoji) VALUES
('Wireless Headphones', 'High-quality wireless headphones', 79.99, 50, 'Electronics', '🎧'),
('USB-C Cable', 'Fast charging USB-C cable', 19.99, 100, 'Electronics', '🔌'),
('Phone Case', 'Durable phone protection case', 14.99, 75, 'Accessories', '📱'),
('Screen Protector', 'Tempered glass screen protector', 9.99, 150, 'Accessories', '🛡️'),
('Portable Charger', 'High capacity power bank', 39.99, 60, 'Electronics', '🔋'),
('Laptop Stand', 'Ergonomic laptop stand', 34.99, 45, 'Office', '💻'),
('Mechanical Keyboard', 'RGB mechanical keyboard', 89.99, 30, 'Electronics', '⌨️'),
('Gaming Mouse', 'Precision gaming mouse', 49.99, 40, 'Electronics', '🖱️'),
('Monitor Light', 'LED monitor lamp', 29.99, 55, 'Office', '💡'),
('Webcam HD', 'Full HD webcam', 59.99, 35, 'Electronics', '📷'),
('USB Hub', 'Multi-port USB hub', 24.99, 80, 'Electronics', '🔗'),
('Cooling Pad', 'Laptop cooling pad', 34.99, 50, 'Electronics', '❄️'),
('Document Camera', 'Document scanner camera', 99.99, 20, 'Office', '📄'),
('Desk Lamp', 'Modern desk lamp', 44.99, 40, 'Office', '🕯️'),
('HDMI Cable', 'High-speed HDMI cable', 12.99, 120, 'Electronics', '📺'),
('Mouse Pad', 'Ergonomic mouse pad', 15.99, 90, 'Accessories', '🖌️'),
('Adapter Set', 'Universal adapter set', 22.99, 70, 'Electronics', '🔄'),
('Surge Protector', 'Power surge protector', 34.99, 65, 'Electronics', '⚡'),
('Bluetooth Speaker', 'Portable bluetooth speaker', 69.99, 45, 'Electronics', '🔊'),
('Phone Stand', 'Adjustable phone stand', 16.99, 85, 'Accessories', '🎯');

-- Sample reviews
INSERT INTO reviews (product_id, author, rating, comment) VALUES
(1, 'John Doe', 5, 'Excellent sound quality!'),
(1, 'Jane Smith', 4, 'Good battery life'),
(2, 'Mike Johnson', 5, 'Fast charging'),
(3, 'Sarah Williams', 4, 'Great protection'),
(4, 'Tom Brown', 5, 'Crystal clear'),
(5, 'Lisa Davis', 5, 'Reliable and affordable');
