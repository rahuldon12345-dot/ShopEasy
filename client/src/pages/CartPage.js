import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext'; // Import useCart hook

function CartPage() {
  const navigate = useNavigate();
  // Use the useCart hook to get all necessary cart state and functions
  const {
    cartItems,
    cartTotal,
    loadingCart,
    error, // Error from context, if any
    updateCartItemQuantity,
    removeFromCart,
    placeOrder,
  } = useCart();

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [orderError, setOrderError] = useState(null);

  // Local state for managing UI during updates, separate from global cart loading
  const [isUpdatingLocal, setIsUpdatingLocal] = useState(false);

  const handleQuantityChange = async (cartId, newQuantity) => {
    if (newQuantity < 1) return;
    setIsUpdatingLocal(true);
    await updateCartItemQuantity(cartId, newQuantity); // Use context function
    setIsUpdatingLocal(false);
  };

  const handleRemoveItem = async (cartId) => {
    setIsUpdatingLocal(true);
    await removeFromCart(cartId); // Use context function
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

  if (loadingCart) { // Use loadingCart from context
    return <div className="app-container"><p>Loading cart...</p></div>;
  }

  if (!cartItems || cartItems.length === 0) { // Check cartItems from context
    return (
      <div className="app">
        <div className="app-container">
          <div className="empty-cart">
            <h2>🛒 Your Cart is Empty</h2>
            <p>Start shopping to add items to your cart</p>
            <button 
              className="btn btn-primary"
              onClick={() => navigate('/')}
            >
              Continue Shopping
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
          ← Continue Shopping
        </button>

        <h2 style={{ marginTop: '1.5rem' }}>Shopping Cart ({cartItems.length} items)</h2>

        {error && console.error("CartPage error from context:", error)} {/* Log error for visibility */}
        {error && <p style={{ color: 'red' }}>{error}</p>} {/* Display error from context */}

        <div className="cart-container">
          <div className="cart-items">
            {cartItems.map((item) => ( // Iterate over cartItems from context
              <div key={item.cart_id} className="cart-item"> {/* Assuming cart_id is unique for cart items */}
                <div className="cart-item-emoji">📚</div>
                <div className="cart-item-info">
                  <h4>{item.title}</h4>
                  <div>{item.author}</div>
                  <div className="cart-item-price">${item.price}</div>
                </div>
                <div>
                  <input
                    type="number"
                    min="1"
                    value={item.quantity}
                    onChange={(e) => handleQuantityChange(item.cart_id, parseInt(e.target.value))}
                    disabled={isUpdatingLocal}
                    style={{ width: '60px', padding: '0.5rem' }}
                  />
                </div>
                <div style={{ fontWeight: 'bold' }}>
                  ${(item.price * item.quantity).toFixed(2)}
                </div>
                <button
                  className="btn btn-danger"
                  onClick={() => handleRemoveItem(item.cart_id)}
                  disabled={isUpdatingLocal}
                  style={{ padding: '0.5rem', fontSize: '0.875rem' }}
                >
                  ✕
                </button>
              </div>
            ))}
          </div>

          <div className="cart-summary">
            <h3 style={{ marginTop: 0 }}>Order Summary</h3>

            <div className="summary-item">
              <span>Subtotal:</span>
              <span>${cartTotal}</span> {/* Use cartTotal from context */}
            </div>
            <div className="summary-item">
              <span>Shipping:</span>
              <span>FREE</span>
            </div>
            <div className="summary-item">
              <span>Tax:</span>
              <span>$0.00</span>
            </div>

            <div className="summary-total">
              <span>Total:</span>
              <span>${cartTotal}</span> {/* Use cartTotal from context */}
            </div>

            <div className="form-group">
              <input
                type="text"
                placeholder="Your name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                style={{ width: '100%', padding: '0.5rem', marginBottom: '0.5rem' }}
              />
              <input
                type="email"
                placeholder="Email address"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                style={{ width: '100%', padding: '0.5rem' }}
              />
            </div>
            {orderError && <p style={{ color: 'red' }}>{orderError}</p>}

            <button
              className="btn btn-success"
              onClick={handleCheckout}
              disabled={isUpdatingLocal || cartItems.length === 0} // Disable if updating or cart is empty
              style={{ width: '100%' }}
            >
              🎉 Proceed to Checkout
            </button>

            <button
              className="btn btn-secondary"
              onClick={() => navigate('/')}
              style={{ width: '100%', marginTop: '0.75rem' }}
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
