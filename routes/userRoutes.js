const express = require("express");
const router = express.Router();

const {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    changePassword,
    deleteUser
} = require("../controllers/userController");

const {
    verifyToken,
    adminOnly
} = require("../middleware/authMiddleware");

// ALL ROUTES ADMIN ONLY
router.use(verifyToken, adminOnly);

router.get("/", getUsers);

router.get("/:id", getUserById);

router.post("/", createUser);

router.put("/:id", updateUser);

router.patch("/:id/password", changePassword);

router.delete("/:id", deleteUser);

module.exports = router;