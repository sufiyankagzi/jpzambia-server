const express = require("express");
const router = express.Router();

const {
    createManualBackup,
    getBackupHistory,
    downloadBackup
} = require("../controllers/backupController");

const {
    verifyToken,
    adminOnly
} = require("../middleware/authMiddleware");

// =====================================
// BACKUP SECURITY
// =====================================

router.use(verifyToken);
router.use(adminOnly);

// CREATE MANUAL BACKUP
router.post("/create", createManualBackup);

// GET BACKUP HISTORY
router.get("/history", getBackupHistory);

// DOWNLOAD BACKUP
router.get("/download/:type/:filename", downloadBackup);

module.exports = router;