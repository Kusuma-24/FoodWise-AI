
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

// API controller for Gemini Copilot
export async function copilotController(req, res) {
  try {
    const { message } = req.body;
    const role = req.user.role;
    const reply = await askGemini(message, role);

    return res.status(200).json({
      success: true,
      reply
    });

  } catch (error) {
    console.error("Copilot error:", error.message);

    if (error.message === "Please provide a valid question.") {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    return res.status(500).json({
      success: false,
      message: "The AI assistant could not process your request."
    });
  }
}
