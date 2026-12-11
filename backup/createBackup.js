const fs = require("fs");
const path = require("path");
const os = require("os");
const mysql = require("mysql2");
const { ZipArchive } = require("archiver");
const pool = require("../config/db");

// BACKUP LOCATION
const BACKUP_PATH = "D:\\JP ZAMBIA ERP Backup\\Database Backup";

// ESCAPE TABLE AND COLUMN NAMES
const escapeId = (value) => {
    return "`" + String(value).replace(/`/g, "``") + "`";
};

// FORMAT DATABASE VALUES
const formatValue = (value) => {
    if (value === null || value === undefined) {
        return "NULL";
    }

    if (Buffer.isBuffer(value)) {
        return "X'" + value.toString("hex") + "'";
    }

    if (value instanceof Date) {
        return mysql.escape(
            value.toISOString().slice(0, 19).replace("T", " ")
        );
    }

    if (typeof value === "object") {
        return mysql.escape(JSON.stringify(value));
    }

    return mysql.escape(value);
};

// CREATE DATABASE BACKUP
const createBackup = async () => {

    let tempFolder;

    try {

        console.log("Starting JP ZAMBIA ERP Backup...");

        // CREATE BACKUP DIRECTORY
        fs.mkdirSync(BACKUP_PATH, {
            recursive: true
        });

        // TIMESTAMP
        const timestamp = new Date()
            .toISOString()
            .replace(/T/, "_")
            .replace(/:/g, "-")
            .replace(/\..+/, "");

        // DATABASE NAME
        const databaseName = process.env.DB_NAME;

        if (!databaseName) {
            throw new Error("DB_NAME environment variable missing");
        }

        // TEMP DIRECTORY
        tempFolder = fs.mkdtempSync(
            path.join(os.tmpdir(), "jpzambia-backup-")
        );

        const sqlFile = path.join(
            tempFolder,
            "database.sql"
        );

        const writeStream = fs.createWriteStream(sqlFile);

        // WRITE SQL
        const write = (content) => {

            return new Promise((resolve, reject) => {

                writeStream.write(content, (error) => {

                    if (error) {
                        reject(error);
                    } else {
                        resolve();
                    }

                });

            });

        };

        await write("-- JP ZAMBIA ERP DATABASE BACKUP\n");
        await write("-- Database: " + databaseName + "\n\n");

        await write("SET FOREIGN_KEY_CHECKS = 0;\n\n");

        // GET ALL TABLES
        const [tables] = await pool.query(`
            SHOW FULL TABLES
            WHERE Table_type = 'BASE TABLE'
        `);

        console.log("Total Tables:", tables.length);

        // BACKUP TABLES
        for (const table of tables) {

            const tableName = Object.values(table)[0];

            const safeTableName = escapeId(tableName);

            console.log("Backing up table:", tableName);

            // TABLE STRUCTURE
            const [createResult] = await pool.query(
                `SHOW CREATE TABLE ${safeTableName}`
            );

            const createSQL = createResult[0]["Create Table"];

            await write(`\n-- TABLE: ${tableName}\n`);

            await write(
                `DROP TABLE IF EXISTS ${safeTableName};\n`
            );

            await write(createSQL + ";\n\n");

            // TABLE COLUMNS
            const [columns] = await pool.query(
                `SHOW COLUMNS FROM ${safeTableName}`
            );

            const normalColumns = columns.filter(
                column =>
                    !String(column.Extra || "").toLowerCase().includes("generated")
            );

            const columnNames = normalColumns.map(
                column => escapeId(column.Field)
            );

            const columnList = columnNames.join(", ");

            // TABLE RECORDS
            let offset = 0;
            const limit = 500;

            while (true) {

                const [rows] = await pool.query(
                    `SELECT * FROM ${safeTableName} LIMIT ${limit} OFFSET ${offset}`
                );

                if (rows.length === 0) {
                    break;
                }

                for (const row of rows) {

                    const values = normalColumns.map(
                        column => formatValue(row[column.Field])
                    );

                    const insertSQL =
                        `INSERT INTO ${safeTableName} (${columnList}) VALUES (${values.join(", ")});\n`;

                    await write(insertSQL);

                }

                offset += limit;

            }

            await write("\n");

        }

        await write("SET FOREIGN_KEY_CHECKS = 1;\n");

        // CLOSE SQL FILE
        await new Promise((resolve, reject) => {

            writeStream.end((error) => {

                if (error) {
                    reject(error);
                } else {
                    resolve();
                }

            });

            writeStream.on("error", reject);

        });

        console.log("Database SQL export completed.");

        // ZIP FILE PATH
        const zipPath = path.join(
            BACKUP_PATH,
            `JPZambiaBackup_${timestamp}.zip`
        );

        // CREATE ZIP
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

            archive.file(sqlFile, {
                name: "Database/database.sql"
            });

            archive.finalize().catch(reject);

        });

        console.log("ZIP created:", zipPath);

        // BACKUP FILE DETAILS
        const stats = fs.statSync(zipPath);

        return {

            success: true,

            message: "Database backup completed successfully",

            file: zipPath,

            size: (stats.size / 1024 / 1024).toFixed(2) + " MB",

            tables: tables.length

        };

    } catch (error) {

        console.error("Backup Error:", error);

        throw error;

    } finally {

        // DELETE TEMP FILES
        if (tempFolder && fs.existsSync(tempFolder)) {

            fs.rmSync(tempFolder, {
                recursive: true,
                force: true
            });

        }

    }

};

module.exports = createBackup;