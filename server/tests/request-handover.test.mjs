import assert from "node:assert/strict";
import test from "node:test";
import express from "express";

if (!process.env.MYSQL_URL) {
    process.env.MYSQL_URL = "mysql://test:test@127.0.0.1:3306/test";
}

const { default: db } = await import("../config/db.mjs");
const { default: requestsRoutes } = await import("../routes/requests.routes.mjs");
const { getRequests } = await import("../controllers/requests.controller.mjs");

function requestRow(overrides = {}) {
    return {
        request_id: 51,
        listing_id: 6,
        charity_org_id: 19,
        status: "APPROVED",
        pickup_code: "482915",
        confirmed_by_unit: 0,
        confirmed_by_charity: 0,
        kitchen_org_id: 8,
        ...overrides
    };
}

test("GET requests returns pickup_code in the response for mapping", async () => {
    const originalQuery = db.query;
    let responseBody;
    let sql;
    const row = {
        request_id: 51,
        listing_id: 6,
        charity_org_id: 19,
        quantity_requested: 10,
        pickup_time: null,
        status: "APPROVED",
        pickup_code: "482915",
        confirmed_by_unit: 0,
        confirmed_by_charity: 0,
        created_at: "2026-12-05 10:00:00",
        inventory_id: 6,
        item_name: "Prepared meals",
        ngo_name: "Community NGO",
        kitchen_name: "Cedar Grove Foods"
    };
    db.query = async query => {
        sql = query;
        return [[row], []];
    };

    try {
        await getRequests(
            { user: { role: "KITCHEN", organization_id: 8 } },
            { json(body) { responseBody = body; } }
        );
        assert.match(sql, /r\.pickup_code/);
        assert.equal(responseBody[0].pickup_code, "482915");
    } finally {
        db.query = originalQuery;
    }
});

async function sendConfirmation({ role, organizationId, request }) {
    const originalGetConnection = db.getConnection;
    const calls = [];
    let committed = false;
    let rolledBack = false;

    const connection = {
        async beginTransaction() {},
        async commit() {
            committed = true;
        },
        async rollback() {
            rolledBack = true;
        },
        async query(sql, params) {
            calls.push({ sql, params });
            if (sql.includes("FROM food_requests")) return [[request], []];
            if (sql.includes("UPDATE food_requests")) return [{ affectedRows: 1 }, []];
            throw new Error(`Unexpected SQL in test: ${sql}`);
        },
        release() {}
    };
    db.getConnection = async () => connection;

    const app = express();
    app.use(express.json());
    app.use("/api/requests", (req, res, next) => {
        req.user = { role, organization_id: organizationId };
        next();
    }, requestsRoutes);

    const server = app.listen(0, "127.0.0.1");
    try {
        await new Promise(resolve => server.once("listening", resolve));
        const address = server.address();
        const response = await fetch(
            `http://127.0.0.1:${address.port}/api/requests/${request.request_id}/confirm-collection`,
            {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ pickup_code: "482915" })
            }
        );
        return {
            status: response.status,
            body: await response.json(),
            calls,
            committed,
            rolledBack
        };
    } finally {
        db.getConnection = originalGetConnection;
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
    }
}

test("kitchen confirmation persists dispatch without prematurely completing the request", async () => {
    const result = await sendConfirmation({
        role: "KITCHEN",
        organizationId: 8,
        request: requestRow()
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.status, "APPROVED");
    assert.equal(result.committed, true);
    const update = result.calls.find(call => call.sql.includes("UPDATE food_requests"));
    assert.match(update.sql, /SET confirmed_by_unit = 1\s+WHERE/);
});

test("the associated NGO can confirm receipt after kitchen dispatch", async () => {
    const result = await sendConfirmation({
        role: "NGO",
        organizationId: 19,
        request: requestRow({ confirmed_by_unit: 1 })
    });

    assert.equal(result.status, 200);
    assert.equal(result.body.status, "COLLECTED");
    assert.equal(result.committed, true);
    const update = result.calls.find(call => call.sql.includes("UPDATE food_requests"));
    assert.match(update.sql, /confirmed_by_charity = 1/);
    assert.match(update.sql, /status = 'COLLECTED'/);
});

test("an NGO cannot confirm another organization's request", async () => {
    const result = await sendConfirmation({
        role: "NGO",
        organizationId: 20,
        request: requestRow({ confirmed_by_unit: 1 })
    });

    assert.equal(result.status, 403);
    assert.equal(result.rolledBack, true);
    assert.equal(result.calls.some(call => call.sql.includes("UPDATE food_requests")), false);
});

test("receipt cannot be confirmed before kitchen dispatch", async () => {
    const result = await sendConfirmation({
        role: "NGO",
        organizationId: 19,
        request: requestRow()
    });

    assert.equal(result.status, 409);
    assert.match(result.body.message, /confirm dispatch/);
    assert.equal(result.calls.some(call => call.sql.includes("UPDATE food_requests")), false);
});

test("duplicate receipt confirmation is rejected", async () => {
    const result = await sendConfirmation({
        role: "NGO",
        organizationId: 19,
        request: requestRow({
            status: "COLLECTED",
            confirmed_by_unit: 1,
            confirmed_by_charity: 1
        })
    });

    assert.equal(result.status, 409);
    assert.match(result.body.message, /already been confirmed/);
    assert.equal(result.calls.some(call => call.sql.includes("UPDATE food_requests")), false);
});
