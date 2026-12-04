import { Router } from "express";

import {
    getOrganizations,
    createOrganization,
    updateOrganizationStatus
} from "../controllers/organizations.controller.mjs";

import {
    authorizeRoles
} from "../middleware/auth.middleware.mjs";

const router = Router();

// Only ADMIN can view all organizations
router.get("/", authorizeRoles("ADMIN"), getOrganizations);

// Only ADMIN can create organizations through this endpoint
router.post("/", authorizeRoles("ADMIN"), createOrganization);

// Only ADMIN can verify or update organization status
router.patch(
    "/:id/status",
    authorizeRoles("ADMIN"),
    updateOrganizationStatus
);

export default router;