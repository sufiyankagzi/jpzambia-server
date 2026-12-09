const jwt = require("jsonwebtoken");

// VERIFY TOKEN
const verifyToken = (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return res.status(401).json({
                success: false,
                message: "Access denied. Token required."
            });
        }

        const token = authHeader.split(" ")[1];

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET
        );

        req.user = decoded;

        next();

    } catch (error) {
        return res.status(401).json({
            success: false,
            message: "Invalid or expired token"
        });
    }
};

// ADMIN ONLY
const adminOnly = (req, res, next) => {

    if (!req.user || req.user.role !== "Admin") {
        return res.status(403).json({
            success: false,
            message: "Admin access only"
        });
    }

    next();
};

module.exports = {
    verifyToken,
    adminOnly
};