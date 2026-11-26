const mongoose = require("mongoose");

const bookSchema = new mongoose.Schema(
    {
        title: { type: String, required: true, trim: true, minlength: 1, maxlength: 160 },
        author: { type: String, required: true, trim: true, minlength: 1, maxlength: 120 },
        category: { type: String, trim: true, maxlength: 60, default: "General" },
        price: { type: Number, required: true, min: 0, max: 1000000 },
        description: { type: String, trim: true, maxlength: 2000, default: "" },
        stock: { type: Number, default: 0, min: 0, max: 1000000, validate: Number.isInteger },
        cover: {
            type: String,
            trim: true,
            maxlength: 2048,
            default: "",
            validate: {
                validator(value) {
                    if (!value) {
                        return true;
                    }
                    try {
                        return ["http:", "https:"].includes(new URL(value).protocol);
                    } catch (_error) {
                        return false;
                    }
                },
                message: "Cover must be a valid HTTP or HTTPS URL",
            },
        },
    },
    { timestamps: true }
);

bookSchema.index({ createdAt: -1 });
bookSchema.index({ title: "text", author: "text" });

module.exports = mongoose.model("Book", bookSchema);
