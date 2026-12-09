const pool = require("../config/db");
const bcrypt = require("bcryptjs");

// ========================================
// COMMON HELPERS
// ========================================

const allowedRoles = ["Admin", "User", "Viewer"];

const validateId = (id) => {
    return Number.isInteger(Number(id)) && Number(id) > 0;
};

const handleError = (res, error) => {

    console.error("User Controller Error:", error);

    if (error.code === "ER_DUP_ENTRY") {
        return res.status(409).json({
            success: false,
            message: "Username or email already exists"
        });
    }

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};


// ========================================
// GET ALL USERS
// ========================================

const getUsers = async (req, res) => {

    try {

        const [users] = await pool.execute(`
            SELECT
                id,
                full_name,
                username,
                email,
                mobile,
                role,
                status,
                created_at,
                updated_at,
                last_login
            FROM login
            ORDER BY id DESC
        `);

        return res.status(200).json({
            success: true,
            count: users.length,
            data: users
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// GET SINGLE USER
// ========================================

const getUserById = async (req, res) => {

    try {

        const { id } = req.params;

        if (!validateId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        const [users] = await pool.execute(`
            SELECT
                id,
                full_name,
                username,
                email,
                mobile,
                role,
                status,
                created_at,
                updated_at,
                last_login
            FROM login
            WHERE id = ?
        `, [id]);

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        return res.status(200).json({
            success: true,
            data: users[0]
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// CREATE USER
// ========================================

const createUser = async (req, res) => {

    try {

        let {
            full_name,
            username,
            email,
            mobile,
            password,
            role
        } = req.body;

        // Required fields

        full_name = full_name?.trim();
        username = username?.trim();

        if (!full_name || !username || !password) {
            return res.status(400).json({
                success: false,
                message: "Name, username and password are required"
            });
        }

        // Role validation

        role = role || "User";

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        // Password validation

        if (typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72) {

            return res.status(400).json({
                success: false,
                message: "Password must be between 8 and 72 bytes"
            });
        }

        // Email validation

        if (email) {

            email = email.trim().toLowerCase();

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(email)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid email address"
                });
            }

        }

        // Hash password

        const hashedPassword = await bcrypt.hash(password, 12);

        // Insert user

        const [result] = await pool.execute(`
            INSERT INTO login (
                full_name,
                username,
                email,
                mobile,
                password,
                role,
                status
            )
            VALUES (?, ?, ?, ?, ?, ?, 1)
        `, [
            full_name,
            username,
            email || null,
            mobile?.trim() || null,
            hashedPassword,
            role
        ]);

        return res.status(201).json({
            success: true,
            message: "User created successfully",
            userId: result.insertId
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// UPDATE USER
// ========================================

const updateUser = async (req, res) => {

    try {

        const { id } = req.params;

        let {
            full_name,
            username,
            email,
            mobile,
            role,
            status
        } = req.body;

        // ID validation

        if (!validateId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        full_name = full_name?.trim();
        username = username?.trim();

        // Required fields

        if (!full_name || !username || !role) {
            return res.status(400).json({
                success: false,
                message: "Name, username and role are required"
            });
        }

        // Role validation

        if (!allowedRoles.includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user role"
            });
        }

        // Status validation

        if (![0, 1].includes(Number(status))) {
            return res.status(400).json({
                success: false,
                message: "Invalid user status"
            });
        }

        status = Number(status);

        // Email validation

        if (email) {

            email = email.trim().toLowerCase();

            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

            if (!emailRegex.test(email)) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid email address"
                });
            }

        }

        // Prevent self-admin removal

        if (
            Number(id) === Number(req.user.id) &&
            (role !== "Admin" || status !== 1)
        ) {
            return res.status(403).json({
                success: false,
                message: "You cannot remove or deactivate your own Admin account"
            });
        }

        // Check user exists

        const [existingUser] = await pool.execute(
            "SELECT id FROM login WHERE id = ?",
            [id]
        );

        if (existingUser.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Update user

        await pool.execute(`
            UPDATE login SET
                full_name = ?,
                username = ?,
                email = ?,
                mobile = ?,
                role = ?,
                status = ?
            WHERE id = ?
        `, [
            full_name,
            username,
            email || null,
            mobile?.trim() || null,
            role,
            status,
            id
        ]);

        return res.status(200).json({
            success: true,
            message: "User updated successfully"
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// CHANGE PASSWORD
// ========================================

const changePassword = async (req, res) => {

    try {

        const { id } = req.params;
        const { password } = req.body;

        // ID validation

        if (!validateId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        // Password validation

        if (
            typeof password !== "string" ||
            password.length < 8 ||
            Buffer.byteLength(password, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Password must be between 8 and 72 bytes"
            });
        }

        // Check user

        const [users] = await pool.execute(
            "SELECT id FROM login WHERE id = ?",
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Hash password

        const hashedPassword = await bcrypt.hash(password, 12);

        // Update password

        await pool.execute(
            "UPDATE login SET password = ? WHERE id = ?",
            [hashedPassword, id]
        );

        return res.status(200).json({
            success: true,
            message: "Password updated successfully"
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// DELETE USER
// ========================================

const deleteUser = async (req, res) => {

    try {

        const { id } = req.params;

        // ID validation

        if (!validateId(id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid user ID"
            });
        }

        // Prevent self deletion

        if (Number(id) === Number(req.user.id)) {
            return res.status(403).json({
                success: false,
                message: "You cannot delete your own account"
            });
        }

        // Check user exists

        const [users] = await pool.execute(
            "SELECT id FROM login WHERE id = ?",
            [id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        // Delete user

        await pool.execute(
            "DELETE FROM login WHERE id = ?",
            [id]
        );

        return res.status(200).json({
            success: true,
            message: "User deleted successfully"
        });

    } catch (error) {

        return handleError(res, error);

    }
};


// ========================================
// EXPORT CONTROLLERS
// ========================================

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    changePassword,
    deleteUser
};