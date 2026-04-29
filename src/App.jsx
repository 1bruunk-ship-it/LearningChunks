import { useEffect, useMemo, useState } from "react";
import { semanticChunk } from "./utils/chunker";
import { enrichChunkWithLLM } from "./utils/llm";
import { getLesson, saveLesson } from "./utils/storage";

const lessonId = "current_lesson";

export default function App() {
  const [chunks, setChunks] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    const saved = getLesson(lessonId);
    if (saved?.chunks?.length) {
      setChunks(saved.chunks);
      setCurrentIndex(saved.currentIndex || 0);
    }
  }, []);

  useEffect(() => {
    if (chunks.length) {
      saveLesson(lessonId, { chunks, currentIndex });
    }
  }, [chunks, currentIndex]);

  useEffect(() => {
    let cancelled = false;

    async function processPending() {
      for (const chunk of chunks) {
        if (cancelled) break;
        if (chunk.status !== "pending") continue;

        const result = await enrichChunkWithLLM(chunk.text);

        if (cancelled) break;
        setChunks((prev) =>
          prev.map((c) =>
            c.id === chunk.id
              ? {
                  ...c,
                  summary: result.summary,
                  keyPoints: result.keyPoints,
                  questions: result.questions,
                  status: result._error ? "error" : "done",
                }
              : c,
          ),
        );
      }
    }

    if (chunks.some((c) => c.status === "pending")) {
      void processPending();
    }

    return () => {
      cancelled = true;
    };
  }, [chunks]);

  async function onFileUpload(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const text = await file.text();
    const nextChunks = semanticChunk(text);

    setChunks(nextChunks);
    setCurrentIndex(0);
  }

  const currentChunk = useMemo(() => chunks[currentIndex], [chunks, currentIndex]);

  return (
    <main style={{ maxWidth: 900, margin: "0 auto", padding: 16 }}>
      <h1>ChunkLearn</h1>

      <input type="file" accept=".txt,.md" onChange={onFileUpload} />

      {!!chunks.length && (
        <>
          <div style={{ marginTop: 16 }}>
            <button onClick={() => setCurrentIndex((i) => Math.max(i - 1, 0))} disabled={currentIndex === 0}>
              Prev
            </button>
            <span style={{ margin: "0 12px" }}>
              Chunk {currentIndex + 1} / {chunks.length}
            </span>
            <button
              onClick={() => setCurrentIndex((i) => Math.min(i + 1, chunks.length - 1))}
              disabled={currentIndex >= chunks.length - 1}
            >
              Next
            </button>
          </div>

          <section style={{ marginTop: 20 }}>
            <h2>Text</h2>
            <p>{currentChunk?.text}</p>

            {currentChunk?.status === "pending" && <p>Analyzing...</p>}
            {currentChunk?.status === "error" && <p>Analysis failed. Please retry upload when Ollama is running.</p>}

            {currentChunk?.status === "done" && (
              <>
                <h2>Summary</h2>
                <p>{currentChunk.summary}</p>

                <h3>Key Points</h3>
                <ul>
                  {currentChunk.keyPoints.map((point, idx) => (
                    <li key={`${idx}-${point}`}>{point}</li>
                  ))}
                </ul>

                <h3>Questions</h3>
                <ol>
                  {currentChunk.questions.map((item, idx) => (
                    <li key={`${idx}-${item.q}`}>
                      <p>{item.q}</p>
                      <p>
                        <strong>Answer:</strong> {item.a}
                      </p>
                    </li>
                  ))}
                </ol>
              </>
            )}
          </section>
        </>
      )}
    </main>
  );
}
