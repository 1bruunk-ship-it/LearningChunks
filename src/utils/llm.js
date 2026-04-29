const OLLAMA_URL = "http://localhost:11434/api/generate";
const DEFAULT_MODEL = "mistral-nemo";

function buildPrompt(chunk) {
  return `You are an educational assistant.

Analyze the following text and return a structured JSON response.

TEXT:
"""
${chunk}
"""

Return ONLY valid JSON:

{
  "summary": "2-3 sentence explanation",
  "keyPoints": ["point 1", "point 2", "point 3"],
  "questions": [
    {
      "q": "A question testing understanding",
      "a": "Correct answer"
    }
  ]
}

Rules:
- No extra text outside JSON
- Questions must test meaning, not trivial recall
- Answers must be grounded in the text`;
}

function fallbackEnrichment(text = "") {
  return {
    summary: text ? "Summary unavailable. Please retry analysis." : "",
    keyPoints: [],
    questions: [],
  };
}

function safeNormalize(parsed, fallback) {
  if (!parsed || typeof parsed !== "object") return fallback;

  const summary = typeof parsed.summary === "string" ? parsed.summary : fallback.summary;
  const keyPoints = Array.isArray(parsed.keyPoints)
    ? parsed.keyPoints.filter((p) => typeof p === "string")
    : fallback.keyPoints;
  const questions = Array.isArray(parsed.questions)
    ? parsed.questions
        .filter((q) => q && typeof q === "object")
        .map((q) => ({
          q: typeof q.q === "string" ? q.q : "",
          a: typeof q.a === "string" ? q.a : "",
        }))
        .filter((q) => q.q && q.a)
    : fallback.questions;

  return { summary, keyPoints, questions };
}

function tryParseJson(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function enrichChunkWithLLM(chunkText, model = DEFAULT_MODEL) {
  const fallback = fallbackEnrichment(chunkText);

  try {
    const response = await fetch(OLLAMA_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        prompt: buildPrompt(chunkText),
        stream: false,
      }),
    });

    if (!response.ok) {
      return { ...fallback, _error: `LLM request failed: ${response.status}` };
    }

    const body = await response.json();
    const parsed = tryParseJson(body?.response || "");
    const normalized = safeNormalize(parsed, fallback);

    return normalized;
  } catch (error) {
    return { ...fallback, _error: error?.message || "LLM unavailable" };
  }
}

export { DEFAULT_MODEL };
