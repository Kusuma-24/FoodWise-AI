
import { predictSurplus } from "../services/prediction.service.mjs";
import { askGemini } from "../services/gemini.service.mjs";

// API controller for surplus prediction
export function predictSurplusController(req, res) {
  try {
    const result = predictSurplus(req.body);

    return res.status(200).json({
      success: true,
      data: result
    });
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: error.message
    });
  }
}

// API controller for Gemini Copilot
export async function copilotController(req, res) {
  try {
    const { message, role = "UNIT" } = req.body;

    const reply = await askGemini(message, role);

    return res.status(200).json({
      success: true,
      reply
    });
  } catch (error) {
    console.error("Copilot error:", error.message);

    return res.status(500).json({
      success: false,
      message: "The AI assistant could not process your request."
    });
  }
}
