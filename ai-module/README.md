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
├── README.md
└── server.mjs
```

## Setup Instructions

### 1. Install dependencies

From the main FoodWise-AI project folder, run:

```bash
npm install
```

### 2. Configure the Gemini API key

Create a `.env` file inside the `ai-module` folder.

Add:

```env
GEMINI_API_KEY=your_gemini_api_key_here
```

Replace the placeholder with your own Gemini API key.

**Security:** Never upload the actual `.env` file or API key to GitHub. The `.env.example` file contains only a placeholder.

### 3. Start the AI server

From the main FoodWise-AI project folder, run:

```bash
node ai-module/server.mjs
```

The server runs at:

```text
http://localhost:5001
```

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
  "role": "UNIT"
}
```

**Supported roles:**

- `UNIT` – Guidance for kitchens and food-producing units.
- `NGO` – Guidance for NGOs and food donation coordination.
- `ADMIN` – Guidance for platform administrators.

The API sends the question and role-specific instructions to the Gemini service and returns the generated response.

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
- Direct integration with the platform's inventory database and historical transaction records is a future integration task.
- Gemini responses depend on API availability and configured usage limits.
- Food safety decisions should follow applicable official food safety guidance.

## Security

- Gemini API credentials must remain in the local `.env` file.
- Never expose API keys in frontend code or commit them to GitHub.
- Use `.env.example` as a configuration template.

## Project Purpose

This module supports the FoodWise AI goal of reducing food waste by helping food-producing units estimate surplus, supporting NGOs with donation coordination, and assisting administrators with platform-related guidance.