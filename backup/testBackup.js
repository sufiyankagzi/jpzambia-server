const createBackup = require("./createBackup");
const createAttachmentsBackup = require("./createAttachmentsBackup");

(async () => {
    try {
        console.log("\n========== DATABASE BACKUP ==========\n");

        const database = await createBackup();
        console.log(database);

        console.log("\n========== ATTACHMENTS BACKUP ==========\n");

        const attachments = await createAttachmentsBackup();
        console.log(attachments);

        console.log("\n========== ALL BACKUPS COMPLETED ==========\n");

    } catch (error) {
        console.error("Backup Failed:", error.message);
    } finally {
        process.exit();
    }
})();