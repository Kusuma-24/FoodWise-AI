import { Router } from "express";

import {
    getNotifications,
    markNotificationRead
} from "../controllers/notifications.controller.mjs";

const router = Router();

router.get("/", getNotifications);
router.patch("/:id/read", markNotificationRead);

export default router;