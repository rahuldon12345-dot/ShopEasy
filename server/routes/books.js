const express = require('express');
const { listBooks, listGenres, getBook } = require('../controllers/bookController');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

router.get('/', asyncHandler(listBooks));
router.get('/genres', asyncHandler(listGenres)); // must be before /:id
router.get('/:id', asyncHandler(getBook));

module.exports = router;
