import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp, Sparkles, Send } from "lucide-react";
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
  dashboard,
  preview,
  importSchedule,
}: {
  importSchedule?: (text: string) => void;
  dashboard?: ReactNode;
  preview?: boolean;
  sheet: Sheet;
  savedId?: string;
  anchor?: { id?: string };
  share?: string;
}) {
  const [current, setCurrent] = useState(!dashboard);
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState("");
  const [turns, setTurns] = useState<Exchange[]>([]);
  const history = turns.filter((turn) => turn.current === current);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const transcript = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [turns, current, open]);

  const importing =
    current && importSchedule &&
    /\b(scene\s*#?\s*\d|lunch|break|wrap|\d{1,2}:\d{2})/i.test(question) &&
    /(?:^\s*|[.!?]\s*|\bplease\s+|\byou\s+)(?:add|append|import|insert|schedule)\b|\badd (?:this|these|to)\b/i.test(question);
  const action = busy ? "Looking up…" : importing ? "Preview" : "Ask";

  async function ask(event: FormEvent) {
    event.preventDefault();
    if (busy || !question.trim()) return;
    if (importing) {
      importSchedule(question.trim());
      setQuestion("");
      setOpen(false);
      setError("");
      return;
    }
    if (question.trim().length > 600) {
      setOpen(true);
      setError("Limit questions to 600 characters or use Paste scene list with AI in Schedule.");
      return;
    }
    setBusy(true);
    setOpen(true);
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
              scope: current || !anchor?.id ? "current" : "movie",
              anchor_id: current ? undefined : anchor?.id,
              saved_id: savedId,
              current:
                dashboard && anchor?.id
                  ? null
                  : {
                      ...sheet,
                      schedule: preview
                        ? sheet.schedule.map((e) =>
                            e.share_script ? e : { ...e, script: "" },
                          )
                        : sheet.schedule,
                      cast: sheet.cast.map(
                        ({ phone, email, ...actor }) => actor,
                      ),
                    },
            },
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
      className="assistant noprint"
      aria-label="Call sheet assistant"
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}
    >
      <div className="assistant-inner">
        {open && history.length > 0 && (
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
                      <a
                        href={"#" + source.anchor}
                        onClick={() => setOpen(false)}
                      >
                        Go to entry
                      </a>
                    )}
                  </details>
                ))}
              </article>
            ))}
          </div>
        )}
        {error && open && <p role="alert">{error}</p>}
        <div className="ask-bar">
          <div className="ask-heading">
            <span className="ask-badge">
              <Sparkles aria-hidden="true" />
            </span>
            <h2>{dashboard ? "Ask about" : "Ask the call sheet"}</h2>
          </div>
          <div className="ask-scope">
            {dashboard ??
              (share || preview ? (
                <small>{share ? "Published sheet" : "Public preview"}</small>
              ) : (
                <label
                  title={
                    current
                      ? "Uncheck to include other saved days of this movie"
                      : "Searching this movie’s saved days"
                  }
                >
                  <input
                    type="checkbox"
                    checked={current}
                    disabled={busy}
                    onChange={(e) => {
                      setCurrent(e.target.checked);
                      setError("");
                    }}
                  />
                  This sheet only
                </label>
              ))}
          </div>
          <form onSubmit={ask}>
            <input
              aria-label="Question about the shoot"
              value={question}
              maxLength={current && importSchedule ? undefined : 600}
              readOnly={busy}
              onChange={(e) => setQuestion(e.target.value)}
              onFocus={() => setOpen(true)}
              placeholder={
                history.length
                  ? "Ask a follow-up…"
                  : dashboard
                    ? "Ask about shoot days…"
                    : "When is lunch?"
              }
            />
            <button
              className="dark"
              disabled={busy || !question.trim()}
              aria-label={action}
            >
              <span>{action}</span>
              <Send />
            </button>
          </form>
          {(history.length > 0 || error) && (
            <button
              className="toggle-chat"
              aria-label={open ? "Minimize conversation" : "Show conversation"}
              aria-expanded={open}
              onClick={() => setOpen(!open)}
            >
              {open ? <ChevronDown /> : <ChevronUp />}
            </button>
          )}
        </div>
        {!dashboard && !share && !preview && !current && (
          <small className="scope-note">
            {anchor?.id
              ? "Searching this sheet and saved days for " + sheet.title
              : "Only this draft is available until a sheet is saved."}
          </small>
        )}
      </div>
    </section>
  );
}
