
import { Router } from "express";

import {
  predictSurplusController,
  copilotController
} from "../controllers/ai.controller.mjs";

const router = Router();

// Food surplus prediction API
router.post("/predict-surplus", predictSurplusController);

// Gemini AI Copilot API
router.post("/copilot", copilotController);

export default router;
