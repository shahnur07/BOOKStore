const assert = require("node:assert/strict");
const { after, before, test } = require("node:test");

process.env.JWT_SECRET = "test-only-secret-long-enough-for-signing-tokens";

const Book = require("../models/Book");
const User = require("../models/User");
const { app } = require("../server");

const objectId = "507f1f77bcf86cd799439011";
const now = new Date("2025-01-01T00:00:00.000Z");
const sampleBook = {
    _id: objectId,
    title: "Test Book",
    author: "Test Author",
    price: 12.5,
    description: "A book used by API tests.",
    stock: 3,
    cover: "",
    createdAt: now,
    updatedAt: now,
};

let server;
let baseUrl;
let books;
let user;

function makeUser(fields = {}) {
    return {
        id: objectId,
        name: fields.name || "Test Reader",
        username: fields.username,
        email: fields.email || "reader@example.com",
        role: "user",
        createdAt: now,
        updatedAt: now,
        comparePassword: async (candidate) => candidate === "correct-horse-42",
        save: async function save() {
            this.updatedAt = new Date();
            return this;
        },
    };
}

function jsonRequest(method, body, token) {
    return {
        method,
        headers: {
            "content-type": "application/json",
            ...(token ? { authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(body),
    };
}

before(async () => {
    books = [sampleBook];
    user = makeUser();

    Book.find = (filter) => ({
        sort() { return this; },
        skip() { return this; },
        limit() { return this; },
        lean() { return this; },
        exec: async () => {
            if (filter && filter.$text) return books.filter((book) => book.title.includes("Test"));
            return books;
        },
    });
    Book.countDocuments = async () => books.length;
    Book.findById = async (id) => books.find((book) => book._id === id) || null;
    Book.create = async (data) => ({ ...data, _id: objectId });
    User.create = async (data) => {
        user = makeUser(data);
        return user;
    };
    User.findOne = (query) => ({
        select: async () => {
            if (query.username) {
                return user.username === query.username ? user : null;
            }
            if (query.email) {
                return user.email === query.email ? user : null;
            }
            return null;
        },
    });
    User.findById = async () => user;

    server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
    });
});

test("book listing is paginated, searchable, and returns metadata", async () => {
    const response = await fetch(`${baseUrl}/api/books?page=1&limit=10&search=Test&sort=title`);
    const payload = await response.json();

    assert.equal(response.status, 200);
    assert.equal(payload.data.length, 1);
    assert.deepEqual(payload.meta, { page: 1, limit: 10, total: 1, pages: 1 });
});

test("book creation rejects unrecognized fields", async () => {
    const response = await fetch(
        `${baseUrl}/api/books`,
        jsonRequest("POST", { title: "Test", author: "Reader", price: 10, role: "admin" })
    );

    assert.equal(response.status, 400);
    assert.match((await response.json()).message, /Only these fields are allowed/);
});

test("book creation accepts an optional catalog category", async () => {
    const response = await fetch(
        `${baseUrl}/api/books`,
        jsonRequest("POST", {
            title: "Test Book",
            author: "Test Author",
            category: "Literary fiction",
            price: 12.5,
        })
    );

    assert.equal(response.status, 201);
    assert.equal((await response.json()).data.category, "Literary fiction");
});

test("book updates reject invalid ids and can update a supported field", async () => {
    let response = await fetch(`${baseUrl}/api/books/not-an-id`, jsonRequest("PUT", { title: "Updated" }));
    assert.equal(response.status, 400);

    const mutableBook = {
        ...sampleBook,
        save: async function save() { return this; },
    };
    Book.findById = async (id) => id === objectId ? mutableBook : null;
    response = await fetch(`${baseUrl}/api/books/${objectId}`, jsonRequest("PUT", { title: "Updated" }));
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.title, "Updated");
});

test("book model validates stock and cover URLs", async () => {
    const invalidBook = new Book({
        title: "Valid title",
        author: "Valid author",
        price: 12,
        stock: 1.5,
        cover: "javascript:alert(1)",
    });
    const error = await invalidBook.validate().catch((validationError) => validationError);

    assert.ok(error);
    assert.ok(error.errors.stock);
    assert.ok(error.errors.cover);
    assert.equal(invalidBook.category, "General");
});

test("user credentials are excluded from normal queries and usernames are unique", async () => {
    assert.equal(User.schema.path("password").options.select, false);
    assert.ok(User.schema.indexes().some(([index, options]) =>
        index.username === 1 && options.unique && options.sparse
    ));

    const invalidUser = new User({
        name: "Test Reader",
        username: "not a valid username",
        email: "reader@example.com",
        password: "correct-horse-42",
    });
    const validationError = await invalidUser.validate().catch((error) => error);

    assert.ok(validationError.errors.username);
});

test("register, login, and authenticated profile flow work without exposing passwords", async () => {
    let response = await fetch(
        `${baseUrl}/api/users/register`,
        jsonRequest("POST", {
            name: "Test Reader",
            username: "test_reader",
            email: "reader@example.com",
            password: "correct-horse-42",
            role: "admin",
        })
    );
    assert.equal(response.status, 400, "public registration must not allow role assignment");

    response = await fetch(
        `${baseUrl}/api/users/register`,
        jsonRequest("POST", {
            name: "Test Reader",
            username: "test_reader",
            email: "reader@example.com",
            password: "correct-horse-42",
        })
    );
    assert.equal(response.status, 201);
    let payload = await response.json();
    assert.equal(payload.data.user.password, undefined);
    assert.equal(payload.data.user.username, "test_reader");
    assert.ok(payload.data.token);

    const token = payload.data.token;
    response = await fetch(`${baseUrl}/api/users/me`);
    assert.equal(response.status, 401);

    response = await fetch(`${baseUrl}/api/users/me`, {
        headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.email, "reader@example.com");

    response = await fetch(
        `${baseUrl}/api/users/me`,
        jsonRequest("PATCH", { name: "Updated Reader" }, token)
    );
    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.name, "Updated Reader");

    response = await fetch(
        `${baseUrl}/api/users/login`,
        jsonRequest("POST", { username: "test_reader", password: "wrong-password" })
    );
    assert.equal(response.status, 401);
    assert.equal((await response.json()).message, "Username or password is incorrect");

    response = await fetch(
        `${baseUrl}/api/users/login`,
        jsonRequest("POST", { username: "TEST_READER", password: "correct-horse-42" })
    );
    assert.equal(response.status, 200);
    assert.ok((await response.json()).data.token);
});

test("existing accounts without usernames can still log in with email", async () => {
    user = makeUser({ email: "legacy@example.com" });

    const response = await fetch(
        `${baseUrl}/api/users/login`,
        jsonRequest("POST", { email: "LEGACY@example.com", password: "correct-horse-42" })
    );

    assert.equal(response.status, 200);
    assert.equal((await response.json()).data.user.username, null);
});

test("server serves the storefront and reports malformed JSON consistently", async () => {
    const page = await fetch(baseUrl);
    assert.equal(page.status, 200);
    const markup = await page.text();
    assert.match(markup, /The collection/);
    assert.match(markup, /id="book-dialog"/);
    assert.match(markup, /book-detail-content/);

    const script = await fetch(`${baseUrl}/app.js`);
    assert.equal(script.status, 200);
    assert.match(script.headers.get("content-type"), /javascript/);
    const scriptBody = await script.text();
    assert.match(scriptBody, /function renderBooks/);
    assert.match(scriptBody, /function showBookDetails/);

    const stylesheet = await fetch(`${baseUrl}/styles.css`);
    assert.equal(stylesheet.status, 200);
    assert.match(stylesheet.headers.get("content-type"), /text\/css/);

    const health = await fetch(`${baseUrl}/health`);
    assert.equal(health.status, 503, "database is intentionally not connected in API tests");
    const healthPayload = await health.json();
    assert.equal(healthPayload.mongo, "disconnected");
    assert.equal(healthPayload.auth, "configured");

    const response = await fetch(`${baseUrl}/api/users/login`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: "{invalid",
    });
    assert.equal(response.status, 400);
    assert.equal((await response.json()).message, "Request body must be valid JSON");
});
