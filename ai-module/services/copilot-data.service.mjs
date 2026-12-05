import db from "../../server/config/db.mjs";

const PLATFORM_QUESTION = /\b(foodwise|platform|listings?|requests?|surplus|approval|approved|completed|collected|dispatch|handover|receipt|expir(?:e|y|ing|ation)|inventory|organizations?|verification|available|allocation|unclaimed|status|stock)\b/i;

function count(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

async function rows(database, sql, params = []) {
  const [result] = await database.query(sql, params);
  return result;
}

async function one(database, sql, params = []) {
  const result = await rows(database, sql, params);
  return result[0] ?? {};
}

function requestIdFromQuestion(message) {
  const match = /\brequest(?:\s*(?:id|#))?\s*#?\s*(\d+)\b/i.exec(message);
  return match ? Number(match[1]) : null;
}

async function getRequestData(database, role, organizationId, requestId) {
  const scope = role === "ADMIN"
    ? { clause: "", params: [] }
    : role === "KITCHEN"
      ? {
          clause: "AND i.organization_id = ?",
          params: [organizationId]
        }
      : {
          clause: "AND r.charity_org_id = ?",
          params: [organizationId]
        };

  const requestSummary = await one(
    database,
    `SELECT
        COUNT(*) AS total,
        COALESCE(SUM(r.status = 'PENDING'), 0) AS awaiting_kitchen_approval,
        COALESCE(SUM(
            r.status = 'APPROVED'
            AND r.confirmed_by_unit = 0
        ), 0) AS awaiting_dispatch,
        COALESCE(SUM(
            r.status = 'APPROVED'
            AND r.confirmed_by_unit = 1
            AND r.confirmed_by_charity = 0
        ), 0) AS awaiting_recipient_confirmation,
        COALESCE(SUM(r.status = 'COLLECTED'), 0) AS completed,
        COALESCE(SUM(r.status = 'REJECTED'), 0) AS rejected
     FROM food_requests r
     JOIN listings l ON l.listing_id = r.listing_id
     JOIN inventory i ON i.inventory_id = l.inventory_id
     WHERE 1 = 1 ${scope.clause}`,
    scope.params
  );

  const recentRequests = await rows(
    database,
    `SELECT
        r.request_id,
        r.status,
        r.confirmed_by_unit,
        r.confirmed_by_charity,
        r.quantity_requested,
        l.unit,
        i.item_name,
        r.created_at
     FROM food_requests r
     JOIN listings l ON l.listing_id = r.listing_id
     JOIN inventory i ON i.inventory_id = l.inventory_id
     WHERE 1 = 1 ${scope.clause}
     ORDER BY r.created_at DESC
     LIMIT 20`,
    scope.params
  );

  let requestedRequest = null;
  if (requestId !== null) {
    const matches = await rows(
      database,
      `SELECT
          r.request_id,
          r.status,
          r.confirmed_by_unit,
          r.confirmed_by_charity,
          r.quantity_requested,
          l.unit,
          i.item_name,
          r.created_at
       FROM food_requests r
       JOIN listings l ON l.listing_id = r.listing_id
       JOIN inventory i ON i.inventory_id = l.inventory_id
       WHERE r.request_id = ? ${scope.clause}
       LIMIT 1`,
      [requestId, ...scope.params]
    );
    requestedRequest = matches[0] ?? null;
  }

  return {
    summary: Object.fromEntries(
      Object.entries(requestSummary).map(([key, value]) => [key, count(value)])
    ),
    recent: recentRequests,
    requested: requestedRequest
  };
}

async function getListingData(database, role, organizationId) {
  if (role === "NGO") {
    const [summary, available] = await Promise.all([
      one(
        database,
        `SELECT
            COUNT(*) AS active_count,
            COALESCE(SUM(l.available_qty), 0) AS available_quantity,
            COALESCE(SUM(
                l.expiry_time IS NOT NULL
                AND l.expiry_time >= NOW()
                AND l.expiry_time <= DATE_ADD(NOW(), INTERVAL 72 HOUR)
            ), 0) AS nearing_expiry_count
         FROM listings l
         JOIN inventory i ON i.inventory_id = l.inventory_id
         JOIN organizations o ON o.organization_id = i.organization_id
         WHERE l.status = 'ACTIVE'
           AND l.available_qty > 0
           AND o.type = 'PROCESSING_UNIT'
           AND o.status = 'VERIFIED'`
      ),
      rows(
        database,
        `SELECT
            l.listing_id,
            i.item_name,
            l.available_qty,
            l.unit,
            l.expiry_time
         FROM listings l
         JOIN inventory i ON i.inventory_id = l.inventory_id
         JOIN organizations o ON o.organization_id = i.organization_id
         WHERE l.status = 'ACTIVE'
           AND l.available_qty > 0
           AND o.type = 'PROCESSING_UNIT'
           AND o.status = 'VERIFIED'
         ORDER BY l.expiry_time IS NULL, l.expiry_time ASC
         LIMIT 20`
      )
    ]);

    return {
      summary: Object.fromEntries(
        Object.entries(summary).map(([key, value]) => [key, count(value)])
      ),
      available
    };
  }

  const listingScope = role === "ADMIN" ? "" : "AND i.organization_id = ?";
  const params = role === "ADMIN" ? [] : [organizationId];
  const [summary, nearingExpiry] = await Promise.all([
    one(
      database,
      `SELECT
          COUNT(*) AS active_count,
          COALESCE(SUM(l.available_qty), 0) AS available_quantity,
          COALESCE(SUM(
              l.expiry_time IS NOT NULL
              AND l.expiry_time >= NOW()
              AND l.expiry_time <= DATE_ADD(NOW(), INTERVAL 72 HOUR)
          ), 0) AS nearing_expiry_count
       FROM listings l
       JOIN inventory i ON i.inventory_id = l.inventory_id
       WHERE l.status = 'ACTIVE'
         AND l.available_qty > 0 ${listingScope}`,
      params
    ),
    rows(
      database,
      `SELECT
          l.listing_id,
          i.item_name,
          l.available_qty,
          l.unit,
          l.expiry_time
       FROM listings l
       JOIN inventory i ON i.inventory_id = l.inventory_id
       WHERE l.status = 'ACTIVE'
         AND l.available_qty > 0
         AND l.expiry_time IS NOT NULL
         AND l.expiry_time >= NOW()
         AND l.expiry_time <= DATE_ADD(NOW(), INTERVAL 72 HOUR)
         ${listingScope}
       ORDER BY l.expiry_time ASC
       LIMIT 10`,
      params
    )
  ]);

  return {
    summary: Object.fromEntries(
      Object.entries(summary).map(([key, value]) => [key, count(value)])
    ),
    nearingExpiry
  };
}

export function isPlatformSpecificQuestion(message) {
  return PLATFORM_QUESTION.test(message);
}

export async function loadCopilotData(user, message, database = db) {
  if (!isPlatformSpecificQuestion(message)) return null;

  if (!user || !["KITCHEN", "NGO", "ADMIN"].includes(user.role)) {
    const error = new Error("A valid authenticated role is required.");
    error.status = 403;
    throw error;
  }

  const organizationId = Number(user.organization_id);
  if (user.role !== "ADMIN" && (!Number.isInteger(organizationId) || organizationId <= 0)) {
    const error = new Error("Your organization could not be identified.");
    error.status = 403;
    throw error;
  }

  const requestId = requestIdFromQuestion(message);
  const [listings, requests, organizations] = await Promise.all([
    getListingData(database, user.role, organizationId),
    getRequestData(database, user.role, organizationId, requestId),
    user.role === "ADMIN"
      ? rows(
          database,
          `SELECT type, status, COUNT(*) AS total
           FROM organizations
           GROUP BY type, status`
        )
      : Promise.resolve(undefined)
  ]);

  return {
    role: user.role,
    scope: user.role === "ADMIN"
      ? "platform-wide aggregate data"
      : `organization ${organizationId}`,
    generated_at: new Date().toISOString(),
    listings,
    requests,
    ...(organizations
      ? {
          organizations: organizations.map(row => ({
            type: row.type,
            status: row.status,
            total: count(row.total)
          }))
        }
      : {})
  };
}
