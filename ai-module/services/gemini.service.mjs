
import { GoogleGenAI } from "@google/genai";

export async function askGemini(message, role = "UNIT") {
  // Check API key
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  // Validate user message
  if (typeof message !== "string" || !message.trim()) {
    throw new Error("Please provide a valid question.");
  }

  // Initialize Gemini
  const ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY
  });

  // Instructions for FoodWise AI Copilot
  const systemInstruction = `
    You are FoodWise AI Copilot.

    The user's role is ${role}.

    Help users with:
    - Food surplus reduction
    - Food inventory management
    - Portion planning
    - Food donation coordination
    - Food storage and distribution guidance

    Give clear, practical answers.

    Do not invent food safety regulations.
    For food safety questions, recommend consulting
    applicable official food safety guidance.
  `;

  // Send request to Gemini with error handling
  let interaction;

  try {
    interaction = await ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: message.trim(),
      system_instruction: systemInstruction
    });
  } catch (error) {
    const errorMessage = String(error?.message || error);
    const status = error?.status;

    console.error("Gemini API failure:", errorMessage);

    if (status === 503 || errorMessage.includes("503")) {
      throw new Error(
        "Gemini is temporarily busy. Please try again later."
      );
    }

    if (status === 429 || errorMessage.includes("429")) {
      throw new Error(
        "Gemini request limit reached. Please try again later."
      );
    }

    if (status === 401 || status === 403) {
      throw new Error(
        "Gemini API authentication failed. Check your API key."
      );
    }

    throw new Error(
      "Unable to connect to Gemini. Please try again."
    );
  }

  // Check Gemini response
  if (!interaction.output_text) {
    throw new Error("Gemini returned an empty response.");
  }

  return interaction.output_text;
}
