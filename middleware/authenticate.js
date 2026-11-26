const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const { getJwtSecret, JWT_ISSUER, JWT_AUDIENCE } = require("../controllers/userController");

async function authenticate(request, response, next) {
    const authorization = request.get("authorization");
    const match = authorization && authorization.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
        return response.status(401).json({
            success: false,
            message: "A Bearer token is required",
        });
    }

    const secret = getJwtSecret();
    if (!secret) {
        return response.status(503).json({
            success: false,
            message: "Authentication is not configured",
        });
    }

    let payload;
    try {
        payload = jwt.verify(match[1], secret, {
            issuer: JWT_ISSUER,
            audience: JWT_AUDIENCE,
        });
    } catch (_error) {
        return response.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }

    if (
        typeof payload === "string" ||
        typeof payload.sub !== "string" ||
        !mongoose.Types.ObjectId.isValid(payload.sub)
    ) {
        return response.status(401).json({
            success: false,
            message: "Invalid or expired token",
        });
    }

    try {
        const user = await User.findById(payload.sub);
        if (!user) {
            return response.status(401).json({
                success: false,
                message: "Invalid or expired token",
            });
        }
        request.user = user;
        return next();
    } catch (error) {
        console.error("Token authentication failed:", error);
        return response.status(500).json({
            success: false,
            message: "An unexpected error occurred",
        });
    }
}

module.exports = authenticate;
