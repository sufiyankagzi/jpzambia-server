const pool = require("../config/db");

// =====================================
// GENERATE RECEIPT NUMBER
// Format: REC-20261210-0001
// =====================================

const generateReceiptNo = async (connection, receiptDate) => {
    const date = new Date(receiptDate);

    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    const prefix = `REC-${year}${month}${day}-`;

    const [rows] = await connection.execute(
        `SELECT receiptno
         FROM receipts
         WHERE receiptno LIKE ?
         ORDER BY id DESC
         LIMIT 1`,
        [`${prefix}%`]
    );

    let nextNumber = 1;

    if (rows.length > 0) {
        const lastNumber = Number(
            rows[0].receiptno.split("-").pop()
        );

        nextNumber = lastNumber + 1;
    }

    return `${prefix}${String(nextNumber).padStart(4, "0")}`;
};


// =====================================
// GET ALL RECEIPTS
// =====================================

const getReceipts = async (req, res) => {
    try {

        const [receipts] = await pool.execute(`
            SELECT
                r.id,
                r.receiptno,
                r.receiptdate,
                r.partyid,
                r.amount,
                r.paymentmode,
                r.transactionreference,
                r.remarks,
                r.createdat,
                r.updatedat,
                p.party_name,
                p.mobile
            FROM receipts r
            LEFT JOIN parties p ON r.partyid = p.id
            ORDER BY r.id DESC
        `);

        res.status(200).json({
            success: true,
            data: receipts
        });

    } catch (error) {
        console.error("Get Receipts Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch receipts"
        });
    }
};


// =====================================
// GET SINGLE RECEIPT
// =====================================

const getReceiptById = async (req, res) => {
    try {

        const { id } = req.params;

        const [rows] = await pool.execute(`
            SELECT
                r.*,
                p.party_name,
                p.mobile,
                p.address,
                p.city,
                p.country
            FROM receipts r
            LEFT JOIN parties p ON r.partyid = p.id
            WHERE r.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found"
            });
        }

        res.status(200).json({
            success: true,
            data: rows[0]
        });

    } catch (error) {
        console.error("Get Receipt Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to fetch receipt"
        });
    }
};

// =====================================
// GET PARTY OUTSTANDING
// =====================================

const getPartyOutstanding = async (req, res) => {
    try {

        const { partyId } = req.params;
        const excludeReceiptId = req.query.excludeReceiptId || null;

        if (!Number.isFinite(Number(partyId)) || Number(partyId) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid party"
            });
        }

        // PARTY OPENING BALANCE

        const [parties] = await pool.execute(`
            SELECT
                id,
                party_name,
                opening_balance,
                opening_balance_type
            FROM parties
            WHERE id = ?
        `, [partyId]);

        if (parties.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        const party = parties[0];

        // DELIVERY CHALLAN TOTAL

        const [challans] = await pool.execute(`
            SELECT COALESCE(SUM(amount), 0) AS total
            FROM deliverychallans
            WHERE partyid = ?
        `, [partyId]);

        // PREVIOUS RECEIPT TOTAL

        let receiptQuery = `
            SELECT COALESCE(SUM(amount), 0) AS total
            FROM receipts
            WHERE partyid = ?
        `;

        const receiptParams = [partyId];

        // EDIT MODE: EXCLUDE CURRENT RECEIPT

        if (excludeReceiptId) {
            receiptQuery += ` AND id != ?`;
            receiptParams.push(excludeReceiptId);
        }

        const [receipts] = await pool.execute(
            receiptQuery,
            receiptParams
        );

        const openingBalance = Number(party.opening_balance || 0);
        const challanAmount = Number(challans[0].total || 0);
        const receiptAmount = Number(receipts[0].total || 0);

        const openingEffect =
            party.opening_balance_type === "Credit"
                ? -openingBalance
                : openingBalance;

        const outstanding =
            openingEffect + challanAmount - receiptAmount;

        res.status(200).json({
            success: true,
            data: {
                partyid: party.id,
                party_name: party.party_name,
                openingbalance: openingBalance,
                openingbalancetype: party.opening_balance_type,
                challanamount: challanAmount,
                receiptamount: receiptAmount,
                outstanding: Math.abs(outstanding),
                balanceType: outstanding < 0 ? "Credit" : "Debit"
            }
        });

    } catch (error) {

        console.error("Party Outstanding Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to calculate party outstanding"
        });

    }
};


// =====================================
// CREATE RECEIPT
// =====================================

const createReceipt = async (req, res) => {

    let connection;

    try {

        const {
            receiptdate,
            partyid,
            amount,
            paymentmode,
            transactionreference,
            remarks
        } = req.body;

        // VALIDATION

        if (!receiptdate || !partyid || amount === undefined || amount === "") {
            return res.status(400).json({
                success: false,
                message: "Receipt date, party and amount are required"
            });
        }

        if (!Number.isFinite(Number(partyid)) || Number(partyid) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid party"
            });
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Amount must be greater than zero"
            });
        }

        const validModes = ["Cash", "Bank", "Other"];
        const selectedMode = paymentmode || "Cash";

        if (!validModes.includes(selectedMode)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment mode"
            });
        }

        connection = await pool.getConnection();

        await connection.beginTransaction();

        // CHECK PARTY

        const [party] = await connection.execute(
            `SELECT id FROM parties WHERE id = ?`,
            [partyid]
        );

        if (party.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        // GENERATE RECEIPT NUMBER

        const receiptno = await generateReceiptNo(
            connection,
            receiptdate
        );

        // INSERT RECEIPT

        const [result] = await connection.execute(`
            INSERT INTO receipts (
                receiptno,
                receiptdate,
                partyid,
                amount,
                paymentmode,
                transactionreference,
                remarks
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            receiptno,
            receiptdate,
            partyid,
            amount,
            selectedMode,
            transactionreference || null,
            remarks || null
        ]);

        await connection.commit();

        res.status(201).json({
            success: true,
            message: "Receipt created successfully",
            data: {
                id: result.insertId,
                receiptno
            }
        });

    } catch (error) {

        if (connection) {
            await connection.rollback();
        }

        console.error("Create Receipt Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to create receipt"
        });

    } finally {

        if (connection) {
            connection.release();
        }
    }
};


// =====================================
// UPDATE RECEIPT
// =====================================

const updateReceipt = async (req, res) => {
    try {

        const { id } = req.params;

        const {
            receiptdate,
            partyid,
            amount,
            paymentmode,
            transactionreference,
            remarks
        } = req.body;

        if (!receiptdate || !partyid || amount === undefined || amount === "") {
            return res.status(400).json({
                success: false,
                message: "Receipt date, party and amount are required"
            });
        }

        if (!Number.isFinite(Number(partyid)) || Number(partyid) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Invalid party"
            });
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Amount must be greater than zero"
            });
        }

        const validModes = ["Cash", "Bank", "Other"];
        const selectedMode = paymentmode || "Cash";

        if (!validModes.includes(selectedMode)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment mode"
            });
        }

        const [existing] = await pool.execute(
            `SELECT id FROM receipts WHERE id = ?`,
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found"
            });
        }

        const [party] = await pool.execute(
            `SELECT id FROM parties WHERE id = ?`,
            [partyid]
        );

        if (party.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Party not found"
            });
        }

        await pool.execute(`
            UPDATE receipts
            SET
                receiptdate = ?,
                partyid = ?,
                amount = ?,
                paymentmode = ?,
                transactionreference = ?,
                remarks = ?
            WHERE id = ?
        `, [
            receiptdate,
            partyid,
            amount,
            selectedMode,
            transactionreference || null,
            remarks || null,
            id
        ]);

        res.status(200).json({
            success: true,
            message: "Receipt updated successfully"
        });

    } catch (error) {
        console.error("Update Receipt Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update receipt"
        });
    }
};


// =====================================
// DELETE RECEIPT
// =====================================

const deleteReceipt = async (req, res) => {
    try {

        const { id } = req.params;

        const [result] = await pool.execute(
            `DELETE FROM receipts WHERE id = ?`,
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: "Receipt not found"
            });
        }

        res.status(200).json({
            success: true,
            message: "Receipt deleted successfully"
        });

    } catch (error) {
        console.error("Delete Receipt Error:", error);

        res.status(500).json({
            success: false,
            message: "Unable to delete receipt"
        });
    }
};


// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
    getReceipts,
    getReceiptById,
    createReceipt,
    updateReceipt,
    deleteReceipt,getPartyOutstanding
};