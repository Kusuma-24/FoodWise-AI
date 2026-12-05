
import { Router } from "express";

import {
  predictSurplusController,
  copilotController
} from "../controllers/ai.controller.mjs";

import {
  inventoryPredictionController
} from "../controllers/inventoryPrediction.controller.mjs";

const router = Router();

// Existing food surplus prediction API
router.post("/predict-surplus", predictSurplusController);

// Existing Gemini AI Copilot API
router.post("/copilot", copilotController);

// New database-backed inventory prediction API
router.post(
  "/inventory/:inventoryId/predict-surplus",
  inventoryPredictionController
);

export default router;
