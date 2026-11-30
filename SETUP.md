# ShopEasy Setup & Installation Guide

## Prerequisites

### Install Node.js and npm
1. Download from https://nodejs.org/ (LTS version recommended)
2. Install with default settings
3. Verify installation:
   ```bash
   node --version
   npm --version
   ```

## Project Setup

### Step 1: Navigate to Project Root
```bash
cd "ShopEasy"
```

### Step 2: Install Root Dependencies
```bash
npm install
```

### Step 3: Install Backend Dependencies
```bash
cd server
npm install
```

Output should show:
- express
- cors
- sqlite3
- uuid
- nodemon (dev)

### Step 4: Install Frontend Dependencies
```bash
cd ../client
npm install
```

Output should show:
- react
- react-dom
- react-router-dom
- axios
- react-scripts

### Step 5: Initial Setup Complete ✓

## Running the Application

### Option A: Run Both Frontend and Backend Together
From the project root directory:
```bash
npm start
```

This will:
- Start backend on http://localhost:5000
- Start frontend on http://localhost:3000
- Automatically open the frontend in your browser

### Option B: Run Separately

**Terminal 1 - Start Backend:**
```bash
cd server
npm start
```
Backend running on http://localhost:5000

**Terminal 2 - Start Frontend:**
```bash
cd client
npm start
```
Frontend running on http://localhost:3000

## Project Structure

```
ShopEasy/
├── server/
│   ├── controllers/
│   │   ├── productController.js    # Product logic
│   │   └── cartController.js       # Cart logic
│   ├── routes/
│   │   ├── products.js             # Product endpoints
│   │   └── cart.js                 # Cart endpoints
│   ├── database.js                 # Database connection & setup
│   ├── index.js                    # Server entry point
│   └── package.json                # Backend dependencies
│
├── client/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── HomePage.js         # Product listing
│   │   │   ├── ProductPage.js      # Product details
│   │   │   └── CartPage.js         # Shopping cart
│   │   ├── components/
│   │   │   └── Navigation.js       # Header/navbar
│   │   ├── App.js                  # Main app component
│   │   ├── App.css                 # Styling
│   │   └── index.js                # React entry point
│   ├── public/
│   │   └── index.html              # HTML template
│   └── package.json                # Frontend dependencies
│
├── database/
│   └── schema.sql                  # Database schema
│
├── package.json                    # Root dependencies
├── README.md                       # Project documentation
└── .gitignore                      # Git ignore file
```

## Features Overview

### 🏠 Home Page
- Displays 20 sample products in a grid layout
- Products shown with emoji icons as pictures
- Product name, price, and stock info
- Click any product to view details

### 📦 Product Detail Page
- Full product description
- Price and stock availability
- Customer reviews with ratings
- Quantity selector
- Add to cart button
- Back to home button

### 🛒 Shopping Cart
- View all items in cart
- Update quantity for each item
- Remove items
- Real-time total cost calculation
- Checkout button
- Continue shopping button

## API Endpoints

### Products API
```
GET    /api/products           # Get all products
GET    /api/products/:id       # Get product with reviews
```

### Cart API
```
GET    /api/cart               # Get cart items and total
POST   /api/cart               # Add item to cart
PUT    /api/cart/:id           # Update cart item quantity
DELETE /api/cart/:id           # Remove item from cart
POST   /api/cart/checkout/process  # Checkout cart
```

## Sample API Requests

### Get All Products
```bash
curl http://localhost:5000/api/products
```

### Get Single Product
```bash
curl http://localhost:5000/api/products/1
```

### Add to Cart
```bash
curl -X POST http://localhost:5000/api/cart \
  -H "Content-Type: application/json" \
  -d '{"product_id": 1, "quantity": 2}'
```

### Update Cart Item
```bash
curl -X PUT http://localhost:5000/api/cart/1 \
  -H "Content-Type: application/json" \
  -d '{"quantity": 3}'
```

### Remove Cart Item
```bash
curl -X DELETE http://localhost:5000/api/cart/1
```

## Testing the Application

### Test Home Page
1. Open http://localhost:3000
2. Verify 20 products are displayed
3. Hover over products to see interactive effects
4. Click on any product

### Test Product Page
1. Click on a product from home page
2. Verify details load correctly
3. Check reviews are displayed
4. Try adjusting quantity
5. Click "Add to Cart"
6. See "Added to cart successfully" message

### Test Shopping Cart
1. Add multiple products to cart
2. Go to Shopping Cart page
3. Adjust quantities
4. Remove some items
5. Verify total updates correctly
6. Click Checkout
7. Verify cart empties
8. Navigation badge shows updated count

## Troubleshooting

### Port Already in Use
If port 3000 or 5000 is already in use:

**Windows:**
```powershell
# Find process using port 5000
Get-NetTCPConnection -LocalPort 5000 | Select-Object OwningProcess
# Kill the process
Stop-Process -Id <PID> -Force
```

**Mac/Linux:**
```bash
lsof -i :5000
kill -9 <PID>
```

### Database Issues
- Database is auto-created at `server/data/shopease.db`
- If it gets corrupted, delete the file and restart server
- Sample data is auto-populated on first run

### CORS Errors
- Backend runs on port 5000, frontend on 3000
- CORS is enabled in server/index.js
- Ensure backend is running when testing frontend

### Frontend Won't Connect to Backend
- Check backend is running: http://localhost:5000/api/health
- Verify `proxy` setting in client/package.json: "http://localhost:5000"
- Check browser console for errors (F12)

## Building for Production

### Frontend Build
```bash
cd client
npm run build
```
Creates optimized production build in `client/build/`

### Start Production Server
```bash
cd server
NODE_ENV=production npm start
```

## Environment Variables

Create `.env` file in server folder (optional):
```
PORT=5000
NODE_ENV=development
```

## Next Steps & Enhancements

Future features you could add:
- [ ] User authentication & accounts
- [ ] Payment gateway (Stripe, PayPal)
- [ ] Order history & tracking
- [ ] Product search & filtering
- [ ] Wishlist functionality
- [ ] Admin dashboard
- [ ] Product ratings system
- [ ] Email notifications
- [ ] Inventory management
- [ ] Multiple product images

## Support & Documentation

- React Documentation: https://react.dev
- Node.js Documentation: https://nodejs.org/docs
- Express Documentation: https://expressjs.com
- SQLite Documentation: https://sqlite.org/docs.html

## Deployment Options

- **Frontend:** Vercel, Netlify, GitHub Pages
- **Backend:** Heroku, Railway, AWS EB
- **Database:** AWS RDS, MySQL hosted service, SQLite (file-based)

---

**Happy Shopping! 🛍️**
