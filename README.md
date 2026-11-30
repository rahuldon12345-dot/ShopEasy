# ShopEasy - 3-Tier E-Commerce Platform

A modern e-commerce website built with React, Node.js, and SQL featuring a product catalog, detailed product pages, shopping cart functionality, and user reviews.

## Project Structure

```
shopease-ecommerce/
├── server/              # Node.js/Express backend
│   ├── routes/          # API endpoints
│   ├── controllers/      # Business logic
│   ├── models/          # Database models
│   ├── database.js      # Database connection
│   ├── index.js         # Server entry point
│   └── package.json
├── client/              # React frontend
│   ├── src/
│   │   ├── pages/       # Page components (Home, Product, Cart)
│   │   ├── components/  # Reusable components
│   │   ├── App.js
│   │   └── index.js
│   └── package.json
├── database/            # SQL schema
│   └── schema.sql
└── package.json
```

## Features

✅ **Home Page** - Display 20 sample products with emoji thumbnails  
✅ **Product Page** - Product details, price, reviews, add-to-cart button  
✅ **Shopping Cart** - Manage items, update quantities, calculate totals  
✅ **Backend API** - RESTful endpoints for products and cart operations  
✅ **Database** - SQL-based product and cart storage  

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React, React Router, Axios |
| Backend | Node.js, Express |
| Database | SQLite/MySQL/PostgreSQL |

## Installation

### 1. Install All Dependencies
```bash
npm run install-all
```

### 2. Setup Database
```bash
# Create SQLite database (auto-created by server)
# Or import schema.sql to your SQL database
```

### 3. Start Development Servers
```bash
npm start
```

This will start:
- **Backend**: http://localhost:5000
- **Frontend**: http://localhost:3000

## API Endpoints

### Products
- `GET /api/products` - Get all products
- `GET /api/products/:id` - Get product details
- `GET /api/products/:id/reviews` - Get product reviews

### Shopping Cart
- `GET /api/cart` - Get cart items
- `POST /api/cart` - Add item to cart
- `PUT /api/cart/:id` - Update cart item quantity
- `DELETE /api/cart/:id` - Remove item from cart
- `POST /api/cart/checkout` - Complete purchase

## Sample Products

The database includes 20 sample products with:
- Product ID, Name, Description
- Price, Stock Quantity
- Category, Emoji Icon
- User reviews with ratings

## Running the Application

### Development Mode
```bash
npm start
```

### Production Build
```bash
cd client
npm run build
```

## Project Usage

### Navigate to Home Page
- View 20 products as a grid with emoji icons
- Click on any product to view details

### View Product Details
- See full product description
- Check price and availability
- Read customer reviews
- Adjust quantity and add to cart

### Manage Shopping Cart
- View all items in cart
- Update quantities
- Remove items
- See real-time total cost
- Proceed to checkout

## Notes

- All user data is stored locally in the database
- Emoji characters are used for product images (placeholder)
- Reviews are pre-populated sample data
- Cart updates are real-time across all pages

## Future Enhancements

- User authentication and accounts
- Payment gateway integration
- Order history and tracking
- Product search and filtering
- Wishlist functionality
- Admin dashboard
