import { readFile } from "node:fs/promises";
import dotenv from "dotenv";
import { fileURLToPath } from "node:url";

const migrationUrl = new URL(
    "../migrations/2026-12-05-add-rejected-organization-status.sql",
    import.meta.url
);
const projectEnvPath = fileURLToPath(new URL("../../.env", import.meta.url));
const expectedValues = ["PENDING", "VERIFIED", "SUSPENDED", "REJECTED"];
const previousValues = ["PENDING", "VERIFIED", "SUSPENDED"];

class MigrationError extends Error {}

function sameEnumValues(actual, expected) {
    return actual.length === expected.length &&
        expected.every(value => actual.includes(value));
}

function readEnumValues(columnType) {
    if (typeof columnType !== "string" || !/^enum\(/i.test(columnType)) {
        return null;
    }

    return [...columnType.matchAll(/'((?:''|\\.|[^'])*)'/g)]
        .map(([, value]) => value.replace(/''/g, "'").replace(/\\(.)/g, "$1"));
}

async function main() {
    let db;
    let connection;
    let resultMessage;
    let failure;

    try {
        dotenv.config({ path: projectEnvPath });
        if (!process.env.MYSQL_URL) {
            throw new MigrationError("MYSQL_URL is missing from the project's .env file.");
        }

        ({ default: db } = await import("../config/db.mjs"));
        connection = await db.getConnection();

        const [columns] = await connection.query(
            `SELECT COLUMN_TYPE AS columnType, COLUMN_DEFAULT AS columnDefault
             FROM information_schema.COLUMNS
             WHERE TABLE_SCHEMA = DATABASE()
               AND TABLE_NAME = 'organizations'
               AND COLUMN_NAME = 'status'`
        );
        if (columns.length === 0) {
            throw new MigrationError(
                "The organizations.status column was not found; no changes were made."
            );
        }

        const enumValues = readEnumValues(columns[0].columnType);
        if (!enumValues) {
            throw new MigrationError(
                "organizations.status is not an ENUM column; no changes were made."
            );
        }

        if (
            sameEnumValues(enumValues, expectedValues) &&
            columns[0].columnDefault === "PENDING"
        ) {
            resultMessage = "Migration already applied; organizations.status is up to date.";
        } else if (sameEnumValues(enumValues, previousValues)) {
            const migrationSql = (await readFile(migrationUrl, "utf8")).trim();
            if (!migrationSql) {
                throw new MigrationError("The organization status migration file is empty.");
            }

            await connection.query(migrationSql);
            resultMessage = "Organization status migration applied successfully.";
        } else {
            throw new MigrationError(
                "organizations.status has an unexpected ENUM definition; no changes were made."
            );
        }
    } catch (error) {
        failure = error;
    } finally {
        if (connection) {
            try {
                connection.release();
            } catch {
                failure = failure || new MigrationError("Could not release the database connection.");
            }
        }
        if (db) {
            try {
                await db.end();
            } catch {
                failure = failure || new MigrationError("Could not close the database connection.");
            }
        }
    }

    if (failure) {
        console.error(`Organization status migration failed: ${failure instanceof MigrationError
            ? failure.message
            : "database operation failed; details omitted to protect credentials."}`);
        if (!(failure instanceof MigrationError) && /^[A-Z0-9_]+$/.test(failure.code || "")) {
            console.error(`Database error code: ${failure.code}`);
        }
        process.exitCode = 1;
        return;
    }

    console.log(resultMessage);
}

main().catch(() => {
    console.error("Organization status migration failed; details omitted to protect credentials.");
    process.exitCode = 1;
});
