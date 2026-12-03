import { Router } from "express";
import {
  getRequests,
  createRequest,
  updateRequestStatus,
  confirmCollection
} from "../controllers/requests.controller.mjs";

const router = Router();

router.get("/", getRequests);
router.post("/", createRequest);
router.patch("/:id/status", updateRequestStatus);
router.patch("/:id/confirm-collection", confirmCollection);

export default router;