const express = require("express");
const cors = require("cors");
require("dotenv").config();

const pool = require("./config/db");
const createTables = require("./config/createTables");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const partyRoutes = require("./routes/partyRoutes");
const deliveryChallanRoutes = require("./routes/deliveryChallanRoutes");
const receiptRoutes = require("./routes/receiptRoutes");
const backupRoutes = require("./routes/backupRoutes");
const partyLedgerRoutes = require("./routes/partyLedgerRoutes");
const startBackupScheduler = require("./backup/backupScheduler");

const app = express();

const path = require("path");


app.use(cors());
app.use(express.json());

app.use(
    "/uploads",
    express.static(path.join(__dirname, "uploads"))
);


// ROUTES
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/parties", partyRoutes);
app.use("/api/delivery-challans", deliveryChallanRoutes);
app.use("/api/receipts", receiptRoutes);
app.use("/api/backup", backupRoutes);
app.use("/api/party-ledger", partyLedgerRoutes);

console.log("Registering Auth Routes...");
app.use("/api/auth", authRoutes);

console.log("Registering User Routes...");
app.use("/api/users", userRoutes);

console.log("Registering Party Routes...");
app.use("/api/parties", partyRoutes);

console.log("All Routes Registered Successfully");

createTables();

// HOME
app.get("/", (req, res) => {
    res.json({
        success: true,
        message: "JP ZAMBIA ERP API Running"
    });
});

// DATABASE TEST
app.get("/api/test-db", async (req, res) => {
    try {
        const [result] = await pool.query(
            "SELECT DATABASE() AS database_name"
        );

        res.json({
            success: true,
            message: "TiDB Connected Successfully",
            database: result[0].database_name
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`JP ZAMBIA ERP Server Running on Port ${PORT}`);
    startBackupScheduler();
});
