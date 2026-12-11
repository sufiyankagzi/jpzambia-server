const cron = require("node-cron");

const pool = require("../config/db");

const createBackup = require("./createBackup");
const createAttachmentsBackup = require("./createAttachmentsBackup");

let backupRunning = false;

// =====================================
// AUTOMATIC BACKUP SCHEDULER
// =====================================

const startBackupScheduler = () => {

    console.log("Automatic Backup Scheduler Started");

    // DAILY 05:00 PM
    cron.schedule("35 11 * * *", async () => {

        if (backupRunning) {
            console.log("Backup Already Running. Skipping...");
            return;
        }

        backupRunning = true;

        let database = null;
        let attachments = null;

        console.log("Starting Daily Automatic Backup...");

        try {

            // DATABASE BACKUP
            database = await createBackup();

            console.log("Database Backup Completed");

            // ATTACHMENTS BACKUP
            attachments = await createAttachmentsBackup();

            console.log("Attachments Backup Completed");

            // SAVE HISTORY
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
                    "Automatic",
                    require("path").basename(database.file),
                    require("path").basename(attachments.file),
                    database.size,
                    attachments.size,
                    "Success",
                    "Daily automatic backup completed successfully"
                ]
            );

            console.log("Automatic Backup History Saved");

        } catch (error) {

            console.error("Automatic Backup Failed:", error);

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
                        "Automatic",
                        database?.file
                            ? require("path").basename(database.file)
                            : null,

                        attachments?.file
                            ? require("path").basename(attachments.file)
                            : null,

                        database?.size || null,
                        attachments?.size || null,
                        "Failed",
                        error.message
                    ]
                );

            } catch (historyError) {

                console.error(
                    "Automatic Backup History Error:",
                    historyError
                );

            }

        } finally {

            backupRunning = false;

            console.log("Automatic Backup Process Finished");

        }

    }, {
        timezone: "Asia/Kolkata"
    });

};

module.exports = startBackupScheduler;