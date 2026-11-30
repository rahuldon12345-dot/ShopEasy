const { badRequest } = require('./errors');

// Small dependency-free validators. Each returns the cleaned value or pushes a message to `errors`.

const positiveInt = (value, field, errors) => {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  if (!Number.isInteger(n) || n < 1) {
    errors.push(`${field} must be a positive integer`);
    return undefined;
  }
  return n;
};

const requiredString = (value, field, errors, max = 200) => {
  if (typeof value !== 'string' || value.trim() === '') {
    errors.push(`${field} is required`);
    return undefined;
  }
  if (value.trim().length > max) {
    errors.push(`${field} must be at most ${max} characters`);
    return undefined;
  }
  return value.trim();
};

const email = (value, field, errors) => {
  const v = requiredString(value, field, errors, 254);
  if (v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
    errors.push(`${field} must be a valid email address`);
    return undefined;
  }
  return v;
};

// Parses an :id route parameter or throws 400
const idParam = (value, name = 'id') => {
  const errors = [];
  const id = positiveInt(value, name, errors);
  if (errors.length) throw badRequest(errors[0]);
  return id;
};

const throwIfErrors = (errors) => {
  if (errors.length) throw badRequest('Validation failed', errors);
};

module.exports = { positiveInt, requiredString, email, idParam, throwIfErrors };
