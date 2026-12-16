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
  useLocation,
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
import { api, basics, dayLabel, type Sheet } from "./data";
import { Editor, type Tab } from "./Editor";
import { Assistant } from "./Assistant";
import { scheduleFilters, SheetView, type ScheduleFilter } from "./SheetView";
import { Movies } from "./Movies";
import { DayPicker } from "./DayPicker";
import { ConfirmRemoval } from "./ConfirmRemoval";
import {
  defaultDay,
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
  const { search, hash, state } = useLocation();
  const [book, setBook] = useState<Book>(load),
    [disk, setDisk] = useState(true);
  const latestBook = useRef(book);
  const [catalog, setCatalog] = useState<PublicDay[]>([]);
  const [sync, setSync] = useState<"loading" | "offline" | "ready">("loading");
  const [creating, setCreating] = useState(false);
  const [warning, setWarning] = useState("");
  const [removedMessage, setRemovedMessage] = useState("");
  const removedIds = useRef(new Set<string>());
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
          setCatalog(rows.filter((row) => !removedIds.current.has(row.id)));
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
      navigate(
        { pathname: "/movies/" + serverId, search, hash },
        { replace: true, state },
      );
  }, [movieId, serverId, navigate, search, hash, state]);

  useEffect(() => {
    if (!removedMessage) return;
    const timer = setTimeout(() => setRemovedMessage(""), 6000);
    return () => clearTimeout(timer);
  }, [removedMessage]);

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
    setBook((b) => ({ drafts: [...b.drafts, d] }));
    navigate(
      "/movies/" + (d.movie_id ?? d.movie) + "?day=" + (d.id ?? d.localId),
    );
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
      {removedMessage && (
        <div className="notice removal-toast noprint" role="status">
          {removedMessage}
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
          setBook={setBook}
          loading={sync === "loading"}
          disk={disk}
          onSaved={() => setWarning("")}
          onRemoved={(id) => {
            if (id) {
              removedIds.current.add(id);
              setCatalog((rows) => rows.filter((row) => row.id !== id));
            }
            setRemovedMessage("Sheet deleted.");
          }}
        />
      )}
    </>
  );
}

function MovieWorkspace({
  days,
  setBook,
  loading,
  disk,
  onSaved,
  onRemoved,
}: {
  days: Draft[];
  setBook: Dispatch<SetStateAction<Book>>;
  loading: boolean;
  disk: boolean;
  onSaved: () => void;
  onRemoved: (id?: string) => void;
}) {
  const url = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(url.search);
  const requestedDay = params.get("day");
  const preview = params.get("preview") === "1";
  const requestedFilter = params.get("filter") ?? "";
  const filter = Object.hasOwn(scheduleFilters, requestedFilter)
    ? (requestedFilter as ScheduleFilter)
    : "all";
  const selected = days.find(
    (day) => day.id === requestedDay || day.localId === requestedDay,
  );
  const missingDay = !selected && requestedDay !== null;
  const fallback = !selected && !loading ? defaultDay(days) : undefined;
  const activeDay = selected ?? fallback?.day;
  const dayId = activeDay?.id ?? activeDay?.localId;
  const date = activeDay?.body.shoot_date;
  const reason = fallback?.reason;
  const [editor, setEditor] = useState<{ day: string; tab: Tab }>();
  const [busy, working] = useState(false),
    [msg, status] = useState("");
  const [confirmDelete, setConfirmDelete] = useState<string>();
  const activeLocalId = activeDay?.localId;
  const tab = !preview && editor?.day === activeLocalId ? editor?.tab : undefined;

  useEffect(() => {
    if (!dayId || requestedDay === dayId) return;
    const next = new URLSearchParams(url.search);
    next.set("day", dayId);
    const shown = date ? dayLabel(date) : "the available sheet";
    const notice = missingDay
      ? `That shoot day is unavailable. Showing ${shown}.`
      : reason
        ? `Showing ${shown}. ${reason}`
        : url.state?.dayNotice;
    navigate(
      { search: next.toString(), hash: url.hash },
      { replace: true, state: { dayNotice: notice } },
    );
  }, [date, dayId, missingDay, navigate, reason, requestedDay, url]);

  useEffect(() => {
    setEditor((open) => (!preview && open?.day === activeLocalId ? open : undefined));
    setConfirmDelete((open) => (!preview && open === activeLocalId ? open : undefined));
    status("");
  }, [activeLocalId, preview]);

  if (!activeDay) {
    return loading ? (
      <main><p role="status">Opening shoot day…</p></main>
    ) : (
      <Navigate to="/" replace />
    );
  }
  const d = activeDay;
  const activeId = d.id ?? d.localId;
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
    setEditor({ day: d.localId, tab: section });
  }
  function selectDay(day: Draft, replace = false) {
    params.set("day", day.id ?? day.localId);
    params.delete("filter");
    navigate({ search: params.toString() }, { replace });
  }
  function showPreview(open: boolean) {
    params.set("day", activeId);
    if (open) params.set("preview", "1");
    else params.delete("preview");
    navigate({ search: params.toString() });
  }
  function changeFilter(next: ScheduleFilter) {
    if (next === filter) return;
    params.set("day", activeId);
    if (next === "all") params.delete("filter");
    else params.set("filter", next);
    navigate(
      { search: params.toString(), hash: window.location.hash },
      { replace: true, state: url.state },
    );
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
  async function save(body = d.body) {
    const next = await saveDraft({ ...d, body }, anchor);
    patch(next);
    onSaved();
    return next;
  }
  function closeEditor() {
    setEditor(undefined);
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
    if (d.id) {
      await api("/sheets/" + d.id, "DELETE", undefined, d.edit_key);
    }
    const next = defaultDay(days.filter((x) => x !== d)).day;
    setBook((b) => ({
      drafts: b.drafts.filter((v) => v.localId !== d.localId),
    }));
    onRemoved(d.id);
    if (next) selectDay(next, true);
    else navigate("/", { replace: true });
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
                const next = days.find((day) => day.localId === active);
                if (next && next !== d) selectDay(next);
              }}
            />
          </div>
          <div className="buttons">
            {!preview && (
              <button
                disabled={busy}
                onClick={() => {
                  const x = newDraft(s.title, nextDay(days), d.movie);
                  setBook((b) => ({ drafts: [...b.drafts, x] }));
                  setEditor({ day: x.localId, tab: "Locations" });
                  selectDay(x);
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
        {url.state?.dayNotice && (
          <p className="notice noprint" role="status">{url.state.dayNotice}</p>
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
          filter={filter}
          onFilterChange={changeFilter}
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
                  onClick={() => setConfirmDelete(d.localId)}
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
      {!preview && confirmDelete === d.localId && (
        <ConfirmRemoval
          title="Delete sheet"
          detail={
            days.length === 1
              ? "This also removes the movie and its published links."
              : "This also removes this sheet’s published links."
          }
          confirm={remove}
          close={() => setConfirmDelete(undefined)}
        />
      )}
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
            saveRemoval={async (body) => {
              await save(body);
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
