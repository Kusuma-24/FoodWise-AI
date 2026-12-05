import assert from "node:assert/strict";
import test from "node:test";
import { COPILOT_QUICK_PROMPTS, toCopilotHistory } from "./copilotConversation.mjs";

test("predefined prompts remain available and conversation history keeps user and AI turns", () => {
  assert.equal(COPILOT_QUICK_PROMPTS.length, 3);
  const history = toCopilotHistory([
    { sender: "ai", text: "Welcome" },
    { sender: "user", text: "Question" },
    { sender: "ai", text: "Answer" },
    { sender: "system", text: "Ignore this" }
  ]);
  assert.deepEqual(history, [
    { role: "assistant", text: "Welcome" },
    { role: "user", text: "Question" },
    { role: "assistant", text: "Answer" }
  ]);
});

test("conversation history is bounded to the most recent twelve turns", () => {
  const messages = Array.from({ length: 14 }, (_, index) => ({
    sender: index % 2 ? "user" : "ai",
    text: `turn-${index}`
  }));
  const history = toCopilotHistory(messages);
  assert.equal(history.length, 12);
  assert.equal(history[0].text, "turn-2");
});

test("conversation history obeys backend per-turn and total size limits", () => {
  const history = toCopilotHistory([
    { sender: "user", text: "A".repeat(3000) },
    { sender: "ai", text: "B".repeat(3000) },
    { sender: "user", text: "C".repeat(3000) },
    { sender: "ai", text: "latest" }
  ]);
  assert.ok(history.every(turn => turn.text.length <= 2000));
  assert.ok(history.reduce((total, turn) => total + turn.text.length, 0) <= 8000);
  assert.equal(history[history.length - 1].text, "latest");
});
