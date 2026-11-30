const app = require('./app');
const db = require('./database');

const PORT = process.env.PORT || 5000;

db.initialize()
  .then(() => {
    const server = app.listen(PORT, () => {
      console.log(`Bookstore API running on http://localhost:${PORT}`);
    });

    const shutdown = () => server.close(() => db.close().finally(() => process.exit(0)));
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  })
  .catch((err) => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });
