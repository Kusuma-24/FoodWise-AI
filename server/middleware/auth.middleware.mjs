import jwt from "jsonwebtoken";
import db from "../config/db.mjs";

export const authenticateToken = async (req, res, next) => {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Access token required"
        });
    }

    const token = authHeader.slice(7);

    try {
        if (!process.env.JWT_SECRET) {
            return res.status(500).json({
                message: "Authentication configuration error"
            });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (
            !Number.isInteger(decoded.user_id) ||
            decoded.user_id <= 0 ||
            !["KITCHEN", "NGO", "ADMIN"].includes(decoded.role)
        ) {
            return res.status(401).json({
                message: "Invalid token payload"
            });
        }

        // Verify the user against the current database.
        const [users] = await db.query(
            `SELECT
                u.user_id,
                u.organization_id,
                u.role,
                o.status AS organization_status
             FROM users u
             LEFT JOIN organizations o
                ON u.organization_id = o.organization_id
             WHERE u.user_id = ?
             LIMIT 1`,
            [decoded.user_id]
        );

        if (!users.length) {
            return res.status(401).json({
                message: "User no longer exists"
            });
        }

        const user = users[0];

        // Reject tokens with outdated role or organization details.
        if (
            user.role !== decoded.role ||
            Number(user.organization_id) !== Number(decoded.organization_id)
        ) {
            return res.status(401).json({
                message: "Session is no longer valid. Please log in again."
            });
        }

        // Organization users must have an existing organization.
        if (user.role !== "ADMIN") {
            if (!user.organization_id || !user.organization_status) {
                return res.status(403).json({
                    message: "Organization not found"
                });
            }

            if (user.organization_status === "SUSPENDED") {
                return res.status(403).json({
                    message: "Your organization is suspended"
                });
            }
        }

        req.user = {
            user_id: user.user_id,
            organization_id: user.organization_id,
            role: user.role,
            organization_status: user.organization_status
        };

        next();

    } catch (error) {
        if (
            error.name === "JsonWebTokenError" ||
            error.name === "TokenExpiredError"
        ) {
            return res.status(401).json({
                message: "Invalid or expired token"
            });
        }

        console.error("AUTHENTICATION ERROR:", error.message);

        return res.status(500).json({
            message: "Authentication verification failed"
        });
    }
};

export const requireVerifiedOrganization = (req, res, next) => {
    if (req.user?.role === "ADMIN" || req.user?.organization_status === "VERIFIED") {
        return next();
    }

    const message = req.user?.organization_status === "PENDING"
        ? "Your organization is pending verification"
        : "Your organization is not approved to access this resource";

    return res.status(403).json({ message });
};

export const authorizeRoles = (...roles) => {
    return (req, res, next) => {
        if (!req.user || !roles.includes(req.user.role)) {
            return res.status(403).json({
                message: "Access forbidden"
            });
        }

        next();
    };
};