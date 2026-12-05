# FoodWise AI Module

## Overview

The FoodWise AI Module provides AI-powered features for the FoodWise AI food donation platform.

It currently supports:

1. **Food Surplus Prediction** – Estimates surplus food using production quantity and demand information.
2. **Gemini AI Copilot** – Provides practical guidance related to food waste reduction, inventory management and food donation.
3. **Prediction Explanation** – Explains how the estimated surplus was calculated.

## Technologies Used

- Node.js
- Express.js
- Google Gemini API
- JavaScript (ES Modules)

## Folder Structure

```text
ai-module/
├── controllers/
│   └── ai.controller.mjs
├── routes/
│   └── ai.routes.mjs
├── services/
│   ├── gemini.service.mjs
│   └── prediction.service.mjs
├── .env
├── .env.example
└── README.md
```

## Setup Instructions

### 1. Install dependencies

From the main FoodWise-AI project folder, run:

```bash
npm install
```

### 2. Configure Gemini and backend environment

The single FoodWise backend reads `GEMINI_API_KEY` from the project-root `.env`
file. Add it there alongside the database and authentication configuration:

Add:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

The optional `ai-module/.env` fallback is not required for normal application
startup; the project-root `.env` is the canonical configuration.

**Security:** Keep the Gemini key on the backend. Never add it to frontend
configuration, responses, logs, or Git. The `.env.example` files contain
placeholders only.

### 3. Start the application

Start the only backend entry point from the project root:

```bash
node server/server.mjs
```

It serves the application API, including `/api/ai/copilot`, on port `5001` by
default. Start the frontend separately with:

```bash
npm run dev
```

The frontend API base URL is `VITE_API_BASE_URL` and should match the backend
origin. AI endpoints require a valid Bearer token. Pending, rejected, or
suspended organizations cannot use protected AI routes; ADMIN accounts follow
the existing backend authorization rules.

## API Endpoints

### 1. Food Surplus Prediction

**Endpoint:**

```http
POST /api/ai/predict-surplus
```

**Example request using historical demand:**

```json
{
  "item_name": "Vegetable Rice",
  "produced_qty": 100,
  "historical_demand": [70, 80, 75, 75],
  "unit": "kg"
}
```

**Example request using expected demand:**

```json
{
  "item_name": "Idli",
  "produced_qty": 100,
  "expected_demand": 65,
  "unit": "pieces"
}
```

**Example response:**

```json
{
  "success": true,
  "data": {
    "item_name": "Vegetable Rice",
    "produced_qty": 100,
    "estimated_demand": 75,
    "predicted_surplus": 25,
    "unit": "kg",
    "method": "historical_average",
    "explanation": "For Vegetable Rice, the planned production is 100 kg. The estimated demand is 75 kg, calculated using the average of 4 historical demand records. Therefore, the predicted surplus is 25 kg.",
    "limitations": [
      "This is a statistical baseline, not a trained machine learning model.",
      "Prediction quality depends on the accuracy and availability of demand data."
    ]
  }
}
```

**Prediction methods:**

- `historical_average` – Uses the average of available historical demand records.
- `provided_expected_demand` – Uses expected demand when historical records are unavailable.

The API validates production quantity, demand values and historical demand format.

### 2. Gemini AI Copilot

**Endpoint:**

```http
POST /api/ai/copilot
```

**Example request:**

```json
{
  "message": "Give me three ways to reduce food waste in a college cafeteria.",
  "history": [
    { "role": "user", "text": "How can I reduce food waste?" },
    { "role": "assistant", "text": "Start with demand planning and safe donation." }
  ]
}
```

The role is derived from the authenticated account and is never accepted from
the request body. Conversation history is optional and limited to the most
recent 12 turns.

The Copilot supports free-text questions and follow-ups. For platform-specific
questions it first loads a bounded, read-only database snapshot scoped to the
authenticated role and organization, then sends that snapshot to Gemini.
Kitchens see their own listings and requests; NGOs see verified available
listings and their own requests; ADMIN accounts receive aggregate platform
statistics. Contact details and credentials are not included. No
model-generated SQL is executed. If database data is unavailable, the request
returns an error rather than inventing platform statistics.

**Example response:**

```json
{
  "success": true,
  "reply": "Here are three practical ways to reduce food waste..."
}
```

## Important Limitations

- The current surplus prediction is a statistical baseline, not a trained machine learning model.
- Historical demand is averaged to estimate future demand.
- The prediction currently uses data supplied in the API request.
- Copilot responses depend on Gemini availability, the configured API key, and usage limits.
- Food safety decisions should follow applicable official food safety guidance.

## Security

- Gemini API credentials remain in the backend `.env` file.
- AI routes require authentication and verified-organization access where applicable.
- Platform context is queried with fixed, read-only SQL and scoped by the authenticated account.
- Never expose API keys in frontend code, logs, responses, or GitHub.
- Use `.env.example` as a configuration template only.

## Project Purpose

This module supports the FoodWise AI goal of reducing food waste by helping food-producing units estimate surplus, supporting NGOs with donation coordination, and assisting administrators with platform-related guidance.