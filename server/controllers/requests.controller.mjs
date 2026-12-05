import { randomInt } from "node:crypto";
import db from "../config/db.mjs";

// GET REQUESTS
export const getRequests = async (req, res) => {
    try {
        let query = `
            SELECT
                r.request_id,
                r.listing_id,
                r.charity_org_id,
                r.quantity_requested,
                r.pickup_time,
                r.status,
                r.pickup_code,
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
        `;

        const params = [];

        if (req.user.role === "NGO") {
            query += " WHERE r.charity_org_id = ?";
            params.push(req.user.organization_id);

        } else if (req.user.role === "KITCHEN") {
            query += " WHERE i.organization_id = ?";
            params.push(req.user.organization_id);
        }

        query += " ORDER BY r.request_id DESC";

        const [rows] = await db.query(query, params);

        res.json(rows);

    } catch (error) {
        console.error(error.message);

        res.status(500).json({
            message: "Failed to fetch requests"
        });
    }
};


// CREATE REQUEST
export const createRequest = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const {
            listing_id,
            quantity_requested,
            pickup_time
        } = req.body ?? {};

        const listingId = Number(listing_id);
        const quantity = Number(quantity_requested);

        // Only NGOs and admins can create requests.
        if (!["NGO", "ADMIN"].includes(req.user.role)) {
            return res.status(403).json({
                message: "Only NGOs can submit food requests"
            });
        }

        // NGO can request only for its own organization.
        const charity_org_id =
            req.user.role === "ADMIN"
                ? Number(req.body?.charity_org_id)
                : Number(req.user.organization_id);

        if (
            !Number.isInteger(listingId) ||
            listingId <= 0 ||
            !Number.isInteger(charity_org_id) ||
            charity_org_id <= 0 ||
            !Number.isFinite(quantity) ||
            quantity <= 0
        ) {
            return res.status(400).json({
                message: "Listing, NGO and a valid quantity are required"
            });
        }

        connection = await db.getConnection();

        // Use READ COMMITTED so pending requests are checked
        // against the latest committed database state.
        await connection.query(
            "SET TRANSACTION ISOLATION LEVEL READ COMMITTED"
        );

        await connection.beginTransaction();
        transactionStarted = true;

        // Verify that the organization is a verified NGO.
        const [ngos] = await connection.query(
            `SELECT organization_id
             FROM organizations
             WHERE organization_id = ?
             AND type = 'NGO'
             AND status = 'VERIFIED'`,
            [charity_org_id]
        );

        if (!ngos.length) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(403).json({
                message: "Only verified NGOs can request food"
            });
        }

        // Lock the listing to prevent simultaneous requests
        // from checking the same available quantity.
        const [listings] = await connection.query(
            `SELECT listing_id, available_qty, status
             FROM listings
             WHERE listing_id = ?
             FOR UPDATE`,
            [listingId]
        );

        if (!listings.length || listings[0].status !== "ACTIVE") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Active listing not found"
            });
        }

        // Calculate quantities already reserved by pending requests.
        const [pendingRows] = await connection.query(
            `SELECT COALESCE(
                SUM(quantity_requested), 0
             ) AS pending_qty
             FROM food_requests
             WHERE listing_id = ?
             AND status = 'PENDING'`,
            [listingId]
        );

        const availableQty = Number(listings[0].available_qty);
        const pendingQty = Number(pendingRows[0].pending_qty);

        const remainingQty = availableQty - pendingQty;

        if (quantity > remainingQty) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: `Only ${Math.max(0, remainingQty)} quantity is available for new requests`
            });
        }

        // Insert the request.
        // Stock is deducted only after kitchen approval.
        const [result] = await connection.query(
            `INSERT INTO food_requests
            (
                listing_id,
                charity_org_id,
                quantity_requested,
                pickup_time,
                status
            )
            VALUES (?, ?, ?, ?, 'PENDING')`,
            [
                listingId,
                charity_org_id,
                quantity,
                pickup_time || null
            ]
        );

        await connection.commit();
        transactionStarted = false;

        res.status(201).json({
            message: "Food request submitted successfully",
            request_id: result.insertId,
            status: "PENDING",
            note: "Available quantity will change only after kitchen approval"
        });

    } catch (error) {
        if (transactionStarted && connection) {
            await connection.rollback();
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to submit food request"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// APPROVE OR REJECT REQUEST
export const updateRequestStatus = async (req, res) => {
    let connection;
    let transactionStarted = false;

    try {
        const requestId = Number(req.params.id);
        const { status } = req.body ?? {};

        if (
            !Number.isInteger(requestId) ||
            requestId <= 0 ||
            !["APPROVED", "REJECTED"].includes(status)
        ) {
            return res.status(400).json({
                message: "Valid request ID and status (APPROVED or REJECTED) are required"
            });
        }

        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [requests] = await connection.query(
            `SELECT
                r.*,
                i.organization_id AS kitchen_org_id
             FROM food_requests r
             JOIN listings l ON r.listing_id = l.listing_id
             JOIN inventory i ON l.inventory_id = i.inventory_id
             WHERE r.request_id = ?
             FOR UPDATE`,
            [requestId]
        );

        if (!requests.length) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Request not found"
            });
        }

        const request = requests[0];

        // Only the kitchen that owns the listing can update its request.
        if (
            req.user.role === "KITCHEN" &&
            Number(req.user.organization_id) !==
                Number(request.kitchen_org_id)
        ) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(403).json({
                message: "You cannot manage another kitchen's requests"
            });
        }

        if (request.status !== "PENDING") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message: "Only pending requests can be approved or rejected"
            });
        }

        if (status === "APPROVED") {
            const [listings] = await connection.query(
                `SELECT available_qty, status
                 FROM listings
                 WHERE listing_id = ?
                 FOR UPDATE`,
                [request.listing_id]
            );

            if (
                !listings.length ||
                listings[0].status !== "ACTIVE" ||
                Number(listings[0].available_qty) <
                    Number(request.quantity_requested)
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(409).json({
                    message: "Insufficient available food to approve this request"
                });
            }

            const remaining =
                Number(listings[0].available_qty) -
                Number(request.quantity_requested);

            await connection.query(
                `UPDATE listings
                 SET available_qty = ?, status = ?
                 WHERE listing_id = ?`,
                [
                    remaining,
                    remaining === 0 ? "COMPLETED" : "ACTIVE",
                    request.listing_id
                ]
            );
        }

        const pickupCode =
            status === "APPROVED"
                ? String(randomInt(100000, 1000000))
                : null;

        await connection.query(
            `UPDATE food_requests
             SET status = ?, pickup_code = ?
             WHERE request_id = ?`,
            [status, pickupCode, requestId]
        );

        await connection.commit();
        transactionStarted = false;

        res.json({
            message: `Request ${status.toLowerCase()} successfully`,
            request_id: requestId,
            status,
            stock_deducted:
                status === "APPROVED"
                    ? Number(request.quantity_requested)
                    : 0,
            pickup_code: pickupCode
        });

    } catch (error) {
        if (transactionStarted && connection) {
            await connection.rollback();
        }

        console.error(error.message);

        res.status(500).json({
            message: "Failed to update request status"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// CONFIRM COLLECTION
export const confirmCollection = async (req, res) => {
    const requestId = Number(req.params.id);
    const { pickup_code } = req.body ?? {};
    const user = req.user;

    if (!user || !["KITCHEN", "NGO"].includes(user.role)) {
        return res.status(403).json({
            message: "Unauthorized user"
        });
    }

    if (!Number.isInteger(requestId) || requestId <= 0) {
        return res.status(400).json({
            message: "A valid request ID is required"
        });
    }

    if (
        typeof pickup_code !== "string" ||
        !/^\d{6}$/.test(pickup_code)
    ) {
        return res.status(400).json({
            message: "A valid six-digit pickup code is required"
        });
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        const [rows] = await connection.query(
            `SELECT
                r.*,
                i.organization_id AS kitchen_org_id
             FROM food_requests r
             JOIN listings l ON r.listing_id = l.listing_id
             JOIN inventory i ON l.inventory_id = i.inventory_id
             WHERE r.request_id = ?
             FOR UPDATE`,
            [requestId]
        );

        if (!rows.length) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(404).json({
                message: "Request not found"
            });
        }

        const request = rows[0];

        if (user.role === "KITCHEN") {
            if (
                Number(user.organization_id) !==
                Number(request.kitchen_org_id)
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(403).json({
                    message: "Not your kitchen's request"
                });
            }
            if (request.confirmed_by_unit) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({
                    message: "Kitchen handover has already been confirmed"
                });
            }
        } else {
            if (
                Number(user.organization_id) !==
                Number(request.charity_org_id)
            ) {
                await connection.rollback();
                transactionStarted = false;

                return res.status(403).json({
                    message: "Not your NGO's request"
                });
            }
            if (request.confirmed_by_charity) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({
                    message: "Receipt has already been confirmed"
                });
            }
            if (!request.confirmed_by_unit) {
                await connection.rollback();
                transactionStarted = false;
                return res.status(409).json({
                    message: "The kitchen must confirm dispatch before receipt"
                });
            }
        }

        if (request.status !== "APPROVED") {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message: "Only approved requests can be confirmed"
            });
        }

        if (request.pickup_code !== pickup_code) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(400).json({
                message: "Invalid pickup code"
            });
        }

        const [result] = user.role === "KITCHEN"
            ? await connection.query(
                `UPDATE food_requests
                 SET confirmed_by_unit = 1
                 WHERE request_id = ?
                   AND status = 'APPROVED'
                   AND confirmed_by_unit = 0`,
                [requestId]
            )
            : await connection.query(
                `UPDATE food_requests
                 SET confirmed_by_charity = 1,
                     status = 'COLLECTED'
                 WHERE request_id = ?
                   AND status = 'APPROVED'
                   AND confirmed_by_unit = 1
                   AND confirmed_by_charity = 0`,
                [requestId]
            );

        if (result.affectedRows !== 1) {
            await connection.rollback();
            transactionStarted = false;
            return res.status(409).json({
                message: "Request status changed; refresh and try again"
            });
        }

        await connection.commit();
        transactionStarted = false;

        res.json({
            message: user.role === "KITCHEN"
                ? "Kitchen dispatch confirmed"
                : "Recipient receipt confirmed",
            request_id: requestId,
            status: user.role === "NGO" ? "COLLECTED" : "APPROVED",
            confirmed_by: user.role
        });

    } catch (error) {
        if (transactionStarted && connection) {
            await connection.rollback();
        }

        console.error(error.message);

        res.status(500).json({
            message: "Collection confirmation failed"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};