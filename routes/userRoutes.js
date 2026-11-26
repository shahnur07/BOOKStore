const express = require("express");
const authenticate = require("../middleware/authenticate");
const {
    register,
    login,
    getProfile,
    updateProfile,
} = require("../controllers/userController");

const router = express.Router();

router.post("/register", register);
router.post("/login", login);
router.route("/me").get(authenticate, getProfile).patch(authenticate, updateProfile);

module.exports = router;
