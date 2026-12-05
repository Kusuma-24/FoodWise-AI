<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# FoodWise AI

## Run locally

Prerequisite: Node.js.

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create the project-root `.env` from `.env.example`. Configure `MYSQL_URL`,
   `JWT_SECRET`, and `GEMINI_API_KEY`; keep all real values local and private.
   The backend port and frontend API base URL should both be `5001`.

3. Start the single backend entry point from the project root:

   ```bash
   node server/server.mjs
   ```

4. In another terminal, start the frontend:

   ```bash
   npm run dev
   ```

All frontend API calls, including authentication, listings, requests, handover,
admin operations, and Smart Copilot, use `VITE_API_BASE_URL` and are served by
the main backend. The Copilot endpoint is `POST /api/ai/copilot`. Do not start a
separate AI server.

## Backend environment

- `MYSQL_URL` – MySQL connection string, including Railway MySQL when deployed.
- `JWT_SECRET` – Secret used to sign and verify authentication tokens.
- `GEMINI_API_KEY` – Backend-only key used by Smart Copilot.
- `PORT` – Backend port; defaults to `5001`.
- `VITE_API_BASE_URL` – Frontend backend origin; local default is
  `http://localhost:5001`.

**Security:** Never commit your actual `.env` file, database credentials, or JWT secret to GitHub.

### Organization status migration

The current schema includes the `REJECTED` organization status. For an existing
database, apply `server/migrations/2026-12-05-add-rejected-organization-status.sql`
with an authenticated MySQL client before using the reject action.

### Create the initial local ADMIN

With `MYSQL_URL` and `JWT_SECRET` configured in the local `.env`, run the
command in an interactive terminal. It prompts for the administrator name and
email, then prompts for the password twice without displaying the typed
characters. The password must contain at least 12 characters.

```powershell
npm.cmd run create-admin
```

The command creates an `ADMIN` user without an organization and hashes the
password with bcrypt. Re-running it for the same ADMIN email is a no-op; it
refuses to create a different ADMIN if one already exists.

### Reset the Bengaluru Fresh Foods test account password

With `MYSQL_URL` configured in the project `.env`, run this command in an
interactive terminal. It verifies `freshfoods.test@example.com` belongs to
organization `2` named `Bengaluru Fresh Foods`, prompts twice for a hidden
password (minimum 8 characters), and requires you to type the confirmation
phrase `RESET Bengaluru Fresh Foods` before changing the password:

```powershell
npm.cmd run reset-test-account-password
```

The password is hashed with bcrypt before updating only that account's
`password_hash`. No public password-reset endpoint is provided.