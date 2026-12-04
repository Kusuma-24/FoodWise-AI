import "dotenv/config"; import mysql from "mysql2/promise"; const db = mysql.createPool(process.env.MYSQL_URL); export default db;
