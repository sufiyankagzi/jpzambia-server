const express = require("express");
const router = express.Router();

const {
    getReceipts,
    getReceiptById,
    getPartyOutstanding,
    createReceipt,
    updateReceipt,
    deleteReceipt
} = require("../controllers/receiptController");

// GET ALL RECEIPTS
router.get("/", getReceipts);

// GET PARTY OUTSTANDING
router.get("/party/:partyId/outstanding", getPartyOutstanding);

// GET SINGLE RECEIPT
router.get("/:id", getReceiptById);

// CREATE RECEIPT
router.post("/", createReceipt);

// UPDATE RECEIPT
router.put("/:id", updateReceipt);

// DELETE RECEIPT
router.delete("/:id", deleteReceipt);

module.exports = router;