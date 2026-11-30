const express = require('express');
const { getCart, addToCart, updateCartItem, removeCartItem } = require('../controllers/cartController');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

router.get('/', asyncHandler(getCart));
router.post('/', asyncHandler(addToCart));
router.put('/:id', asyncHandler(updateCartItem));
router.delete('/:id', asyncHandler(removeCartItem));

module.exports = router;
