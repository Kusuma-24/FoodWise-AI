import db from "../config/db.mjs";

// GET ALL ORGANIZATIONS
export const getOrganizations = async (req, res) => {
    if (req.user?.role !== "ADMIN") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    try {
        const [rows] = await db.query(
            `SELECT
                organization_id,
                name,
                type,
                location,
                contact_person,
                email,
                phone,
                status,
                joined_at
             FROM organizations
             ORDER BY joined_at DESC`
        );

        res.json(rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to fetch organizations"
        });
    }
};


// CREATE ORGANIZATION
export const createOrganization = async (req, res) => {
    if (req.user?.role !== "ADMIN") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    try {
        const {
            name,
            type,
            location,
            contact_person,
            email,
            phone
        } = req.body ?? {};

        if (
            typeof name !== "string" ||
            !name.trim() ||
            typeof email !== "string" ||
            !email.trim() ||
            !["PROCESSING_UNIT", "NGO"].includes(type)
        ) {
            return res.status(400).json({
                message: "Name, email and a valid organization type are required"
            });
        }

        const [result] = await db.query(
            `INSERT INTO organizations
            (name, type, location, contact_person, email, phone)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                name.trim(),
                type,
                location || null,
                contact_person || null,
                email.trim().toLowerCase(),
                phone || null
            ]
        );

        res.status(201).json({
            message: "Organization registered successfully. Verification is pending.",
            organization_id: result.insertId,
            status: "PENDING"
        });

    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "An organization with this email already exists"
            });
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to register organization"
        });
    }
};


// UPDATE ORGANIZATION STATUS
export const updateOrganizationStatus = async (req, res) => {
    if (req.user?.role !== "ADMIN") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    try {
        const id = Number(req.params.id);
        const { status } = req.body ?? {};

        if (!Number.isInteger(id) || id <= 0) {
            return res.status(400).json({
                message: "Invalid organization ID"
            });
        }

        if (!["VERIFIED", "SUSPENDED"].includes(status)) {
            return res.status(400).json({
                message: "Status must be VERIFIED or SUSPENDED"
            });
        }

        const [result] = await db.query(
            `UPDATE organizations
             SET status = ?
             WHERE organization_id = ?`,
            [status, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                message: "Organization not found"
            });
        }

        res.json({
            message: "Organization status updated successfully",
            organization_id: id,
            status
        });

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to update organization status"
        });
    }
};