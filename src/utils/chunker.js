function splitSentences(text) {
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export function semanticChunk(text, maxSentencesPerChunk = 5) {
  const sentences = splitSentences(text);
  const chunks = [];

  for (let i = 0; i < sentences.length; i += maxSentencesPerChunk) {
    chunks.push({ sentences: sentences.slice(i, i + maxSentencesPerChunk) });
  }

  return chunks.map((c, idx) => {
    const text = c.sentences.join(" ");
    return {
      id: idx + 1,
      text,
      summary: "",
      keyPoints: [],
      questions: [],
      status: "pending",
    };
  });
}
