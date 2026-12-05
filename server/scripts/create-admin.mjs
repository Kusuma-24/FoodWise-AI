import bcrypt from "bcryptjs";
import db from "../config/db.mjs";
import { promptAdminDetails } from "./admin-input.mjs";

async function createFirstAdmin() {
    if (!process.env.JWT_SECRET) {
        throw new Error("Configure JWT_SECRET before creating an ADMIN account.");
    }
    const { name, email, password } = await promptAdminDetails();

    let connection;
    let transactionStarted = false;
    try {
        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        const [admins] = await connection.query(
            `SELECT user_id, email
             FROM users
             WHERE role = 'ADMIN'
             ORDER BY user_id
             LIMIT 1
             FOR UPDATE`
        );

        if (admins.length > 0) {
            if (admins[0].email.toLowerCase() !== email) {
                throw new Error("An ADMIN account already exists; refusing to create another.");
            }
            await connection.commit();
            transactionStarted = false;
            console.log("The requested ADMIN account already exists; no changes made.");
            return;
        }

        const [existingUsers] = await connection.query(
            "SELECT user_id FROM users WHERE email = ? LIMIT 1 FOR UPDATE",
            [email]
        );
        if (existingUsers.length > 0) {
            throw new Error("That email is already assigned to a non-ADMIN account.");
        }

        const passwordHash = await bcrypt.hash(password, 12);
        await connection.query(
            `INSERT INTO users (organization_id, name, email, password_hash, role)
             VALUES (NULL, ?, ?, ?, 'ADMIN')`,
            [name, email, passwordHash]
        );

        await connection.commit();
        transactionStarted = false;
        console.log("Initial ADMIN account created.");
    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }
        throw error;
    } finally {
        if (connection) connection.release();
        await db.end();
    }
}

createFirstAdmin().catch(error => {
    console.error(`Admin setup failed: ${error.message}`);
    process.exitCode = 1;
});
