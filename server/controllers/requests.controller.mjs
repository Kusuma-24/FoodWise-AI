import { randomInt } from "node:crypto";
import db from "../config/db.mjs";
export const getRequests = async (req, res) => {
  try {
      const [rows] = await db.query(`
      SELECT
          r.request_id,
          r.listing_id,
          r.charity_org_id,
          r.quantity_requested,
          r.pickup_time,
          r.status,
          r.confirmed_by_unit,
          r.confirmed_by_charity,
          r.created_at,
          l.inventory_id,
          i.item_name,
          o.name AS ngo_name,
          k.name AS kitchen_name
      FROM food_requests r
      JOIN listings l ON r.listing_id = l.listing_id
      JOIN inventory i ON l.inventory_id = i.inventory_id
      JOIN organizations o ON r.charity_org_id = o.organization_id
      JOIN organizations k ON i.organization_id = k.organization_id
      ORDER BY r.request_id DESC`
    );

  res.json(rows);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Failed to fetch requests" });
  }
};
export const createRequest = async (req, res) => {
  try {
    const { listing_id, charity_org_id, quantity_requested, pickup_time } = req.body ?? {};
    const quantity = Number(quantity_requested);
    if (!listing_id || !charity_org_id || !Number.isFinite(quantity) || quantity <= 0) return res.status(400).json({ message: "Listing, NGO and a valid quantity are required" });
    const [ngos] = await db.query("SELECT organization_id FROM organizations WHERE organization_id = ? AND type = ? AND status = ?", [charity_org_id, "NGO", "VERIFIED"]);
    if (!ngos.length) return res.status(403).json({ message: "Only verified NGOs can request food" });
    const [listings] = await db.query("SELECT listing_id, available_qty, status FROM listings WHERE listing_id = ?", [listing_id]);
    if (!listings.length || listings[0].status !== "ACTIVE") return res.status(404).json({ message: "Active listing not found" });
    if (quantity > Number(listings[0].available_qty)) return res.status(400).json({ message: "Requested quantity exceeds currently available food" });
    const [result] = await db.query("INSERT INTO food_requests (listing_id, charity_org_id, quantity_requested, pickup_time, status) VALUES (?, ?, ?, ?, 'PENDING')", [listing_id, charity_org_id, quantity, pickup_time || null]);
    res.status(201).json({ message: "Food request submitted successfully", request_id: result.insertId, status: "PENDING", note: "Available quantity will change only after kitchen approval" });
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Failed to submit food request" });
  }
};
export const updateRequestStatus = async (req, res) => {
  const connection = await db.getConnection();
  try {
    const requestId = Number(req.params.id);
    const { status } = req.body ?? {};

    if (!Number.isInteger(requestId) || requestId <= 0 || !["APPROVED", "REJECTED"].includes(status)) {
      return res.status(400).json({ message: "Valid request ID and status (APPROVED or REJECTED) are required" });
    }

    await connection.beginTransaction();

    const [requests] = await connection.query(
      "SELECT * FROM food_requests WHERE request_id = ? FOR UPDATE",
      [requestId]
    );

    if (!requests.length) {
      await connection.rollback();
      return res.status(404).json({ message: "Request not found" });
    }

    const request = requests[0];

    if (request.status !== "PENDING") {
      await connection.rollback();
      return res.status(409).json({ message: "Only pending requests can be approved or rejected" });
    }

    if (status === "APPROVED") {
      const [listings] = await connection.query(
        "SELECT available_qty, status FROM listings WHERE listing_id = ? FOR UPDATE",
        [request.listing_id]
      );

      if (!listings.length || listings[0].status !== "ACTIVE" || Number(listings[0].available_qty) < Number(request.quantity_requested)) {
        await connection.rollback();
        return res.status(409).json({ message: "Insufficient available food to approve this request" });
      }

      const remaining = Number(listings[0].available_qty) - Number(request.quantity_requested);

      await connection.query(
        "UPDATE listings SET available_qty = ?, status = ? WHERE listing_id = ?",
        [remaining, remaining === 0 ? "COMPLETED" : "ACTIVE", request.listing_id]
      );
    }

    const pickupCode = status === "APPROVED" ? String(randomInt(100000, 1000000)) : null;

  await connection.query(
    "UPDATE food_requests SET status = ?, pickup_code = ? WHERE request_id = ?",
    [status, pickupCode, requestId]
  );

    await connection.commit();
    res.json({
      message: `Request ${status.toLowerCase()} successfully`,
      request_id: requestId,
      status,
      stock_deducted: status === "APPROVED" ? Number(request.quantity_requested) : 0,
      pickup_code: pickupCode
    });
  } catch (error) {
    await connection.rollback();
    console.error(error.message);
    res.status(500).json({ message: "Failed to update request status" });
  } finally {
    connection.release();
  }
};

export const confirmCollection = async (req, res) => {
    const { id } = req.params;
    const { pickup_code } = req.body;
    const user = req.user;

    if (!user || !["KITCHEN", "NGO"].includes(user.role)) {
        return res.status(403).json({ message: "Unauthorized user" });
    }

    if (!pickup_code) {
        return res.status(400).json({ message: "Pickup code is required" });
    }

    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rows] = await connection.query(
            `SELECT r.*, i.organization_id AS kitchen_org_id
             FROM food_requests r
             JOIN listings l ON r.listing_id = l.listing_id
             JOIN inventory i ON l.inventory_id = i.inventory_id
             WHERE r.request_id = ?
             FOR UPDATE`,
            [id]
        );

        if (rows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: "Request not found" });
        }

        const request = rows[0];

        if (request.status !== "APPROVED") {
            await connection.rollback();
            return res.status(400).json({
                message: "Only approved requests can be collected"
            });
        }

        if (request.pickup_code !== pickup_code) {
            await connection.rollback();
            return res.status(400).json({ message: "Invalid pickup code" });
        }

        let column;

        if (user.role === "KITCHEN") {
            if (Number(user.organization_id) !== Number(request.kitchen_org_id)) {
                await connection.rollback();
                return res.status(403).json({ message: "Not your kitchen's request" });
            }
            column = "confirmed_by_unit";
        } else {
            if (Number(user.organization_id) !== Number(request.charity_org_id)) {
                await connection.rollback();
                return res.status(403).json({ message: "Not your NGO's request" });
            }
            column = "confirmed_by_charity";
        }

        if (request[column]) {
            await connection.rollback();
            return res.status(409).json({
                message: "You have already confirmed collection"
            });
        }

        await connection.query(
            `UPDATE food_requests
             SET ${column} = 1,
                 status = CASE
                     WHEN confirmed_by_unit = 1 OR ? = 'confirmed_by_unit'
                     THEN
                         CASE
                             WHEN confirmed_by_charity = 1 OR ? = 'confirmed_by_charity'
                             THEN 'COLLECTED'
                             ELSE status
                         END
                     ELSE status
                 END
             WHERE request_id = ?`,
            [column, column, id]
        );

        await connection.commit();

        res.json({
            message: "Collection confirmation recorded",
            request_id: Number(id),
            confirmed_by: user.role
        });

    } catch (error) {
        await connection.rollback();
        console.error(error);
        res.status(500).json({ message: "Collection confirmation failed" });
    } finally {
        connection.release();
    }
};