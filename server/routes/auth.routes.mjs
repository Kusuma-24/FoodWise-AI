import { Router } from "express";
import {
    register,
    login
} from "../controllers/auth.controller.mjs";

import {
    authenticateToken
} from "../middleware/auth.middleware.mjs";

const router = Router();

router.post("/register", register);
router.post("/login", login);

// Protected test route
router.get("/me", authenticateToken, (req, res) => {
    res.json({
        message: "Authentication successful",
        user: req.user
    });
});

export default router;