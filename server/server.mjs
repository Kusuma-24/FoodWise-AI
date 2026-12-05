import "dotenv/config";
import cors from "cors";
import express from "express";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import db from "./config/db.mjs";

import organizationsRoutes from "./routes/organizations.routes.mjs";
import inventoryRoutes from "./routes/inventory.routes.mjs";
import listingsRoutes from "./routes/listings.routes.mjs";
import requestsRoutes from "./routes/requests.routes.mjs";
import notificationsRoutes from "./routes/notifications.routes.mjs";
import authRoutes from "./routes/auth.routes.mjs";

import {
    authenticateToken,
    requireVerifiedOrganization
} from "./middleware/auth.middleware.mjs";
import aiRoutes from "../ai-module/routes/ai.routes.mjs";

export function createApp({ aiRoutes: aiRoutesOverride } = {}) {
    const app = express();

    app.use(cors({
        origin: "http://localhost:3000"
    }));

    app.use(express.json());

    // Public authentication routes
    app.use("/api/auth", authRoutes);

    // Public health check
    app.get("/api/health", async (req, res) => {
        try {
            await db.query("SELECT 1");

            res.json({
                status: "ok",
                database: "connected",
                application: "FoodWise AI"
            });
        } catch (error) {
            console.error("Health check error:", error.message);

            res.status(500).json({
                status: "error",
                database: "disconnected"
            });
        }
    });

    // Protected business routes
    app.use("/api/organizations", authenticateToken, organizationsRoutes);
    app.use("/api/inventory", authenticateToken, requireVerifiedOrganization, inventoryRoutes);
    app.use("/api/listings", authenticateToken, requireVerifiedOrganization, listingsRoutes);
    app.use("/api/requests", authenticateToken, requireVerifiedOrganization, requestsRoutes);
    app.use("/api/notifications", authenticateToken, requireVerifiedOrganization, notificationsRoutes);

    // Protected AI routes
    app.use(
        "/api/ai",
        authenticateToken,
        requireVerifiedOrganization,
        aiRoutesOverride ?? aiRoutes
    );

    return app;
}

export const app = createApp();

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
    const PORT = process.env.PORT || 5001;
    app.listen(PORT, () => {
        console.log("FoodWise AI backend running on port " + PORT);
    });
}
