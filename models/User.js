const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 80,
        },
        username: {
            type: String,
            trim: true,
            lowercase: true,
            minlength: 3,
            maxlength: 30,
            match: /^[a-z0-9_]+$/,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        },
        password: {
            type: String,
            required: true,
            minlength: 8,
            maxlength: 72,
            select: false,
            validate: {
                validator(value) {
                    return Buffer.byteLength(value || "", "utf8") <= 72;
                },
                message: "Password must not exceed 72 UTF-8 bytes",
            },
        },
        role: {
            type: String,
            enum: ["user", "admin"],
            default: "user",
        },
    },
    { timestamps: true }
);

userSchema.index({ username: 1 }, { unique: true, sparse: true });

userSchema.pre("save", async function hashPassword() {
    if (this.isModified("password")) {
        this.password = await bcrypt.hash(this.password, 12);
    }
});

userSchema.methods.comparePassword = function comparePassword(candidatePassword) {
    return bcrypt.compare(candidatePassword, this.password);
};

userSchema.set("toJSON", {
    transform(_document, result) {
        delete result.password;
        delete result.__v;
        return result;
    },
});

module.exports = mongoose.model("User", userSchema);