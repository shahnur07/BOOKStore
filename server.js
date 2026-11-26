const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");

const bookRoutes = require("./routes/bookRoutes");
const userRoutes = require("./routes/userRoutes");

const app = express();
const port = Number(process.env.PORT) || 3000;
let mongoError = null;

app.use(cors());
app.use(express.json({ limit: "16kb" }));

app.use("/api/books", bookRoutes);
app.use("/api/users", userRoutes);

app.get("/health", (_request, response) => {
    const connected = mongoose.connection.readyState === 1;
    const authConfigured = Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32);

    return response.status(connected && authConfigured ? 200 : 503).json({
        status: connected ? "ok" : "degraded",
        mongo: connected ? "connected" : "disconnected",
        auth: authConfigured ? "configured" : "not_configured",
        error: mongoError,
    });
});

app.use(express.static(path.join(__dirname, "public"), {
    etag: true,
    maxAge: process.env.NODE_ENV === "production" ? "1d" : 0,
}));

app.use("/api", (_request, response) => {
    return response.status(404).json({ success: false, message: "API endpoint not found" });
});

app.use((error, _request, response, next) => {
    if (response.headersSent) {
        return next(error);
    }

    if (error.type === "entity.parse.failed") {
        return response.status(400).json({ success: false, message: "Request body must be valid JSON" });
    }
    if (error.type === "entity.too.large") {
        return response.status(413).json({ success: false, message: "Request body exceeds the 16 KB limit" });
    }

    console.error("Unhandled request error:", error);
    return response.status(500).json({ success: false, message: "An unexpected error occurred" });
});

async function connectToMongo() {
    const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;

    if (!mongoUri) {
        mongoError = "MONGODB_URI or MONGO_URI is not configured";
        console.error(mongoError);
        return;
    }

    try {
        await mongoose.connect(mongoUri, {
            serverSelectionTimeoutMS: 5000,
        });
        mongoError = null;
        console.log("MongoDB connected!");
    } catch (error) {
        mongoError = error.message;
        console.error("MongoDB connection failed:", mongoError);
        console.error("Retrying MongoDB connection in 10 seconds...");
        const retryTimer = setTimeout(connectToMongo, 10000);
        retryTimer.unref();
    }
}

async function startServer() {
    const server = app.listen(port, "0.0.0.0", () => {
        console.log(`Server running on http://localhost:${port}`);
    });

    await connectToMongo();

    return server;
}

module.exports = { app, startServer };
