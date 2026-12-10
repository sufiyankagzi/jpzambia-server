
const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const fs = require("fs");

const {
    getDeliveryChallans,
    getDeliveryChallanById,
    createDeliveryChallan,
    updateDeliveryChallan,
    deleteDeliveryChallan,
    uploadChallanAttachments,
    deleteChallanAttachment
} = require("../controllers/deliveryChallanController");


// =====================================
// UPLOAD DIRECTORY
// =====================================

const uploadPath = path.join(
    __dirname,
    "../uploads/challans"
);

if (!fs.existsSync(uploadPath)) {
    fs.mkdirSync(uploadPath, { recursive: true });
}


// =====================================
// MULTER STORAGE
// =====================================

const storage = multer.diskStorage({

    destination: (req, file, cb) => {
        cb(null, uploadPath);
    },

    filename: (req, file, cb) => {

        const uniqueName =
            Date.now() +
            "-" +
            Math.round(Math.random() * 1000000000) +
            path.extname(file.originalname).toLowerCase();

        cb(null, uniqueName);
    }

});


// =====================================
// FILE FILTER
// =====================================

const fileFilter = (req, file, cb) => {

    const allowedExtensions = [
        ".pdf",
        ".jpg",
        ".jpeg",
        ".png",
        ".bmp"
    ];

    const extension = path.extname(
        file.originalname
    ).toLowerCase();

    const allowedMimeTypes = [
        "application/pdf",
        "image/jpeg",
        "image/png",
        "image/bmp"
    ];

    if (
        allowedExtensions.includes(extension) &&
        allowedMimeTypes.includes(file.mimetype)
    ) {
        cb(null, true);
    } else {
        cb(new Error("Only PDF, JPG, JPEG, PNG and BMP files are allowed"));
    }
};


const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 10 * 1024 * 1024,
        files: 10
    }
});


// =====================================
// DELIVERY CHALLAN ROUTES
// =====================================

router.get("/", getDeliveryChallans);

router.get("/:id", getDeliveryChallanById);

router.post("/", createDeliveryChallan);

router.put("/:id", updateDeliveryChallan);

router.delete("/:id", deleteDeliveryChallan);


// =====================================
// ATTACHMENT ROUTES
// =====================================

router.post(
    "/:id/attachments",
    upload.array("attachments", 10),
    uploadChallanAttachments
);

router.delete(
    "/attachments/:attachmentId",
    deleteChallanAttachment
);


// =====================================
// MULTER ERROR HANDLER
// =====================================

router.use((error, req, res, next) => {

    if (error instanceof multer.MulterError) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    if (error) {
        return res.status(400).json({
            success: false,
            message: error.message
        });
    }

    next();
});


module.exports = router;
