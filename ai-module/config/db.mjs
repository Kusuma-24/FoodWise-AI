
import mysql from "mysql2/promise";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const envPath = fileURLToPath(new URL("../.env", import.meta.url));

dotenv.config({ path: envPath });

if (!process.env.MYSQL_URL) {
  throw new Error("MYSQL_URL is missing from ai-module/.env");
}

const db = mysql.createPool(process.env.MYSQL_URL);

export default db;
