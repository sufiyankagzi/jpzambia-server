const fs = require("fs");
const path = require("path");
const { ZipArchive } = require("archiver");

const SOURCE_PATH = path.join(__dirname, "../uploads");

const BACKUP_PATH =
    "D:\\JP ZAMBIA ERP Backup\\Attachments Backup";

const createAttachmentsBackup = async () => {
    try {
        console.log("Starting Attachments Backup...");

        if (!fs.existsSync(SOURCE_PATH)) {
            throw new Error("Uploads folder not found: " + SOURCE_PATH);
        }

        fs.mkdirSync(BACKUP_PATH, {
            recursive: true
        });

        const timestamp = new Date()
            .toISOString()
            .replace(/T/, "_")
            .replace(/:/g, "-")
            .replace(/\..+/, "");

        const zipPath = path.join(
            BACKUP_PATH,
            `JPZambiaAttachments_${timestamp}.zip`
        );

        const output = fs.createWriteStream(zipPath);

        const archive = new ZipArchive({
            zlib: {
                level: 6
            }
        });

        await new Promise((resolve, reject) => {
            output.on("close", resolve);
            output.on("error", reject);
            archive.on("error", reject);

            archive.pipe(output);

            archive.directory(SOURCE_PATH, "uploads");

            archive.finalize().catch(reject);
        });

        const stats = fs.statSync(zipPath);

        console.log("Attachments Backup Completed:", zipPath);

        return {
            success: true,
            message: "Attachments backup completed successfully",
            file: zipPath,
            size: (stats.size / 1024 / 1024).toFixed(2) + " MB"
        };

    } catch (error) {
        console.error("Attachments Backup Error:", error);
        throw error;
    }
};

module.exports = createAttachmentsBackup;