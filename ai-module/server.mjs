
import express from "express";
import dotenv from "dotenv";
import aiRoutes from "./routes/ai.routes.mjs";

dotenv.config({ path: "./ai-module/.env" });

const app = express();
const PORT = 5001;

app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "FoodWise AI server is running."
  });
});

app.use("/api/ai", aiRoutes);

app.listen(PORT, () => {
  console.log(`FoodWise AI server running at http://localhost:${PORT}`);
});
