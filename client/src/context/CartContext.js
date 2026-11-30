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
      console.log("Cart API response:", response.data); // Log the full response data
      setCartItems(response.data.items);
      setCartCount(response.data.items.reduce((sum, item) => sum + item.quantity, 0));
      setCartTotal(response.data.total);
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

  const addToCart = async (productId, quantity) => {
    try {
      await axios.post('/api/cart', { product_id: productId, quantity });
      await fetchCart();
      return { success: true, message: 'Item added to cart!' };
    } catch (err) {
      console.error("Failed to add to cart:", err);
      return { success: false, message: 'Failed to add item to cart.' };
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

  const clearCart = async () => {
    try {
      // Assuming checkout clears the cart on the backend
      await axios.post('/api/cart/checkout/process');
      await fetchCart(); // Re-fetch cart to show it's empty
      return { success: true, message: 'Cart cleared successfully!' };
    } catch (err) {
      console.error("Failed to clear cart:", err);
      return { success: false, message: 'Failed to clear cart.' };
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
    clearCart,
  };

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};