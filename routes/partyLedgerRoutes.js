
const express = require("express");
const router = express.Router();

const {
    getPartyLedgerList,
    getPartyLedgerById
} = require("../controllers/partyLedgerController");

const {
    verifyToken
} = require("../middleware/authMiddleware");

// PROTECT ALL ROUTES
router.use(verifyToken);

// GET ALL PARTY LEDGER
router.get("/", getPartyLedgerList);

// GET SINGLE PARTY LEDGER
router.get("/:id", getPartyLedgerById);

module.exports = router;
