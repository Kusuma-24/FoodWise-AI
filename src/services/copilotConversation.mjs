export const COPILOT_QUICK_PROMPTS = [
  "How do I maintain hot holding above 63°C during transit?",
  "Tips to repurpose 50 kg surplus rice safely?",
  "What are the mandatory FSSAI food donation rules?"
];

export function toCopilotHistory(messages) {
  const turns = messages
    .filter(message => message.sender === "user" || message.sender === "ai")
    .slice(-12)
    .map(message => ({
      role: message.sender === "ai" ? "assistant" : "user",
      text: message.text.trim().slice(-2000)
    }));

  let totalLength = 0;
  const boundedHistory = [];
  for (const turn of turns.reverse()) {
    if (!turn.text || totalLength + turn.text.length > 8000) continue;
    boundedHistory.unshift(turn);
    totalLength += turn.text.length;
  }
  return boundedHistory;
}
