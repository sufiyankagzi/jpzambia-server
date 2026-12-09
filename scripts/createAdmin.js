const bcrypt = require("bcryptjs");
const pool = require("../config/db");
require("dotenv").config();

const createAdmin = async () => {
    try {
        const {
            ADMIN_NAME,
            ADMIN_USERNAME,
            ADMIN_EMAIL,
            ADMIN_MOBILE,
            ADMIN_PASSWORD
        } = process.env;

        if (!ADMIN_NAME || !ADMIN_USERNAME || !ADMIN_PASSWORD) {
            throw new Error("Admin details missing in .env");
        }

        const [existing] = await pool.execute(
            "SELECT id FROM login WHERE username = ?",
            [ADMIN_USERNAME]
        );

        if (existing.length > 0) {
            console.log("Admin username already exists.");
            return;
        }

        const hashedPassword = await bcrypt.hash(
            ADMIN_PASSWORD,
            12
        );

        await pool.execute(
            `INSERT INTO login
            (full_name, username, email, mobile, password, role, status)
            VALUES (?, ?, ?, ?, ?, 'Admin', 1)`,
            [
                ADMIN_NAME,
                ADMIN_USERNAME,
                ADMIN_EMAIL || null,
                ADMIN_MOBILE || null,
                hashedPassword
            ]
        );

        console.log("Admin account created successfully!");

    } catch (error) {
        console.error("Admin Creation Error:", error.message);
    } finally {
        await pool.end();
    }
};

createAdmin();