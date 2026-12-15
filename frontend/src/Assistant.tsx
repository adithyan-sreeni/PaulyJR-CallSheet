import { useEffect, useRef, useState, type FormEvent } from "react";
import { api, type Sheet } from "./data";

type Source = {
  sheet: string;
  title: string;
  date: string;
  version: number | null;
  anchor: string;
  label: string;
  text: string;
};
type Reply = { answer: string; sources: Source[] };
type Exchange = Reply & { question: string; current: boolean };

export function Assistant({
  sheet,
  savedId,
  anchor,
  share,
}: {
  sheet: Sheet;
  savedId?: string;
  anchor?: { id?: string; edit_key?: string };
  share?: string;
}) {
  const [current, setCurrent] = useState(true);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Exchange[]>([]);
  const history = turns.filter((turn) => turn.current === current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns, current]);

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    setBusy(true);
    setError("");
    const input = {
      question: question.trim(),
      history: history.slice(-8).map(({ question, answer, sources }) => ({
        question,
        answer: answer.slice(0, 2400),
        source_labels: sources
          .slice(0, 5)
          .map((source) => source.label.slice(0, 200)),
      })),
    };
    try {
      const result = share
        ? await api("/shares/" + share + "/ask", "POST", input)
        : await api(
            "/ask",
            "POST",
            {
              ...input,
              scope: current || !anchor ? "current" : "movie",
              anchor_id: current ? undefined : anchor?.id,
              saved_id: savedId,
              current: {
                ...sheet,
                cast: sheet.cast.map(({ phone, email, ...actor }) => actor),
              },
            },
            current ? undefined : anchor?.edit_key,
          );
      setTurns((turns) => [
        ...turns,
        { question: input.question, current, ...result },
      ]);
      setQuestion("");
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not reach the assistant.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      className="assistant panel noprint"
      aria-label="Call sheet assistant"
    >
      <h2>Ask the call sheet</h2>
      {share ? (
        <small>Searching this published sheet</small>
      ) : (
        <label>
          <input
            type="checkbox"
            checked={current}
            disabled={busy}
            onChange={(e) => {
              setCurrent(e.target.checked);
              setError("");
            }}
          />{" "}
          This sheet only
        </label>
      )}
      {!share && !current && (
        <small>
          {anchor
            ? "Searching this draft and saved sheets for " + sheet.title
            : "Only this draft is available. Save a sheet to search across shoot days."}
        </small>
      )}
      {history.length > 0 && (
        <div
          className="assistant-transcript"
          ref={transcript}
          role="log"
          aria-label="Conversation"
        >
          {history.map((turn, index) => (
            <article key={index}>
              <p className="assistant-question">{turn.question}</p>
              <p>{turn.answer}</p>
              {turn.sources.map((source, sourceIndex) => (
                <details key={sourceIndex}>
                  <summary>
                    {source.title} · {source.date} · {source.label}
                    {source.version && " · v" + source.version}
                  </summary>
                  <p>{source.text}</p>
                  {source.sheet === "current" && (
                    <a href={"#" + source.anchor}>Go to entry</a>
                  )}
                </details>
              ))}
            </article>
          ))}
        </div>
      )}
      <form onSubmit={ask}>
        <input
          aria-label="Question about the shoot"
          value={question}
          maxLength={600}
          readOnly={busy}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={history.length ? "Ask a follow-up…" : "When is lunch?"}
        />
        <button className="dark" disabled={busy || !question.trim()}>
          {busy ? "Looking up…" : "Ask"}
        </button>
      </form>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
