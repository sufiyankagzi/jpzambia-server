const express = require("express");
const router = express.Router();

const {
    getParties,
    getPartyById,
    createParty,
    updateParty,
    deleteParty,
    updatePartyStatus
} = require("../controllers/partyController");

const {
    verifyToken
} = require("../middleware/authMiddleware");

router.use(verifyToken);

router.get("/", getParties);

router.get("/:id", getPartyById);

router.post("/", createParty);

router.put("/:id", updateParty);

router.patch("/:id/status", updatePartyStatus);

router.delete("/:id", deleteParty);

module.exports = router;