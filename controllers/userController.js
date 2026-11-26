const jwt = require("jsonwebtoken");
const User = require("../models/User");

const JWT_ISSUER = "bookstore-api";
const JWT_AUDIENCE = "bookstore-client";
const MAX_PASSWORD_BYTES = 72;

function getJwtSecret() {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < 32) {
        return null;
    }
    return secret;
}

function createToken(user) {
    const secret = getJwtSecret();
    if (!secret) {
        return null;
    }

    return jwt.sign({ sub: user.id }, secret, {
        expiresIn: process.env.JWT_EXPIRES_IN || "1h",
        issuer: JWT_ISSUER,
        audience: JWT_AUDIENCE,
    });
}

function publicUser(user) {
    return {
        id: user.id,
        name: user.name,
        username: user.username || null,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        updatedAt: user.updatedAt,
    };
}

function isRequestBody(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
}

function hasUnsupportedFields(body, allowedFields) {
    return Object.keys(body).some((field) => !allowedFields.includes(field));
}

function isValidPassword(password) {
    return (
        typeof password === "string" &&
        password.length >= 8 &&
        Buffer.byteLength(password, "utf8") <= MAX_PASSWORD_BYTES
    );
}

function handleUserError(error, response) {
    if (error.code === 11000) {
        return response.status(409).json({
            success: false,
            message: "That username or email is already in use",
        });
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
        return response.status(400).json({
            success: false,
            message: error.message,
        });
    }

    console.error("User request failed:", error);
    return response.status(500).json({
        success: false,
        message: "An unexpected error occurred",
    });
}

async function register(request, response) {
    if (!isRequestBody(request.body)) {
        return response.status(400).json({
            success: false,
            message: "A JSON request body is required",
        });
    }
    if (hasUnsupportedFields(request.body, ["name", "username", "email", "password"])) {
        return response.status(400).json({
            success: false,
            message: "Only name, username, email, and password are allowed",
        });
    }

    const { name, username, email, password } = request.body;
    if (typeof name !== "string" || name.trim().length < 2 || name.trim().length > 80) {
        return response.status(400).json({
            success: false,
            message: "Name must be between 2 and 80 characters",
        });
    }
    if (typeof email !== "string" || email.trim().length > 254) {
        return response.status(400).json({
            success: false,
            message: "A valid email address is required",
        });
    }
    if (
        typeof username !== "string" ||
        username.trim().length < 3 ||
        username.trim().length > 30 ||
        !/^[a-zA-Z0-9_]+$/.test(username.trim())
    ) {
        return response.status(400).json({
            success: false,
            message: "Username must be 3-30 characters and use only letters, numbers, or underscores",
        });
    }
    if (!isValidPassword(password)) {
        return response.status(400).json({
            success: false,
            message: "Password must be at least 8 characters and no more than 72 UTF-8 bytes",
        });
    }
    if (!getJwtSecret()) {
        return response.status(503).json({
            success: false,
            message: "Authentication is not configured. Set JWT_SECRET to a random value of at least 32 characters.",
        });
    }

    try {
        const user = await User.create({
            name: name.trim(),
            username: username.trim().toLowerCase(),
            email: email.trim().toLowerCase(),
            password,
        });

        return response.status(201).json({
            success: true,
            data: {
                token: createToken(user),
                user: publicUser(user),
            },
        });
    } catch (error) {
        return handleUserError(error, response);
    }
}

async function login(request, response) {
    if (!isRequestBody(request.body)) {
        return response.status(400).json({
            success: false,
            message: "A JSON request body is required",
        });
    }
    if (hasUnsupportedFields(request.body, ["username", "email", "password"])) {
        return response.status(400).json({
            success: false,
            message: "Only username (or email for existing accounts) and password are allowed",
        });
    }

    const identifier = request.body.username ?? request.body.email;
    const { password } = request.body;
    if (typeof identifier !== "string" || !identifier.trim() || typeof password !== "string" || !password) {
        return response.status(400).json({
            success: false,
            message: "Username and password are required",
        });
    }
    if (!getJwtSecret()) {
        return response.status(503).json({
            success: false,
            message: "Authentication is not configured. Set JWT_SECRET to a random value of at least 32 characters.",
        });
    }

    try {
        const normalizedIdentifier = identifier.trim().toLowerCase();
        let user = await User.findOne({ username: normalizedIdentifier }).select("+password");
        if (!user && normalizedIdentifier.includes("@")) {
            user = await User.findOne({ email: normalizedIdentifier }).select("+password");
        }
        if (!user || !(await user.comparePassword(password))) {
            return response.status(401).json({
                success: false,
                message: "Username or password is incorrect",
            });
        }

        return response.json({
            success: true,
            data: {
                token: createToken(user),
                user: publicUser(user),
            },
        });
    } catch (error) {
        return handleUserError(error, response);
    }
}

async function getProfile(request, response) {
    return response.json({
        success: true,
        data: publicUser(request.user),
    });
}

async function updateProfile(request, response) {
    if (!isRequestBody(request.body)) {
        return response.status(400).json({
            success: false,
            message: "A JSON request body is required",
        });
    }
    if (hasUnsupportedFields(request.body, ["name", "username", "email"])) {
        return response.status(400).json({
            success: false,
            message: "Only name, username, and email can be updated",
        });
    }

    const updates = {};
    if (Object.hasOwn(request.body, "name")) {
        if (
            typeof request.body.name !== "string" ||
            request.body.name.trim().length < 2 ||
            request.body.name.trim().length > 80
        ) {
            return response.status(400).json({
                success: false,
                message: "Name must be between 2 and 80 characters",
            });
        }
        updates.name = request.body.name.trim();
    }
    if (Object.hasOwn(request.body, "email")) {
        if (
            typeof request.body.email !== "string" ||
            request.body.email.trim().length > 254 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(request.body.email.trim())
        ) {
            return response.status(400).json({
                success: false,
                message: "A valid email address is required",
            });
        }
        updates.email = request.body.email.trim().toLowerCase();
    }
    if (Object.hasOwn(request.body, "username")) {
        if (
            typeof request.body.username !== "string" ||
            request.body.username.trim().length < 3 ||
            request.body.username.trim().length > 30 ||
            !/^[a-zA-Z0-9_]+$/.test(request.body.username.trim())
        ) {
            return response.status(400).json({
                success: false,
                message: "Username must be 3-30 characters and use only letters, numbers, or underscores",
            });
        }
        updates.username = request.body.username.trim().toLowerCase();
    }
    if (Object.keys(updates).length === 0) {
        return response.status(400).json({
            success: false,
            message: "Provide at least one supported field: name, username, or email",
        });
    }

    try {
        Object.assign(request.user, updates);
        await request.user.save();
        return response.json({
            success: true,
            data: publicUser(request.user),
        });
    } catch (error) {
        return handleUserError(error, response);
    }
}

module.exports = { register, login, getProfile, updateProfile, getJwtSecret, JWT_ISSUER, JWT_AUDIENCE };
