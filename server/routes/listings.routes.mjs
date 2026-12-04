import { Router } from "express";

import {
    getListings,
    createListing
} from "../controllers/listings.controller.mjs";

import {
    authorizeRoles
} from "../middleware/auth.middleware.mjs";

const router = Router();

// All authenticated users can view listings
router.get("/", getListings);

// Only KITCHEN and ADMIN can create listings
router.post("/", authorizeRoles("KITCHEN", "ADMIN"), createListing);

export default router;