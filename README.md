# Bookstore - eCommerce backend built with IBM Bob

A REST API for an online bookstore (Node.js, Express, SQLite) with a small React storefront on top. Customers can search and filter books, fill a cart, and place orders. Stock is checked and reduced safely when an order is placed.

## Run it locally

Requires Node.js 18 or newer.

```bash
npm run install-all    # installs root, server and client dependencies
npm start              # API on http://localhost:5000, React app on http://localhost:3000
```

API only: `cd server && npm start`. Run the tests: `cd server && npm test`.

On first start the API creates `server/data/bookstore.db` and seeds 20 books. Delete that file to reset the data. Optional settings (`PORT`, `DB_PATH`, `SEED_DATA`) are listed in [`server/.env.example`](server/.env.example).

## What is in this repository

```
.
├── server/                    Express API (the core deliverable)
│   ├── index.js               Starts the server, handles shutdown
│   ├── app.js                 Builds the Express app (imported by tests)
│   ├── database.js            SQLite schema, seed data, query helpers, transactions
│   ├── routes/                books.js, cart.js, orders.js: URL to controller mapping
│   ├── controllers/           bookController, cartController, orderController: business logic
│   ├── middleware/            errors.js (one error format), validate.js (input checks)
│   └── tests/api.test.js      23 Jest + Supertest tests
├── client/                    React storefront: browse, book page, cart, checkout
├── database/schema.sql        Readable copy of the schema
├── docs/API.md                Full endpoint reference and design decisions
└── .github/workflows/ci.yml   Runs the test suite on every push
```

## API design

| Resource | Endpoints |
|---|---|
| Books | `GET /api/books` (search, genre, author, price range, sort, pagination), `GET /api/books/genres`, `GET /api/books/:id` |
| Cart | `GET /api/cart`, `POST /api/cart`, `PUT /api/cart/:id`, `DELETE /api/cart/:id` |
| Orders | `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id` |
| Health | `GET /api/health` |

Key decisions (reasons and examples are in [docs/API.md](docs/API.md)):

- **Checkout is `POST /orders`.** An order is a permanent record; the cart is temporary.
- **Orders are transactional.** Stock check, stock decrement, order creation and cart clearing succeed or fail together. A stock shortage returns `409` and changes nothing.
- **Prices are snapshotted** into `order_items`, so later price changes never alter past orders.
- **One error format** (`{ "error": { "code", "message", "details" } }`) and correct status codes: 400, 404, 409.
- **Safe queries:** parameterized SQL only, sort fields whitelisted, page size capped at 100.

## Example

```bash
curl "http://localhost:5000/api/books?genre=Technology&sort=price&order=desc"
curl -X POST http://localhost:5000/api/cart -H "Content-Type: application/json" -d '{"book_id":14,"quantity":1}'
curl -X POST http://localhost:5000/api/orders -H "Content-Type: application/json" -d '{"customer_name":"Rahul Das","customer_email":"rahul@example.com"}'
```
(On Windows PowerShell, send JSON bodies from a file; see the end of [docs/API.md](docs/API.md).)

## Testing

`cd server && npm test` runs 23 tests against an in-memory database. They cover:

- search, filters, sorting and pagination
- input validation, malformed JSON and a SQL-injection attempt
- the cart flow, including merging quantities and stock limits
- the full order flow: totals, price snapshot, stock reduction, cart clearing
- rollback when stock runs short

## How IBM Bob was used

The project began as a generic "ShopEasy" product store (products and cart only). I used Bob in VS Code to turn it into a bookstore backend:

1. **Explore first.** Bob read the existing routes, controllers, database layer and React pages before any change, and listed the gaps: no orders, no validation, no tests, inconsistent errors, hard-coded categories.
2. **Plan the API.** We settled the resources, status codes, error format and the transactional order design before writing code.
3. **Implement in layers.** Schema and seed data, then validation and error middleware, then books, cart and orders, then wiring.
4. **Tests as proof.** Bob wrote the Jest and Supertest suite, ran it, and the results were checked against the intended behaviour, including the rollback and injection cases.
5. **Live check.** I ran the server and exercised the API with real HTTP calls (search, add to cart, invalid input, order, stock change, restart persistence).
6. **Keep the client working.** Field names (`name` to `title`, `category` to `genre`) and checkout (`/api/orders`) were updated, and the React build was verified.
7. **Security hygiene.** Before pushing, tracked files were scanned for keys and secrets; `.env`, databases and logs are git-ignored.

I reviewed each step and kept changes small so they were easy to check.

## Scope notes

- SQLite keeps setup to zero configuration. The `database.js` helpers isolate SQL so another database could replace it.
- There is no user authentication; the cart is a single shared cart. Per-user carts and login are the natural next step.
- Docker was left out on purpose to keep this a local project.
