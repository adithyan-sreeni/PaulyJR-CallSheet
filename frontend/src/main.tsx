import {
  useState,
  useEffect,
  useRef,
  type Dispatch,
  type SetStateAction,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  useNavigate,
  useParams,
  Link,
  Navigate,
} from "react-router-dom";
import {
  Film,
  Plus,
  Save,
  Printer,
  Share2,
  Pencil,
  Trash2,
  RefreshCw,
  Check,
  ChevronLeft,
} from "lucide-react";
import logo from "../../assets/brand/originals/pauly-jr-pictures-logo-youtube.jpg";
import { api, basics, type Sheet } from "./data";
import { Editor, type Tab } from "./Editor";
import { Assistant } from "./Assistant";
import { SheetView } from "./SheetView";
import { Movies } from "./Movies";
import { DayPicker } from "./DayPicker";
import {
  directory,
  load,
  newDraft,
  nextDay,
  saveDraft,
  type PublicDay,
  type Book,
  type Draft,
} from "./movieBook";
import "@fontsource/noto-sans-malayalam/400.css";
import "./style.css";

function Header() {
  return (
    <header className="mast">
      <div>
        <img src={logo} alt="Pauly Jr. Pictures logo" />
        <b>Pauly Jr. Pictures</b>
        <i />
        <span>Production desk</span>
      </div>
      <Film size={21} />
    </header>
  );
}

function Shared() {
  const { slug } = useParams();
  const [record, set] = useState<{
      body: Sheet;
      sheet_version: number;
      published_at: string;
    }>(),
    [err, error] = useState("");
  useEffect(() => {
    let live = true;
    api("/shares/" + slug)
      .then((r) => live && set(r))
      .catch((e) => live && error(e.message));
    return () => {
      live = false;
    };
  }, [slug]);
  return (
    <>
      <Header />
      <main>
        <div className="tools">
          <b>Published call sheet {record && "· v" + record.sheet_version}</b>
          <button onClick={() => print()}>
            <Printer />
            Print / PDF
          </button>
        </div>
        {err ? (
          <p role="alert">{err}</p>
        ) : record ? (
          <>
            <small>
              Published{" "}
              {new Date(record.published_at).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
              })}{" "}
              IST
            </small>
            <SheetView s={record.body} shared />
            <Assistant key={slug} sheet={record.body} share={slug} />
          </>
        ) : (
          <p>Opening call sheet…</p>
        )}
      </main>
    </>
  );
}

function Workspace() {
  const { movieId } = useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book>(load),
    [disk, setDisk] = useState(true);
  const latestBook = useRef(book);
  const [catalog, setCatalog] = useState<PublicDay[]>([]);
  const [sync, setSync] = useState<"loading" | "offline" | "ready">("loading");
  const [creating, setCreating] = useState(false);
  const [warning, setWarning] = useState("");
  useEffect(() => {
    let live = true;
    let fetching = false;
    async function refresh() {
      if (fetching) return;
      fetching = true;
      try {
        const rows: PublicDay[] = await api("/movies");
        // Fetch a private copy only for changed sheets whose keys this browser holds.
        const updates = await Promise.all(
          latestBook.current.drafts.map(async (d) => {
            const row = rows.find((r) => r.id === d.id);
            if (
              !row ||
              row.version <= (d.version ?? 0) ||
              d.saved !== JSON.stringify(d.body)
            )
              return;
            return d.edit_key
              ? api("/sheets/" + d.id, "GET", undefined, d.edit_key)
              : row;
          }),
        );
        if (live) {
          if (document.querySelector("dialog.editor[open]")) return;
          setCatalog(rows);
          if (updates.some(Boolean))
            setBook((b) => ({
              ...b,
              drafts: b.drafts.map((d) => {
                const row = updates.find((r) => r && r.id === d.id);
                if (
                  !row ||
                  row.version <= (d.version ?? 0) ||
                  d.saved !== JSON.stringify(d.body)
                )
                  return d;
                return {
                  ...d,
                  ...row,
                  saved: JSON.stringify(row.body),
                  share: undefined,
                };
              }),
            }));
          setSync("ready");
        }
      } catch {
        if (live) setSync("offline");
      } finally {
        fetching = false;
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    return () => {
      live = false;
      window.removeEventListener("focus", refresh);
    };
  }, [movieId]);
  const drafts = directory(book.drafts, catalog);
  const movie =
    movieId && (drafts.find((d) => d.movie_id === movieId)?.movie ?? movieId);
  const days = movie ? drafts.filter((d) => d.movie === movie) : [];
  const serverId = days.find((d) => d.movie_id)?.movie_id;
  useEffect(() => {
    if (serverId && movieId !== serverId)
      navigate("/movies/" + serverId, { replace: true });
  }, [movieId, serverId, navigate]);

  useEffect(() => {
    latestBook.current = book;
    try {
      localStorage.setItem("pjr-sheets-v1", JSON.stringify(book));
      setDisk(true);
    } catch {
      setDisk(false);
    }
  }, [book]);
  async function create(title: string, date: string) {
    if (creating) return;
    setCreating(true);
    let d = newDraft(title, date);
    try {
      d = await saveDraft(d);
      setWarning("");
    } catch {
      setWarning("Movie saved locally only. Use Save to retry.");
    } finally {
      setCreating(false);
    }
    setBook((b) => ({ active: d.localId, drafts: [...b.drafts, d] }));
    navigate("/movies/" + (d.movie_id ?? d.movie));
  }
  const notice = !disk
    ? "Browser storage unavailable. Edit keys may be lost on refresh."
    : sync === "offline"
      ? "Couldn’t refresh saved movies. Showing available copies."
      : warning;
  return (
    <>
      <Header />
      {notice && (
        <div className="sync-warning noprint" role="alert">
          {notice}
        </div>
      )}
      {!movie ? (
        <Movies
          drafts={drafts}
          create={create}
          creating={creating}
          loading={sync === "loading"}
        />
      ) : !days.length && sync !== "ready" ? (
        <main>
          <p role="status">
            {sync === "loading"
              ? "Opening movie…"
              : "Movie unavailable offline."}
          </p>
          <Link to="/">Movies</Link>
        </main>
      ) : (
        <MovieWorkspace
          key={movie}
          days={days}
          book={book}
          setBook={setBook}
          disk={disk}
          onSaved={() => setWarning("")}
          onRemoved={(id) =>
            setCatalog((rows) => rows.filter((row) => row.id !== id))
          }
        />
      )}
    </>
  );
}

function MovieWorkspace({
  days,
  book,
  setBook,
  disk,
  onSaved,
  onRemoved,
}: {
  days: Draft[];
  book: Book;
  setBook: Dispatch<SetStateAction<Book>>;
  disk: boolean;
  onSaved: () => void;
  onRemoved: (id: string) => void;
}) {
  const [tab, setTab] = useState<Tab | null>(null),
    [preview, showPreview] = useState(false),
    [busy, working] = useState(false),
    [msg, status] = useState("");
  const d =
    days.find((x) => x.localId === book.active) ?? days[days.length - 1];
  if (!d) return <Navigate to="/" replace />;
  const s = d.body;
  const anchor = days.find((x) => x.id && x.edit_key) ?? days.find((x) => x.id);
  const guest = !!d.id && !d.edit_key;
  const dirty = d.saved !== JSON.stringify(s);
  function patch(changes: Partial<Draft>) {
    setBook((b) => ({
      ...b,
      drafts: b.drafts.some((x) => x.localId === d.localId)
        ? b.drafts.map((x) =>
            x.localId === d.localId ? { ...x, ...changes } : x,
          )
        : [...b.drafts, { ...d, ...changes }],
    }));
  }
  function edit(section: Tab) {
    // Keep this shoot day selected if another browser saves a different one.
    setBook((b) => ({ ...b, active: d.localId }));
    setTab(section);
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return;
    working(true);
    status("");
    try {
      await fn();
    } catch (e) {
      status(e instanceof Error ? e.message : "Action failed. Try again.");
    } finally {
      working(false);
    }
  }
  async function save() {
    const next = await saveDraft(d, anchor);
    patch(next);
    onSaved();
    return next;
  }
  function closeEditor() {
    setTab(null);
    if (!dirty) return;
    run(async () => {
      try {
        await save();
        status("Saved to Supabase.");
      } catch (e) {
        const reason = e instanceof Error ? e.message : "Connection failed.";
        status("Couldn’t sync changes. " + reason + " Use Save to retry.");
      }
    });
  }
  async function publish() {
    if (!basics.safeParse(s).success)
      throw Error("Set a shoot date and general call before creating a link.");
    const saved = await save();
    const r = await api(
      "/sheets/" + saved.id + "/shares",
      "POST",
      { version: saved.version },
      saved.edit_key,
    );
    patch({ share: window.location.origin + "/s/" + r.share_id });
    status("Read-only link ready.");
  }
  async function remove() {
    if (
      !confirm(
        days.length === 1
          ? "Delete this movie’s last sheet and its published links? This will also remove the movie."
          : "Delete this sheet and all its published links?",
      )
    )
      return;
    if (d.id) {
      await api("/sheets/" + d.id, "DELETE", undefined, d.edit_key);
      onRemoved(d.id);
    }
    const next = days.filter((x) => x !== d).at(-1);
    setBook((b) => ({
      drafts: b.drafts.filter((v) => v.localId !== d.localId),
      active: next?.localId || "",
    }));
    status("Sheet deleted.");
  }
  const message = encodeURIComponent(
    s.title + " · " + s.shoot_date + "\n" + (d.share || ""),
  );
  return (
    <>
      <main>
        <div className="tools noprint">
          <div className="library">
            <Link to="/" className="movies-back">
              <ChevronLeft /> Movies
            </Link>
            <DayPicker
              days={days}
              active={d}
              disabled={busy || preview}
              select={(active) => {
                setBook((b) => ({ ...b, active }));
                status("");
              }}
            />
          </div>
          <div className="buttons">
            {!preview && (
              <button
                disabled={busy}
                onClick={() => {
                  const x = newDraft(s.title, nextDay(days), d.movie);
                  setBook({ active: x.localId, drafts: [...book.drafts, x] });
                  setTab("Locations");
                  status("");
                }}
              >
                <Plus />
                New sheet
              </button>
            )}
            <button onClick={() => print()} aria-label="Print / PDF">
              <Printer />
              <span>Print / PDF</span>
            </button>
          </div>
        </div>
        <div className="titlebar">
          <div className="crumb">
            <span className="dot" />
            {preview ? "Public preview" : "Call sheet"} <span>/</span>{" "}
            {d.version ? "Version " + d.version : "Draft"}
          </div>
          <div className="buttons noprint">
            {!preview ? (
              <>
                <button disabled={busy} onClick={() => edit("Locations")}>
                  <Pencil />
                  Edit sheet
                </button>
                <button
                  className="dark"
                  disabled={busy}
                  onClick={() => {
                    showPreview(true);
                    status("");
                  }}
                >
                  <Share2 />
                  Share sheet
                </button>
              </>
            ) : (
              <button
                disabled={busy}
                onClick={() => {
                  showPreview(false);
                  status("");
                }}
              >
                <ChevronLeft />
                Back to editor
              </button>
            )}
          </div>
        </div>
        {preview && (
          <section className="publish noprint">
            <b>Publish this view</b>
            <p>
              Anyone with the link can open this version. Cast phone numbers,
              emails and unselected scripts stay private.
            </p>
            {!d.share || dirty ? (
              <button
                className="dark"
                disabled={busy}
                onClick={() => run(publish)}
              >
                Create share link
              </button>
            ) : (
              <div className="sharebox">
                <input
                  readOnly
                  aria-label="Share link"
                  value={d.share}
                  onFocus={(e) => e.target.select()}
                />
                <button
                  onClick={() =>
                    run(async () => {
                      await navigator.clipboard.writeText(d.share!);
                      status("Link copied.");
                    })
                  }
                >
                  Copy link
                </button>
                <a
                  href={"https://wa.me/?text=" + message}
                  target="_blank"
                  rel="noreferrer"
                >
                  WhatsApp
                </a>
                <a
                  href={
                    "mailto:?subject=" +
                    encodeURIComponent(s.title) +
                    "&body=" +
                    message
                  }
                >
                  Email
                </a>
              </div>
            )}
          </section>
        )}
        {msg && (
          <p className="notice noprint" role="status">
            {msg}
          </p>
        )}
        {busy && <p role="status">Saving…</p>}
        {!disk && (
          <p role="alert">
            Browser storage is full or unavailable. Save to the server before
            closing.
          </p>
        )}
        <SheetView
          key={d.localId}
          s={s}
          edit={preview || busy ? undefined : edit}
        />
        {!preview && (
          <div className="storage noprint">
            <small>
              <Check size={14} />
              {disk ? "Saved on this device" : "Local save unavailable"} ·{" "}
              {dirty ? "Server save pending" : "Server copy saved"}
            </small>
            <div className="buttons">
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await save();
                    status("Sheet saved to server.");
                  })
                }
              >
                <Save />
                Save
              </button>
              {d.id && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      if (
                        dirty &&
                        !confirm(
                          "Replace local edits with the saved server copy?",
                        )
                      )
                        return;
                      const r = await api(
                        "/sheets/" + d.id,
                        "GET",
                        undefined,
                        d.edit_key,
                      );
                      patch({
                        body: r.body,
                        saved: JSON.stringify(r.body),
                        version: r.version,
                        share: undefined,
                      });
                      status("Server copy opened.");
                    })
                  }
                >
                  <RefreshCw />
                  Reopen saved
                </button>
              )}
              {!guest && (
                <button
                  aria-label="Delete sheet"
                  disabled={busy}
                  onClick={() => run(remove)}
                >
                  <Trash2 />
                </button>
              )}
            </div>
          </div>
        )}
        <Assistant
          key={"assistant-" + d.localId + (preview ? "-preview" : "")}
          preview={preview}
          sheet={s}
          savedId={d.id}
          anchor={guest ? d : anchor}
        />
      </main>
      {tab && (
        <div className="overlay">
          <Editor
            s={s}
            initial={tab}
            guest={guest}
            anchor={anchor}
            siblings={days.filter((x) => x !== d)}
            savedId={d.id}
            set={(body) => {
              patch({ body });
              status("");
            }}
            close={closeEditor}
          />
        </div>
      )}
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route path="/" element={<Workspace />} />
      <Route path="/movies/:movieId" element={<Workspace />} />
      <Route path="/s/:slug" element={<Shared />} />
      <Route
        path="*"
        element={
          <main>
            Page unavailable. <a href="/">Open your call sheets</a>
          </main>
        }
      />
    </Routes>
  </BrowserRouter>,
);
