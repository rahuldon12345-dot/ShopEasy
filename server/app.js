const express = require('express');
const cors = require('cors');
const bookRoutes = require('./routes/books');
const cartRoutes = require('./routes/cart');
const orderRoutes = require('./routes/orders');
const { notFoundHandler, errorHandler } = require('./middleware/errors');

// The Express app is built here (no listen) so tests can import it directly.
const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'bookstore-api', timestamp: new Date().toISOString() });
});

app.use('/api/books', bookRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
