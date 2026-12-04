import { Router } from "express";

import {
    getInventory,
    createInventory
} from "../controllers/inventory.controller.mjs";

import {
    authorizeRoles
} from "../middleware/auth.middleware.mjs";

const router = Router();

// All authenticated users can view inventory
router.get("/", getInventory);

// Only KITCHEN and ADMIN can create inventory
router.post("/", authorizeRoles("KITCHEN", "ADMIN"), createInventory);

export default router;