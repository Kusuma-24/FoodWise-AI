
import { predictInventorySurplus } from "../services/inventoryPrediction.service.mjs";

const clientErrors = new Set([
  "A valid inventory ID is required.",
  "A valid item name is required.",
  "Produced quantity must be a non-negative number.",
  "A valid measurement unit is required.",
  "Historical demand must be provided as an array.",
  "Historical demand must contain valid non-negative numbers.",
  "A valid expected demand is required when history is unavailable.",
  "Unable to calculate a valid demand estimate."
]);

export async function inventoryPredictionController(req, res) {
  try {
    const result = await predictInventorySurplus(
      req.params.inventoryId,
      req.use
    );

    return res.status(200).json({
      success: true,
      message: "Inventory surplus prediction completed successfully.",
      data: result
    });

  } catch (error) {
    console.error("Inventory prediction error:", error.message);

    // Inventory record does not exist.
    if (error.message === "Inventory record not found.") {
      return res.status(404).json({
        success: false,
        message: error.message
      });
    }

    // Invalid input supplied to the prediction service.
    if (clientErrors.has(error.message)) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }

    // Unexpected database or server error.
    return res.status(500).json({
      success: false,
      message: "Unable to generate inventory prediction."
    });
  }
}
