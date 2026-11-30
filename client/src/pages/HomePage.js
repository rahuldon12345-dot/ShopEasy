import React, { useEffect, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';

const CATEGORIES = ['All', 'Electronics', 'Office', 'Accessories'];

function HomePage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [sortBy, setSortBy] = useState('default');

  useEffect(() => {
    axios.get('/api/products')
      .then(r => setProducts(r.data))
      .catch(() => setError('Failed to fetch products'))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    let list = [...products];

    // search filter
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    }

    // category filter
    if (activeCategory !== 'All') {
      list = list.filter(p => p.category === activeCategory);
    }

    // sort
    if (sortBy === 'price-asc')  list.sort((a, b) => a.price - b.price);
    if (sortBy === 'price-desc') list.sort((a, b) => b.price - a.price);
    if (sortBy === 'name')       list.sort((a, b) => a.name.localeCompare(b.name));
    if (sortBy === 'category')   list.sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));

    return list;
  }, [products, search, activeCategory, sortBy]);

  // group by category when no search and sorted by category (or default with All)
  const grouped = useMemo(() => {
    if (search.trim() || activeCategory !== 'All' || sortBy !== 'default') return null;
    return CATEGORIES.slice(1).reduce((acc, cat) => {
      const items = filtered.filter(p => p.category === cat);
      if (items.length) acc[cat] = items;
      return acc;
    }, {});
  }, [filtered, search, activeCategory, sortBy]);

  if (loading) return <div className="app-container"><p>Loading products...</p></div>;
  if (error)   return <div className="app-container"><p style={{ color: 'red' }}>{error}</p></div>;

  return (
    <div className="app">
      <div className="app-container">
        <h2>Welcome to ShopEasy</h2>
        <p>Browse our collection of {products.length} premium products</p>

        {/* Search + Sort bar */}
        <div className="search-bar">
          <input
            type="text"
            placeholder="🔍 Search products..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="search-input"
          />
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value)}
            className="sort-select"
          >
            <option value="default">Sort: Default</option>
            <option value="category">Sort: Category</option>
            <option value="name">Sort: Name A–Z</option>
            <option value="price-asc">Sort: Price ↑</option>
            <option value="price-desc">Sort: Price ↓</option>
          </select>
        </div>

        {/* Category tabs */}
        <div className="category-tabs">
          {CATEGORIES.map(cat => (
            <button
              key={cat}
              className={`category-tab ${activeCategory === cat ? 'active' : ''}`}
              onClick={() => setActiveCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="no-results">
            <p>😕 No products found for "{search}"</p>
            <button className="btn btn-secondary" onClick={() => { setSearch(''); setActiveCategory('All'); }}>
              Clear filters
            </button>
          </div>
        ) : grouped ? (
          // Default view: grouped by category
          Object.entries(grouped).map(([cat, items]) => (
            <div key={cat} className="category-section">
              <h3 className="category-heading">{cat} <span>({items.length})</span></h3>
              <div className="products-grid">
                {items.map(product => <ProductCard key={product.id} product={product} />)}
              </div>
            </div>
          ))
        ) : (
          // Filtered / sorted flat view
          <div className="products-grid">
            {filtered.map(product => <ProductCard key={product.id} product={product} />)}
          </div>
        )}
      </div>
    </div>
  );
}

function ProductCard({ product }) {
  return (
    <Link to={`/product/${product.id}`} style={{ textDecoration: 'none', color: 'inherit' }}>
      <div className="product-card">
        <div className="product-emoji">{product.emoji}</div>
        <span className="product-category-badge">{product.category}</span>
        <h3 className="product-name">{product.name}</h3>
        <div className="product-price">${product.price}</div>
        <div className="product-stock">
          {product.stock > 0 ? `In Stock (${product.stock})` : 'Out of Stock'}
        </div>
      </div>
    </Link>
  );
}

export default HomePage;
