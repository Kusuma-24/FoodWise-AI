import db from "../config/db.mjs";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

// ======================================
// REGISTER
// ======================================

export const register = async (req, res) => {
    const {
        name,
        email,
        password,
        organization_name,
        organization_type,
        location,
        contact_person,
        phone
    } = req.body ?? {};

    // Validate input
    if (
        typeof name !== "string" || !name.trim() ||
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || password.length < 8 ||
        typeof organization_name !== "string" ||
        !organization_name.trim() ||
        !["PROCESSING_UNIT", "NGO"].includes(organization_type)
    ) {
        return res.status(400).json({
            message: "Valid name, email, password, organization name and type are required"
        });
    }

    const normalizedEmail = email.trim().toLowerCase();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({
            message: "Please provide a valid email address"
        });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            message: "Authentication configuration error"
        });
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await db.getConnection();

        await connection.beginTransaction();
        transactionStarted = true;

        // Check duplicate email
        const [existing] = await connection.query(
            "SELECT user_id FROM users WHERE email = ?",
            [normalizedEmail]
        );

        if (existing.length > 0) {
            await connection.rollback();
            transactionStarted = false;

            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        // Hash password
        const passwordHash = await bcrypt.hash(password, 12);

        // Insert organization
        const [orgResult] = await connection.query(
            `INSERT INTO organizations
            (name, type, location, contact_person, email, phone)
            VALUES (?, ?, ?, ?, ?, ?)`,
            [
                organization_name.trim(),
                organization_type,
                typeof location === "string" && location.trim()
                    ? location.trim()
                    : null,
                typeof contact_person === "string" && contact_person.trim()
                    ? contact_person.trim()
                    : name.trim(),
                normalizedEmail,
                typeof phone === "string" && phone.trim()
                    ? phone.trim()
                    : null
            ]
        );

        // Assign role
        const role =
            organization_type === "NGO" ? "NGO" : "KITCHEN";

        // Insert user
        const [userResult] = await connection.query(
            `INSERT INTO users
            (organization_id, name, email, password_hash, role)
            VALUES (?, ?, ?, ?, ?)`,
            [
                orgResult.insertId,
                name.trim(),
                normalizedEmail,
                passwordHash,
                role
            ]
        );

        // Commit transaction
        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            message: "Registration successful. Organization verification is pending.",
            user: {
                user_id: userResult.insertId,
                organization_id: orgResult.insertId,
                name: name.trim(),
                email: normalizedEmail,
                role,
                organization_status: "PENDING"
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            try {
                await connection.rollback();
            } catch (rollbackError) {
                console.error("Rollback error:", rollbackError.message);
            }
        }

        console.error("REGISTRATION ERROR CODE:", error.code);
        console.error("REGISTRATION SQL MESSAGE:", error.sqlMessage);
        console.error("REGISTRATION SQL QUERY:", error.sql);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                message: "Email is already registered"
            });
        }

        return res.status(500).json({
            message: "Registration failed"
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};


// ======================================
// LOGIN
// ======================================

export const login = async (req, res) => {
    const { email, password } = req.body ?? {};

    if (
        typeof email !== "string" || !email.trim() ||
        typeof password !== "string" || !password
    ) {
        return res.status(400).json({
            message: "Email and password are required"
        });
    }

    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            message: "Authentication configuration error"
        });
    }

    try {
        const normalizedEmail = email.trim().toLowerCase();

        // Find user and organization
        const [users] = await db.query(
            `SELECT
                u.user_id,
                u.organization_id,
                u.name,
                u.email,
                u.password_hash,
                u.role,
                o.status AS organization_status
            FROM users u
            LEFT JOIN organizations o
                ON u.organization_id = o.organization_id
            WHERE u.email = ?
            LIMIT 1`,
            [normalizedEmail]
        );

        if (users.length === 0) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        const user = users[0];

        // Verify password
        const passwordMatch = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!passwordMatch) {
            return res.status(401).json({
                message: "Invalid email or password"
            });
        }

        // Check suspended organization
        if (user.organization_status === "SUSPENDED") {
            return res.status(403).json({
                message: "Your organization has been suspended"
            });
        }

        // Generate JWT
        const token = jwt.sign(
            {
                user_id: user.user_id,
                organization_id: user.organization_id,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        return res.status(200).json({
            message: "Login successful",
            token,
            user: {
                user_id: user.user_id,
                organization_id: user.organization_id,
                name: user.name,
                email: user.email,
                role: user.role,
                organization_status: user.organization_status
            }
        });

    } catch (error) {
        console.error("LOGIN ERROR:", error.message);

        return res.status(500).json({
            message: "Login failed"
        });
    }
};