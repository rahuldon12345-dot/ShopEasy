# Bookstore API reference

Base URL: `http://localhost:5000/api` · Format: JSON · No authentication (single-shop demo).

## Design decisions

| Decision | Why |
|---|---|
| Resource-oriented REST: `/books`, `/cart`, `/orders` | Predictable URLs; HTTP verbs carry the intent |
| Checkout is `POST /orders`, not a cart action | An order is a durable record; the cart is temporary state |
| Order creation is one DB transaction | Stock check, stock decrement, order insert and cart clearing all succeed or all roll back |
| Prices are copied into `order_items` | Later price changes never alter past orders |
| One error shape for every failure | Clients handle errors in one place |
| Pagination, whitelisted sorting, bounded `limit` | Safe on large catalogues; no SQL built from user input |
| Parameterized SQL only | Prevents SQL injection (covered by a test) |

## Status codes

| Code | Meaning |
|---|---|
| 200 | OK |
| 201 | Created (cart add, order placed) |
| 400 | Validation failed (bad input, empty cart, quantity above stock) |
| 404 | Book, cart item, order or route not found |
| 409 | Conflict: stock changed between carting and ordering |
| 500 | Unexpected server error (details are logged, never returned) |

## Error format

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Validation failed",
    "details": ["quantity must be a positive integer"]
  }
}
```
`code` is one of `VALIDATION_ERROR`, `NOT_FOUND`, `CONFLICT`, `INTERNAL_ERROR`. `details` appears only when there is more than one thing to report.

---

## Health

### `GET /health`
```json
{ "status": "ok", "service": "bookstore-api", "timestamp": "2026-11-30T14:05:46.641Z" }
```

## Books

### `GET /books`
Query parameters (all optional):

| Param | Description |
|---|---|
| `search` | Matches title, author or ISBN (substring, case-insensitive) |
| `genre` | Exact genre, case-insensitive |
| `author` | Author substring |
| `minPrice`, `maxPrice` | Price range, non-negative numbers |
| `inStock` | `true` returns only books with stock > 0 |
| `sort` | `title` (default), `author`, `price`, `newest` |
| `order` | `asc` (default) or `desc` |
| `page` | Default 1 |
| `limit` | Default 20, maximum 100 |

```json
{
  "data": [
    { "id": 7, "title": "Dune", "author": "Frank Herbert", "isbn": "9780441172719",
      "genre": "Science Fiction", "description": "...", "price": 12.99, "stock": 25,
      "created_at": "2026-11-30 14:05:46" }
  ],
  "pagination": { "page": 1, "limit": 20, "total": 1, "pages": 1 }
}
```

### `GET /books/genres`
```json
{ "data": [ { "genre": "Classics", "count": 5 }, { "genre": "Technology", "count": 3 } ] }
```

### `GET /books/:id`
The book plus its reviews and rating summary. `404` if unknown, `400` if `:id` is not a positive integer.
```json
{ "id": 1, "title": "1984", "price": 9.99, "stock": 40,
  "average_rating": 4.5, "review_count": 2,
  "reviews": [ { "id": 2, "author": "Ben", "rating": 4, "comment": "Bleak but brilliant." } ] }
```

## Cart

Every cart endpoint returns the full, current cart:
```json
{
  "items": [
    { "cart_id": 1, "book_id": 1, "title": "1984", "author": "George Orwell",
      "price": 9.99, "stock": 40, "quantity": 2, "line_total": 19.98 }
  ],
  "item_count": 2,
  "total": 19.98
}
```

| Method and path | Body | Notes |
|---|---|---|
| `GET /cart` | none | |
| `POST /cart` | `{ "book_id": 1, "quantity": 2 }` | `201`. Adding a book already in the cart merges quantities. `400` if the total would exceed stock; `404` for an unknown book. |
| `PUT /cart/:id` | `{ "quantity": 3 }` | Sets the quantity (`:id` is `cart_id`). `400` above stock; `404` unknown item. |
| `DELETE /cart/:id` | none | `404` unknown item. |

## Orders

### `POST /orders`
Converts the current cart into an order.

Request:
```json
{ "customer_name": "Rahul Das", "customer_email": "rahul@example.com" }
```
Response `201`:
```json
{
  "id": 1, "customer_name": "Rahul Das", "customer_email": "rahul@example.com",
  "total": 19.98, "status": "confirmed", "created_at": "2026-11-30 14:06:28",
  "items": [ { "book_id": 1, "title": "1984", "unit_price": 9.99, "quantity": 2, "line_total": 19.98 } ]
}
```
Errors: `400` empty cart or invalid name/email; `409` if stock dropped below a carted quantity (nothing is changed in that case).

### `GET /orders`
`{ "data": [ ...orders, newest first... ] }`

### `GET /orders/:id`
A single order with its items. `404` if unknown.

---

## Try it (PowerShell)

```powershell
curl.exe "http://localhost:5000/api/books?genre=Technology&sort=price&order=desc"

# Windows PowerShell strips quotes from inline JSON, so send bodies from a file
'{"book_id":14,"quantity":1}' | Set-Content body.json
curl.exe -X POST http://localhost:5000/api/cart -H "Content-Type: application/json" --data-binary "@body.json"
```

On macOS/Linux the inline form works: `curl -X POST .../api/cart -H 'Content-Type: application/json' -d '{"book_id":14,"quantity":1}'`.
