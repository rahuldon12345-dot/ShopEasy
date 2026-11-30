// Runs before each test file: in-memory database, no console noise
process.env.NODE_ENV = 'test';
process.env.DB_PATH = ':memory:';
