import "dotenv/config";
import mysql from "mysql2/promise";

if (!process.env.MYSQL_URL) {
  throw new Error("MYSQL_URL is missing from the root .env file.");
}

const databaseUrl = new URL(process.env.MYSQL_URL);

const db = mysql.createPool({
  host: databaseUrl.hostname,
  port: Number(databaseUrl.port || 3306),
  user: decodeURIComponent(databaseUrl.username),
  password: decodeURIComponent(databaseUrl.password),
  database: databaseUrl.pathname.slice(1),
  ssl: {
    rejectUnauthorized: false
  }
});

export default db;