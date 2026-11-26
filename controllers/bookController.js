const mongoose = require("mongoose");
const Book = require("../models/Book");

const editableFields = ["title", "author", "category", "price", "description", "stock", "cover"];

function isValidId(id) {
    return mongoose.Types.ObjectId.isValid(id);
}

function getBookInput(body, partial = false) {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return { error: "A JSON object is required" };
    }

    const keys = Object.keys(body);
    if (keys.some((key) => !editableFields.includes(key))) {
        return { error: `Only these fields are allowed: ${editableFields.join(", ")}` };
    }
    if (keys.length === 0 || (!partial && !["title", "author", "price"].every((key) => key in body))) {
        return { error: partial ? "At least one supported field is required" : "Title, author, and price are required" };
    }

    return { data: body };
}

function handleBookError(error, response) {
    if (error.code === 11000) {
        return response.status(409).json({ success: false, message: "A book with these details already exists" });
    }
    if (error.name === "ValidationError" || error.name === "CastError") {
        return response.status(400).json({ success: false, message: error.message });
    }

    console.error("Book request failed:", error);
    return response.status(500).json({ success: false, message: "An unexpected error occurred" });
}

async function getBooks(request, response) {
    try {
        const page = Math.max(1, Number.parseInt(request.query.page, 10) || 1);
        const limit = Math.min(100, Math.max(1, Number.parseInt(request.query.limit, 10) || 50));
        const search = typeof request.query.search === "string" ? request.query.search.trim().slice(0, 100) : "";
        const sortOptions = {
            newest: { createdAt: -1 },
            oldest: { createdAt: 1 },
            title: { title: 1 },
            price_asc: { price: 1, title: 1 },
            price_desc: { price: -1, title: 1 },
        };
        const sort = sortOptions[request.query.sort] || sortOptions.newest;
        const filter = search
            ? { $text: { $search: search } }
            : {};

        const [books, total] = await Promise.all([
            Book.find(filter)
                .sort(sort)
                .skip((page - 1) * limit)
                .limit(limit)
                .lean()
                .exec(),
            Book.countDocuments(filter),
        ]);
        return response.json({
            success: true,
            data: books,
            meta: { page, limit, total, pages: Math.ceil(total / limit) },
        });
    } catch (error) {
        return handleBookError(error, response);
    }
}

async function getBookById(request, response) {
    if (!isValidId(request.params.id)) {
        return response.status(400).json({ success: false, message: "Invalid book ID" });
    }

    try {
        const book = await Book.findById(request.params.id);
        if (!book) {
            return response.status(404).json({ success: false, message: "Book not found" });
        }
        return response.json({ success: true, data: book });
    } catch (error) {
        return handleBookError(error, response);
    }
}

async function createBook(request, response) {
    const input = getBookInput(request.body);
    if (input.error) {
        return response.status(400).json({ success: false, message: input.error });
    }

    try {
        const book = await Book.create(input.data);
        return response.status(201).json({ success: true, data: book });
    } catch (error) {
        return handleBookError(error, response);
    }
}

async function updateBook(request, response) {
    if (!isValidId(request.params.id)) {
        return response.status(400).json({ success: false, message: "Invalid book ID" });
    }

    const input = getBookInput(request.body, true);
    if (input.error) {
        return response.status(400).json({ success: false, message: input.error });
    }

    try {
        const book = await Book.findById(request.params.id);
        if (!book) {
            return response.status(404).json({ success: false, message: "Book not found" });
        }
        Object.assign(book, input.data);
        await book.save();
        return response.json({ success: true, data: book });
    } catch (error) {
        return handleBookError(error, response);
    }
}

async function deleteBook(request, response) {
    if (!isValidId(request.params.id)) {
        return response.status(400).json({ success: false, message: "Invalid book ID" });
    }

    try {
        const book = await Book.findByIdAndDelete(request.params.id);
        if (!book) {
            return response.status(404).json({ success: false, message: "Book not found" });
        }
        return response.json({ success: true, message: "Book deleted" });
    } catch (error) {
        return handleBookError(error, response);
    }
}

module.exports = { getBooks, getBookById, createBook, updateBook, deleteBook };
