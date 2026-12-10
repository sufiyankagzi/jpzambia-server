const fs = require("fs");
const path = require("path");
const pool = require("../config/db");


// =====================================
// GET ALL DELIVERY CHALLANS
// =====================================

const getDeliveryChallans = async (req, res) => {
    try {
        const [rows] = await pool.execute(`
            SELECT
                dc.id,
                dc.challanno,
                dc.challandate,
                dc.partyid,
                dc.amount,
                dc.remarks,
                dc.createdat,
                p.party_name,
                p.mobile,
                (
                    SELECT COUNT(*)
                    FROM challanattachments ca
                    WHERE ca.challanid = dc.id
                ) AS attachmentcount
            FROM deliverychallans dc
            LEFT JOIN parties p ON p.id = dc.partyid
            ORDER BY dc.id DESC
        `);

        res.status(200).json({
            success: true,
            data: rows
        });

    } catch (error) {
        console.error("Get Delivery Challans Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch delivery challans"
        });
    }
};


// =====================================
// GET SINGLE DELIVERY CHALLAN
// =====================================

const getDeliveryChallanById = async (req, res) => {
    try {
        const { id } = req.params;

        const [rows] = await pool.execute(`
            SELECT
                dc.id,
                dc.challanno,
                dc.challandate,
                dc.partyid,
                dc.amount,
                dc.remarks,
                dc.createdat,
                dc.updatedat,
                p.party_name,
                p.mobile,
                p.address,
                p.city,
                p.country
            FROM deliverychallans dc
            LEFT JOIN parties p ON p.id = dc.partyid
            WHERE dc.id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery Challan not found"
            });
        }

        const [attachments] = await pool.execute(`
            SELECT
                id,
                challanid,
                filename,
                filepath,
                filetype,
                filesize,
                createdat
            FROM challanattachments
            WHERE challanid = ?
            ORDER BY id DESC
        `, [id]);

        res.status(200).json({
            success: true,
            data: {
                ...rows[0],
                attachments
            }
        });

    } catch (error) {
        console.error("Get Delivery Challan Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to fetch delivery challan"
        });
    }
};


// =====================================
// CREATE DELIVERY CHALLAN
// =====================================


// =====================================
// CREATE DELIVERY CHALLAN
// =====================================

const createDeliveryChallan = async (req, res) => {
    try {
        const {
            challanno,
            challandate,
            partyid,
            amount,
            remarks
        } = req.body;

        // Required Fields
        if (!challanno || !challandate || !partyid) {
            return res.status(400).json({
                success: false,
                message: "Challan number, date and party are required"
            });
        }

        // Amount Validation
        if (!Number.isFinite(Number(amount)) || Number(amount) < 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid amount"
            });
        }

        // Check Duplicate Challan Number
        const [existing] = await pool.execute(
            `SELECT id FROM deliverychallans WHERE challanno = ?`,
            [challanno.trim()]
        );

        if (existing.length > 0) {
            return res.status(409).json({
                success: false,
                message: "This Challan Number already exists"
            });
        }

        // Check Party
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

        // Insert Challan
        const [result] = await pool.execute(`
            INSERT INTO deliverychallans
            (
                challanno,
                challandate,
                partyid,
                amount,
                remarks
            )
            VALUES (?, ?, ?, ?, ?)
        `, [
            challanno.trim(),
            challandate,
            partyid,
            Number(amount),
            remarks || null
        ]);

        res.status(201).json({
            success: true,
            message: "Delivery Challan created successfully",
            data: {
                id: result.insertId,
                challanno: challanno.trim(),
                challandate,
                partyid,
                amount: Number(amount),
                remarks: remarks || null
            }
        });

    } catch (error) {
        console.error("Create Delivery Challan Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to create delivery challan"
        });
    }
};



// =====================================
// UPDATE DELIVERY CHALLAN
// =====================================

const updateDeliveryChallan = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            challandate,
            partyid,
            amount,
            remarks
        } = req.body;

        if (!challandate || !partyid) {
            return res.status(400).json({
                success: false,
                message: "Challan date and party are required"
            });
        }

        if (!Number.isFinite(Number(amount)) || Number(amount) < 0) {
            return res.status(400).json({
                success: false,
                message: "Please enter a valid amount"
            });
        }

        const [existing] = await pool.execute(
            `SELECT id FROM deliverychallans WHERE id = ?`,
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery Challan not found"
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
            UPDATE deliverychallans
            SET
                challandate = ?,
                partyid = ?,
                amount = ?,
                remarks = ?
            WHERE id = ?
        `, [
            challandate,
            partyid,
            Number(amount),
            remarks || null,
            id
        ]);

        res.status(200).json({
            success: true,
            message: "Delivery Challan updated successfully"
        });

    } catch (error) {
        console.error("Update Delivery Challan Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to update delivery challan"
        });
    }
};


// =====================================
// DELETE DELIVERY CHALLAN
// =====================================

const deleteDeliveryChallan = async (req, res) => {
    try {
        const { id } = req.params;

        const [existing] = await pool.execute(
            `SELECT id FROM deliverychallans WHERE id = ?`,
            [id]
        );

        if (existing.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Delivery Challan not found"
            });
        }

        await pool.execute(
            `DELETE FROM deliverychallans WHERE id = ?`,
            [id]
        );

        res.status(200).json({
            success: true,
            message: "Delivery Challan deleted successfully"
        });

    } catch (error) {
        console.error("Delete Delivery Challan Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete delivery challan"
        });
    }
};
// =====================================
// UPLOAD CHALLAN ATTACHMENTS
// =====================================

const uploadChallanAttachments = async (req, res) => {

    try {

        const { id } = req.params;

        const [challan] = await pool.execute(
            `SELECT id FROM deliverychallans WHERE id = ?`,
            [id]
        );

        if (challan.length === 0) {

            if (req.files) {
                req.files.forEach(file => {
                    fs.unlinkSync(file.path);
                });
            }

            return res.status(404).json({
                success: false,
                message: "Delivery Challan not found"
            });
        }

        if (!req.files || req.files.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Please select at least one file"
            });
        }

        const connection = await pool.getConnection();

        try {

            await connection.beginTransaction();

            for (const file of req.files) {

                await connection.execute(`
                    INSERT INTO challanattachments
                    (
                        challanid,
                        filename,
                        filepath,
                        filetype,
                        filesize
                    )
                    VALUES (?, ?, ?, ?, ?)
                `, [
                    id,
                    file.originalname,
                    `/uploads/challans/${file.filename}`,
                    file.mimetype,
                    file.size
                ]);

            }

            await connection.commit();

        } catch (error) {

            await connection.rollback();

            throw error;

        } finally {

            connection.release();

        }

        res.status(201).json({
            success: true,
            message: "Attachments uploaded successfully",
            count: req.files.length
        });

    } catch (error) {

        if (req.files) {
            req.files.forEach(file => {
                if (fs.existsSync(file.path)) {
                    fs.unlinkSync(file.path);
                }
            });
        }

        console.error("Upload Attachment Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to upload attachments"
        });

    }

};


// =====================================
// DELETE CHALLAN ATTACHMENT
// =====================================

const deleteChallanAttachment = async (req, res) => {

    try {

        const { attachmentId } = req.params;

        const [rows] = await pool.execute(`
            SELECT id, filepath
            FROM challanattachments
            WHERE id = ?
        `, [attachmentId]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Attachment not found"
            });
        }

        const attachment = rows[0];

        const fileName = path.basename(attachment.filepath);

        const filePath = path.join(
            __dirname,
            "../uploads/challans",
            fileName
        );

        await pool.execute(
            `DELETE FROM challanattachments WHERE id = ?`,
            [attachmentId]
        );

        if (fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }

        res.status(200).json({
            success: true,
            message: "Attachment deleted successfully"
        });

    } catch (error) {

        console.error("Delete Attachment Error:", error);

        res.status(500).json({
            success: false,
            message: "Failed to delete attachment"
        });

    }

};


// =====================================
// EXPORT CONTROLLERS
// =====================================

module.exports = {
    getDeliveryChallans,
    getDeliveryChallanById,
    createDeliveryChallan,
    updateDeliveryChallan,
    deleteDeliveryChallan,
    uploadChallanAttachments,
    deleteChallanAttachment
};
