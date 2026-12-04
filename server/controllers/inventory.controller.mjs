import db from "../config/db.mjs";

export const getInventory = async (req, res) => {
    try {
        let query = `
            SELECT i.*, o.name AS organization_name
            FROM inventory i
            JOIN organizations o
            ON i.organization_id = o.organization_id
        `;

        let params = [];

        // ADMIN can view all inventory
        if (req.user.role !== "ADMIN") {
            query += " WHERE i.organization_id = ?";
            params.push(req.user.organization_id);
        }

        query += " ORDER BY i.created_at DESC";

        const [rows] = await db.query(query, params);

        res.json(rows);

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to fetch inventory"
        });
    }
};


export const createInventory = async (req, res) => {
    try {
        const {
            item_name,
            category,
            produced_qty,
            expected_demand,
            unit,
            prep_time,
            expiry_time,
            storage,
            quality_status,
            notes
        } = req.body ?? {};

        // KITCHEN must use its own organization ID.
        // ADMIN can specify an organization ID.
        const organization_id =
            req.user.role === "ADMIN"
                ? Number(req.body?.organization_id)
                : req.user.organization_id;

        if (
            !Number.isInteger(organization_id) ||
            organization_id <= 0 ||
            typeof item_name !== "string" ||
            !item_name.trim() ||
            produced_qty == null ||
            expected_demand == null ||
            typeof unit !== "string" ||
            !unit.trim()
        ) {
            return res.status(400).json({
                message: "Organization, item, quantities and unit are required"
            });
        }

        const produced = Number(produced_qty);
        const demand = Number(expected_demand);

        if (
            !Number.isFinite(produced) ||
            !Number.isFinite(demand) ||
            produced < 0 ||
            demand < 0
        ) {
            return res.status(400).json({
                message: "Quantities must be valid non-negative numbers"
            });
        }

        const [orgs] = await db.query(
            `SELECT organization_id
             FROM organizations
             WHERE organization_id = ?
             AND type = ?
             AND status = ?`,
            [organization_id, "PROCESSING_UNIT", "VERIFIED"]
        );

        if (!orgs.length) {
            return res.status(403).json({
                message: "Only verified processing units can add inventory"
            });
        }

        const surplus = Math.max(0, produced - demand);

        const [result] = await db.query(
            `INSERT INTO inventory
            (
                organization_id,
                item_name,
                category,
                produced_qty,
                expected_demand,
                predicted_surplus,
                unit,
                prep_time,
                expiry_time,
                storage,
                quality_status,
                notes
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                organization_id,
                item_name.trim(),
                category || null,
                produced,
                demand,
                surplus,
                unit.trim(),
                prep_time || null,
                expiry_time || null,
                storage || null,
                quality_status || null,
                notes || null
            ]
        );

        res.status(201).json({
            message: "Inventory added successfully",
            inventory_id: result.insertId,
            predicted_surplus: surplus,
            unit
        });

    } catch (error) {
        console.error(error.message);
        res.status(500).json({
            message: "Failed to add inventory"
        });
    }
};