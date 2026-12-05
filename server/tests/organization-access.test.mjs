import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";
import express from "express";

if (!process.env.MYSQL_URL) {
    process.env.MYSQL_URL = "mysql://test:test@127.0.0.1:3306/test";
}

const {
    authenticateToken,
    authorizeRoles,
    requireVerifiedOrganization
} = await import("../middleware/auth.middleware.mjs");
const { default: db } = await import("../config/db.mjs");
const { updateOrganizationStatus } = await import(
    "../controllers/organizations.controller.mjs"
);
const { default: organizationsRoutes } = await import(
    "../routes/organizations.routes.mjs"
);

function invokeMiddleware(middleware, user) {
    let nextCalled = false;
    let responseStatus = null;
    let responseBody = null;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    middleware({ user }, response, () => {
        nextCalled = true;
    });

    return { nextCalled, responseStatus, responseBody };
}

async function invokeAuthenticationMiddleware(request) {
    let nextCalled = false;
    let responseStatus = null;
    let responseBody = null;
    const response = {
        status(status) {
            responseStatus = status;
            return this;
        },
        json(body) {
            responseBody = body;
            return this;
        }
    };

    await authenticateToken(request, response, () => {
        nextCalled = true;
    });

    return { nextCalled, responseStatus, responseBody };
}

test("verified organizations and ADMIN accounts can access protected API routes", () => {
    for (const role of ["KITCHEN", "NGO", "ADMIN"]) {
        const status = role === "ADMIN" ? null : "VERIFIED";
        const result = invokeMiddleware(
            requireVerifiedOrganization,
            { role, organization_status: status }
        );
        assert.equal(result.nextCalled, true);
        assert.equal(result.responseStatus, null);
    }
});

test("pending, rejected, suspended, and unassociated organizations are denied", () => {
    for (const organization_status of ["PENDING", "REJECTED", "SUSPENDED", null]) {
        const result = invokeMiddleware(
            requireVerifiedOrganization,
            { role: "NGO", organization_status }
        );
        assert.equal(result.nextCalled, false);
        assert.equal(result.responseStatus, 403);
        assert.equal(typeof result.responseBody.message, "string");
    }
});

test("organization administration remains ADMIN-only", () => {
    const adminResult = invokeMiddleware(authorizeRoles("ADMIN"), { role: "ADMIN" });
    const organizationResult = invokeMiddleware(authorizeRoles("ADMIN"), { role: "NGO" });

    assert.equal(adminResult.nextCalled, true);
    assert.equal(organizationResult.nextCalled, false);
    assert.equal(organizationResult.responseStatus, 403);
});

test("GET /api/organizations is restricted to ADMIN accounts", async () => {
    const originalQuery = db.query;
    db.query = async () => [[{
        organization_id: 17,
        name: "Pending Kitchen",
        type: "PROCESSING_UNIT",
        status: "PENDING"
    }], []];

    const app = express();
    app.use("/api/organizations", (request, response, next) => {
        request.user = { role: request.headers["x-test-role"] };
        next();
    }, organizationsRoutes);

    const server = app.listen(0, "127.0.0.1");
    try {
        await new Promise(resolve => server.once("listening", resolve));
        const address = server.address();
        const baseUrl = `http://127.0.0.1:${address.port}/api/organizations`;

        const forbidden = await fetch(baseUrl, {
            headers: { "x-test-role": "NGO" }
        });
        const adminResponse = await fetch(baseUrl, {
            headers: { "x-test-role": "ADMIN" }
        });

        assert.equal(forbidden.status, 403);
        assert.equal(adminResponse.status, 200);
        assert.equal((await adminResponse.json())[0].status, "PENDING");
    } finally {
        db.query = originalQuery;
        await new Promise((resolve, reject) => {
            server.close(error => error ? reject(error) : resolve());
        });
    }
});

test("ADMIN can reject a pending organization with a persisted status update", async () => {
    const originalQuery = db.query;
    let updateCall;
    db.query = async (sql, params) => {
        updateCall = { sql, params };
        return [{ affectedRows: 1 }, []];
    };

    try {
        let responseStatus = null;
        let responseBody = null;
        const response = {
            status(status) {
                responseStatus = status;
                return this;
            },
            json(body) {
                responseBody = body;
                return this;
            }
        };

        await updateOrganizationStatus({
            user: { role: "ADMIN" },
            params: { id: "17" },
            body: { status: "REJECTED" }
        }, response);

        assert.equal(responseStatus, null);
        assert.equal(responseBody.status, "REJECTED");
        assert.deepEqual(updateCall.params, ["REJECTED", 17, "PENDING"]);
        assert.match(updateCall.sql, /status IN \(\?\)/);
    } finally {
        db.query = originalQuery;
    }
});

test("non-ADMIN status updates are rejected before reaching the database", async () => {
    const originalQuery = db.query;
    let databaseQueried = false;
    db.query = async () => {
        databaseQueried = true;
        return [{ affectedRows: 1 }, []];
    };

    try {
        let responseStatus = null;
        const response = {
            status(status) {
                responseStatus = status;
                return this;
            },
            json() {
                return this;
            }
        };

        await updateOrganizationStatus({
            user: { role: "NGO" },
            params: { id: "17" },
            body: { status: "VERIFIED" }
        }, response);

        assert.equal(responseStatus, 403);
        assert.equal(databaseQueried, false);
    } finally {
        db.query = originalQuery;
    }
});

test("authenticateToken exposes pending status for /auth/me and blocks suspended users", async () => {
    const originalQuery = db.query;
    const originalSecret = process.env.JWT_SECRET;
    const secret = "organization-access-test-secret";
    process.env.JWT_SECRET = secret;
    let user = {
        user_id: 23,
        organization_id: 17,
        role: "KITCHEN",
        organization_status: "PENDING"
    };
    db.query = async () => [[user], []];

    const request = {
        headers: {
            authorization: `Bearer ${jwt.sign({
                user_id: user.user_id,
                organization_id: user.organization_id,
                role: user.role
            }, secret)}`
        }
    };

    try {
        const pendingResult = await invokeAuthenticationMiddleware(request);
        assert.equal(pendingResult.nextCalled, true);
        assert.equal(request.user.organization_status, "PENDING");

        user = { ...user, organization_status: "SUSPENDED" };
        const suspendedResult = await invokeAuthenticationMiddleware(request);
        assert.equal(suspendedResult.nextCalled, false);
        assert.equal(suspendedResult.responseStatus, 403);
    } finally {
        db.query = originalQuery;
        if (originalSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = originalSecret;
    }
});
