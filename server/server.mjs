import "dotenv/config";
import express from "express";
import mysql from "mysql2/promise";
import organizationsRoutes from "./routes/organizations.routes.mjs";
import inventoryRoutes from "./routes/inventory.routes.mjs";
import listingsRoutes from "./routes/listings.routes.mjs";
import requestsRoutes from "./routes/requests.routes.mjs";
import notificationsRoutes from "./routes/notifications.routes.mjs";
const app = express();
app.use(express.json());
const db = mysql.createPool(process.env.MYSQL_URL);
app.get("/api/health", async (req, res) => { try { await db.query("SELECT 1"); res.json({ status: "ok", database: "connected", application: "FoodWise AI" }); }
catch (error) { console.error(error.message); res.status(500).json({ status: "error", database: "disconnected" }); } });
app.use("/api/organizations", organizationsRoutes);
app.use("/api/inventory", inventoryRoutes);
app.use("/api/listings", listingsRoutes);
app.use("/api/requests", requestsRoutes);
app.use("/api/notifications", notificationsRoutes);
const PORT = process.env.PORT || 5000; app.listen(PORT, () => console.log("FoodWise AI backend running on port " + PORT));
