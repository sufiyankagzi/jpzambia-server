const fs = require("fs");
const path = require("path");

const pool = require("../config/db");

const createBackup = require("../backup/createBackup");
const createAttachmentsBackup = require("../backup/createAttachmentsBackup");

// =====================================
// CREATE MANUAL BACKUP
// =====================================

const createManualBackup = async (req, res) => {

    let database = null;
    let attachments = null;

    try {

        console.log("Starting Manual Backup...");

        // DATABASE BACKUP
        database = await createBackup();

        // ATTACHMENTS BACKUP
        attachments = await createAttachmentsBackup();

        // SAVE BACKUP HISTORY
        await pool.query(
            `
            INSERT INTO backuphistory
            (
                backuptype,
                databasefile,
                attachmentsfile,
                databasesize,
                attachmentssize,
                status,
                message
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
            `,
            [
                "Manual",
                path.basename(database.file),
                path.basename(attachments.file),
                database.size,
                attachments.size,
                "Success",
                "Database and Attachments backup completed successfully"
            ]
        );

        console.log("Backup History Saved Successfully");

        res.status(200).json({

            success: true,

            message: "Complete Backup Created Successfully",

            data: {

                database: {
                    file: path.basename(database.file),
                    size: database.size,
                    tables: database.tables
                },

                attachments: {
                    file: path.basename(attachments.file),
                    size: attachments.size
                }

            }

        });

    } catch (error) {

        console.error("Manual Backup Error:", error);

        // SAVE FAILED BACKUP HISTORY
        try {

            await pool.query(
                `
                INSERT INTO backuphistory
                (
                    backuptype,
                    databasefile,
                    attachmentsfile,
                    databasesize,
                    attachmentssize,
                    status,
                    message
                )
                VALUES (?, ?, ?, ?, ?, ?, ?)
                `,
                [
                    "Manual",
                    database?.file ? path.basename(database.file) : null,
                    attachments?.file ? path.basename(attachments.file) : null,
                    database?.size || null,
                    attachments?.size || null,
                    "Failed",
                    error.message
                ]
            );

        } catch (historyError) {

            console.error(
                "Failed Backup History Save Error:",
                historyError
            );

        }

        res.status(500).json({

            success: false,

            message: error.message

        });

    }

};


// =====================================
// GET BACKUP HISTORY
// =====================================

const getBackupHistory = async (req, res) => {

    try {

        const [history] = await pool.query(`
            SELECT
                id,
                backupdate,
                backuptype,
                databasefile,
                attachmentsfile,
                databasesize,
                attachmentssize,
                status,
                message

            FROM backuphistory

            ORDER BY backupdate DESC
        `);

        res.json({

            success: true,

            total: history.length,

            data: history

        });

    } catch (error) {

        console.error("Backup History Error:", error);

        res.status(500).json({

            success: false,

            message: error.message

        });

    }

};

// =====================================
// DOWNLOAD BACKUP FILE
// =====================================

const downloadBackup = async (req, res) => {

    try {

        const { type, filename } = req.params;

        const backupFolders = {
            database: "D:\\JP ZAMBIA ERP Backup\\Database Backup",
            attachments: "D:\\JP ZAMBIA ERP Backup\\Attachments Backup"
        };

        if (!backupFolders[type]) {
            return res.status(400).json({
                success: false,
                message: "Invalid backup type"
            });
        }

        // ZIP FILE VALIDATION
        if (
            !filename ||
            filename !== path.basename(filename) ||
            !filename.endsWith(".zip")
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid backup filename"
            });
        }

        const filePath = path.join(
            backupFolders[type],
            filename
        );

        if (!fs.existsSync(filePath)) {
            return res.status(404).json({
                success: false,
                message: "Backup file not found"
            });
        }

        res.download(filePath, filename, (error) => {

            if (error) {
                console.error("Download Error:", error);

                if (!res.headersSent) {
                    res.status(500).json({
                        success: false,
                        message: "Backup download failed"
                    });
                }
            }

        });

    } catch (error) {

        console.error("Download Backup Error:", error);

        res.status(500).json({
            success: false,
            message: error.message
        });

    }

};

module.exports = {
    createManualBackup,
    getBackupHistory,
    downloadBackup
};