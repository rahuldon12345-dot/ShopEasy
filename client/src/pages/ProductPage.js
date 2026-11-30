import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from '../context/CartContext'; // Import useCart hook

function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const { addToCart } = useCart(); // Get addToCart function from CartContext

  useEffect(() => {
    // Define fetchProduct inside useEffect to ensure it's stable and only recreated when 'id' changes.
    // This prevents an infinite re-render loop.
    const fetchProduct = async () => {
      console.log(`Fetching product ${id}...`); // Added for debugging
      try {
      setLoading(true);
      const response = await axios.get(`/api/books/${id}`);
      setProduct(response.data);
      setError(null);
    } catch (err) {
      setError('Failed to fetch product');
      console.error('Error:', err);
    } finally {
      setLoading(false);
    }
    };
    fetchProduct();
  }, [id]); // Dependency array for useEffect is now correct

  const handleAddToCart = async () => {
    if (!product || quantity < 1) return; // Basic validation
    try {
      const result = await addToCart(product.id, parseInt(quantity)); // Use context's addToCart
      if (result.success) {
        setAddedToCart(true);
        setTimeout(() => setAddedToCart(false), 2000); // Show success message temporarily
      } else {
        setError(result.message); // Display error from context
      }
    } catch (err) {
      // This catch block might be redundant if addToCart handles all errors, but good for unexpected issues
      setError(`An unexpected error occurred: ${err.message}`);
    }
  };

  if (loading) {
    return <div className="app-container"><p>Loading product...</p></div>;
  }

  if (error) {
    return <div className="app-container"><p style={{ color: 'red' }}>{error}</p></div>;
  }

  if (!product) {
    return <div className="app-container"><p>Product not found</p></div>;
  }

  return (
    <div className="app">
      <div className="app-container">
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          ← Back to Home
        </button>

        <div className="product-details">
          <div className="product-details-container">
            <div>
              <div className="product-image">📚</div>
            </div>

            <div className="product-info">
              <h1>{product.title}</h1>
              <p>by {product.author}</p>
              <p className="product-description">{product.description}</p>

              <div className="product-meta">
                <div className="meta-item">
                  <span className="meta-label">Price</span>
                  <span className="meta-value">${product.price}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Stock</span>
                  <span className="meta-value">
                    {product.stock > 0 ? product.stock : 'Out'}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Genre</span>
                  <span className="meta-value">{product.genre}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">ISBN</span>
                  <span className="meta-value">{product.isbn}</span>
                </div>
              </div>

              <div className="form-group">
                <label>Quantity</label>
                <input
                  type="number"
                  min="1"
                  max={product.stock}
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)} // Ensure quantity is a number, default to 1 if invalid input
                  disabled={product.stock === 0}
                />
              </div>

              <button
                className={`btn ${product.stock > 0 ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleAddToCart}
                disabled={product.stock === 0}
              >
                {product.stock > 0 ? '🛒 Add to Cart' : '❌ Out of Stock'}
              </button>

              {addedToCart && (
                <p style={{ color: 'green', marginTop: '1rem', fontWeight: 'bold' }}>
                  ✓ Added to cart successfully!
                </p>
              )}
            </div>
          </div>

          {product.reviews && product.reviews.length > 0 && (
            <div className="reviews-section">
              <h2>Customer Reviews ({product.reviews.length})</h2>
              {product.reviews.map((review) => (
                <div key={review.id} className="review-item">
                  <div className="review-author">{review.author}</div>
                  <div className="review-rating">
                    {'⭐'.repeat(review.rating)}
                    <span style={{ color: '#ccc' }}>
                      {'⭐'.repeat(5 - review.rating)}
                    </span>
                    <span style={{ marginLeft: '0.5rem', color: '#666' }}>
                      {review.rating}/5
                    </span>
                  </div>
                  <div className="review-comment">{review.comment}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProductPage;
