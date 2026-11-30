const { get, all } = require('../database');

// Get all products
async function getAllProducts(req, res) {
  try {
    const products = await all('SELECT * FROM products ORDER BY id');
    res.json(products);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

// Get single product with reviews
async function getProduct(req, res) {
  try {
    const { id } = req.params;
    const product = await get('SELECT * FROM products WHERE id = ?', [id]);
    
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const reviews = await all('SELECT * FROM reviews WHERE product_id = ? ORDER BY created_at DESC', [id]);
    
    res.json({ ...product, reviews });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

module.exports = { getAllProducts, getProduct };
