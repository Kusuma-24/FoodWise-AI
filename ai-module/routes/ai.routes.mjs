
import { Router } from "express";

import {
  predictSurplusController,
  copilotController
} from "../controllers/ai.controller.mjs";

import {
  inventoryPredictionController
} from "../controllers/inventoryPrediction.controller.mjs";

export function createAiRouter({
  copilotController: copilotHandler = copilotController
} = {}) {
  const router = Router();

  router.post("/predict-surplus", predictSurplusController);
  router.post("/copilot", copilotHandler);
  router.post(
    "/inventory/:inventoryId/predict-surplus",
    inventoryPredictionController
  );

  return router;
}

export default createAiRouter();
