import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import axios from 'axios';

const CartContext = createContext();

export const useCart = () => {
  return useContext(CartContext);
};

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState([]);
  const [cartCount, setCartCount] = useState(0);
  const [cartTotal, setCartTotal] = useState('0.00');
  const [loadingCart, setLoadingCart] = useState(true);
  const [error, setError] = useState(null);

  const fetchCart = useCallback(async () => {
    setLoadingCart(true);
    setError(null);
    try {
      const response = await axios.get('/api/cart');
      setCartItems(response.data.items);
      setCartCount(response.data.item_count);
      setCartTotal(Number(response.data.total).toFixed(2));
    } catch (err) {
      console.error("Failed to fetch cart:", err);
      setError("Failed to load cart data.");
      setCartItems([]);
      setCartCount(0);
      setCartTotal('0.00');
    } finally {
      setLoadingCart(false);
    }
  }, []);

  useEffect(() => {
    fetchCart();
    // Refresh cart when chatbot adds/removes items
    window.addEventListener('cart-updated', fetchCart);
    return () => window.removeEventListener('cart-updated', fetchCart);
  }, [fetchCart]);

  // The API returns { error: { code, message, details } } on failure
  const apiMessage = (err, fallback) => err.response?.data?.error?.message || fallback;

  const addToCart = async (bookId, quantity) => {
    try {
      await axios.post('/api/cart', { book_id: bookId, quantity });
      await fetchCart();
      return { success: true, message: 'Item added to cart!' };
    } catch (err) {
      console.error("Failed to add to cart:", err);
      return { success: false, message: apiMessage(err, 'Failed to add item to cart.') };
    }
  };

  const updateCartItemQuantity = async (itemId, quantity) => {
    try {
      await axios.put(`/api/cart/${itemId}`, { quantity });
      await fetchCart();
      return { success: true, message: 'Cart item quantity updated!' };
    } catch (err) {
      console.error("Failed to update cart item:", err);
      return { success: false, message: 'Failed to update cart item quantity.' };
    }
  };

  const removeFromCart = async (itemId) => {
    try {
      await axios.delete(`/api/cart/${itemId}`);
      await fetchCart();
      return { success: true, message: 'Item removed from cart!' };
    } catch (err) {
      console.error("Failed to remove from cart:", err);
      return { success: false, message: 'Failed to remove item from cart.' };
    }
  };

  // Converts the cart into an order (stock is checked and reduced on the server)
  const placeOrder = async (customer_name, customer_email) => {
    try {
      const response = await axios.post('/api/orders', { customer_name, customer_email });
      await fetchCart(); // cart is now empty
      return { success: true, order: response.data };
    } catch (err) {
      console.error("Failed to place order:", err);
      const details = err.response?.data?.error?.details;
      const base = apiMessage(err, 'Failed to place order.');
      return { success: false, message: details ? `${base}: ${details.join('; ')}` : base };
    }
  };

  const value = {
    cartItems,
    cartCount,
    cartTotal,
    loadingCart,
    error,
    fetchCart,
    addToCart,
    updateCartItemQuantity,
    removeFromCart,
    placeOrder,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};