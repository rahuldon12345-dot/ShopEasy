const { run, get, all } = require('../database');

// Get cart items
async function getCart(req, res) {
  try {
    const cartItems = await all(`
      SELECT c.id AS cart_id, c.quantity, p.id as product_id, p.name, p.price, p.emoji, p.stock
      FROM cart c
      JOIN products p ON c.product_id = p.id
      ORDER BY c.added_at DESC
    `);

    const total = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);

    res.json({ items: cartItems, total: total.toFixed(2) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Add item to cart
async function addToCart(req, res) {
  try {
    const { product_id, quantity } = req.body;

    if (!product_id || !quantity) {
      return res.status(400).json({ error: 'product_id and quantity required' });
    }

    // Check if product exists and has stock
    const product = await get('SELECT * FROM products WHERE id = ?', [product_id]);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    if (product.stock < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    // Check if already in cart
    const existing = await get('SELECT * FROM cart WHERE product_id = ?', [product_id]);
    
    if (existing) {
      if (product.stock < existing.quantity + quantity) {
        return res.status(400).json({ error: 'Insufficient stock' });
      }
      // Update quantity
      await run('UPDATE cart SET quantity = quantity + ? WHERE product_id = ?', [quantity, product_id]);
    } else {
      // Add new item
      await run('INSERT INTO cart (product_id, quantity) VALUES (?, ?)', [product_id, quantity]);
    }

    res.json({ message: 'Item added to cart successfully' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Update cart item quantity
async function updateCartItem(req, res) {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    if (!quantity || quantity < 1) {
      return res.status(400).json({ error: 'Invalid quantity' });
    }

    const cartItem = await get('SELECT * FROM cart WHERE id = ?', [id]);
    if (!cartItem) {
      return res.status(404).json({ error: 'Cart item not found' });
    }

    const product = await get('SELECT * FROM products WHERE id = ?', [cartItem.product_id]);
    if (product && product.stock < quantity) {
      return res.status(400).json({ error: 'Insufficient stock' });
    }

    await run('UPDATE cart SET quantity = ? WHERE id = ?', [quantity, id]);
    res.json({ message: 'Cart item updated' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Remove item from cart
async function removeCartItem(req, res) {
  try {
    const { id } = req.params;

    await run('DELETE FROM cart WHERE id = ?', [id]);
    res.json({ message: 'Item removed from cart' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Clear cart (checkout)
async function checkout(req, res) {
  try {
    await run('DELETE FROM cart');
    res.json({ message: 'Checkout successful!' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getCart, addToCart, updateCartItem, removeCartItem, checkout };
