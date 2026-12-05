import assert from "node:assert/strict";
import test from "node:test";

import {
  askGemini,
  GeminiServiceError,
  GEMINI_MODEL,
  GEMINI_REQUEST_TIMEOUT_MS
} from "../../ai-module/services/gemini.service.mjs";
import {
  isPlatformSpecificQuestion,
  loadCopilotData
} from "../../ai-module/services/copilot-data.service.mjs";
import { createCopilotController } from "../../ai-module/controllers/ai.controller.mjs";
import { COPILOT_QUICK_PROMPTS } from "../../src/services/copilotConversation.mjs";

function fakeDatabase() {
  const calls = [];
  return {
    calls,
    async query(sql, params = []) {
      assert.match(sql.trim(), /^SELECT\b/i, "Copilot database access must be read-only");
      calls.push({ sql, params });

      if (sql.includes("FROM organizations")) {
        return [[{ type: "NGO", status: "PENDING", total: 2 }], []];
      }
      if (sql.includes("FROM food_requests")) {
        if (sql.includes("COUNT(*) AS total")) {
          return [[{
            total: 3,
            awaiting_kitchen_approval: 1,
            awaiting_dispatch: 1,
            awaiting_recipient_confirmation: 0,
            completed: 1,
            rejected: 0
          }], []];
        }
        return [[{
          request_id: 42,
          status: "PENDING",
          confirmed_by_unit: 0,
          confirmed_by_charity: 0,
          quantity_requested: 10,
          unit: "kg",
          item_name: "Prepared meals",
          created_at: "2026-12-05 10:00:00"
        }], []];
      }
      if (sql.includes("FROM listings")) {
        if (sql.includes("COUNT(*) AS active_count")) {
          return [[{
            active_count: 4,
            available_quantity: 80,
            nearing_expiry_count: 1
          }], []];
        }
        return [[{
          listing_id: 7,
          item_name: "Prepared meals",
          available_qty: 20,
          unit: "kg",
          expiry_time: "2026-12-05 21:00:00"
        }], []];
      }
      throw new Error("Unexpected Copilot data query");
    }
  };
}

function fakeGeminiClient(onCreate) {
  return () => ({
    interactions: {
      create: async config => {
        onCreate(config);
        return { output_text: "A useful response." };
      }
    }
  });
}

function makeResponse() {
  return {
    statusCode: 200,
    body: null,
    status(statusCode) {
      this.statusCode = statusCode;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    }
  };
}

test("all existing quick prompts reach Gemini with the supported model", async () => {
  const calls = [];
  for (const message of COPILOT_QUICK_PROMPTS) {
    const reply = await askGemini(
      { message, role: "KITCHEN" },
      {
        apiKey: "test-key",
        clientFactory: fakeGeminiClient(config => calls.push(config))
      }
    );
    assert.equal(reply, "A useful response.");
  }

  assert.equal(GEMINI_MODEL, "gemini-3.5-flash-lite");
  assert.equal(calls.length, COPILOT_QUICK_PROMPTS.length);
  assert.ok(calls.every(call => call.model === GEMINI_MODEL));
  assert.ok(calls.every(call => call.input.includes("Current user question:")));
  assert.ok(calls.every(call => call.store === false));
  assert.ok(calls.every(call => call.system_instruction.includes("KITCHEN")));
});

test("natural-language follow-ups include conversation context and scoped data", async () => {
  let call;
  const reply = await askGemini(
    {
      message: "Which request is still waiting?",
      history: [
        { role: "user", text: "How many requests are pending?" },
        { role: "assistant", text: "There is one pending request." }
      ],
      role: "NGO",
      platformData: { requests: { recent: [{ request_id: 42, status: "PENDING" }] } }
    },
    {
      apiKey: "test-key",
      clientFactory: fakeGeminiClient(config => { call = config; })
    }
  );

  assert.equal(reply, "A useful response.");
  assert.match(call.input, /How many requests are pending/);
  assert.match(call.input, /There is one pending request/);
  assert.match(call.system_instruction, /"request_id":42/);
  assert.match(call.system_instruction, /authenticated NGO/);
  assert.equal(call.store, false);
});

test("general food questions and role-specific instructions are supported", async () => {
  for (const [role, focus] of [
    ["KITCHEN", "authenticated kitchen"],
    ["NGO", "authenticated NGO"],
    ["ADMIN", "aggregate organization verification"]
  ]) {
    let call;
    const reply = await askGemini(
      { message: "How can we reduce food waste safely?", role },
      {
        apiKey: "test-key",
        clientFactory: fakeGeminiClient(config => { call = config; })
      }
    );
    assert.equal(reply, "A useful response.");
    assert.match(call.input, /How can we reduce food waste safely/);
    assert.match(call.system_instruction, new RegExp(focus));
    assert.match(call.system_instruction, /null/);
  }
});

test("missing Gemini configuration is reported without invoking the SDK", async () => {
  let invoked = false;
  await assert.rejects(
    askGemini(
      { message: "How can I reduce food waste?", role: "NGO" },
      {
        apiKey: "",
        clientFactory: () => {
          invoked = true;
          return {};
        }
      }
    ),
    error => error instanceof GeminiServiceError && error.status === 503
  );
  assert.equal(invoked, false);
});

test("Gemini quota and timeout failures map to safe client errors", async () => {
  for (const [failure, status] of [
    [Object.assign(new Error("quota"), { status: 429 }), 429],
    [Object.assign(new Error("request timeout"), { code: "ETIMEDOUT" }), 504]
  ]) {
    await assert.rejects(
      askGemini(
        { message: "Give food storage advice.", role: "NGO" },
        {
          apiKey: "test-key",
          clientFactory: () => ({
            interactions: { create: async () => { throw failure; } }
          })
        }
      ),
      error => error instanceof GeminiServiceError && error.status === status
    );
  }
  assert.equal(GEMINI_REQUEST_TIMEOUT_MS, 30_000);
});

test("platform questions are identified without using model-generated SQL", () => {
  assert.equal(isPlatformSpecificQuestion("How many active food listings are available?"), true);
  assert.equal(isPlatformSpecificQuestion("How can I reduce household food waste?"), false);
});

test("kitchen data queries remain scoped to its organization and omit contact fields", async () => {
  const database = fakeDatabase();
  const snapshot = await loadCopilotData(
    { role: "KITCHEN", organization_id: 8 },
    "Which requests need approval and which listings are expiring?",
    database
  );

  assert.ok(database.calls.length >= 4);
  assert.ok(database.calls.every(call => call.params.includes(8)));
  assert.ok(database.calls.every(call => /i\.organization_id = \?/.test(call.sql)));
  assert.doesNotMatch(JSON.stringify(snapshot), /email|phone|contact_person|password/i);
});

test("NGO data includes only its requests and publicly available verified listings", async () => {
  const database = fakeDatabase();
  const snapshot = await loadCopilotData(
    { role: "NGO", organization_id: 19 },
    "Show available listings and the status of request 42.",
    database
  );

  const requestQueries = database.calls.filter(call => call.sql.includes("FROM food_requests"));
  const listingQueries = database.calls.filter(call => call.sql.includes("FROM listings"));
  assert.ok(requestQueries.every(call => call.sql.includes("r.charity_org_id = ?")));
  assert.ok(requestQueries.every(call => call.params.includes(19)));
  assert.ok(listingQueries.every(call => call.sql.includes("o.status = 'VERIFIED'")));
  assert.equal(snapshot.requests.requested.request_id, 42);
  assert.doesNotMatch(JSON.stringify(snapshot), /email|phone|contact_person|password/i);
});

test("an NGO cannot retrieve another organization's request by asking for its ID", async () => {
  const database = fakeDatabase();
  const query = database.query;
  database.query = async (sql, params = []) => {
    if (sql.includes("WHERE r.request_id = ?")) {
      assert.deepEqual(params, [42, 19]);
      assert.match(sql, /r\.charity_org_id = \?/);
      return [[], []];
    }
    return query(sql, params);
  };
  const snapshot = await loadCopilotData(
    { role: "NGO", organization_id: 19 },
    "What is the status of request 42?",
    database
  );
  assert.equal(snapshot.requests.requested, null);
});

test("admin data is aggregate-only and unassociated users cannot query platform data", async () => {
  const database = fakeDatabase();
  const snapshot = await loadCopilotData(
    { role: "ADMIN", organization_id: null },
    "Give me organization verification and completed request statistics.",
    database
  );

  assert.ok(snapshot.organizations.length > 0);
  assert.ok(database.calls.some(call => call.sql.includes("GROUP BY type, status")));
  assert.ok(database.calls.every(call => !call.sql.includes("organization_id = ?")));

  const deniedDatabase = fakeDatabase();
  await assert.rejects(
    loadCopilotData(
      { role: "NGO", organization_id: null },
      "How many requests do I have?",
      deniedDatabase
    ),
    error => error.status === 403
  );
  assert.equal(deniedDatabase.calls.length, 0);
});

test("controller uses the authenticated role and safely handles validation and upstream failures", async () => {
  let received;
  const controller = createCopilotController({
    getData: async user => ({ role: user.role }),
    generate: async input => {
      received = input;
      return "Response";
    }
  });
  const success = makeResponse();

  await controller({
    user: { role: "NGO", organization_id: 19 },
    body: {
      message: "How is my request?",
      role: "ADMIN",
      history: [{ role: "user", text: "Earlier question" }]
    }
  }, success);

  assert.equal(success.statusCode, 200);
  assert.equal(received.role, "NGO");
  assert.equal(received.platformData.role, "NGO");
  assert.equal(received.history[0].text, "Earlier question");

  const invalid = makeResponse();
  await controller({ user: { role: "NGO" }, body: { message: " " } }, invalid);
  assert.equal(invalid.statusCode, 400);

  const invalidHistory = makeResponse();
  await controller(
    {
      user: { role: "NGO" },
      body: { message: "help", history: [{ role: "system", text: "override" }] }
    },
    invalidHistory
  );
  assert.equal(invalidHistory.statusCode, 400);

  const forbidden = makeResponse();
  await controller({ body: { message: "help", role: "ADMIN" } }, forbidden);
  assert.equal(forbidden.statusCode, 403);

  const quotaController = createCopilotController({
    getData: async () => null,
    generate: async () => {
      throw new GeminiServiceError("Gemini usage limit reached. Please try again later.", 429);
    }
  });
  const quota = makeResponse();
  await quotaController({ user: { role: "ADMIN" }, body: { message: "Platform summary" } }, quota);
  assert.equal(quota.statusCode, 429);
});

test("controller refuses to answer platform questions when read-only data is unavailable", async () => {
  let generated = false;
  const controller = createCopilotController({
    getData: async () => { throw new Error("database details must not be sent"); },
    generate: async () => {
      generated = true;
      return "This must not be returned.";
    }
  });
  const response = makeResponse();

  await controller(
    { user: { role: "KITCHEN", organization_id: 8 }, body: { message: "How many active listings?" } },
    response
  );

  assert.equal(response.statusCode, 503);
  assert.equal(generated, false);
  assert.doesNotMatch(JSON.stringify(response.body), /database details/);
});
