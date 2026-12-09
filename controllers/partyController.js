const pool = require("../config/db");

// GET ALL PARTIES
const getParties = async (req, res) => {
    try {
        const {
            search = "",
            status = "",
            page = 1,
            limit = 10
        } = req.query;

        const currentPage = Math.max(1, Number(page) || 1);
        const pageLimit = Math.min(
            100,
            Math.max(1, Number(limit) || 10)
        );

        const offset = (currentPage - 1) * pageLimit;

        let where = "WHERE 1=1";
        let params = [];

        if (search.trim()) {
            where += ` AND (
                party_code LIKE ?
                OR party_name LIKE ?
                OR contact_person LIKE ?
                OR mobile LIKE ?
                OR city LIKE ?
            )`;

            const value = `%${search.trim()}%`;

            params.push(
                value,
                value,
                value,
                value,
                value
            );
        }

        if (status) {
            where += " AND status = ?";
            params.push(status);
        }

        const [countResult] = await pool.query(
            `SELECT COUNT(*) AS total
             FROM parties ${where}`,
            params
        );

        const [parties] = await pool.query(
            `SELECT *
             FROM parties
             ${where}
             ORDER BY id DESC
             LIMIT ? OFFSET ?`,
            [...params, pageLimit, offset]
        );

        res.json({
            success: true,
            data: parties,
            pagination: {
                total: countResult[0].total,
                page: currentPage,
                limit: pageLimit,
                totalPages: Math.ceil(
                    countResult[0].total / pageLimit
                )
            }
        });

    } catch (error) {
        console.error("Get Parties Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch parties"
        });
    }
};


// GET SINGLE PARTY
const getPartyById = async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await pool.query(
            "SELECT * FROM parties WHERE id = ?",
            [id]
        );

        if (!rows.length) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        res.json({
            success: true,
            data: rows[0]
        });

    } catch (error) {
        console.error("Get Party Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch party"
        });
    }
};


// CREATE PARTY
const createParty = async (req, res) => {
    const connection = await pool.getConnection();

    try {
        const {
            party_name,
            contact_person,
            mobile,
            email,
            address,
            city,
            country,
            opening_balance = 0,
            opening_balance_type = "Debit",
            status = "Active"
        } = req.body;

        if (!party_name || !party_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Party name is required"
            });
        }

        if (
            !["Debit", "Credit"].includes(opening_balance_type)
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid opening balance type"
            });
        }

        if (!["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid party status"
            });
        }

        const balance = Number(opening_balance);

        if (!Number.isFinite(balance) || balance < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid opening balance"
            });
        }

        await connection.beginTransaction();

        const [result] = await connection.query(
            `INSERT INTO parties (
                party_name,
                contact_person,
                mobile,
                email,
                address,
                city,
                country,
                opening_balance,
                opening_balance_type,
                status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                party_name.trim(),
                contact_person || null,
                mobile || null,
                email || null,
                address || null,
                city || null,
                country || null,
                balance,
                opening_balance_type,
                status
            ]
        );

        const partyCode =
            `PTY-${String(result.insertId).padStart(5, "0")}`;

        await connection.query(
            `UPDATE parties
             SET party_code = ?
             WHERE id = ?`,
            [partyCode, result.insertId]
        );

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Party created successfully",
            data: {
                id: result.insertId,
                party_code: partyCode
            }
        });

    } catch (error) {
        await connection.rollback();

        console.error("Create Party Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create party"
        });

    } finally {
        connection.release();
    }
};


// UPDATE PARTY
const updateParty = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            party_name,
            contact_person,
            mobile,
            email,
            address,
            city,
            country,
            opening_balance,
            opening_balance_type,
            status
        } = req.body;

        if (!party_name || !party_name.trim()) {
            return res.status(400).json({
                success: false,
                message: "Party name is required"
            });
        }

        const balance = Number(opening_balance);

        if (!Number.isFinite(balance) || balance < 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid opening balance"
            });
        }

        if (!["Debit", "Credit"].includes(opening_balance_type)) {
            return res.status(400).json({
                success: false,
                message: "Invalid opening balance type"
            });
        }

        if (!["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status"
            });
        }

        const [result] = await pool.query(
            `UPDATE parties SET
                party_name = ?,
                contact_person = ?,
                mobile = ?,
                email = ?,
                address = ?,
                city = ?,
                country = ?,
                opening_balance = ?,
                opening_balance_type = ?,
                status = ?
             WHERE id = ?`,
            [
                party_name.trim(),
                contact_person || null,
                mobile || null,
                email || null,
                address || null,
                city || null,
                country || null,
                balance,
                opening_balance_type,
                status,
                id
            ]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        res.json({
            success: true,
            message: "Party updated successfully"
        });

    } catch (error) {
        console.error("Update Party Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update party"
        });
    }
};


// DELETE PARTY
const deleteParty = async (req, res) => {
    try {
        const { id } = req.params;

        const [result] = await pool.query(
            "DELETE FROM parties WHERE id = ?",
            [id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        res.json({
            success: true,
            message: "Party deleted successfully"
        });

    } catch (error) {
        console.error("Delete Party Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete party"
        });
    }
};


// UPDATE STATUS
const updatePartyStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!["Active", "Inactive"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Invalid status"
            });
        }

        const [result] = await pool.query(
            "UPDATE parties SET status = ? WHERE id = ?",
            [status, id]
        );

        if (!result.affectedRows) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        res.json({
            success: true,
            message: "Party status updated successfully"
        });

    } catch (error) {
        console.error("Party Status Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update status"
        });
    }
};


module.exports = {
    getParties,
    getPartyById,
    createParty,
    updateParty,
    deleteParty,
    updatePartyStatus
};