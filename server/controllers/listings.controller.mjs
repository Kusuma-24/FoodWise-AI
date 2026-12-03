import db from "../config/db.mjs";
export const getListings = async (req, res) => {
  try {
    const [rows] = await db.query(
      "SELECT l.*, i.item_name, i.category, o.name AS organization_name FROM listings l JOIN inventory i ON l.inventory_id = i.inventory_id JOIN organizations o ON i.organization_id = o.organization_id WHERE l.status = 'ACTIVE' ORDER BY l.listing_id DESC",
    );
    res.json(rows);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Failed to fetch listings" });
  }
};

export const createListing = async (req, res) => {
    const connection = await db.getConnection();
    let transactionStarted = false;

    try {
        const {
            inventory_id,
            total_qty,
            unit,
            expiry_time,
            storage_requirement,
            pickup_location,
            pickup_window
        } = req.body ?? {};

        const quantity = Number(total_qty);

        if (
            !inventory_id ||
            !Number.isFinite(quantity) ||
            quantity <= 0 ||
            !unit ||
            !pickup_location
        ) {
            return res.status(400).json({
                message: "Inventory, valid quantity, unit and pickup location are required"
            });
        }

        await connection.beginTransaction();
        transactionStarted = true;

        // Lock inventory row to prevent simultaneous listing conflicts
        const [rows] = await connection.query(
            `SELECT i.inventory_id, i.organization_id,
                    i.predicted_surplus, i.unit AS inventory_unit,
                    o.status, o.type
             FROM inventory i
             JOIN organizations o
             ON i.organization_id = o.organization_id
             WHERE i.inventory_id = ?
             FOR UPDATE`,
            [inventory_id]
        );

        if (!rows.length) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(404).json({
                message: "Inventory record not found"
            });
        }

        const inventory = rows[0];

        if (
            inventory.type !== "PROCESSING_UNIT" ||
            inventory.status !== "VERIFIED"
        ) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(403).json({
                message: "Only verified processing units can publish food"
            });
        }

        if (unit !== inventory.inventory_unit) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(400).json({
                message: "Listing unit must match the inventory unit"
            });
        }

        // Calculate surplus already used by existing listings
        const [usageRows] = await connection.query(
            `SELECT COALESCE(
                SUM(
                    CASE
                        WHEN status = 'ACTIVE' THEN total_qty
                        WHEN status IN ('COMPLETED', 'EXPIRED')
                            THEN total_qty - available_qty
                        ELSE 0
                    END
                ), 0
            ) AS used_surplus
            FROM listings
            WHERE inventory_id = ?`,
            [inventory_id]
        );

        const usedSurplus = Number(usageRows[0].used_surplus);

        const remainingSurplus =
            Number(inventory.predicted_surplus) - usedSurplus;

        if (quantity > remainingSurplus) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(400).json({
                message: `Only ${Math.max(0, remainingSurplus)} ${unit} of surplus is available for listing`
            });
        }

        // Create the listing
        const [result] = await connection.query(
            `INSERT INTO listings
            (inventory_id, total_qty, available_qty, unit,
             expiry_time, storage_requirement, pickup_location,
             pickup_window, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
            [
                inventory_id,
                quantity,
                quantity,
                unit,
                expiry_time || null,
                storage_requirement || null,
                pickup_location.trim(),
                pickup_window || null
            ]
        );

        await connection.commit();
        transactionStarted = false;

        res.status(201).json({
            message: "Food listing published successfully",
            listing_id: result.insertId,
            available_qty: quantity,
            unit,
            remaining_surplus: remainingSurplus - quantity
        });

    } catch (error) {
        if (transactionStarted) {
            await connection.rollback();
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to publish food listing"
        });

    } finally {
        connection.release();
    }
};

