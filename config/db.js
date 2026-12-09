const mysql = require("mysql2");
const dotenv = require("dotenv");
const fs = require("fs");
const path = require("path");

dotenv.config();

// LOCAL + RENDER CERTIFICATE PATH
const caPath =
    process.env.CA_CERT_PATH ||
    (process.env.NODE_ENV === "production"
        ? "/etc/secrets/ca.pem"
        : path.join(__dirname, "../cert/ca.pem"));

// SSL CERTIFICATE
const ca = fs.readFileSync(caPath);

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    database: process.env.DB_NAME,

    ssl: {
        ca: ca,
        minVersion: "TLSv1.2"
    },

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

const db = pool.promise();

module.exports = db;