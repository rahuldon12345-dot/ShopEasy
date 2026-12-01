import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';

function CartPage() {
  const navigate = useNavigate();
  const {
    cartItems,
    cartTotal,
    loadingCart,
    error,
    updateCartItemQuantity,
    removeFromCart,
    placeOrder,
  } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [orderError, setOrderError] = useState(null);
  const [isUpdatingLocal, setIsUpdatingLocal] = useState(false);

  const handleQuantityChange = async (cartId, newQuantity) => {
    if (newQuantity < 1) return;
    setIsUpdatingLocal(true);
    await updateCartItemQuantity(cartId, newQuantity);
    setIsUpdatingLocal(false);
  };

  const handleRemoveItem = async (cartId) => {
    setIsUpdatingLocal(true);
    await removeFromCart(cartId);
    setIsUpdatingLocal(false);
  };

  const handleCheckout = async () => {
    setIsUpdatingLocal(true);
    setOrderError(null);
    const result = await placeOrder(customerName, customerEmail);
    if (result.success) {
      alert(`✓ Order #${result.order.id} confirmed! Total $${result.order.total.toFixed(2)}. Thank you for your purchase.`);
      setCustomerName('');
      setCustomerEmail('');
    } else {
      setOrderError(result.message);
    }
    setIsUpdatingLocal(false);
  };

  if (loadingCart) {
    return <div className="app-container"><p>Loading cart...</p></div>;
  }

  if (!cartItems || cartItems.length === 0) {
    return (
      <div className="app">
        <div className="app-container">
          <div className="empty-cart">
            <h2>🛒 Your Cart is Empty</h2>
            <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>Discover great books and add them to your cart.</p>
            <button 
              className="btn btn-primary"
              onClick={() => navigate('/')}
            >
              Browse Catalog
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <div className="app-container">
        <button className="btn btn-secondary" onClick={() => navigate('/')}>
          ← Continue Browsing
        </button>

        <h2 style={{ marginTop: '1.5rem', color: '#0f172a' }}>Shopping Cart ({cartItems.length} items)</h2>

        {error && <p style={{ color: '#ef4444' }}>{error}</p>}

        <div className="cart-container">
          <div className="cart-items">
            {cartItems.map((item) => {
              const coverUrl = item.cover_image || `https://covers.openlibrary.org/b/isbn/${item.isbn}-M.jpg`;
              return (
                <div key={item.cart_id} className="cart-item">
                  <div className="cart-item-cover-wrapper">
                    <img
                      src={coverUrl}
                      alt={item.title}
                      className="cart-item-cover-img"
                      onError={(e) => {
                        e.target.style.display = 'none';
                      }}
                    />
                  </div>
                  <div className="cart-item-info">
                    <h4>{item.title}</h4>
                    <div className="cart-item-author">by {item.author}</div>
                    <div className="cart-item-price">${Number(item.price).toFixed(2)}</div>
                  </div>
                  <div>
                    <input
                      type="number"
                      min="1"
                      value={item.quantity}
                      onChange={(e) => handleQuantityChange(item.cart_id, parseInt(e.target.value))}
                      disabled={isUpdatingLocal}
                      style={{ width: '65px', padding: '0.5rem', borderRadius: '6px', border: '1px solid #cbd5e1' }}
                    />
                  </div>
                  <div style={{ fontWeight: '700', color: '#0f172a' }}>
                    ${(item.price * item.quantity).toFixed(2)}
                  </div>
                  <button
                    className="btn btn-danger"
                    onClick={() => handleRemoveItem(item.cart_id)}
                    disabled={isUpdatingLocal}
                    style={{ padding: '0.4rem 0.6rem', fontSize: '0.85rem' }}
                    title="Remove item"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>

          <div className="cart-summary">
            <h3 style={{ marginTop: 0, color: '#0f172a' }}>Order Summary</h3>

            <div className="summary-item">
              <span>Subtotal:</span>
              <span style={{ fontWeight: '600' }}>${cartTotal}</span>
            </div>
            <div className="summary-item">
              <span>Shipping:</span>
              <span style={{ color: '#10b981', fontWeight: '600' }}>FREE</span>
            </div>
            <div className="summary-item">
              <span>Tax:</span>
              <span>$0.00</span>
            </div>

            <div className="summary-total">
              <span>Total:</span>
              <span>${cartTotal}</span>
            </div>

            <div className="form-group">
              <label style={{ fontSize: '0.85rem' }}>Customer Details for Receipt:</label>
              <input
                type="text"
                placeholder="Your full name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                style={{ width: '100%', padding: '0.6rem', marginBottom: '0.6rem' }}
              />
              <input
                type="email"
                placeholder="Email address (for confirmation)"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                style={{ width: '100%', padding: '0.6rem' }}
              />
            </div>
            {orderError && <p style={{ color: '#ef4444', fontSize: '0.88rem', margin: '0.5rem 0' }}>{orderError}</p>}

            <button
              className="btn btn-success"
              onClick={handleCheckout}
              disabled={isUpdatingLocal || cartItems.length === 0}
              style={{ width: '100%', padding: '0.85rem', fontSize: '1rem', marginTop: '0.5rem' }}
            >
              🎉 Place Order
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => navigate('/')}
              style={{ width: '100%', marginTop: '0.75rem', padding: '0.65rem' }}
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CartPage;
