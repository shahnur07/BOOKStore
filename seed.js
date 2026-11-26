require("dotenv").config();

const mongoose = require("mongoose");
const Book = require("./models/Book");

const sampleBooks = [
    {
        title: "The Great Gatsby",
        author: "F. Scott Fitzgerald",
        category: "Classic fiction",
        price: 12.99,
        description: "A classic American novel set in the Jazz Age.",
        stock: 15,
        cover: "https://covers.openlibrary.org/b/isbn/9780743273565-L.jpg",
    },
    {
        title: "To Kill a Mockingbird",
        author: "Harper Lee",
        category: "Classic fiction",
        price: 14.99,
        description: "A powerful story about justice, courage, and compassion.",
        stock: 20,
        cover: "https://covers.openlibrary.org/b/isbn/9780061120084-L.jpg",
    },
    {
        title: "1984",
        author: "George Orwell",
        category: "Dystopian fiction",
        price: 13.5,
        description: "A dystopian novel about surveillance and totalitarianism.",
        stock: 10,
        cover: "https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg",
    },
    {
        title: "Pride and Prejudice",
        author: "Jane Austen",
        category: "Romance",
        price: 11.99,
        description: "A classic romance about manners, family, and marriage.",
        stock: 25,
        cover: "https://covers.openlibrary.org/b/isbn/9780141439518-L.jpg",
    },
    {
        title: "The Hobbit",
        author: "J.R.R. Tolkien",
        category: "Fantasy",
        price: 15.99,
        description: "Bilbo Baggins embarks on an unexpected adventure.",
        stock: 12,
        cover: "https://covers.openlibrary.org/b/isbn/9780547928227-L.jpg",
    },
    {
        title: "Little Women",
        author: "Louisa May Alcott",
        category: "Classic fiction",
        price: 13.99,
        description: "Four sisters come of age and discover what home, ambition, and family mean to them.",
        stock: 18,
        cover: "https://covers.openlibrary.org/b/isbn/9780147514011-L.jpg",
    },
    {
        title: "The Secret Garden",
        author: "Frances Hodgson Burnett",
        category: "Children's classic",
        price: 10.99,
        description: "A lonely child discovers a locked garden and the possibility of a fresh beginning.",
        stock: 14,
        cover: "https://covers.openlibrary.org/b/isbn/9780064401883-L.jpg",
    },
    {
        title: "The Alchemist",
        author: "Paulo Coelho",
        category: "Adventure",
        price: 14.5,
        description: "A young shepherd follows a recurring dream on a journey of discovery.",
        stock: 16,
        cover: "https://covers.openlibrary.org/b/isbn/9780061122415-L.jpg",
    },
    {
        title: "Jane Eyre",
        author: "Charlotte Brontë",
        category: "Classic fiction",
        price: 12.5,
        description: "An independent young woman searches for belonging, purpose, and love.",
        stock: 11,
        cover: "https://covers.openlibrary.org/b/isbn/9780141441146-L.jpg",
    },
    {
        title: "The Picture of Dorian Gray",
        author: "Oscar Wilde",
        category: "Gothic fiction",
        price: 11.5,
        description: "A portrait becomes the unsettling mirror of a life devoted to beauty and pleasure.",
        stock: 9,
        cover: "https://covers.openlibrary.org/b/isbn/9780141439570-L.jpg",
    },
];

async function seedDatabase() {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

    if (!mongoUri) {
        throw new Error("MONGODB_URI or MONGO_URI is not configured");
    }

    await mongoose.connect(mongoUri);
    await Book.init();
    const result = await Book.bulkWrite(
        sampleBooks.map((book) => ({
            updateOne: {
                filter: { title: book.title, author: book.author },
                update: {
                    $set: { category: book.category },
                    $setOnInsert: {
                        price: book.price,
                        description: book.description,
                        stock: book.stock,
                        cover: book.cover,
                    },
                },
                upsert: true,
            },
        }))
    );
    console.log(`${result.upsertedCount} sample books added; existing matching books were preserved.`);
}

seedDatabase()
    .catch((error) => {
        console.error("Failed to seed books:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.disconnect();
    });
