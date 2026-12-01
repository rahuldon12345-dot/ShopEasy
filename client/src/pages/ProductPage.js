import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useCart } from '../context/CartContext';

function ProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [addedToCart, setAddedToCart] = useState(false);
  const [imgError, setImgError] = useState(false);
  const { addToCart } = useCart();

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        setLoading(true);
        const response = await axios.get(`/api/books/${id}`);
        setProduct(response.data);
        setError(null);
      } catch (err) {
        setError('Failed to fetch book details');
        console.error('Error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProduct();
  }, [id]);

  const handleAddToCart = async () => {
    if (!product || quantity < 1) return;
    try {
      const result = await addToCart(product.id, parseInt(quantity));
      if (result.success) {
        setAddedToCart(true);
        setTimeout(() => setAddedToCart(false), 2500);
      } else {
        setError(result.message);
      }
    } catch (err) {
      setError(`An unexpected error occurred: ${err.message}`);
    }
  };

  if (loading) return <div className="app-container"><p>Loading book details...</p></div>;
  if (error) return <div className="app-container"><p style={{ color: 'red' }}>{error}</p></div>;
  if (!product) return <div className="app-container"><p>Book not found</p></div>;

  const coverUrl = product.cover_image || `https://covers.openlibrary.org/b/isbn/${product.isbn}-L.jpg`;

  return (
    <div className="app">
      <div className="app-container">
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          ← Back to Catalog
        </button>

        <div className="product-details" style={{ marginTop: '1.5rem' }}>
          <div className="product-details-container">
            <div className="detail-cover-wrapper">
              {!imgError ? (
                <img
                  src={coverUrl}
                  alt={product.title}
                  className="detail-cover-img"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="book-cover-fallback">
                  <span className="book-cover-fallback-icon" style={{ fontSize: '4rem' }}>📖</span>
                  <span className="book-cover-fallback-title" style={{ fontSize: '1.1rem' }}>{product.title}</span>
                </div>
              )}
            </div>

            <div className="product-info">
              <span className="product-category-badge">{product.genre}</span>
              <h1>{product.title}</h1>
              <div className="product-author-large">by <strong>{product.author}</strong></div>
              <p className="product-description">{product.description}</p>

              <div className="product-meta">
                <div className="meta-item">
                  <span className="meta-label">Price</span>
                  <span className="meta-value" style={{ color: '#3b82f6' }}>${Number(product.price).toFixed(2)}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Availability</span>
                  <span className="meta-value" style={{ color: product.stock > 0 ? '#10b981' : '#ef4444' }}>
                    {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
                  </span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">ISBN</span>
                  <span className="meta-value" style={{ fontSize: '1rem' }}>{product.isbn}</span>
                </div>
                <div className="meta-item">
                  <span className="meta-label">Rating</span>
                  <span className="meta-value" style={{ fontSize: '1rem', color: '#f59e0b' }}>
                    {product.average_rating ? `⭐ ${product.average_rating}/5` : 'No reviews'}
                  </span>
                </div>
              </div>

              <div className="form-group" style={{ maxWidth: '200px' }}>
                <label>Quantity</label>
                <input
                  type="number"
                  min="1"
                  max={product.stock}
                  value={quantity}
                  onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                  disabled={product.stock === 0}
                />
              </div>

              <button
                className={`btn ${product.stock > 0 ? 'btn-primary' : 'btn-secondary'}`}
                onClick={handleAddToCart}
                disabled={product.stock === 0}
                style={{ minWidth: '180px' }}
              >
                {product.stock > 0 ? '🛒 Add to Cart' : '❌ Out of Stock'}
              </button>

              {addedToCart && (
                <p style={{ color: '#10b981', marginTop: '1rem', fontWeight: 'bold' }}>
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
                    <span style={{ color: '#cbd5e1' }}>
                      {'⭐'.repeat(5 - review.rating)}
                    </span>
                    <span style={{ marginLeft: '0.5rem', color: '#64748b' }}>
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
