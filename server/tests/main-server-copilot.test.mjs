import assert from "node:assert/strict";
import test from "node:test";
import jwt from "jsonwebtoken";

if (!process.env.MYSQL_URL) {
  process.env.MYSQL_URL = "mysql://test:test@127.0.0.1:3306/test";
}

const [
  { createApp },
  { createAiRouter },
  { createCopilotController },
  { GeminiServiceError },
  { default: db }
] =
  await Promise.all([
    import("../server.mjs"),
    import("../../ai-module/routes/ai.routes.mjs"),
    import("../../ai-module/controllers/ai.controller.mjs"),
    import("../../ai-module/services/gemini.service.mjs"),
    import("../config/db.mjs")
  ]);

function tokenFor(user, secret) {
  return jwt.sign({
    user_id: user.user_id,
    organization_id: user.organization_id,
    role: user.role
  }, secret);
}

test("main backend serves authenticated Copilot requests with the current role", async () => {
  const originalQuery = db.query;
  const originalSecret = process.env.JWT_SECRET;
  const secret = "main-server-copilot-test-secret";
  process.env.JWT_SECRET = secret;

  let currentUser = {
    user_id: 31,
    organization_id: 17,
    role: "KITCHEN",
    organization_status: "PENDING"
  };
  db.query = async (sql, params) => {
    assert.match(sql, /FROM users/);
    assert.deepEqual(params, [currentUser.user_id]);
    return [[currentUser], []];
  };

  const copilotController = createCopilotController({
    getData: async user => ({
      role: user.role,
      organization_id: user.organization_id
    }),
    generate: async ({ role, platformData, message }) => {
      if (message === "quota failure") {
        throw new GeminiServiceError(
          "Gemini usage limit reached. Please try again later.",
          429
        );
      }
      return `${role}:${platformData.organization_id ?? "all"}`;
    }
  });
  const app = createApp({
    aiRoutes: createAiRouter({ copilotController })
  });
  const server = app.listen(0, "127.0.0.1");

  try {
    await new Promise(resolve => server.once("listening", resolve));
    const address = server.address();
    const endpoint = `http://127.0.0.1:${address.port}/api/ai/copilot`;

    const unauthenticated = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: "Help" })
    });
    assert.equal(unauthenticated.status, 401);

    const pendingToken = tokenFor(currentUser, secret);
    const pending = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${pendingToken}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "Help" })
    });
    assert.equal(pending.status, 403);

    currentUser = { ...currentUser, organization_status: "VERIFIED" };
    const kitchen = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenFor(currentUser, secret)}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "Kitchen status" })
    });
    assert.equal(kitchen.status, 200);
    assert.equal((await kitchen.json()).reply, "KITCHEN:17");

    currentUser = {
      user_id: 32,
      organization_id: 19,
      role: "NGO",
      organization_status: "VERIFIED"
    };
    const ngo = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenFor(currentUser, secret)}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "NGO request status", role: "ADMIN" })
    });
    assert.equal(ngo.status, 200);
    assert.equal((await ngo.json()).reply, "NGO:19");

    currentUser = {
      user_id: 33,
      organization_id: null,
      role: "ADMIN",
      organization_status: null
    };
    const admin = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenFor(currentUser, secret)}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "Admin platform statistics" })
    });
    assert.equal(admin.status, 200);
    assert.equal((await admin.json()).reply, "ADMIN:all");

    const geminiFailure = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenFor(currentUser, secret)}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ message: "quota failure" })
    });
    assert.equal(geminiFailure.status, 429);
    assert.match((await geminiFailure.json()).message, /usage limit/i);
  } finally {
    db.query = originalQuery;
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    await new Promise((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve());
    });
  }
});
