# BookStore

A responsive bookstore storefront backed by an Express and MongoDB API. Browse the catalog, inspect book details, keep a local shopping bag, and create an account to sign in.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `MONGODB_URI` to a MongoDB connection string.
3. Generate a random secret of at least 32 characters and set `JWT_SECRET`. For example: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
4. Run `npm install`, then `npm run dev`.
5. Open `http://localhost:3000`. Run `npm run seed` to insert ten sample books. Seeding is repeatable and preserves existing books.

The storefront supports title/author search, sorting, book-detail dialogs, and a local shopping bag. Sign up and sign in are available from the account control; checkout and newsletter delivery are not connected to payment or email providers. Account tokens are held only for the current browser session.

## API

All JSON requests use `Content-Type: application/json`. Successful API responses use `{ "success": true, "data": ... }`; errors use `{ "success": false, "message": "..." }`. Request bodies are limited to 16 KB.

### Books

- `GET /api/books?page=1&limit=50&search=tolkien&sort=newest`
- `GET /api/books/:id`
- `POST /api/books`
- `PUT /api/books/:id`
- `DELETE /api/books/:id`

List query options: `page` (1 or greater), `limit` (1–100), `search` (book title/author), and `sort` (`newest`, `oldest`, `title`, `price_asc`, `price_desc`). List responses include pagination in `meta` and keep the result array in `data`.

Create a book with:

```json
{
  "title": "The Hobbit",
  "author": "J.R.R. Tolkien",
  "category": "Fantasy",
  "price": 15.99,
  "description": "Bilbo Baggins embarks on an unexpected adventure.",
  "stock": 12,
  "cover": "https://example.com/the-hobbit.jpg"
}
```

Updates accept one or more of the same fields. `category` is optional and defaults to `General`. Unknown fields are rejected. Price and stock must be non-negative; stock must be an integer. Cover images, when provided, must use HTTP or HTTPS. The storefront's **Details** action shows the category, full description, stock status, and price without leaving the catalog.

### Accounts

- `POST /api/users/register` — `{ "name": "Alex Reader", "username": "alex_reader", "email": "alex@example.com", "password": "correct-horse-42" }`
- `POST /api/users/login` — `{ "username": "alex_reader", "password": "correct-horse-42" }`
- `GET /api/users/me` — current account profile; requires a bearer token.
- `PATCH /api/users/me` — update `name`, `username`, and/or `email`; requires a bearer token.

New usernames must be 3-30 letters, numbers, or underscores and are case-insensitive. Login accepts either `username` or `email` as the identifier; email login remains available for accounts created before usernames were added. Incorrect credentials return `401` with `Username or password is incorrect`.

Registration and login return the bearer token at `data.token`. Registration rejects role assignment; passwords are bcrypt-hashed before storage, excluded from normal database queries, and never returned in API responses. The raw password is not stored. Duplicate usernames/emails return `409 Conflict`. Passwords must be at least 8 characters and no more than 72 UTF-8 bytes. Tokens expire after one hour by default; configure `JWT_EXPIRES_IN` to change this.

### Operations

- `GET /health` — reports MongoDB and JWT configuration status. Returns `503` while either is unavailable or unconfigured.
- `npm test` — runs API and model regression tests.

Never commit `.env` or expose `JWT_SECRET` to clients. MongoDB indexes are managed by Mongoose when the models initialize. Seeding upserts the sample titles and authors and preserves other database records.
