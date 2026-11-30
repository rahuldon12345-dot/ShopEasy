import React from 'react'; // Keep React import
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext'; // Import useCart hook

function Navigation() {
  // Use the useCart hook to get cartCount and loadingCart state
  const { cartCount, loadingCart } = useCart();

  // If loadingCart is true, we can show a placeholder or nothing
  // If cartCount is 0, we don't show the badge
  const displayCartBadge = !loadingCart && cartCount > 0;
  const badgeContent = cartCount;

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <Link to="/" style={{ textDecoration: 'none', color: 'white' }}>
          <h1>🛍️ ShopEasy</h1>
        </Link>
        <div className="nav-links">
          <Link to="/">Home</Link>
          <Link to="/cart">
            Shopping Cart {displayCartBadge && <span className="cart-badge">{badgeContent}</span>}
          </Link>
        </div>
      </div>
    </nav>
  );
}

export default Navigation;
