
import { predictSurplus } from "../services/prediction.service.mjs";
import { askGemini, GeminiServiceError } from "../services/gemini.service.mjs";
import { loadCopilotData } from "../services/copilot-data.service.mjs";

// API controller for surplus prediction
export function predictSurplusController(req, res) {
  try {
    const result = predictSurplus(req.body);

    return res.status(200).json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error("Surplus prediction error:", error.message);

    const clientErrors = new Set([
      "A valid item name is required.",
      "Produced quantity must be a non-negative number.",
      "A valid measurement unit is required.",
      "Historical demand must be provided as an array.",
      "Historical demand must contain valid non-negative numbers.",
      "A valid expected demand is required when history is unavailable.",
      "Unable to calculate a valid demand estimate."
    ]);

    if (clientErrors.has(error.message)) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to generate surplus prediction."
    });
  }
}

const ALLOWED_ROLES = new Set(["KITCHEN", "NGO", "ADMIN"]);
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_TURNS = 12;
const MAX_HISTORY_TEXT_LENGTH = 2000;
const MAX_HISTORY_TOTAL_LENGTH = 8000;

function normalizeHistory(value) {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > MAX_HISTORY_TURNS) return null;

  let totalLength = 0;
  const history = [];
  for (const turn of value) {
    if (
      !turn ||
      typeof turn !== "object" ||
      !["user", "assistant"].includes(turn.role) ||
      typeof turn.text !== "string" ||
      !turn.text.trim() ||
      turn.text.length > MAX_HISTORY_TEXT_LENGTH
    ) {
      return null;
    }
    totalLength += turn.text.length;
    if (totalLength > MAX_HISTORY_TOTAL_LENGTH) return null;
    history.push({ role: turn.role, text: turn.text.trim() });
  }

  return history;
}

export function createCopilotController({
  getData = loadCopilotData,
  generate = askGemini
} = {}) {
  return async function copilotController(req, res) {
    const { message, history: rawHistory } = req.body ?? {};
    if (
      typeof message !== "string" ||
      !message.trim() ||
      message.length > MAX_MESSAGE_LENGTH
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a question of 1 to 2000 characters."
      });
    }

    const history = normalizeHistory(rawHistory);
    if (!history) {
      return res.status(400).json({
        success: false,
        message: "Conversation history is invalid or too long."
      });
    }

    const user = req.user;
    if (!user || !ALLOWED_ROLES.has(user.role)) {
      return res.status(403).json({
        success: false,
        message: "An authenticated FoodWise account is required."
      });
    }

    let platformData;
    try {
      platformData = await getData(user, message);
    } catch (error) {
      if (error.status === 403) {
        return res.status(403).json({
          success: false,
          message: error.message
        });
      }
      console.error("Copilot database lookup failed.", {
        code: /^[A-Z0-9_]+$/.test(error.code || "") ? error.code : "UNKNOWN"
      });
      return res.status(503).json({
        success: false,
        message: "FoodWise data is temporarily unavailable. Please try again later."
      });
    }

    try {
      const reply = await generate({
        message: message.trim(),
        history,
        role: user.role,
        platformData
      });

      return res.status(200).json({
        success: true,
        reply
      });
    } catch (error) {
      if (error instanceof GeminiServiceError) {
        return res.status(error.status).json({
          success: false,
          message: error.message
        });
      }
      console.error("Copilot Gemini request failed.", {
        code: /^[A-Z0-9_]+$/.test(error.code || "") ? error.code : "UNKNOWN"
      });
      return res.status(502).json({
        success: false,
        message: "Gemini could not process the request. Please try again."
      });
    }
  };
}

export const copilotController = createCopilotController();
