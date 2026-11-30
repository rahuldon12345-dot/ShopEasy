const express = require('express');
const { createOrder, listOrders, getOrder } = require('../controllers/orderController');
const { asyncHandler } = require('../middleware/errors');

const router = express.Router();

router.post('/', asyncHandler(createOrder));
router.get('/', asyncHandler(listOrders));
router.get('/:id', asyncHandler(getOrder));

module.exports = router;
