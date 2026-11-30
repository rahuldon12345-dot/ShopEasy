const express = require('express');
const cors = require('cors');
const path = require('path');
const db = require('./database');
const productRoutes = require('./routes/products');
const cartRoutes = require('./routes/cart');

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'Server is running', timestamp: new Date() });
});

// Error handling
app.use((err, req, res, next) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize database and start server
db.initialize().then(() => {
  app.listen(PORT, () => {
    console.log(`ShopEasy Server running on http://localhost:${PORT}`);
    console.log(`CORS enabled for all origins`);
  });
}).catch(err => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
