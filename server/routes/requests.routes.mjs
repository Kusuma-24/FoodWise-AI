import { Router } from "express";

import {
    getRequests,
    createRequest,
    updateRequestStatus,
    confirmCollection
} from "../controllers/requests.controller.mjs";

import {
    authorizeRoles
} from "../middleware/auth.middleware.mjs";

const router = Router();

router.get("/", getRequests);

router.post(
    "/",
    authorizeRoles("NGO", "ADMIN"),
    createRequest
);

router.patch(
    "/:id/status",
    authorizeRoles("KITCHEN", "ADMIN"),
    updateRequestStatus
);

router.patch("/:id/confirm-collection", authorizeRoles("KITCHEN", "NGO"), confirmCollection);

export default router;