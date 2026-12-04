<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/051254b1-65ec-427d-bb20-e410c728cd43

## Run Locally

**Prerequisites:** Node.js

1. Install dependencies:

   ```bash
   npm install
   ```

2. Set the `GEMINI_API_KEY` in `.env.local` to your Gemini API key.

3. Run the app:

   ```bash
   npm run dev
   ```

## Backend Environment Setup

The backend requires the following environment variables:

- `MYSQL_URL` – MySQL database connection string.
- `JWT_SECRET` – Secret used to sign and verify authentication tokens.
- `PORT` – Backend server port (defaults to 5000).

### Local Setup

1. Install project dependencies:

   ```bash
   npm install
   ```

2. Create a `.env` file using `.env.example` as a reference.

3. Configure `MYSQL_URL` with your MySQL database connection string.

4. Set `JWT_SECRET` to a long, randomly generated secret.

5. Start the backend:

   ```bash
   node server/server.mjs
   ```

The backend runs on port 5000 by default.

**Security:** Never commit your actual `.env` file, database credentials, or JWT secret to GitHub.